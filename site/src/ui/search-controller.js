// AuditIA — contrôleur de la section « Prospects » (lot 3) : état, appels Google Places, ajout au portefeuille.
// Aucune écriture hors de l'ajout d'un commerce (table clients). Les résultats périmés sont ignorés.
// Migration LOT 8 : les appels Google passent par le proxy serveur (secure-api). Le navigateur ne lit plus aucune clé.
// Si la clé n'est pas configurée côté serveur, le proxy répond 424 : l'erreur est affichée avec errKind 'config'.
import { PlacesError, searchText, searchNearby, autocomplete, placeDetails, getBrowserPosition } from '../api/places.js';
import { parseTarget, buildTarget, sortProspects, applyFilters, findDuplicate, clientRowFromPlace, clientRowFromForm, clientRowFromSirene } from '../data/places-search.js';
import { cleanSiret, isValidSiret, searchSirene } from '../api/sirene.js';
import { norm } from '../core/utils.js';
import { insertClient, dataErrorMessage } from '../data/queries.js';
import { prospectsView, outHtml, noticeHtml } from './views/prospects.js';

const fresh = () => ({
  tab: 'nl', key: { status: 'idle', error: '' }, notice: null, adding: false, last: null,
  guide: { job: '', city: null, noSite: true, low: false, known: false },
  nl: { q: '', status: 'idle', rows: [], parsed: null, raw: 0, removed: 0, error: '', errKind: '' },
  nearby: { status: 'idle', rows: [], raw: 0, error: '', errKind: '', city: '', mode: 'gps', msg: '' },
  siret: { q: '', status: 'idle', business: null, googleRows: [], error: '' },
  manual: { q: '', status: 'idle', suggestions: [], error: '', picked: null, pickStatus: 'idle', pickError: '' },
});

const kindOf = e => (e instanceof PlacesError ? e.kind : 'network');
const msgOf = e => (e instanceof PlacesError ? e.message : 'Une erreur est survenue. Réessayez.');

// ctx : { getUser(), getClients(), getSupabase(), reload() → { clients }, rerender() }
export function createSearchController(ctx) {
  let s = fresh();
  let gen = 0;          // change à chaque réinitialisation : une réponse tardive est ignorée
  let acSeq = 0;
  let acTimer = null;

  // Le proxy vérifie la session à chaque appel : on lui passe le client Supabase, jamais une clé.
  const getClient = () => ctx.getSupabase();
  const live = g => g === gen && !!ctx.getUser();
  const clients = () => ctx.getClients();

  function refresh() {
    const out = document.getElementById('psOut');
    const note = document.getElementById('psNotice');
    if (note) note.innerHTML = noticeHtml(s.notice);
    if (out) out.innerHTML = outHtml(s, clients(), ctx.getAudits ? ctx.getAudits() : []);
  }

  // Plus de lecture de clé ici : l'état « prêt » ne signifie que « l'écran peut lancer une recherche ».
  // La présence de la clé est vérifiée côté serveur à chaque appel (erreur 424 → errKind 'config').
  function ensureKey() {
    if (s.key.status !== 'ready') s.key = { status: 'ready', error: '' };
  }

  // Téléphone : le formulaire occupe l'écran, on amène les résultats sous les yeux
  function showOut() {
    const out = document.getElementById('psOut');
    if (out && !window.matchMedia('(min-width: 1200px)').matches) out.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  // ----- recherche en langage naturel -----
  async function runNl(q) {
    const text = String(q || '').trim();
    if (!text) return;
    s.nl.q = text; s.last = { type: 'nl', arg: text }; s.notice = null;
    const g = gen, parsed = parseTarget(text);
    s.nl = { ...s.nl, status: 'loading', rows: [], parsed, error: '', errKind: '' };
    ctx.rerender();
    try {
      const raw = await searchText(getClient, parsed);
      if (!live(g)) return;
      const f = applyFilters(raw, parsed);
      s.nl = { ...s.nl, status: 'done', rows: sortProspects(f.rows, clients()), raw: raw.length, removed: f.removed, parsed };
    } catch (e) {
      if (!live(g)) return;
      s.nl = { ...s.nl, status: 'error', errKind: kindOf(e), error: msgOf(e) };
    }
    ctx.rerender(); showOut();
  }

  // ----- commerces proches -----
  async function runNearby() {
    if (s.nearby.status === 'loading') return;
    s.last = { type: 'nearby' }; s.notice = null;
    const g = gen;
    s.nearby = { ...s.nearby, status: 'loading', rows: [], error: '', errKind: '', mode: 'gps', msg: 'Autorisez la localisation si le navigateur vous le demande…' };
    ctx.rerender();
    let pos;
    try { pos = await getBrowserPosition(); }
    catch (e) {
      if (!live(g)) return;
      // Position refusée ou indisponible : repli sur la recherche par ville
      s.nearby = { ...s.nearby, status: 'denied', error: msgOf(e), errKind: 'geo' };
      ctx.rerender(); return;
    }
    if (!live(g)) return;
    s.nearby.msg = 'Recherche des établissements proches…'; ctx.rerender();
    try {
      const rows = await searchNearby(getClient, pos);
      if (!live(g)) return;
      s.nearby = { ...s.nearby, status: 'done', rows: sortProspects(rows, clients()), raw: rows.length, mode: 'gps' };
    } catch (e) {
      if (!live(g)) return;
      s.nearby = { ...s.nearby, status: 'error', errKind: kindOf(e), error: msgOf(e) };
    }
    ctx.rerender(); showOut();
  }

  async function runCity(city) {
    const c = String(city || '').trim();
    s.nearby.city = c;
    if (!c) return;
    s.last = { type: 'city', arg: c }; s.notice = null;
    const g = gen;
    s.nearby = { ...s.nearby, status: 'loading', rows: [], error: '', errKind: '', mode: 'city', msg: 'Recherche des commerces de ' + c + '…' };
    ctx.rerender();
    try {
      const rows = await searchText(getClient, parseTarget('commerces ' + c));
      if (!live(g)) return;
      s.nearby = { ...s.nearby, status: 'done', rows: sortProspects(rows, clients()), raw: rows.length, mode: 'city' };
    } catch (e) {
      if (!live(g)) return;
      s.nearby = { ...s.nearby, status: 'error', errKind: kindOf(e), error: msgOf(e) };
    }
    ctx.rerender();
  }

  // ----- recherche par SIRET : registre officiel, puis fiche Google correspondante -----
  async function runSiret(q) {
    const num = cleanSiret(q);
    if (!num) return;
    s.siret.q = String(q || '');
    if (!isValidSiret(num)) {
      s.siret = { ...s.siret, status: 'error', business: null, googleRows: [], error: 'Numéro invalide : un SIRET compte 14 chiffres, un SIREN 9 chiffres. Vérifiez la saisie.' };
      ctx.rerender(); return;
    }
    s.last = { type: 'siret', arg: num }; s.notice = null;
    const g = gen;
    s.siret = { ...s.siret, status: 'loading', business: null, googleRows: [], error: '' };
    ctx.rerender();
    try {
      const business = await searchSirene(num);
      if (!live(g)) return;
      if (!business) { s.siret = { ...s.siret, status: 'done', business: null, googleRows: [] }; ctx.rerender(); return; }
      // Enchaînement Google : on cherche la fiche avec le nom commercial et la ville officiels.
      // Cascade : nom commercial, puis nom légal (les entrepreneurs individuels sont inscrits sous leur
      // nom personnel, ex. « ANTHONY SORIANO (AS ENERGIE SERVICES) »), puis le nom seul.
      // Un nom Google EXACTEMENT égal à un nom candidat suffit, même si la ville diffère ou manque :
      // avant, un écart de ville (ou un département pris pour une ville) jetait la bonne fiche.
      let googleRows = [];
      try {
        const paren = (String(business.legalName || '').match(/\(([^)]+)\)/) || [])[1] || '';
        const aliases = [...new Set([business.name, paren, business.legalName].map(x => String(x || '').trim()).filter(Boolean))];
        const normAliases = aliases.map(norm);
        const bc = norm(business.city);
        const matches = rows => rows.filter(p => {
          const pn = norm(p.name);
          if (!pn) return false;
          if (normAliases.includes(pn)) return true;
          if (!normAliases.some(an => pn.includes(an) || an.includes(pn))) return false;
          return !bc || !p.city || norm(p.city) === bc;
        });
        const queries = [...new Set([...aliases.map(a => a + ' ' + business.city), business.name])];
        for (const q of queries) {
          const found = await searchText(getClient, { query: q, type: '' });
          if (!live(g)) return;
          googleRows = matches(found);
          if (googleRows.length) break;
        }
      } catch (e) { googleRows = []; }
      s.siret = { ...s.siret, status: 'done', business, googleRows };
    } catch (e) {
      if (!live(g)) return;
      s.siret = { ...s.siret, status: 'error', error: e.message || 'Une erreur est survenue. Réessayez.' };
    }
    ctx.rerender();
  }

  // ----- ajout manuel : auto-complétion et fiche -----
  function onAcInput(value) {
    s.manual.q = value;
    clearTimeout(acTimer);
    const text = value.trim();
    if (text.length < 2) { acSeq++; s.manual.status = 'idle'; s.manual.suggestions = []; refresh(); return; }
    acTimer = setTimeout(async () => {
      const seq = ++acSeq, g = gen;
      s.manual.status = 'loading'; refresh();
      try {
        const list = await autocomplete(getClient, text);
        if (seq !== acSeq || !live(g)) return;
        s.manual = { ...s.manual, status: 'done', suggestions: list, error: '' };
      } catch (e) {
        if (seq !== acSeq || !live(g)) return;
        s.manual = { ...s.manual, status: 'error', suggestions: [], error: msgOf(e) };
      }
      refresh();
    }, 350);
  }

  async function pick(placeId) {
    if (!placeId) return;
    const g = gen;
    s.manual = { ...s.manual, pickStatus: 'loading', pickError: '', suggestions: [] };
    refresh();
    try {
      const p = await placeDetails(getClient, placeId);
      if (!live(g)) return;
      s.manual = { ...s.manual, pickStatus: 'idle', picked: p, status: 'idle' };
      ctx.rerender();
    } catch (e) {
      if (!live(g)) return;
      s.manual = { ...s.manual, pickStatus: 'error', pickError: msgOf(e) };
      refresh();
    }
  }

  // ----- ajout au portefeuille (avec contrôle des doublons) -----
  async function add(row, key) {
    if (s.adding) return;
    if (!row.name) { s.notice = { kind: 'error', text: 'Le nom du commerce est obligatoire.' }; refresh(); return; }
    const g = gen, uid = ctx.getUser().id;
    s.adding = true; s.notice = null; refresh();
    try {
      let current;
      try { current = await ctx.reload(); }
      catch (e) { throw new Error('Vérification des doublons impossible, ajout annulé. ' + dataErrorMessage(e)); }
      if (!live(g)) return;
      const dup = findDuplicate(current.clients, { placeId: row.details && row.details.place_id, name: row.name, city: row.city });
      if (dup) {
        s.notice = { kind: 'dup', text: '« ' + dup.client.name + ' » est déjà dans votre portefeuille : rien n’a été ajouté.', clientId: dup.client.id };
      } else {
        const sb = await ctx.getSupabase();
        const created = await insertClient(sb, { ...row, user_id: uid });
        if (!live(g)) return;
        try { await ctx.reload(); } catch (e) { /* la liste se rafraîchira au prochain chargement */ }
        s.notice = { kind: 'ok', text: '« ' + row.name + ' » a été ajouté à votre portefeuille.', clientId: created && created.id };
        if (s.tab === 'manual') s.manual = { ...s.manual, picked: null, q: '', suggestions: [], status: 'idle' };
      }
    } catch (e) {
      if (!live(g)) return;
      s.notice = { kind: 'error', text: /annulé/.test(e.message) ? e.message : 'Ajout impossible : ' + dataErrorMessage(e) };
    }
    s.adding = false;
    refresh();
    const n = document.getElementById('psNotice');
    if (n && s.notice) n.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  function rowsFor(src) { return src === 'nearby' ? s.nearby.rows : src === 'siret' ? s.siret.googleRows : s.nl.rows; }

  return {
    reset() { gen++; acSeq++; clearTimeout(acTimer); s = fresh(); },
    html() { return prospectsView(s, clients(), ctx.getAudits ? ctx.getAudits() : []); },
    // appelé après chaque rendu de la section
    mounted() { ensureKey(); },
    onClick(t) {
      const tab = t.closest('[data-ps-tab]');
      if (tab) { s.tab = tab.dataset.psTab; s.notice = null; ctx.rerender(); return true; }
      const ct = t.closest('[data-ps-city]');
      if (ct) { s.guide.city = ct.dataset.psCity; const i = document.querySelector('[data-psg="city"]'); if (i) i.value = s.guide.city; return true; }
      const ex = t.closest('[data-ps-example]');
      if (ex) { runNl(ex.dataset.psExample); return true; }
      if (t.closest('[data-ps-nearby]')) { runNearby(); return true; }
      if (t.closest('[data-ps-keyretry]')) { s.key = { status: 'idle', error: '' }; ensureKey(); ctx.rerender(); return true; }
      if (t.closest('[data-ps-retry]')) {
        const l = s.last || { type: s.tab };
        if (l.type === 'city') runCity(l.arg); else if (l.type === 'nearby') runNearby(); else if (l.type === 'siret') runSiret(l.arg); else runNl(l.arg || s.nl.q);
        return true;
      }
      if (t.closest('[data-ps-add-siret]')) {
        if (s.siret.business) add(clientRowFromSirene(s.siret.business, ctx.getUser().id), 'siret:' + (s.siret.business.siret || s.siret.business.name));
        return true;
      }
      const pk = t.closest('[data-ps-pick]');
      if (pk) { pick(pk.dataset.psPick); return true; }
      if (t.closest('[data-ps-manual]')) { s.manual = { ...s.manual, picked: { placeId: '', name: '', city: '', category: 'Autre', website: '' } }; s.notice = null; ctx.rerender(); return true; }
      if (t.closest('[data-ps-cancel]')) { s.manual = { ...s.manual, picked: null }; ctx.rerender(); return true; }
      const ad = t.closest('[data-ps-add]');
      if (ad) {
        const src = ad.dataset.psSrc, p = rowsFor(src)[Number(ad.dataset.psAdd)];
        if (p) add(clientRowFromPlace(p, ctx.getUser().id, {}, src === 'nearby' ? 'Google Places — commerces à proximité' : 'Google Places — recherche'), p.placeId);
        return true;
      }
      return false;
    },
    onSubmit(form) {
      if (form.id === 'psGuideForm') {
        const f = form.elements;
        s.guide = { job: f.job.value, city: f.city.value.trim(), noSite: f.noSite.checked, low: f.low.checked, known: f.known.checked };
        if (!s.guide.city) { s.notice = { kind: 'error', text: 'Indiquez une ville pour lancer la recherche.' }; refresh(); f.city.focus(); return true; }
        runNl(buildTarget(s.guide)); return true;
      }
      if (form.id === 'psNlForm') { runNl(form.elements.query.value); return true; }
      if (form.id === 'psSiretForm') { runSiret(form.elements.siret.value); return true; }
      if (form.id === 'psCityForm') { runCity(form.elements.city.value); return true; }
      if (form.id === 'psAddForm') {
        const f = form.elements, p = s.manual.picked || {};
        const over = { name: f.name.value, city: f.city.value, category: f.category.value, website: f.website.value };
        add(p.placeId ? clientRowFromPlace(p, ctx.getUser().id, over, 'Google Places') : clientRowFromForm(over, ctx.getUser().id));
        return true;
      }
      return false;
    },
    onInput(el) {
      if (el.matches('[data-psg]')) { s.guide[el.dataset.psg] = el.type === 'checkbox' ? el.checked : el.value; return true; }
      if (el.matches('[data-ps-nlq]')) { s.nl.q = el.value; return true; }
      if (el.matches('[data-ps-siretq]')) { s.siret.q = el.value; return true; }
      if (el.matches('[data-ps-ac]')) { onAcInput(el.value); return true; }
      return false;
    },
  };
}
