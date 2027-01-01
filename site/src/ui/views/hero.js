// AuditIA — bandeau d'accueil de l'espace connecté : la rue du portefeuille à la tombée du jour (données réelles uniquement).
import { btn } from '../components/ui.js';
import { escHtml } from '../../core/utils.js';
import { tradeId } from '../components/trades.js';
import { streetSvg, storefrontSvg } from '../illustrations.js';
import { clientStat, clientCategory } from '../../data/portfolio.js';

// La rue du portefeuille : jusqu'à cinq vrais commerces, avec leur vrai dernier score.
// Les commerces analysés passent en premier (du meilleur au plus faible), puis ceux qui restent à analyser.
function streetFor(clients, audits, max) {
  const list = clients.map(c => ({ name: c.name || 'Commerce', id: tradeId(c.name, clientCategory(c)), score: clientStat(c, audits).sc }))
    .sort((a, b) => (b.score == null ? -1 : b.score) - (a.score == null ? -1 : a.score));
  if (list.length <= max) return list;
  // Garder des contrastes parlants : les mieux placés et les plus en retard.
  return [...list.slice(0, Math.ceil(max / 2)), ...list.slice(-Math.floor(max / 2))];
}

export function heroBand({ withReload = false, clients = [], audits = [], max = 3, todo = 0, first = '' } = {}) {
  const h = new Date().getHours();
  const hello = h < 5 || h >= 18 ? 'Bonsoir' : 'Bonjour';
  const shops = streetFor(clients, audits, max);
  const label = shops.length
    ? 'Vos commerces et entreprises : ' + shops.map(s => s.name + (s.score == null ? ', à analyser' : ', ' + Math.round(s.score) + ' sur 100')).join(' ; ')
    : 'Une rue dont les boutiques attendent leur premier audit';
  const street = shops.length ? shops : [{ id: 'boulangerie', score: null }, { id: 'coiffure', score: null }, { id: 'restaurant', score: null }].slice(0, max);
  return `<section class="ds-hero" aria-label="Présentation">
    <div class="ds-hero__text">
      <h2 class="ds-hero__title">${!shops.length ? `${hello}, prêt à auditer&nbsp;?` : todo ? `${hello}, ${todo} chose${todo > 1 ? 's' : ''} à faire` : `${hello}, tout est à jour`}</h2>
      <p class="ds-hero__lead">${shops.length ? (todo ? escHtml(first) : 'Rien ne presse : c’est le bon moment pour trouver un nouveau commerce ou une nouvelle entreprise.') : 'Trouvez un commerce ou une entreprise, lancez un audit complet et remettez un rapport PDF professionnel.'}</p>
    <div class="ds-hero__actions">${btn({ label: 'Trouver des commerces et entreprises', variant: 'primary', ico: 'search', attrs: 'data-nav="prospects"' })}${withReload ? btn({ label: 'Actualiser', ico: 'refresh', attrs: 'data-reload' }) : ''}</div>
    </div>
    ${streetSvg(street, { label })}
  </section>`;
}

// Bandeau commun à toutes les rubriques : une phrase utile, une action principale, une vitrine.
export function pageBand({ title, text, actions = '', shop = 'boutique', score = 80 }) {
  return `<section class="ds-hero ds-hero--page"><div class="ds-hero__text"><h2 class="ds-hero__title">${escHtml(title)}</h2><p class="ds-hero__lead">${escHtml(text)}</p>${actions ? `<div class="ds-hero__actions">${actions}</div>` : ''}</div><div class="ds-hero__shop">${storefrontSvg(shop, score)}</div></section>`;
}

// Bandeau d'un commerce (fiche client et dossier d'audit) : sa vitrine, allumée ou non selon son dernier score.
export function shopBand({ name, category = '', score = null, lines = [], actions = '' }) {
  return `<section class="ds-hero ds-hero--page ds-hero--shop"><div class="ds-hero__shop">${storefrontSvg(tradeId(name, category), score, { pin: true })}</div><div class="ds-hero__text"><h2 class="ds-hero__title">${escHtml(name || 'Commerce')}</h2>${lines.filter(Boolean).map(l => `<p class="ds-hero__lead">${escHtml(l)}</p>`).join('')}</div><div class="ds-hero__actions">${actions}</div></section>`;
}
