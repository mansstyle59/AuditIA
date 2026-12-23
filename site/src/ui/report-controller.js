// AuditIA — contrôleur du rapport PDF (lot 5) : aperçu, téléchargement, partage, ouverture pour impression.
// Ne crée AUCUN audit et n'écrit AUCUNE donnée : il lit le dossier existant, construit le modèle et génère le PDF dans le navigateur.
// L'aperçu et le PDF viennent du même modèle (src/report/report-model.js).
import { buildReport } from '../report/report-model.js';
import { buildReportPdf } from '../report/report-pdf.js';
import { reportPreviewHtml } from '../report/report-view.js';
import { simplePdf, simpleSvgPages, documentLogo } from '../report/simple-render.js';
import { slugify } from '../report/report-model.js';
import { escHtml } from '../core/utils.js';

const LOCAL_JSPDF = new URL('../../vendor/jspdf.umd.min.js', import.meta.url).href;
const CDN_JSPDF = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src; s.async = true;
    s.onload = () => resolve(); s.onerror = () => { s.remove(); reject(new Error('chargement impossible')); };
    document.head.appendChild(s);
  });
}
let jsPdfPromise = null;
/* jsPDF est embarqué dans le site (vendor/) ; le CDN n'est qu'un secours. Chargé seulement à la première génération. */
export function ensureJsPdf() {
  const get = () => (window.jspdf && window.jspdf.jsPDF) || null;
  if (get()) return Promise.resolve(get());
  if (!jsPdfPromise) {
    jsPdfPromise = loadScript(LOCAL_JSPDF).catch(() => loadScript(CDN_JSPDF)).then(() => {
      if (!get()) throw new Error('bibliothèque PDF introuvable');
      return get();
    }).catch(e => { jsPdfPromise = null; throw e; });
  }
  return jsPdfPromise;
}

const fmtSize = n => (n >= 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' Mo' : Math.max(1, Math.round(n / 1024)) + ' Ko');

// Les trois documents : l'express s'offre au premier contact, le complet se remet au client, le technique sert de référence.
const KINDS = [['express', 'Express', 'Gratuit, 1 page'], ['complet', 'Complet', 'Payant, 4 pages'], ['technique', 'Technique', 'Toutes les mesures']];

/* ctx : getData(), runningId() */
export function createReportController(ctx) {
  const s = { open: false, auditId: null, model: null, busy: false, error: '', result: null, from: null, notice: '', kind: 'complet', pages: null, logo: null, zoom: false };
  let el = null;

  const revoke = () => { if (s.result && s.result.url) { try { URL.revokeObjectURL(s.result.url); } catch (e) { /* ignoré */ } } s.result = null; };
  const model = auditId => {
    const d = ctx.getData();
    const audit = d.audits.find(a => String(a.id) === String(auditId));
    const client = audit ? d.clients.find(c => String(c.id) === String(audit.client_id)) || null : null;
    if (audit && String(ctx.runningId && ctx.runningId()) === String(audit.id)) return { ok: false, reason: 'Une analyse est en cours sur ce dossier : le rapport sera disponible à sa fin.' };
    const r = buildReport(audit, client, d.audits, new Date());
    if (r && r.ok) r.brand = ctx.getBrand ? ctx.getBrand() : null; // marque enregistrée (nom, couleurs, logo, signature) ; null = marque par défaut
    return r;
  };

  const fileName = m => (s.kind === 'technique' ? m.meta.fileName : `audit-${s.kind}-${slugify(m.meta.business)}.pdf`);
  function actionsHtml() {
    const r = s.result;
    const canShare = r && r.file && typeof navigator !== 'undefined' && navigator.canShare && (() => { try { return navigator.canShare({ files: [r.file] }); } catch (e) { return false; } })();
    return `<button type="button" class="ds-btn ds-btn--primary" data-report-download ${s.busy ? 'disabled' : ''}>${s.busy ? 'Préparation…' : 'Télécharger le PDF'}</button>
      ${canShare ? '<button type="button" class="ds-btn" data-report-share>Partager</button>' : ''}
      ${r ? `<a class="ds-btn" href="${escHtml(r.url)}" target="_blank" rel="noopener" data-report-open>Ouvrir</a>` : ''}`;
  }
  const tabsHtml = () => `<div class="rp-kinds" role="tablist" aria-label="Type de document">${KINDS.map(([id, l, t]) => `<button type="button" role="tab" class="rp-kind${s.kind === id ? ' is-on' : ''}" aria-selected="${s.kind === id}" data-report-kind="${id}"><b>${l}</b><small>${t}</small></button>`).join('')}</div>`;
  function bodyHtml() {
    const m = s.model;
    if (!m || !m.ok) return `<p class="ds-msg ds-msg--warn" role="alert">${escHtml((m && m.reason) || 'Rapport indisponible.')}</p>`;
    const status = s.error ? `<p class="ds-msg ds-msg--error" role="alert">${escHtml(s.error)}</p>`
      : s.notice ? `<p class="ds-msg ds-msg--ok" role="status" data-report-ready>${escHtml(s.notice)}</p>` : '';
    const doc = s.kind === 'technique' ? reportPreviewHtml(m)
      : s.pages ? `<div class="rp-zoom"><button type="button" class="ds-btn" data-report-zoom aria-pressed="${s.zoom}">${s.zoom ? 'Page entière' : 'Agrandir pour lire'}</button></div><div class="rp-pages${s.zoom ? ' is-zoom' : ''}">${s.pages.join('')}</div>`
        : '<div class="ds-card ds-empty"><span class="ds-spinner" aria-hidden="true"></span><p class="ds-empty__text" role="status">Préparation du document…</p></div>';
    return `${status}${tabsHtml()}${doc}`;
  }
  function render() {
    if (!el) return;
    const m = s.model;
    const title = m && m.ok ? m.meta.business : 'Rapport d’audit';
    el.innerHTML = `<div class="rp-bar"><button type="button" class="ds-btn" data-report-close>← Fermer</button><div class="rp-bar__title" id="rpTitle">Rapport · ${escHtml(title)}</div>
      <div class="rp-bar__act">${m && m.ok ? actionsHtml() : ''}</div></div>
      <div class="rp-scroll" id="rpScroll">${bodyHtml()}</div>`;
  }
  /* Recompose la fenêtre en gardant la position de lecture et le bouton actif. */
  function refreshState(keep = true) {
    if (!el) return;
    const sc = el.querySelector('#rpScroll'), top = sc ? sc.scrollTop : 0;
    const had = ['data-report-download', 'data-report-share', 'data-report-zoom', 'data-report-kind'].find(a => document.activeElement && document.activeElement.hasAttribute && document.activeElement.hasAttribute(a));
    render();
    const n = el.querySelector('#rpScroll'); if (n && keep) n.scrollTop = top;
    if (had) { const f = el.querySelector(had === 'data-report-kind' ? `[data-report-kind="${s.kind}"]` : `[${had}]:not([disabled])`) || el.querySelector('[data-report-close]'); if (f) f.focus({ preventScroll: true }); }
  }
  /* Aperçu : les pages exactes du PDF, dessinées avec le même moteur. */
  async function preview() {
    if (!s.model || !s.model.ok || s.kind === 'technique') return;
    const kind = s.kind, id = s.auditId; s.pages = null; refreshState(false);
    try {
      const JsPDF = await ensureJsPdf(); if (!s.logo) s.logo = { v: await documentLogo(s.model.brand) };
      if (!s.open || s.kind !== kind || s.auditId !== id) return;
      s.pages = simpleSvgPages(JsPDF, kind, s.model, s.logo.v);
    } catch (e) { if (!s.open || s.kind !== kind || s.auditId !== id) return; s.error = 'L’aperçu n’a pas pu être préparé. Vérifiez votre connexion, puis réessayez.'; }
    refreshState(false);
  }

  function trap(e) {
    if (e.key === 'Escape') { close(); return; }
    if (e.key !== 'Tab' || !el) return;
    const f = [...el.querySelectorAll('button:not([disabled]), a[href], summary')].filter(n => n.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  function open(auditId, kind = 'complet') {
    if (s.open) close();
    s.open = true; s.kind = KINDS.some(k => k[0] === kind) ? kind : 'complet'; s.auditId = auditId; s.error = ''; s.notice = ''; s.busy = false; s.pages = null; s.logo = null; s.zoom = false; revoke();
    s.model = model(auditId);
    s.from = document.activeElement;
    el = document.createElement('div');
    el.id = 'reportOverlay'; el.className = 'rp-overlay'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'rpTitle');
    document.body.appendChild(el);
    document.documentElement.classList.add('rp-lock');
    document.addEventListener('keydown', trap);
    render();
    const c = el.querySelector('[data-report-close]'); if (c) c.focus();
    preview();
  }
  function close() {
    if (!s.open) return;
    s.open = false; revoke();
    document.removeEventListener('keydown', trap);
    if (el) { el.remove(); el = null; }
    document.documentElement.classList.remove('rp-lock');
    if (s.from && typeof s.from.focus === 'function' && document.contains(s.from)) s.from.focus();
    s.from = null; s.model = null; s.busy = false; s.error = ''; s.notice = ''; s.pages = null;
  }

  /* Génère le PDF depuis le dossier (relu à cet instant) et lance le téléchargement. */
  async function generate({ autoDownload = true } = {}) {
    if (s.busy) return null;
    const m = model(s.auditId);
    if (!s.model || !s.model.ok) s.model = m;
    if (!m.ok) { s.error = m.reason; refreshState(); return null; }
    s.busy = true; s.error = ''; s.notice = ''; const kind = s.kind, id = s.auditId; refreshState();
    try {
      const JsPDF = await ensureJsPdf();
      if (kind !== 'technique' && !s.logo) s.logo = { v: await documentLogo(m.brand) };
      if (!s.open || s.kind !== kind || s.auditId !== id) return null;
      const pdf = kind === 'technique' ? buildReportPdf(JsPDF, m) : simplePdf(JsPDF, kind, m, s.logo.v);
      const blob = pdf.output('blob');
      revoke();
      let file = null; try { file = new File([blob], fileName(m), { type: 'application/pdf' }); } catch (e) { file = null; }
      s.result = { url: URL.createObjectURL(blob), fileName: fileName(m), size: blob.size, pages: pdf.internal.getNumberOfPages(), file };
      const n = s.result.pages; s.busy = false; s.notice = `PDF prêt : ${s.result.fileName}, ${n} page${n > 1 ? 's' : ''}, ${fmtSize(s.result.size)}.`; refreshState();
      if (autoDownload) download();
      return s.result;
    } catch (e) {
      s.busy = false; s.error = 'Le PDF n’a pas pu être généré (' + ((e && e.message) || 'erreur inconnue') + '). Vos données n’ont pas été modifiées ; réessayez.'; refreshState();
      return null;
    }
  }
  function download() {
    if (!s.result) return;
    const a = document.createElement('a');
    a.href = s.result.url; a.download = s.result.fileName; a.rel = 'noopener'; a.style.display = 'none';
    document.body.appendChild(a); a.click(); a.remove();
  }
  async function share() {
    const r = s.result; if (!r || !r.file) return;
    try { await navigator.share({ files: [r.file], title: r.fileName }); } catch (e) { /* annulation par l'utilisateur : rien à signaler */ }
  }

  return {
    state: s, open, close, generate, isOpen: () => s.open,
    /* Clic : renvoie true si le clic a été traité. */
    onClick(t) {
      const pv = t.closest('[data-report-preview]'); if (pv) { open(pv.dataset.reportPreview, pv.dataset.kind); return true; }
      const pd = t.closest('[data-report-pdf]'); if (pd) { open(pd.dataset.reportPdf, pd.dataset.kind); return true; }
      if (!s.open) return false;
      if (t.closest('[data-report-close]')) { close(); return true; }
      if (t.closest('[data-report-download]')) { if (s.result && !s.busy) download(); else generate(); return true; }
      if (t.closest('[data-report-share]')) { share(); return true; }
const kd = t.closest('[data-report-kind]');
      if (kd) { if (kd.dataset.reportKind !== s.kind) { s.kind = kd.dataset.reportKind; s.notice = ''; s.error = ''; s.busy = false; revoke(); refreshState(false); preview(); } return true; }
      if (t.closest('[data-report-zoom]')) { s.zoom = !s.zoom; refreshState(); return true; }
      return !!t.closest('#reportOverlay');   // les autres clics dans l'aperçu (détails, liens) restent dans l'aperçu
    },
  };
}
