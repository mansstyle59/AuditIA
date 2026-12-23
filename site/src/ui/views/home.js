// AuditIA — accueil : ce qu'il y a à faire maintenant, où en est chaque commerce, puis l'état du portefeuille.
// Chiffres réels uniquement ; mêmes étapes et mêmes lignes que les pages Clients et Audits.
import { btn, card, emptyState, linkRow, avatar } from '../components/ui.js';
import { portfolio, clientCategory } from '../../data/portfolio.js';
import { pipeline } from '../../data/pipeline.js';
import { clientRow, stepStrip, deltaHtml } from './client-row.js';
import { heroBand } from './hero.js';
import { escHtml } from '../../core/utils.js';

const welcome = () => heroBand() + emptyState({ title: 'Bienvenue sur AuditIA', text: 'Trois étapes : trouvez un commerce, lancez son audit, présentez-lui le résultat.' });

const LEVELS = { low: 'moins de 50', good: '50 à 74', top: '75 et plus', none: 'pas de score' };
function streetCard(data) {
  const p = portfolio(data.clients, data.audits);
  return card({ title: 'Votre rue', body: `<div class="ds-mix"><p class="ds-mix__avg"><b>${p.avg == null ? '–' : p.avg}</b><span>${p.avg == null ? 'Le score moyen apparaît après un premier audit.' : 'sur 100, score moyen de vos commerces'}</span></p>
    <div class="ds-mix__bar" aria-hidden="true">${p.tiers.filter(x => x[2]).map(([k, , n]) => `<i class="is-${k}" style="flex-grow:${n}"></i>`).join('')}</div>
    <div class="ds-mix__legend">${p.tiers.map(([k, label, n]) => `<button type="button" data-goto-tier="${k}"${n ? '' : ' disabled'}><i class="is-${k}"></i><span>${label}<small>${LEVELS[k]}</small></span><b>${n}</b></button>`).join('')}</div></div>` });
}

function progressCard(rows) {
  const up = rows.filter(r => r.stat.delta > 0).sort((a, b) => b.stat.delta - a.stat.delta).slice(0, 3);
  if (!up.length) return '';
  return card({ title: 'Ils progressent', body: `<ul class="ds-list">${up.map(({ client: c, stat }) => linkRow({ title: c.name || 'Commerce', meta: `De ${Math.round(stat.sc - stat.delta)} à ${Math.round(stat.sc)} sur 100`, right: deltaHtml(stat.delta), lead: avatar(c.name, clientCategory(c)), attrs: `data-open-client="${escHtml(c.id)}"` })).join('')}</ul>` });
}

function home(data, { max, shops, withReload }) {
  if (!data.clients.length) return welcome();
  const p = pipeline(data.clients, data.audits), rest = p.todo.length - max, first = p.todo[0];
  const todo = p.todo.length
    ? `<ul class="ds-shoprows">${p.todo.slice(0, max).map(r => clientRow(r, true)).join('')}</ul>${rest > 0 ? btn({ label: `Voir ${rest > 1 ? `les ${rest} autres` : 'le suivant'}`, block: true, attrs: 'data-goto-step=""' }) : ''}`
    : `<div class="ds-card"><p>Aucune relance, aucun audit en attente. Trouvez un nouveau commerce pour continuer.</p></div>`;
  return `${heroBand({ withReload, clients: data.clients, audits: data.audits, max: shops, todo: p.todo.length, first: first ? `${first.step.action.toLowerCase()} ${first.client.name || 'ce commerce'}` : '' })}
    ${stepStrip(p.count, { attr: 'data-goto-step' })}
    <div class="ds-d-split"><section class="ds-d-stack"><h2 class="ds-section-title ds-section-title--flush">À faire maintenant</h2>${todo}</section>
      <div class="ds-d-stack">${streetCard(data)}${progressCard(p.rows)}</div></div>`;
}

export const homeMobile = data => home(data, { max: 3, shops: 3, withReload: false });
export const homeDesktop = data => home(data, { max: 5, shops: 5, withReload: true });
