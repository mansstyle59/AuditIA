// AuditIA — la ligne « commerce », identique sur Accueil, Clients et Audits : qui, quel score, où il en est, une action.
import { badge, scoreBadge, avatar, icon } from '../components/ui.js';
import { clientCategory } from '../../data/portfolio.js';
import { STEPS, FOLLOW, followOf } from '../../data/pipeline.js';
import { escHtml as e } from '../../core/utils.js';

export const deltaHtml = d => (d ? `<span class="ds-delta ds-delta--${d > 0 ? 'up' : 'down'}">${d > 0 ? '▲ +' : '▼ '}${Math.round(d)}</span>` : '');
const clamp = n => Math.max(0, Math.min(100, Math.round(n)));

// Bouton unique de la ligne : la prochaine chose à faire pour ce commerce
export function stepButton({ client, stat, step }) {
  const at = step.kind === 'launch' ? `data-audit-launch="${e(client.id)}"` : step.kind === 'audit' && stat.lastId ? `data-open-audit="${e(stat.lastId)}"` : `data-open-client="${e(client.id)}"`;
  return `<button type="button" class="ds-btn${step.todo ? ' ds-btn--soft' : ''}" ${at} aria-label="${e(step.action + ' : ' + (client.name || 'ce commerce ou cette entreprise'))}">${e(step.action)}</button>`;
}

export function shopRow({ client, stat, open, note = '', noteTone = '', right = null, actions = '', more = '' }) {
  const name = (client && client.name) || 'Commerce', cat = client ? clientCategory(client) : '';
  return `<li class="ds-shoprow"><button type="button" class="ds-shoprow__main" ${open}>${avatar(name, cat)}<span class="ds-row__main"><span class="ds-row__title">${e(name)}</span><span class="ds-row__meta">${e([client && client.city, cat].filter(Boolean).join(', '))}</span></span></button>
    <span class="ds-shoprow__score">${right != null ? right : stat.sc == null ? badge('Pas de score') : scoreBadge(clamp(stat.sc)) + deltaHtml(stat.delta)}</span>
    <span class="ds-shoprow__note${noteTone ? ` is-${noteTone}` : ''}">${note}</span><span class="ds-shoprow__act">${actions}</span>${more}</li>`;
}

export const clientRow = (r, withWhy = false) => shopRow({
  ...r, open: `data-open-client="${e(r.client.id)}"`, noteTone: r.step.id,
  note: `<b>${e(r.step.label)}</b>${withWhy ? `<small>${e(r.step.why)}</small>` : ''}`, actions: stepButton(r),
});

// Le parcours en quatre étapes : résumé sur l'accueil, filtre sur la page Clients
export function stepStrip(count, { current = '', attr }) {
  return `<div class="ds-steps" role="group" aria-label="Étapes du parcours">${STEPS.map(s => `<button type="button" class="ds-step ds-step--${s.id}${current === s.id ? ' is-on' : ''}" ${attr}="${s.id}"${attr === 'data-client-step' ? ` aria-pressed="${current === s.id}"` : ''}>${icon(s.ico)}<b>${count[s.id]}</b><span>${s.label}</span></button>`).join('')}</div>`;
}

// Suivi noté à la main : c'est lui qui fait avancer un commerce dans le parcours
export function followCard(client, { busy = false, error = '' } = {}) {
  if (!client) return '';
  const f = followOf(client), d = f.le ? new Date(f.le) : null;
  const date = d && !Number.isNaN(d.getTime()) ? ' le ' + d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) : '';
  const hint = { '': 'Après votre rendez-vous, touchez « Présenté » : l’accueil vous proposera de relancer au bout de 7 jours.', presente: `Présenté${date}. La relance apparaît sur l’accueil 7 jours après.`, client: `Client${date}. L’accueil vous propose un nouvel audit quand le dernier a plus de 60 jours.`, refus: `Noté${date}. Ce commerce ou cette entreprise n’apparaît plus dans vos choses à faire.` }[f.etat];
  return `<section class="ds-card ds-follow"><h2 class="ds-card__title"><span class="ds-tile ds-tile--sm ds-tile--green">${icon('chat')}</span><span>Où en êtes-vous ?</span></h2>
    <div class="ds-follow__btns" role="group" aria-label="Suivi commercial">${FOLLOW.map(([k, l]) => `<button type="button" class="ds-chip${f.etat === k ? ' is-on' : ''}" aria-pressed="${f.etat === k}" data-follow="${k}" data-follow-client="${e(client.id)}"${busy ? ' disabled' : ''}>${l}</button>`).join('')}</div>
    <p class="ds-hint" role="status">${busy ? 'Enregistrement…' : hint}</p>${error ? `<p class="ds-note ds-note--warn" role="alert">${e(error)}</p>` : ''}</section>`;
}
