// AuditIA — contrôleur de la section « Prospects » (lot 3) : état, appels Google Places, ajout au portefeuille.
// Aucune écriture hors de l'ajout d'un commerce (table clients). Les résultats périmés sont ignorés.
// Migration LOT 8 : les appels Google passent par le proxy serveur (secure-api). Le navigateur ne lit plus aucune clé.
// Si la clé n'est pas configurée côté serveur, le proxy répond 424 : l'erreur est affichée avec errKind 'config'.
import { PlacesError, searchText, autocomplete, placeDetails, getBrowserPosition } from '../api/places.js';
import { parseTarget, sortProspects, applyFilters, findDuplicate, clientRowFromPlace, clientRowFromForm, clientRowFromSirene, TEXT_JOBS } from '../data/places-search.js';
import { startSweep, runPass, findTown, communeAt, withinRadius, distMeters, CALLS_PER_PASS } from '../api/places-sweep.js';
import { cleanSiret, isValidSiret, searchSirene, searchAnnuaire } from '../api/sirene.js';
import { createAuditSources } from '../api/audit-sources.js';
import { norm } from '../core/utils.js';
import { insertClient, dataErrorMessage } from '../data/queries.js';
import { prospectsView, outHtml, noticeHtml } from './views/prospects.js';

const fresh = () => ({
  tab: 'nl', key: { status: 'idle', error: '' }, notice: null, adding: false, last: null,
  guide: { job: '', city: null }, near: { job: '', km: 5 }, view: '', shown: 30, auto: true, autoIn: 0,
  nl: { q: '', status: 'idle', rows: [], parsed: null, raw: 0, removed: 0, error: '', errKind: '', sweep: null, where: '', msg: '' },
  nearby: { status: 'idle', rows: [], raw: 0, error: '', errKind: '', city: '', msg: '', sweep: null, where: '' },
  siret: { q: '', status: 'idle', business: null, googleRows: [], error: '' },
  annuaire: { job: '', city: '', status: 'idle', rows: [], error: '', errKind: '', page: 0, pages: 0, total: 0, town: '', townObj: null },
  social: {},
  manual: { q: '', status: 'idle', suggestions: [], error: '', picked: null, pickStatus: 'idle', pickError: '' },
});

const kindOf = e => (e instanceof PlacesError ? e.kind : 'network');
const msgOf = e => (e instanceof PlacesError ? e.message : 'Une erreur est survenue. Réessayez.');

// ctx : { getUser(), getClients(), getSupabase(), reload() → { clients }, rerender() }
export function createSearchController(ctx) {
  let s = fresh();
  let gen = 0;          // change à chaque réinitialisation : une réponse tardive est ignorée
  let autoTimer = null; // reprise automatique du balayage en attente
  const callTimes = []; // horodatages des demandes Google, pour respecter la limite de 10 par minute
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
  // Recherche texte précise (métiers sans catégorie Google) : un seul envoi, au plus 20 fiches.
  async function runTextInto(slot, q) {
    const text = String(q || '').trim();
    if (!text) return;
    if (slot === 'nl') s.nl.q = text;
    s.last = { type: 'text', slot, arg: text }; s.notice = null;
    const g = gen, parsed = parseTarget(text); s.view = ''; s.shown = 30;
    s[slot] = { ...s[slot], status: 'loading', rows: [], parsed, sweep: null, msg: '', error: '', errKind: '' };
    ctx.rerender();
    try {
      const raw = await searchText(getClient, parsed);
      if (!live(g)) return;
      const f = applyFilters(raw, parsed);
      s[slot] = { ...s[slot], status: 'done', rows: sortProspects(f.rows, clients()), raw: raw.length, removed: f.removed, parsed };
    } catch (e) {
      if (!live(g)) return;
      s[slot] = { ...s[slot], status: 'error', errKind: kindOf(e), error: msgOf(e) };
    }
    ctx.rerender(); showOut();
  }
  const runNl = q => runTextInto('nl', q);

  // ----- recherche complète d'une zone (ville choisie ou position) : slot = 'nl' ou 'nearby' -----
  const keepTown = town => p => !town || !p.city || norm(p.city) === norm(town);
  async function pass(slot) {
    const st = s[slot], g = gen, sw = st.sweep;
    if (!sw || st.status === 'loading') return;
    const first = !st.rows.length, total = Math.min(CALLS_PER_PASS, sw.queue.length), before = sw.calls;
    const rows = () => sortProspects([...sw.found.values()].filter(keepTown(st.town)).filter(p => withinRadius(p, sw.origin)).map(p => ({ ...p, dist: distMeters(sw.origin, p) })), clients());
    const say = () => { callTimes.push(Date.now()); const leftCalls = sw.queue.length + Math.max(0, total - (sw.calls - before)); const eta = first ? '' : ` · fin estimée : ${leftCalls <= 9 ? 'moins d’1 minute' : '~' + Math.ceil(leftCalls / 9) + ' min'}`; s[slot].msg = `${rows().length} commerces et entreprises trouvés, demande ${Math.min(sw.calls - before + 1, total)} sur ${total}${eta}…`; const el = document.querySelector('[data-ps-progress]'); if (el) el.textContent = s[slot].msg; };
    s[slot] = { ...st, status: 'loading', more: !first, error: '', errKind: '', msg: first ? 'Google est interrogé métier par métier… Les résultats arrivent au fur et à mesure ; la liste complète prend en général 1 à 3 minutes.' : 'Google est interrogé métier par métier…' };
    ctx.rerender(); if (first) showOut();
    try {
      await runPass(getClient, sw, { onProgress: () => { if (live(g) && s[slot].sweep === sw) say(); }, alive: () => live(g) });
      if (!live(g) || s[slot].sweep !== sw) return;
      s[slot] = { ...s[slot], status: 'done', more: false, rows: rows(), raw: sw.found.size, removed: 0, parsed: null };
      scheduleAuto(slot, sw, g);
    } catch (e) {
      if (!live(g) || s[slot].sweep !== sw) return;
      s[slot] = { ...s[slot], status: 'error', more: false, errKind: kindOf(e), error: msgOf(e) };
    }
    ctx.rerender(); if (first) showOut();
  }
  // Reprise automatique : le balayage continue tout seul, au rythme permis par la limite Google
  // (10 demandes par minute). Bouton « Mettre en pause » dans la carte de progression.
  function stopAuto() { if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; } s.autoIn = 0; }
  function scheduleAuto(slot, sw, g) {
    stopAuto();
    if (!s.auto || !sw.queue.length || sw.stop === 'day' || s[slot].sweep !== sw) return;
    const now = Date.now();
    while (callTimes.length && callTimes[0] < now - 62000) callTimes.shift();
    let delay = 2500;
    if (sw.stop === 'rate') delay = 60000;
    else if (callTimes.length >= 9) delay = Math.max(4000, callTimes[callTimes.length - 9] + 62000 - now);
    s.autoIn = Math.ceil(Math.min(delay, 65000) / 1000);
    autoTimer = setTimeout(() => {
      autoTimer = null;
      if (!live(g) || !s.auto || s[slot].sweep !== sw || s.tab !== slot) return;
      pass(slot);
    }, delay);
  }

  function begin(slot, zone, where, town = '') {
    stopAuto();
    s.view = ''; s.shown = 30; s.notice = null; s.last = { type: 'sweep', slot, zone, where, town };
    // Même recherche relancée : on reprend le balayage existant au lieu de tout redemander à Google.
    const sig = `${zone.lat.toFixed(3)}|${zone.lng.toFixed(3)}|${zone.radius}|${zone.job || ''}`;
    const cur = s[slot];
    if (cur.sweep && cur.sig === sig) {
      s[slot] = { ...cur, where, town };
      if (!cur.sweep.queue.length) { s[slot] = { ...s[slot], status: 'done', more: false }; ctx.rerender(); showOut(); return Promise.resolve(); }
      return pass(slot);
    }
    s[slot] = { ...s[slot], status: 'idle', rows: [], sweep: startSweep(zone), sig, where, town };
    return pass(slot);
  }

  async function runCity(slot, city, job) {
    // Métiers sans catégorie Google (TEXT_JOBS) : la recherche texte est la seule précise.
    if (job && TEXT_JOBS.includes(job)) return runTextInto(slot, `${job} ${city}`);
    const g = gen;
    s.last = { type: 'city', slot, city, job };
    s[slot] = { ...s[slot], status: 'loading', more: false, rows: [], sweep: null, msg: 'Localisation de la ville…', error: '', errKind: '' };
    ctx.rerender();
    try {
      const t = await findTown(city);
      if (!live(g)) return;
      if (t) return begin(slot, { lat: t.lat, lng: t.lng, radius: t.radius, job }, `à ${t.name} (${t.dep})`, t.name);
      s[slot] = { ...s[slot], status: 'error', errKind: 'town', error: `« ${city} » n’est pas une commune connue. Vérifiez l’orthographe, ou indiquez son code postal.` };
    } catch (e) {
      if (!live(g)) return;
      s[slot] = { ...s[slot], status: 'error', errKind: kindOf(e), error: msgOf(e) };
    }
    ctx.rerender(); showOut();
  }

  async function runNearby() {
    if (s.nearby.status === 'loading') return;
    s.last = { type: 'nearby' }; s.notice = null;
    const g = gen, { job, km } = s.near;
    s.nearby = { ...s.nearby, status: 'loading', more: false, rows: [], sweep: null, error: '', errKind: '', msg: 'Autorisez la localisation si le navigateur vous le demande…' };
    ctx.rerender();
    try {
      const pos = await getBrowserPosition();
      if (!live(g)) return;
      if (job && TEXT_JOBS.includes(job)) {
        const c = await communeAt(pos.latitude, pos.longitude);
        if (!live(g)) return;
        if (c) { s.nearby = { ...s.nearby, town: c, where: `près de ${c}` }; return runTextInto('nearby', `${job} ${c}`); }
      }
      return begin('nearby', { lat: pos.latitude, lng: pos.longitude, radius: km * 1000, job }, `à moins de ${km} km`);
    } catch (e) {
      if (!live(g)) return;
      // Position refusée ou indisponible : repli sur la recherche par ville
      s.nearby = { ...s.nearby, status: 'denied', error: msgOf(e), errKind: 'geo' };
      ctx.rerender(); showOut();
    }
  }

  // ----- annuaire officiel : métier + ville dans le registre de l'État (mécanique de Help FormIA) -----
  async function runAnnuaire(more = false) {
    const a = s.annuaire;
    if (a.status === 'loading') return;
    if (!more) {
      if (!a.job) { s.notice = { kind: 'error', text: 'Choisissez un métier : l’annuaire cherche par activité.' }; refresh(); return; }
      if (!a.city) { s.notice = { kind: 'error', text: 'Indiquez une ville pour lancer la recherche.' }; refresh(); return; }
    }
    const g = gen; s.last = { type: 'annuaire' }; s.notice = null;
    s.annuaire = { ...a, status: 'loading', error: '', errKind: '', rows: more ? a.rows : [] };
    ctx.rerender();
    try {
      let town = more ? a.townObj : null;
      if (!town) {
        town = await findTown(a.city);
        if (!live(g)) return;
        if (!town || !town.code) {
          s.annuaire = { ...s.annuaire, status: 'error', errKind: 'town', error: `« ${a.city} » n’est pas une commune connue. Vérifiez l’orthographe, ou indiquez son code postal.` };
          ctx.rerender(); showOut(); return;
        }
      }
      const page = more ? a.page + 1 : 1;
      const r = await searchAnnuaire({ job: a.job, commune: town.code, page });
      if (!live(g)) return;
      const rows = more ? [...s.annuaire.rows, ...r.rows.filter(b => !s.annuaire.rows.some(x => x.siret === b.siret))] : r.rows;
      s.annuaire = { ...s.annuaire, status: 'done', rows, page, pages: r.pages, total: r.total, townObj: town, town: town.name };
    } catch (e) {
      if (!live(g)) return;
      s.annuaire = { ...s.annuaire, status: 'error', errKind: 'network', error: e.message || 'Une erreur est survenue. Réessayez.' };
    }
    ctx.rerender(); if (!more) showOut();
  }

  // ----- « Chercher sa page » : Facebook et Instagram sont vérifiés avant d'ouvrir -----
  // Même vérification que l'audit (recherche web ciblée) : page trouvée, elle s'ouvre ; sinon, la carte dit « introuvable ».
  let sources = null;
  async function checkSocial(t) {
    const net = t.dataset.psSocial, key = t.dataset.psKey, name = t.dataset.psName || '', city = t.dataset.psCity || '';
    const cur = s.social[key];
    if (cur && cur.status === 'checking') return;
    if (cur && cur.status === 'found' && cur.net === net && cur.url) { window.open(cur.url, '_blank', 'noopener'); return; }
    // L'onglet part tout de suite sur la recherche Google ciblée (jamais un appui sans effet) ;
    // si la vérification trouve la page exacte, l'onglet y est redirigé.
    const host = net === 'facebook' ? 'facebook.com' : 'instagram.com';
    const w = window.open('https://www.google.com/search?q=' + encodeURIComponent(`site:${host} "${name}" ${city}`), '_blank');
    s.social = { ...s.social, [key]: { status: 'checking', net } };
    refresh();
    try {
      sources = sources || createAuditSources({ getClient });
      const r = await sources.findSocialProfile({ name, city }, net === 'facebook' ? 'Facebook' : 'Instagram');
      if (r && r.found && r.url) {
        s.social = { ...s.social, [key]: { status: 'found', net, url: r.url } };
        if (w) w.location = r.url;
      } else {
        s.social = { ...s.social, [key]: { status: 'missing', net } };
      }
    } catch (e) {
      s.social = { ...s.social, [key]: { status: 'missing', net } };
    }
    refresh();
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
    if (!row.name) { s.notice = { kind: 'error', text: 'Le nom du commerce ou de l’entreprise est obligatoire.' }; refresh(); return; }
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
    reset() { gen++; acSeq++; clearTimeout(acTimer); clearTimeout(autoTimer); autoTimer = null; s = fresh(); },
    html() { return prospectsView(s, clients(), ctx.getAudits ? ctx.getAudits() : []); },
    // appelé après chaque rendu de la section
    mounted() { ensureKey(); },
    onClick(t) {
      const tab = t.closest('[data-ps-tab]');
      if (tab) { stopAuto(); s.tab = tab.dataset.psTab; s.notice = null; ctx.rerender(); return true; }
      if (t.closest('[data-ps-continue]')) { pass(s.tab === 'nearby' ? 'nearby' : 'nl'); return true; }
      if (t.closest('[data-ps-autopause]')) { s.auto = false; stopAuto(); refresh(); return true; }
      if (t.closest('[data-ps-autoplay]')) { s.auto = true; refresh(); pass(s.tab === 'nearby' ? 'nearby' : 'nl'); return true; }
      if (t.closest('[data-ps-showmore]')) { s.shown += 30; refresh(); return true; }
      const vw = t.closest('[data-ps-view]');
      if (vw) { s.view = vw.dataset.psView; s.shown = 30; refresh(); return true; }
      const ct = t.closest('[data-ps-city]');
      if (ct) { s.guide.city = ct.dataset.psCity; const i = document.querySelector('[data-psg="city"]'); if (i) i.value = s.guide.city; return true; }
      const ex = t.closest('[data-ps-example]');
      if (ex) { runNl(ex.dataset.psExample); return true; }
      if (t.closest('[data-ps-nearby]')) { runNearby(); return true; }
      if (t.closest('[data-ps-keyretry]')) { s.key = { status: 'idle', error: '' }; ensureKey(); ctx.rerender(); return true; }
      if (t.closest('[data-ps-retry]')) {
        const l = s.last || { type: s.tab };
        if (l.type === 'city') runCity(l.slot, l.city, l.job); else if (l.type === 'sweep') begin(l.slot, l.zone, l.where, l.town); else if (l.type === 'nearby') runNearby(); else if (l.type === 'siret') runSiret(l.arg); else if (l.type === 'annuaire') runAnnuaire(); else if (l.type === 'text') runTextInto(l.slot, l.arg); else runNl(l.arg || s.nl.q);
        return true;
      }
      const soc = t.closest('[data-ps-social]');
      if (soc) { checkSocial(soc); return true; }
      const aa = t.closest('[data-ps-add-annuaire]');
      if (aa) {
        const b = s.annuaire.rows[Number(aa.dataset.psAddAnnuaire)];
        if (b) add(clientRowFromSirene(b, ctx.getUser().id), 'annuaire:' + (b.siret || b.name));
        return true;
      }
      if (t.closest('[data-ps-annuaire-more]')) { runAnnuaire(true); return true; }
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
        if (p) add(clientRowFromPlace(p, ctx.getUser().id, {}, src === 'nearby' ? 'Google Places — commerces et entreprises à proximité' : 'Google Places — recherche'), p.placeId);
        return true;
      }
      return false;
    },
    onSubmit(form) {
      if (form.id === 'psGuideForm') {
        const f = form.elements;
        s.guide = { job: f.job.value, city: f.city.value.trim() };
        if (!s.guide.city) { s.notice = { kind: 'error', text: 'Indiquez une ville pour lancer la recherche.' }; refresh(); f.city.focus(); return true; }
        s.notice = null; runCity('nl', s.guide.city, s.guide.job); return true;
      }
      if (form.id === 'psNlForm') { runNl(form.elements.query.value); return true; }
      if (form.id === 'psSiretForm') { runSiret(form.elements.siret.value); return true; }
      if (form.id === 'psAnnuaireForm') {
        s.annuaire = { ...s.annuaire, job: form.elements.job.value, city: form.elements.city.value.trim() };
        runAnnuaire(); return true;
      }
      if (form.id === 'psCityForm') { const c = form.elements.city.value.trim(); s.nearby.city = c; if (c) runCity('nearby', c, s.near.job); return true; }
      if (form.id === 'psNearForm') { s.near = { job: form.elements.job.value, km: Number(form.elements.km.value) || 5 }; runNearby(); return true; }
      if (form.id === 'psAddForm') {
        const f = form.elements, p = s.manual.picked || {};
        const over = { name: f.name.value, city: f.city.value, category: f.category.value, website: f.website.value };
        add(p.placeId ? clientRowFromPlace(p, ctx.getUser().id, over, 'Google Places') : clientRowFromForm(over, ctx.getUser().id));
        return true;
      }
      return false;
    },
    onInput(el) {
      if (el.matches('[data-psg]')) { s.guide[el.dataset.psg] = el.value; return true; }
      if (el.matches('[data-psn]')) { s.near[el.dataset.psn] = el.dataset.psn === 'km' ? Number(el.value) : el.value; return true; }
      if (el.matches('[data-ps-nlq]')) { s.nl.q = el.value; return true; }
      if (el.matches('[data-ps-siretq]')) { s.siret.q = el.value; return true; }
      if (el.matches('[data-psa]')) { s.annuaire[el.dataset.psa] = el.value; return true; }
      if (el.matches('[data-ps-ac]')) { onAcInput(el.value); return true; }
      return false;
    },
  };
}
