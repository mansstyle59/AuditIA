// AuditIA — résumé client (à dire ou à montrer) et mode présentation plein écran. Affichage seulement :
// tout vient de src/audit/client-brief.js, sans aucun chiffre ajouté ici.
import { icon, btn, card } from '../components/ui.js';
import { storefrontSvg } from '../illustrations.js';
import { tradeId } from '../components/trades.js';
import { offerCards } from '../../settings/offer.js';
import { gainText } from '../../audit/simple-audit.js';
import { escHtml as e } from '../../core/utils.js';

const TONE = { good: ['green', 'Bien'], warn: ['yellow', 'À améliorer'], bad: ['red', 'À corriger'], none: ['grey', 'Pas mesuré'] };

// Une ligne = la question, le chiffre, une phrase. Le détail se déplie si le client veut en savoir plus.
const head = x => `<span class="ds-tile ds-tile--${TONE[x.tone][0]}">${icon(x.icon)}</span><span class="ds-q__txt"><b class="ds-q__q">${e(x.q)}</b><span>${e(x.line)}</span></span><span class="ds-q__side"><b>${e(x.short)}</b><span class="ds-q__tag">${TONE[x.tone][1]}</span></span>`;
const questionRow = x => `<li class="ds-q ds-q--${x.tone}"><details><summary>${head(x)}</summary><div class="ds-q__more"><p>${e(x.text)}</p>${x.proof ? `<small>${e(x.proof)}</small>` : ''}</div></details></li>`;
const questionLine = x => `<li class="ds-q ds-q--${x.tone}"><div class="ds-q__row">${head(x)}</div></li>`;

const priorityRow = (p, i) => `<li class="ds-prio"><span class="ds-prio__n">${i + 1}</span><div><h3>${e(p.title)}</h3><p>${e(p.why)}</p><p class="ds-prio__fix">${icon('check')}<span>${e(p.fix)}${p.time ? ` <em>${e(p.time)}</em>` : ''}</span></p></div></li>`;

function neighboursChart(n) {
  const max = Math.max(1, ...n.rows.filter(r => !r.gap).map(r => r.reviews));
  return `<ul class="ds-nb">${n.rows.map(r => r.gap
    ? '<li class="ds-nb__gap" aria-hidden="true">⋯</li>'
    : `<li${r.isSelf ? ' class="is-self"' : ''}><span class="ds-nb__name">${r.rank ? `<span class="ds-nb__rank">N°${r.rank}</span> ` : ''}${e(r.isSelf ? 'Vous' : r.name)}</span><span class="ds-nb__bar"><i style="width:${Math.max(2, r.reviews / max * 100).toFixed(1)}%"></i></span><b>${r.reviews}</b></li>`).join('')}</ul>`;
}
const neighboursHead = n => n.rank ? `<p class="ds-nb__head">Vous êtes <b>N° ${n.rank}</b> sur ${n.total} commerces et entreprises comparés.</p>` : '';
const neighboursPitch = n => n.inTop10
  ? '<p class="ds-nb__pitch">Vous êtes dans les 10 premiers : l’objectif, y rester et continuer de grimper.</p>'
  : n.gapToTop10 > 0 ? `<p class="ds-nb__pitch">Il vous manque ${n.gapToTop10} avis pour entrer dans les 10 premiers (le N° 10 en a ${n.reviewsAtRank10}).</p>` : '';
const neighboursNote = n => `${n.avgReviews != null ? `${n.avgReviews} avis Google en moyenne chez les ${n.count} autres commerces et entreprises comparés. ` : ''}Classement par nombre d’avis Google, pas le classement Google Maps.`;

// **gras** du modèle commun → balise, après échappement
const md = t => e(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
const noteTone = n => (n >= 75 ? 'good' : n >= 50 ? 'warn' : 'danger');
const noteRow = n => `<li><div class="ds-note-row"><span>${e(n.label)}</span><b>${n.score}</b></div><span class="ds-bar__track"><span class="ds-bar__fill ds-bar__fill--${noteTone(n.score)}" style="--pct:${n.score}%"></span></span><p>${md(n.text)}</p></li>`;
const actionRow = (a, i) => `<li class="ds-prio"><span class="ds-prio__n">${i + 1}</span><div><h3>${e(a.title)}</h3><p><b>Aujourd’hui :</b> ${e(a.today)}</p><p class="ds-prio__fix">${icon('check')}<span>${e(a.todo.charAt(0).toUpperCase() + a.todo.slice(1))}${gainText(a.gain) ? ` <em>${e(gainText(a.gain))}</em>` : ''}</span></p></div></li>`;

export function briefView(b, auditId, s = null) {
  const prios = s && s.actions.length ? `<ol class="ds-prios">${s.actions.map(actionRow).join('')}</ol><p class="ds-row__meta">Les montées de note sont des estimations, pas une promesse.</p>` : '<p>Rien d’urgent : les points mesurés sont corrects.</p>';
  const notes = s && s.notes.length ? card({ title: 'Vos notes sur 100', body: `<ul class="ds-notes">${s.notes.map(noteRow).join('')}</ul><p class="ds-row__meta">${md(s.unmeasured)}</p>` }) : '';
  return `<section class="ds-card ds-brief__top"><div><h2>${e(s && s.problem !== 'ok' ? 'Le vrai problème : ' + s.problemTitle : b.headline)}</h2><p>${e(s ? s.lead : 'L’essentiel en une minute, avec les mots de votre client.')}</p></div><div class="ds-brief__act">${btn({ label: 'Présenter au client', variant: 'primary', ico: 'play', attrs: `data-brief-present="${e(auditId)}"` })}${btn({ label: 'Audit express', ico: 'file', attrs: `data-report-pdf="${e(auditId)}" data-kind="express"` })}${btn({ label: 'Audit complet', ico: 'file', attrs: `data-report-pdf="${e(auditId)}" data-kind="complet"` })}</div></section>
  <div class="ds-detail"><div class="ds-d-stack">
    ${notes}${card({ title: 'Ce que voit un client', body: `<ul class="ds-qs">${b.questions.map(questionRow).join('')}</ul><p class="ds-row__meta">Touchez une ligne pour voir le détail.</p>` })}
    ${card({ title: 'À faire en premier', body: prios })}
  </div><div class="ds-d-stack">
    ${b.neighbours ? card({ title: 'Vous et vos voisins', body: neighboursHead(b.neighbours) + neighboursChart(b.neighbours) + neighboursPitch(b.neighbours) + `<p class="ds-row__meta">${e(neighboursNote(b.neighbours))}</p>` }) : ''}
    ${card({ title: 'Message prêt à envoyer', body: `<label class="ds-field"><span class="ds-sr-only">Message, modifiable avant l’envoi</span><textarea class="ds-input ds-brief__msg" id="briefMsg" rows="9">${e(b.message)}</textarea></label><div class="ds-d-actions">${btn({ label: 'Copier', ico: 'copy', attrs: 'data-brief-copy' })}${btn({ label: 'Partager', ico: 'share', attrs: 'data-brief-share' })}</div><p class="ds-row__meta" id="briefMsgState" role="status">Relisez et modifiez avant d’envoyer.</p>` })}
    ${card({ title: 'S’il vous demande…', body: `<div class="ds-recos">${b.answers.map(([q, a]) => `<details class="ds-reco"><summary><span>${e(q)}</span></summary><div class="ds-reco__body"><p>${e(a)}</p></div></details>`).join('')}</div>` })}
  </div></div>`;
}

/* ---------- Mode présentation : des écrans à faire glisser, pensés pour être montrés sur le téléphone ---------- */
function slides(b, category) {
  const out = [];
  out.push(`<div class="ds-pres__shop">${storefrontSvg(tradeId(b.name, category), b.score, { pin: true })}</div><h2>${e(b.name)}</h2><p class="ds-pres__big">${e(b.headline)}</p><p>${b.score != null ? `Score de visibilité : ${Math.round(b.score)} sur 100` : 'Score non calculable avec les données reçues'}</p>`);
  out.push(`<h2>Ce que voit un client</h2><ul class="ds-qs">${b.questions.map(questionLine).join('')}</ul>`);
  if (b.neighbours) out.push(`<h2>Vous et vos voisins</h2>${b.neighbours.rank ? `<p class="ds-pres__big">Vous êtes N° ${b.neighbours.rank} sur ${b.neighbours.total}</p>` : ''}<p>Nombre d’avis Google</p>${neighboursChart(b.neighbours)}${neighboursPitch(b.neighbours)}<p class="ds-pres__note">${e(neighboursNote(b.neighbours))}</p>`);
  if (b.priorities.length) out.push(`<h2>À faire en premier</h2><ol class="ds-prios">${b.priorities.map(priorityRow).join('')}</ol>`);
  const offer = offerCards(b.priorities.map(p => ({ title: p.fix.replace(/\.$/, '') })));
  if (offer.length) out.push(`<h2>La suite, si vous le souhaitez</h2><ul class="ds-pres__offer">${offer.slice(1).map(o => `<li><h3>${e(o.name.replace(/^\d+\.\s*/, ''))}</h3><b>${e(o.price)}</b><p>${e(o.sub)}</p><ul>${o.items.map(i => `<li>${e(i)}</li>`).join('')}</ul></li>`).join('')}</ul><p class="ds-pres__note">Aucun résultat n’est garanti : on corrige, puis on mesure à nouveau.</p>`);
  return out;
}

export function openPresentation(b, category = '') {
  if (document.querySelector('.ds-pres')) return;
  const list = slides(b, category), from = document.activeElement, el = document.createElement('div');
  el.className = 'ds-pres'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Présentation pour ' + b.name);
  el.innerHTML = `<div class="ds-pres__bar"><span class="ds-pres__count" aria-live="polite">1 / ${list.length}</span><button type="button" class="ds-pres__close" data-p="close" aria-label="Fermer la présentation">${icon('close')}</button></div>
    <div class="ds-pres__track" tabindex="-1">${list.map((h, i) => `<section class="ds-pres__slide" aria-label="Écran ${i + 1} sur ${list.length}"><div class="ds-pres__in">${h}</div></section>`).join('')}</div>
    <div class="ds-pres__nav"><button type="button" class="ds-btn" data-p="prev">Précédent</button><button type="button" class="ds-btn ds-btn--primary" data-p="next">Suivant</button></div>`;
  document.body.appendChild(el);
  const overflow = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden';
  const track = el.querySelector('.ds-pres__track'), prev = el.querySelector('[data-p=prev]'), next = el.querySelector('[data-p=next]');
  const at = () => Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
  const paint = i => { el.querySelector('.ds-pres__count').textContent = `${i + 1} / ${list.length}`; prev.disabled = i === 0; next.textContent = i === list.length - 1 ? 'Terminer' : 'Suivant'; };
  const go = i => { const n = Math.max(0, Math.min(list.length - 1, i)); track.scrollTo({ left: n * track.clientWidth, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
  const close = () => { document.removeEventListener('keydown', key); document.documentElement.style.overflow = overflow; el.remove(); if (from && document.contains(from)) from.focus(); };
  const key = ev => {
    if (ev.key === 'Escape') close(); else if (ev.key === 'ArrowRight') go(at() + 1); else if (ev.key === 'ArrowLeft') go(at() - 1);
    else if (ev.key === 'Tab') { const f = [...el.querySelectorAll('button:not(:disabled)')], a = f[0], z = f[f.length - 1]; if (ev.shiftKey && document.activeElement === a) { ev.preventDefault(); z.focus(); } else if (!ev.shiftKey && document.activeElement === z) { ev.preventDefault(); a.focus(); } }
  };
  track.addEventListener('scroll', () => paint(at()), { passive: true });
  el.addEventListener('click', ev => { const k = ev.target.closest('[data-p]'); if (!k) return; if (k.dataset.p === 'close') close(); else if (k.dataset.p === 'prev') go(at() - 1); else if (at() === list.length - 1) close(); else go(at() + 1); });
  document.addEventListener('keydown', key); paint(0); next.focus();
}
