// AuditIA — contrôleur des audits complets (nouvelle interface, lot 4).
// Fait le lien entre l'écran et le moteur d'analyse (src/audit/engine.js, repris de l'ancienne interface).
// L'état de l'analyse vit dans le moteur : on peut quitter l'écran d'audit et y revenir, l'analyse continue.
// Écritures (les mêmes que l'ancienne interface, rien d'autre) : insertion d'un dossier `audits` si le client n'en a
// pas de non analysé ; puis, par le moteur, mise à jour de `clients.details` et de `audits`.
import { createAuditEngine } from '../audit/engine.js';
import { insertAudit, dataErrorMessage } from '../data/queries.js';
import { reusableAudit, newAuditRow, applyAuditResult, auditAnalysis, AUDIT_TITLE } from '../data/audits.js';
import { clientCategory } from '../data/portfolio.js';
import { openPresentation } from './views/brief.js';
import { liveHtml, bannerHtml } from './views/audit-live.js';
import { auditsResultsHtml } from './views/audits.js';
import { escHtml } from '../core/utils.js';

/* ctx : getUser(), getData(), setData(data), getSupabase(), rerender(), reload(), open(auditId)
         → rerender = recomposition complète de l'écran courant ; reload = rechargement silencieux des données. */
export function createAuditController(ctx) {
  const s = { notice: null, launching: false, tick: null, filter: { q: '', state: '' }, tab: 'brief', tabFor: null };
  let gen = 0, sb = null;   // client Supabase résolu au lancement (le moteur le lit de façon synchrone)

  const engine = createAuditEngine({
    getSupabase: () => sb,
    // Le proxy serveur vérifie la session : aucune clé n'est lue ni transmise ici.
    getClient: async () => sb || ctx.getSupabase(),
  });

  /* Rafraîchissement partiel : on ne remplace que la zone de progression et les bandeaux, pour garder
     le défilement et le focus de l'utilisateur pendant l'analyse. */
  function refreshLive() {
    const snap = engine.state();
    const live = document.getElementById('auditLive');
    if (live) live.innerHTML = liveHtml(snap, ctx.getData().clients);
    document.querySelectorAll('[data-audit-banner]').forEach(el => { el.innerHTML = snap && el.dataset.except === String(snap.auditId) ? '' : bannerHtml(snap); });
  }
  const startTicker = () => { if (!s.tick) s.tick = setInterval(refreshLive, 1000); };   // seule l'horloge « temps écoulé » change
  const stopTicker = () => { if (s.tick) { clearInterval(s.tick); s.tick = null; } };

  let lastStatus = null;
  engine.subscribe(snap => {
    const status = snap ? snap.status : null;
    if (status === 'running') startTicker(); else stopTicker();
    if (status !== lastStatus) {
      lastStatus = status;
      if (status === 'done') {
        // Enregistrement confirmé : on applique le résultat tout de suite, puis on recharge sans bloquer l'écran.
        const r = snap.result;
        ctx.setData(applyAuditResult(ctx.getData(), { auditId: snap.auditId, clientId: snap.clientId, payload: r.payload, newDetails: r.newDetails }));
        ctx.reload().then(() => ctx.rerender()).catch(() => {});
        ctx.rerender();
        return;
      }
      ctx.rerender();   // démarrage ou interruption : on recompose l'écran (progression, erreur)
      return;
    }
    refreshLive();
  });

  /* Lance l'analyse d'un dossier existant. */
  async function run(auditId) {
    const data = ctx.getData();
    const audit = data.audits.find(a => String(a.id) === String(auditId));
    if (!audit) { s.notice = { kind: 'error', text: 'Dossier d’audit introuvable.' }; ctx.rerender(); return false; }
    if (engine.isRunning()) {
      s.notice = { kind: 'warn', text: 'Une analyse est déjà en cours. Attendez sa fin avant d’en lancer une autre.' };
      ctx.rerender(); return false;
    }
    s.notice = null;
    try { sb = await ctx.getSupabase(); } catch (e) { s.notice = { kind: 'error', text: 'Connexion impossible : ' + dataErrorMessage(e) }; ctx.rerender(); return false; }
    const client = data.clients.find(c => String(c.id) === String(audit.client_id)) || null;
    ctx.open(audit.id);
    engine.start({ audit, client });   // non attendu : l'analyse continue même si l'utilisateur change d'écran
    return true;
  }

  /* Lancer un audit pour un client : reprend le dossier non analysé, sinon en crée un (comme startAuditFor). */
  async function launchForClient(clientId) {
    if (s.launching) return;
    if (engine.isRunning()) { s.notice = { kind: 'warn', text: 'Une analyse est déjà en cours. Attendez sa fin avant d’en lancer une autre.' }; ctx.rerender(); return; }
    s.launching = true; s.notice = null; ctx.rerender();
    try {
      let target = reusableAudit(ctx.getData().audits, clientId);
      if (!target) {
        target = await insertAudit(await ctx.getSupabase(), newAuditRow(ctx.getUser().id, clientId, AUDIT_TITLE));
        const d = ctx.getData();
        ctx.setData({ ...d, audits: [target, ...d.audits] });
        ctx.reload().catch(() => {});
      }
      s.launching = false;
      await run(target.id);
    } catch (e) {
      s.launching = false;
      s.notice = { kind: 'error', text: 'Création du dossier impossible : ' + dataErrorMessage(e) };
      ctx.rerender();
    }
  }

  /* Confirmation avant tout lancement : un audit crée un dossier (ou reprend celui non analysé) et
     interroge les sources publiques. Avant, un seul clic suffisait — le test du 23/12/2026 a créé un
     audit sans le vouloir. Fenêtre maison ; Échap ou clic à l'extérieur = annuler, rien n'est écrit. */
  function confirmLaunch(clientId) {
    if (engine.isRunning() || s.launching) { launchForClient(clientId); return; }
    if (document.querySelector('.ds-confirm-overlay')) return;
    const data = ctx.getData();
    const client = data.clients.find(c => String(c.id) === String(clientId)) || null;
    const name = (client && client.name) || 'ce commerce ou cette entreprise';
    const reuse = reusableAudit(data.audits, clientId);
    const el = document.createElement('div');
    el.className = 'ds-confirm-overlay';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'dsConfirmTitle');
    el.innerHTML = `<div class="ds-confirm ds-card">
      <h3 class="ds-card__title" id="dsConfirmTitle">${reuse ? 'Reprendre l’analyse ?' : 'Lancer un nouvel audit ?'}</h3>
      <p class="ds-confirm__text">${reuse ? 'Un dossier non analysé existe déjà pour' : 'Un audit va être créé pour'} <b>${escHtml(name)}</b>. L’analyse interroge Google, son site web et les sources publiques ; le résultat est enregistré dans le dossier.</p>
      <div class="ds-d-actions"><button type="button" class="ds-btn ds-btn--primary" data-confirm-yes>${reuse ? 'Reprendre l’analyse' : 'Lancer l’audit'}</button><button type="button" class="ds-btn" data-confirm-no>Annuler</button></div>
    </div>`;
    document.body.appendChild(el);
    const from = document.activeElement;
    const close = val => { document.removeEventListener('keydown', onKey); el.remove(); if (from && typeof from.focus === 'function' && document.contains(from)) from.focus(); if (val) launchForClient(clientId); };
    const onKey = e => { if (e.key === 'Escape') close(false); };
    document.addEventListener('keydown', onKey);
    el.addEventListener('click', e => { if (e.target === el) close(false); });
    el.querySelector('[data-confirm-yes]').addEventListener('click', () => close(true));
    el.querySelector('[data-confirm-no]').addEventListener('click', () => close(false));
    el.querySelector('[data-confirm-yes]').focus();
  }

  // Message client : rien n'est envoyé par AuditIA ; on copie, ou on ouvre le partage du téléphone.
  async function sendBrief(share) {
    const box = document.getElementById('briefMsg'), out = document.getElementById('briefMsgState');
    if (!box) return;
    const say = x => { if (out) out.textContent = x; };
    try {
      if (share && navigator.share) { await navigator.share({ text: box.value }); say('Partage ouvert.'); return; }
      await navigator.clipboard.writeText(box.value); say('Message copié : collez-le dans WhatsApp, un SMS ou un e-mail.');
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      box.focus(); box.select(); say('Copie automatique impossible : le texte est sélectionné, copiez-le.');
    }
  }

  return {
    engine, state: s,
    runningId: () => engine.runningAuditId(),
    snapshot: () => engine.state(),
    last: id => engine.last(id),
    run, launchForClient, confirmLaunch, refreshLive,
    notice: () => s.notice, clearNotice: () => { s.notice = null; },
    reset() { gen++; stopTicker(); engine.dismiss(); s.notice = null; s.launching = false; s.filter = { q: '', state: '' }; },
    /* Saisie dans la recherche des audits : seule la liste est recomposée (le champ garde le focus). */
    onInput(el) {
      if (!el.matches('[data-audit-filter]')) return false;
      s.filter.q = el.value;
      const box = document.getElementById('auditsResults');
      if (box) box.innerHTML = auditsResultsHtml(ctx.getData(), s.filter, engine.runningAuditId());
      return true;
    },
    filter: () => s.filter,
    // Onglet du dossier : chaque dossier s'ouvre sur le résumé client
    dossierTab(id) { if (String(s.tabFor) !== String(id)) { s.tabFor = id; s.tab = 'brief'; } return s.tab; },
    /* Clic : renvoie true si le clic a été traité. */
    onClick(t) {
      const l = t.closest('[data-audit-launch]');
      if (l) { confirmLaunch(l.dataset.auditLaunch); return true; }
      const r = t.closest('[data-audit-run]');
      if (r) { run(r.dataset.auditRun); return true; }
      if (t.closest('[data-audit-ack]')) { engine.dismiss(); ctx.rerender(); return true; }
      if (t.closest('[data-audit-dismiss]')) { s.notice = null; ctx.rerender(); return true; }
      const dt = t.closest('[data-dossier-tab]');
      if (dt) { s.tab = dt.dataset.dossierTab; ctx.rerender(); return true; }
      const pr = t.closest('[data-brief-present]');
      if (pr) {
        const data = ctx.getData(), a = data.audits.find(x => String(x.id) === String(pr.dataset.briefPresent));
        const c = a && data.clients.find(x => String(x.id) === String(a.client_id)) || null;
        const an = a && auditAnalysis(a, c);
        if (an && an.done) openPresentation(an.brief, c ? clientCategory(c) : '');
        return true;
      }
      if (t.closest('[data-brief-copy]') || t.closest('[data-brief-share]')) { sendBrief(!!t.closest('[data-brief-share]')); return true; }
      const st = t.closest('[data-audit-state]');
      if (st) { s.filter.state = s.filter.state === st.dataset.auditState ? '' : st.dataset.auditState; ctx.rerender(); return true; }
      return false;
    },
  };
}
