// AuditIA — liste des clients : le parcours sert de filtre, la recherche et le tri restent à portée, chaque ligne porte sa prochaine action.
import { btn, chips, emptyState, searchField } from '../components/ui.js';
import { pageBand } from './hero.js';
import { portfolio } from '../../data/portfolio.js';
import { pipeline } from '../../data/pipeline.js';
import { clientRow, stepStrip } from './client-row.js';

const SORTS = [['urgence', 'Plus faibles'], ['recent', 'Récents'], ['nom', 'De A à Z']];

// Barre de recherche et de tri : reste en place quand les résultats changent
export function clientsToolbarHtml(ui) {
  const sort = `<label class="ds-field ds-sort"><span class="ds-sr-only">Trier les commerces et entreprises</span><select class="ds-input" data-client-sort>${SORTS.map(([v, l]) => `<option value="${v}"${ui.sort === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label>`;
  return `<div class="ds-toolbar">${searchField({ value: ui.q, placeholder: 'Nom, ville, métier…', label: 'Rechercher un commerce ou une entreprise', attrs: 'data-client-filter' })}${sort}</div>`;
}

export function clientsResultsHtml(data, ui) {
  const p = portfolio(data.clients, data.audits, ui);
  if (!p.total) return emptyState({ title: 'Aucun client pour le moment', text: 'Recherchez un commerce ou une entreprise pour l’ajouter à votre portefeuille.' });
  const all = pipeline(data.clients, data.audits), by = new Map(all.rows.map(r => [r.client.id, r]));
  const rows = p.rows.map(r => by.get(r.client.id)).filter(r => !ui.step || r.step.id === ui.step);
  const filtered = !!(ui.q || ui.tier || ui.step);
  const lost = all.count.lost ? `<button type="button" class="ds-chip${ui.step === 'lost' ? ' is-on' : ''}" data-client-step="lost" aria-pressed="${ui.step === 'lost'}">Pas intéressés <b>${all.count.lost}</b></button>` : '';
  const more = `<details class="ds-morefilters"${ui.tier || ui.step === 'lost' || p.categories.includes(ui.q) ? ' open' : ''}><summary>Filtrer par score ou par métier</summary><div class="ds-morefilters__body">
    <div class="ds-chips" role="group" aria-label="Filtrer par score">${p.tiers.map(([k, l, n]) => `<button type="button" class="ds-chip${ui.tier === k ? ' is-on' : ''}" data-client-tier="${k}" aria-pressed="${ui.tier === k}">${l} <b>${n}</b></button>`).join('')}${lost}</div>
    ${p.categories.length ? chips({ items: p.categories, current: ui.q, attr: 'data-client-chip', allLabel: 'Tous les métiers', ariaLabel: 'Filtrer par métier' }) : ''}</div></details>`;
  const list = rows.length ? `<ul class="ds-shoprows ds-shoprows--cols">${rows.map(r => clientRow(r)).join('')}</ul>`
    : emptyState({ title: 'Aucun commerce ni entreprise ici', text: ui.q ? `Rien pour « ${ui.q} » avec ces filtres.` : 'Aucun commerce ni entreprise à cette étape pour le moment.' });
  return `${stepStrip(all.count, { current: ui.step, attr: 'data-client-step' })}${more}
    <p class="ds-countline" aria-live="polite"><span>${rows.length} commerce${rows.length > 1 ? 's et entreprises' : ' ou entreprise'}${filtered ? ` sur ${p.total}` : ''}</span>${filtered ? '<button type="button" class="ds-linkbtn" data-client-clear>Tout afficher</button>' : ''}</p>${list}`;
}

export function clientsView(data, ui) {
  const n = data.clients.length;
  return `${pageBand({ title: n ? `${n > 1 ? n + ' commerces et entreprises' : '1 commerce ou entreprise'} dans votre rue` : 'Votre rue est encore vide', text: n ? 'Où en est chacun, et quoi faire ensuite.' : 'Ajoutez votre premier commerce ou votre première entreprise pour commencer.', shop: 'fleuriste', actions: btn({ label: 'Ajouter un commerce ou une entreprise', variant: 'primary', ico: 'plus', attrs: 'data-nav="prospects"' }) })}
    ${n ? clientsToolbarHtml(ui) : ''}
    <div class="ds-d-stack" id="clientsResults">${clientsResultsHtml(data, ui)}</div>`;
}
