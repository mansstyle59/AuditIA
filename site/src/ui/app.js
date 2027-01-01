// AuditIA — point d'entrée de la NOUVELLE interface.
// Lot 1 : authentification réelle (Supabase) et protection de la coquille.
// Lot 2 : accueil, liste des clients et fiche client alimentés par les données réelles.
// Lot 3 : section Prospects (recherche de commerces, commerces proches, ajout manuel avec contrôle des doublons).
// Lot 4 : audits complets (lancement, progression réelle, dossier d'audit avec score, plan d'action et recommandations).
// Lot 5 : rapports PDF et graphiques. Lot 6 : réglages (profil, marque, état des services).
import { pipeline } from '../data/pipeline.js';
import { createFollowController } from './follow-controller.js';
import { NAV, emptyState, spinnerCard, errorCard } from './components/ui.js';
import { mobileShell } from './layout-mobile.js';
import { desktopShell } from './layout-desktop.js';
import { homeMobile, homeDesktop } from './views/home.js';
import { clientsView, clientsResultsHtml } from './views/clients.js';
import { clientDetailView } from './views/client-detail.js';
import { createSearchController } from './search-controller.js';
import { createAuditController } from './audit-controller.js';
import { parseHelpLink, createHelpArrival } from './from-help.js';
import { auditsView, auditDossierView } from './views/audits.js';
import { createSettingsController } from './settings-controller.js';
import { authScreen, authLoading, authError } from './screens/auth.js';
import { landingClick } from './screens/landing.js';
import { loadWorkspaceData, loadAuditFull, dataErrorMessage, deleteClient } from '../data/queries.js';
import { loadBrand } from '../data/settings.js';
import { defaultBrand } from '../settings/brand.js';
import { paintBrand } from './components/brand.js';
import { applyTheme } from '../core/theme.js';
import { getAuthClient } from '../auth/client.js';
import { NOT_ALLOWED, createAuthService, parseAuthLink } from '../auth/service.js';

const root = document.getElementById('app');
const wide = window.matchMedia('(min-width: 900px)');
const TITLES = Object.fromEntries(NAV.map(n => [n.id, n.label]));
const state = {
  user: null, view: 'home', clientId: null, recoveryShown: false,
  auditId: null,
  data: { status: 'idle', clients: [], audits: [], error: '' },
  ui: { q: '', tier: '', step: '', sort: 'urgence' }, // filtres de la liste des clients
  brand: defaultBrand(), // marque enregistrée (réglages) ; marque par défaut si absente
  gen: 0, // numéro de chargement : un résultat périmé (déconnexion, nouveau chargement) est ignoré
};
const LIVE_VIEWS = ['home', 'clients', 'client', 'prospects', 'audits', 'audit'];

// Les e-mails de réinitialisation renvoient vers la racine du site (ancienne interface incluse).
// Pour qu'ils reviennent sur cette page, l'URL devrait être autorisée dans Supabase (réglage distant, non modifié ici).
const REDIRECT_URL = location.origin + location.pathname.replace(/[^/]*$/, '');
// Rechargement silencieux (sans écran de chargement) : sert à vérifier les doublons et à mettre les listes à jour
async function silentReload() {
  const loaded = await loadWorkspaceData(await getAuthClient());
  if (!state.user) throw new Error('session terminée');
  // Le rechargement est léger : garder le détail des audits déjà ouverts (scan, site, checklist).
  const prev = new Map(state.data.audits.map(x => [String(x.id), x]));
  const audits = loaded.audits.map(l => { const old = prev.get(String(l.id)); return old && 'scan' in old ? { ...l, scan: old.scan, site: old.site, checklist: old.checklist } : l; });
  state.data = { status: 'ready', ...loaded, audits, error: '' };
  return loaded;
}
// Section Prospects : le contrôleur garde son propre état ; il lit les clients pour repérer les doublons
const search = createSearchController({
  getUser: () => state.user,
  getClients: () => state.data.clients,
  getAudits: () => state.data.audits,
  getSupabase: () => getAuthClient(),
  rerender: () => { if (state.user && state.view === 'prospects') renderWorkspace(); },
  reload: silentReload,
});
// Audits complets : le moteur garde l'état de l'analyse, l'écran peut être quitté et rouvert pendant qu'elle tourne.
// On ne recompose pas Prospects (formulaires en cours de saisie) ; les autres écrans se mettent à jour.
const audits = createAuditController({
  getUser: () => state.user,
  getData: () => state.data,
  setData: d => { if (state.user) state.data = d; },
  getSupabase: () => getAuthClient(),
  rerender: () => { if (state.user && state.data.status === 'ready' && state.view !== 'prospects') renderWorkspace(); },
  reload: silentReload,
  open: id => { openAudit(id); },
});
// Lien venu de Help FormIA : gardé pendant la connexion, utilisé une seule fois quand les données sont prêtes
let helpLink = parseHelpLink(location.hash);
const arrive = createHelpArrival({
  getData: () => state.data, setData: d => { if (state.user) state.data = d; }, getSupabase: () => getAuthClient(),
  openClient: id => { state.view = 'client'; state.clientId = id; renderWorkspace(); window.scrollTo(0, 0); },
  openAudit: id => openAudit(id), confirm: id => audits.confirmLaunch(id), launch: id => audits.launchForClient(id),
});
// Suivi commercial : noté depuis la fiche d'un commerce ou son dossier d'audit
const follow = createFollowController({
  getUser: () => state.user, getData: () => state.data, setData: d => { if (state.user) state.data = d; },
  getSupabase: () => getAuthClient(),
  runningClientId: () => { const x = audits.snapshot(); return x && x.status === 'running' ? x.clientId : null; },
  rerender: () => { if (state.user && ['client', 'audit'].includes(state.view)) renderWorkspace(); },
});
// Rapports PDF (lot 5) : aperçu, téléchargement, partage. Lecture seule : aucune écriture, aucun nouvel audit.
// Chargé à la première ouverture d'un rapport (import dynamique) : la chaîne rapport + PDF (~90 Ko de JS)
// ne pèse plus sur le démarrage de l'application.
let reportImpl = null, reportLoading = null;
function loadReport() {
  if (!reportLoading) {
    reportLoading = import('./report-controller.js').then(m => {
      reportImpl = m.createReportController({ getBrand: () => state.brand, getData: () => state.data, runningId: () => audits.runningId() });
      return reportImpl;
    });
  }
  return reportLoading;
}
const report = {
  onClick(t) {
    if (reportImpl) return reportImpl.onClick(t);
    const pv = t.closest && t.closest('[data-report-preview]');
    const pd = t.closest && t.closest('[data-report-pdf]');
    if (!pv && !pd) return false;
    const id = pv ? pv.dataset.reportPreview : pd.dataset.reportPdf;
    // Le rapport a besoin du détail complet de l'audit : on le charge d'abord, puis on ouvre.
    ensureFullAudit(id).then(loadReport).then(() => { if (reportImpl) reportImpl.onClick(t); }).catch(() => {});
    return true;
  },
  close() { if (reportImpl) reportImpl.close(); },
};
document.addEventListener('click', event => { report.onClick(event.target); });
// Réglages (lot 6) : profil, marque, état des services. Écriture réservée à l'administrateur, clés jamais affichées ni réécrites.
const settings = createSettingsController({
  getUser: () => state.user,
  getSupabase: () => getAuthClient(),
  rerender: () => { if (state.user && state.view === 'settings') renderWorkspace(); },
  onSaved: brand => { state.brand = brand; paintBrand(brand); }, // marque mise à jour sans recomposer l'écran
});
const auth = createAuthService({ getClient: getAuthClient, redirectUrl: REDIRECT_URL });

/* ---------- Écrans de connexion ---------- */
function showAuth(mode, msg = '', kind = 'error') {
  root.innerHTML = authScreen(mode, msg, kind);
  setLayout('auth');
  window.scrollTo(0, 0);
  if (mode === 'signin') {
    // Page d'accueil publique : pas de focus automatique (le clavier iPhone masquerait la page) ;
    // un message (session terminée, accès refusé…) ramène directement à la carte de connexion.
    const card = msg && document.getElementById('connexion');
    if (card) card.scrollIntoView({ block: 'center' });
    return;
  }
  const first = root.querySelector('input');
  if (first) setTimeout(() => first.focus(), 60);
}

function setMsg(text, kind) {
  const el = document.getElementById('authMsg');
  if (!el) return;
  el.textContent = text || '';
  el.className = 'ds-msg' + (text ? (kind === 'ok' ? ' ds-msg--ok' : ' ds-msg--error') : '');
}

function busy(btn, on, label) {
  if (!btn) return;
  btn.disabled = on;
  if (on) { btn.dataset.l = btn.textContent; btn.textContent = label || 'Veuillez patienter…'; }
  else if (btn.dataset.l) btn.textContent = btn.dataset.l;
}

const val = id => (document.getElementById(id)?.value || '').trim();

/* Coquille affichée (accueil public, mobile, ordinateur). Clair ou sombre : réglage de l'appareil, géré par tokens.css
   et par les deux balises theme-color de la page. */
function setLayout(name) { document.documentElement.dataset.layout = name; }

/* ---------- Espace protégé ---------- */
function placeholder() {
  return emptyState({
    title: 'Section non branchée',
    text: "Cette section sera branchée aux prochains lots. Pour l'instant, utilisez l'interface actuelle.",
  });
}

function bodyFor(isWide) {
  if (state.view === 'settings') return settings.html();
  if (!LIVE_VIEWS.includes(state.view)) return placeholder();
  const d = state.data;
  if (d.status === 'idle' || d.status === 'loading') return spinnerCard('Chargement de vos données…');
  if (d.status === 'error') return errorCard({ title: 'Chargement impossible', text: d.error });
  if (state.view === 'client') {
    const c = d.clients.find(x => String(x.id) === String(state.clientId));
    if (c) return clientDetailView(c, d.audits, audits, follow.state(c.id));
    state.view = 'clients'; // client introuvable (supprimé ?) : retour à la liste
  }
  if (state.view === 'clients') return clientsView(d, state.ui);
  if (state.view === 'prospects') return search.html();
  if (state.view === 'audits') return auditsView(d, audits.filter(), audits.notice(), audits.snapshot());
  if (state.view === 'audit') {
    const a = d.audits.find(x => String(x.id) === String(state.auditId));
    if (a && !('scan' in a)) {
      // Ligne légère du démarrage allégé : le détail complet arrive par ensureFullAudit (openAudit).
      return fullAuditFailed.has(String(a.id))
        ? errorCard({ title: 'Dossier illisible', text: 'La connexion n’a pas permis de charger le détail de cet audit. Revenez à la liste des audits, puis rouvrez-le.' })
        : spinnerCard('Chargement du dossier…');
    }
    if (a) return auditDossierView(a, d.clients.find(x => String(x.id) === String(a.client_id)) || null, d, audits, follow.state(a.client_id));
    state.view = 'audits'; // dossier introuvable (supprimé ?) : retour à la liste
    return auditsView(d, audits.filter(), audits.notice(), audits.snapshot());
  }
  return isWide ? homeDesktop(d) : homeMobile(d);
}

function renderWorkspace() {
  if (!state.user) { showAuth('signin'); return; } // protection : jamais de contenu sans session valide
  const isWide = wide.matches;
  const body = bodyFor(isWide);
  const active = state.view === 'client' ? 'clients' : state.view === 'audit' ? 'audits' : state.view;
  const title = state.view === 'client' ? 'Fiche client' : state.view === 'audit' ? 'Dossier d’audit' : TITLES[state.view];
  const params = { title, active, body, brand: state.brand, counts: { audits: state.data.status === 'ready' ? pipeline(state.data.clients, state.data.audits).count.analyze : 0 } };
  root.innerHTML = isWide
    ? desktopShell({ ...params, account: { email: state.user.email || '' } })
    : mobileShell(params);
  setLayout(isWide ? 'desktop' : 'mobile');
  paintBrand(state.brand, root);
  if (state.view === 'prospects' && state.data.status === 'ready') search.mounted();
}

/* Démarrage allégé : la ligne complète d'un audit (scan + analyse de site) n'est chargée qu'à
   l'ouverture de son dossier ou de son rapport, une seule fois, puis gardée en mémoire. */
const fullAuditFailed = new Set();
async function ensureFullAudit(id) {
  const a = state.data.audits.find(x => String(x.id) === String(id));
  if (!a || 'scan' in a) return;
  try {
    const full = await loadAuditFull(await getAuthClient(), id);
    if (!state.user || !full) return;
    state.data = { ...state.data, audits: state.data.audits.map(x => String(x.id) === String(id) ? { ...x, ...full } : x) };
  } catch (e) {
    fullAuditFailed.add(String(id));
    if (state.view === 'audit' && String(state.auditId) === String(id)) renderWorkspace();
  }
}
function openAudit(id) {
  fullAuditFailed.delete(String(id));
  state.view = 'audit'; state.auditId = id; window.scrollTo(0, 0);
  renderWorkspace();
  ensureFullAudit(id).then(() => { if (state.view === 'audit' && String(state.auditId) === String(id)) renderWorkspace(); });
}

// Chargement des clients et des audits (lecture seule). Un résultat arrivé après une déconnexion est ignoré.
async function loadData() {
  const gen = ++state.gen;
  state.data = { status: 'loading', clients: [], audits: [], error: '' };
  renderWorkspace();
  try {
    const client = await getAuthClient();
    const loaded = await loadWorkspaceData(client);
    if (gen !== state.gen || !state.user) return;
    state.data = { status: 'ready', ...loaded, error: '' };
  } catch (err) {
    if (gen !== state.gen || !state.user) return;
    state.data = { status: 'error', clients: [], audits: [], error: dataErrorMessage(err) };
  }
  renderWorkspace();
  if (helpLink && state.data.status === 'ready') { const l = helpLink; helpLink = null; history.replaceState(null, '', location.pathname); arrive(l); }
}
window.addEventListener('hashchange', () => { const l = parseHelpLink(location.hash); if (l) { helpLink = l; if (state.user) loadData(); } });

// Marque enregistrée : chargée en arrière-plan ; l'écran reste utilisable avec la marque par défaut en attendant ou en cas d'échec.
async function loadBrandNow(user) {
  const client = await getAuthClient();
  if (state.user !== user) return; // déconnecté avant l'envoi : aucune requête
  const b = await loadBrand(client, user.id);
  if (state.user !== user) return; // déconnexion ou autre session entre-temps : résultat ignoré
  state.brand = b; paintBrand(b, root);
}

function enter(user) {
  state.user = user;
  state.view = 'home';
  state.clientId = null;
  state.ui = { q: '', tier: '', step: '', sort: 'urgence' };
  search.reset();
  report.close(); audits.reset(); settings.reset(); follow.reset();
  window.scrollTo(0, 0);
  loadData();
  loadBrandNow(user);
}

// Suppression d'un commerce : toujours confirmée, un seul à la fois.
async function removeClient(button) {
  const id = button.dataset.clientDelete, c = state.data.clients.find(x => String(x.id) === id);
  if (!c) return;
  const running = audits.snapshot();
  if (running && running.status === 'running' && String(running.clientId) === id) { window.alert('Une analyse est en cours pour ce commerce ou cette entreprise. Attendez sa fin avant de le supprimer.'); return; }
  const n = state.data.audits.filter(a => String(a.client_id) === id).length;
  if (!window.confirm(`Supprimer « ${c.name} » ? C’est définitif.${n ? (n > 1 ? `\n\nSes ${n} audits sont supprimés aussi.` : '\n\nSon audit est supprimé aussi.') : ''}`)) return;
  const user = state.user;
  busy(button, true, 'Suppression…');
  try {
    await deleteClient(await getAuthClient(), c.id);
    if (state.user !== user) return;
    state.data = { ...state.data, clients: state.data.clients.filter(x => String(x.id) !== id), audits: state.data.audits.filter(a => String(a.client_id) !== id) };
    state.view = 'clients'; state.clientId = null; renderWorkspace(); window.scrollTo(0, 0);
  } catch (err) {
    busy(button, false);
    window.alert('La fiche n’a pas été supprimée. Vérifiez votre connexion, puis réessayez.');
  }
}

function refreshClientResults() {
  const el = document.getElementById('clientsResults');
  if (el) el.innerHTML = clientsResultsHtml(state.data, state.ui);
  const input = document.querySelector('[data-client-filter]');
  if (input && input.value !== state.ui.q) input.value = state.ui.q;
}

async function logout() {
  state.user = null;
  state.gen++; // annule un chargement en cours
  search.reset(); // vide les résultats, la clé et les recherches en cours
  report.close(); audits.reset(); settings.reset();
  state.data = { status: 'idle', clients: [], audits: [], error: '' };
  state.brand = defaultBrand(); paintBrand(state.brand, root); // la marque d'un compte ne reste pas affichée après déconnexion
  await auth.signOut();
  showAuth('signin');
}

/* ---------- Formulaires ---------- */
async function onSignin(e) {
  e.preventDefault();
  const btn = e.target.querySelector('[type="submit"]');
  busy(btn, true, 'Connexion…'); setMsg('');
  const r = await auth.signIn(val('siEmail'), document.getElementById('siPwd').value);
  busy(btn, false);
  if (!r.ok) { setMsg(r.message); return; }
  enter(r.user);
}

async function onForgot(e) {
  e.preventDefault();
  const btn = e.target.querySelector('[type="submit"]');
  busy(btn, true, 'Envoi…'); setMsg('');
  const r = await auth.sendReset(val('foEmail'));
  busy(btn, false);
  setMsg(r.message, r.ok ? 'ok' : 'error');
}

async function onReset(e) {
  e.preventDefault();
  const btn = e.target.querySelector('[type="submit"]');
  busy(btn, true, 'Enregistrement…'); setMsg('');
  const r = await auth.setNewPassword(document.getElementById('rPwd').value, document.getElementById('rPwd2').value);
  busy(btn, false);
  if (!r.ok) {
    if (r.message === NOT_ALLOWED) { showAuth('signin', r.message); return; }
    setMsg(r.message); return;
  }
  if (r.user) { enter(r.user); return; }
  showAuth('signin', r.message, 'ok');
}

/* ---------- Événements (délégation sur la racine) ---------- */
root.addEventListener('click', event => {
  const t = event.target;
  if (landingClick(t, root)) return; // page d'accueil publique : défilement et menu
  const go = t.closest('[data-go]');
  if (go) { showAuth(go.dataset.go); return; }
  const sp = t.closest('[data-showpwd]');
  if (sp) {
    const input = document.getElementById(sp.dataset.showpwd);
    if (input) {
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      sp.textContent = show ? 'Masquer' : 'Afficher';
      sp.setAttribute('aria-label', show ? 'Masquer le mot de passe' : 'Afficher le mot de passe');
    }
    return;
  }
  if (t.closest('[data-retry]')) { boot(); return; }
  if (t.closest('[data-logout]')) { logout(); return; }
  if (!state.user) return;
  if (audits.onClick(t)) return;
  if (search.onClick(t)) return;
  if (settings.onClick(t)) return;
  if (follow.onClick(t)) return;
  const del = t.closest('[data-client-delete]');
  if (del) { removeClient(del); return; }
  const gs = t.closest('[data-goto-step], [data-goto-tier]');
  if (gs) { state.ui = { ...state.ui, q: '', step: gs.dataset.gotoStep || '', tier: gs.dataset.gotoTier || '' }; state.view = 'clients'; renderWorkspace(); window.scrollTo(0, 0); return; }
  const cs = t.closest('[data-client-step]');
  if (cs) { const k = cs.dataset.clientStep; state.ui.step = state.ui.step === k ? '' : k; refreshClientResults(); return; }
  if (t.closest('[data-client-clear]')) { state.ui = { ...state.ui, q: '', tier: '', step: '' }; refreshClientResults(); return; }
  const oa = t.closest('[data-open-audit]');
  if (oa) { openAudit(oa.dataset.openAudit); return; }
  const open = t.closest('[data-open-client]');
  if (open) { state.view = 'client'; state.clientId = open.dataset.openClient; renderWorkspace(); window.scrollTo(0, 0); return; }
  if (t.closest('[data-reload]')) { loadData(); return; }
  const tier = t.closest('[data-client-tier]');
  if (tier) { const k = tier.dataset.clientTier; state.ui.tier = state.ui.tier === k ? '' : k; refreshClientResults(); return; }
  const chip = t.closest('[data-client-chip]');
  if (chip) { state.ui.q = chip.dataset.clientChip; refreshClientResults(); return; }
  const nav = t.closest('[data-nav]');
  if (nav) { state.view = nav.dataset.nav; if (state.view === 'settings') settings.open(); renderWorkspace(); window.scrollTo(0, 0); }
});

// Recherche et tri des clients : seuls les résultats sont recomposés, le champ garde le focus
root.addEventListener('input', event => {
  if (!state.user) return;
  if (event.target.matches('[data-client-filter]')) { state.ui.q = event.target.value; refreshClientResults(); return; }
  if (audits.onInput(event.target)) return;
  if (settings.onInput(event.target)) return;
  search.onInput(event.target);
});
root.addEventListener('change', event => {
  if (state.user && settings.onChange(event.target)) return;
  if (state.user && event.target.matches('[data-client-sort]')) { state.ui.sort = event.target.value; refreshClientResults(); }
});

root.addEventListener('submit', event => {
  const id = event.target.id;
  if (state.user && search.onSubmit(event.target)) { event.preventDefault(); return; }
  if (state.user && settings.onSubmit(event.target)) { event.preventDefault(); return; }
  if (id === 'fSignin') onSignin(event);
  else if (id === 'fForgot') onForgot(event);
  else if (id === 'fReset') onReset(event);
});

// Changement de largeur : on recompose la coquille, sans toucher aux formulaires en cours de saisie
wide.addEventListener('change', () => { if (state.user) renderWorkspace(); });

/* ---------- Démarrage ---------- */
async function boot() {
  applyTheme();
  // Visiteur : la page publique est déjà écrite dans index.html, on la garde pendant la vérification
  if (!root.querySelector('.ds-landing')) root.innerHTML = authLoading();
  setLayout('auth');
  try {
    await getAuthClient();
    const link = parseAuthLink(location.hash, location.search);
    await auth.watch(
      () => { if (!state.recoveryShown) { state.recoveryShown = true; showAuth('reset'); } },
      () => { if (state.user) { state.user = null; showAuth('signin', 'Votre session s’est terminée. Reconnectez-vous.'); } },
    );
    const session = await auth.peekSession();
    if (link.dirty && link.type !== 'recovery') history.replaceState(null, '', location.pathname);
    if (link.error) { showAuth('expired'); return; }
    if (link.type === 'recovery') { state.recoveryShown = true; showAuth('reset'); return; }
    if (session && session.user) {
      const r = await auth.acceptUser(session.user);
      if (r.ok) { enter(r.user); return; }
      showAuth('signin', r.message);
      return;
    }
    showAuth('signin');
  } catch (err) {
    root.innerHTML = authError('Connexion impossible. Vérifiez votre réseau internet.');
  }
}

boot();
