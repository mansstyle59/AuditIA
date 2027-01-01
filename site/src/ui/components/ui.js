// AuditIA — composants visuels de base (HTML généré, classes .ds-*).
// Aucun appel réseau, aucune logique métier : uniquement de l'affichage.
import { escHtml } from '../../core/utils.js';
import { trade, tradeId } from './trades.js';

// Entrées de navigation partagées par les deux coquilles (mobile et ordinateur)
export const NAV = [
  { id: 'home', label: 'Accueil', icon: 'home' },
  { id: 'clients', label: 'Clients', icon: 'users' },
  { id: 'audits', label: 'Audits', icon: 'file' },
  { id: 'prospects', label: 'Prospects', icon: 'target' },
  { id: 'settings', label: 'Réglages', icon: 'settings' },
];

// Icônes bicolores : une forme pleine légère (.ds-icon__f) sous un trait net.
const ICONS = {
  home: ['M4 11l8-7 8 7v9H4Z', '<path d="M3 11.5 12 4l9 7.5"/><path d="M5 10v10h14V10"/><path d="M10 20v-5.5h4V20"/>'],
  users: ['M2.5 20a6.5 6.5 0 0 1 13 0Z', '<circle cx="9" cy="8" r="3.7"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0Z"/><path d="M15.5 4.6a3.7 3.7 0 0 1 0 6.8M18.5 20h3a6.5 6.5 0 0 0-4-5.8"/>'],
  file: ['M6 3h8l5 5v13H5V4a1 1 0 0 1 1-1Z', '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8Z"/><path d="M14 3v5h5"/><path d="M9 17v-2M12 17v-5M15 17v-3.5"/>'],
  target: ['M12 3a7 7 0 0 1 7 7c0 5-7 11-7 11S5 15 5 10a7 7 0 0 1 7-7Z', '<path d="M12 21s7-6 7-11a7 7 0 1 0-14 0c0 5 7 11 7 11Z"/><circle cx="12" cy="10" r="2.6"/>'],
  settings: ['M14 4.3a2.7 2.7 0 1 1 0 5.4 2.7 2.7 0 0 1 0-5.4ZM10 14.3a2.7 2.7 0 1 1 0 5.4 2.7 2.7 0 0 1 0-5.4Z', '<path d="M4 7h7M17 7h3M4 17h3M13 17h7"/><circle cx="14" cy="7" r="2.7"/><circle cx="10" cy="17" r="2.7"/>'],
  search: ['M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13Z', '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/>'],
  chart: ['M4 13h4v7H4ZM10 9h4v11h-4ZM16 4h4v16h-4Z', '<path d="M4 13h4v7H4ZM10 9h4v11h-4ZM16 4h4v16h-4Z"/>'],
  gauge: ['M3.5 17a8.5 8.5 0 1 1 17 0Z', '<path d="M3.5 17a8.5 8.5 0 1 1 17 0Z"/><path d="M12 17l4-5.5"/>'],
  clock: ['M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17Z', '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'],
  check: ['M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17Z', '<circle cx="12" cy="12" r="8.5"/><path d="M8.3 12.3 11 15l5-5.5"/>'],
  bolt: ['M13 3 5 13.5h6L10 21l9-11h-6.5Z', '<path d="M13 3 5 13.5h6L10 21l9-11h-6.5Z"/>'],
  shop: ['M5 11h14v9H5Z', '<path d="M4 9.5 5.5 4h13L20 9.5a2.6 2.6 0 0 1-5.3 0 2.7 2.7 0 0 1-5.4 0 2.6 2.6 0 0 1-5.3 0Z"/><path d="M5.5 12v8h13v-8M10 20v-4.5h4V20"/>'],
  star: ['M12 3.5 14.7 9l6 .9-4.3 4.2 1 6-5.4-2.9-5.4 2.9 1-6L3.3 9.9l6-.9Z', '<path d="M12 3.5 14.7 9l6 .9-4.3 4.2 1 6-5.4-2.9-5.4 2.9 1-6L3.3 9.9l6-.9Z"/>'],
  globe: ['M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17Z', '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c5 5 5 12 0 17-5-5-5-12 0-17Z"/>'],
  phone: ['M5 4h4l1.7 4.5-2.2 1.7a12 12 0 0 0 5.3 5.3l1.7-2.2L20 15v4a1.5 1.5 0 0 1-1.6 1.5C10.5 20 4 13.5 3.5 5.6A1.5 1.5 0 0 1 5 4Z', '<path d="M5 4h4l1.7 4.5-2.2 1.7a12 12 0 0 0 5.3 5.3l1.7-2.2L20 15v4a1.5 1.5 0 0 1-1.6 1.5C10.5 20 4 13.5 3.5 5.6A1.5 1.5 0 0 1 5 4Z"/>'],
  spark: ['M11 4c.8 5 2.5 6.7 7.5 7.5-5 .8-6.7 2.5-7.5 7.5-.8-5-2.5-6.7-7.5-7.5 5-.8 6.7-2.5 7.5-7.5Z', '<path d="M11 4c.8 5 2.5 6.7 7.5 7.5-5 .8-6.7 2.5-7.5 7.5-.8-5-2.5-6.7-7.5-7.5 5-.8 6.7-2.5 7.5-7.5Z"/><path d="M19 3v4M17 5h4"/>'],
  share: ['M6 9.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5Z', '<circle cx="6" cy="12" r="2.5"/><circle cx="17.5" cy="5.5" r="2.5"/><circle cx="17.5" cy="18.5" r="2.5"/><path d="m8.2 10.8 7-4M8.2 13.2l7 4"/>'],
  menu: ['', '<path d="M4 7h16M4 12h16M4 17h16"/>'],
  close: ['', '<path d="M6 6l12 12M18 6 6 18"/>'],
  logout: ['', '<path d="M10 4H5v16h5M14 8l4 4-4 4M18 12H9"/>'],
  key: ['M8 11.5a4 4 0 1 1 0 8 4 4 0 0 1 0-8Z', '<circle cx="8" cy="15.5" r="4"/><path d="M11 12.5 19.5 4M16 7.5l3 3"/>'],
  play: ['M4 4.5h16v11H4Z', '<path d="M4 4.5h16v11H4ZM12 15.5V19M8 20.5h8M3 4.5h18"/>'],
  copy: ['M9 9h11v11H9Z', '<path d="M9 9h11v11H9Z"/><path d="M15 9V4H4v11h5"/>'],
  chat: ['M4 5h16v11H11l-5 4v-4H4Z', '<path d="M4 5h16v11H11l-5 4v-4H4Z"/><path d="M8 9h8M8 12h5"/>'],
  plus: ['', '<path d="M12 5v14M5 12h14"/>'],
  refresh: ['', '<path d="M20 5v5h-5"/><path d="M19.5 10A8 8 0 1 0 20 14"/>'],
  download: ['', '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M4.5 20h15"/>'],
  user: ['M4.5 20.5a7.5 7.5 0 0 1 15 0Z', '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0Z"/>'],
  google: ['M12 3a7 7 0 0 1 7 7c0 5-7 11-7 11S5 15 5 10a7 7 0 0 1 7-7Z', '<path d="M12 21s7-6 7-11a7 7 0 1 0-14 0c0 5 7 11 7 11Z"/><circle cx="12" cy="10" r="2.6"/>'],
};

export function icon(name) {
  const [fill, line] = ICONS[name] || ['', ''];
  return `<svg class="ds-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${fill ? `<path class="ds-icon__f" d="${fill}"/>` : ''}${line}</svg>`;
}

// Pastille de compteur du menu (ex. audits qui attendent leur analyse)
export const navBadge = n => (n > 0 ? `<b class="ds-nav-badge">${n > 99 ? '99+' : n}<span class="ds-sr-only"> à analyser</span></b>` : '');

export function btn({ label, variant = 'default', block = false, type = 'button', attrs = '', ico = '' }) {
  const cls = ['ds-btn', variant === 'primary' ? 'ds-btn--primary' : '', block ? 'ds-btn--block' : ''].filter(Boolean).join(' ');
  return `<button type="${type}" class="${cls}" ${attrs}>${ico ? icon(ico) : ''}${escHtml(label)}</button>`;
}

// Une même rubrique porte la même icône et la même couleur sur toutes les pages.
const TOPICS = {
  'Ce que voit un client': ['user', 'violet'], 'À faire en premier': ['bolt', 'yellow'], 'Vous et vos voisins': ['shop', 'pink'], 'Message prêt à envoyer': ['chat', 'blue'], 'S’il vous demande…': ['chat', 'green'],
  'Vos notes sur 100': ['gauge', 'violet'], 'Votre rue': ['gauge', 'violet'], 'Ils progressent': ['chart', 'green'], 'Ce qui fait un bon prospect': ['star', 'yellow'],
  'Derniers audits': ['file', 'blue'], 'Audits de ce client': ['file', 'blue'], 'Historique des audits': ['clock', 'blue'],
  'À améliorer en priorité': ['bolt', 'yellow'], 'Plan d’action': ['bolt', 'yellow'], 'Recommandations': ['star', 'yellow'],
  'Niveau des commerces et entreprises': ['gauge', 'violet'], 'Score de visibilité': ['gauge', 'violet'], 'Performance du site (mobile)': ['gauge', 'pink'],
  'À analyser': ['clock', 'yellow'], 'Analyse complète': ['search', 'violet'], 'Diagnostic détaillé par catégorie': ['chart', 'violet'],
  'Évolution du score': ['chart', 'green'], 'Points forts et points faibles': ['check', 'green'], 'Sources indisponibles': ['clock', 'violet'],
  'Concurrents proches': ['target', 'pink'], 'Mots-clés explorés': ['search', 'green'], 'Présence en ligne': ['globe', 'blue'],
  'Informations': ['shop', 'violet'], 'Fiche complète': ['shop', 'violet'],
  'Compte': ['user', 'violet'], 'Apparence': ['spark', 'yellow'], 'Version de l’application': ['refresh', 'blue'], 'Marque et signature': ['star', 'yellow'], 'API et intégrations': ['share', 'blue'],
};
const topicTile = title => { const t = TOPICS[title]; return t ? `<span class="ds-tile ds-tile--sm ds-tile--${t[1]}">${icon(t[0])}</span>` : ''; };

export function card({ title = '', body = '', actions = '', extraClass = '' }) {
  const head = title || actions
    ? `<div class="ds-card__head">${title ? `<h2 class="ds-card__title">${topicTile(title)}<span>${escHtml(title)}</span></h2>` : '<span></span>'}${actions}</div>`
    : '';
  return `<section class="ds-card ${extraClass}">${head}${body}</section>`;
}

export function stat({ label, value, hint = '', ico = '', tone = 'violet' }) {
  return `<div class="ds-card ds-stat">
    ${ico ? `<span class="ds-tile ds-tile--${tone}">${icon(ico)}</span>` : ''}
    <span class="ds-stat__value">${escHtml(value)}</span>
    <span class="ds-stat__label">${escHtml(label)}</span>
    ${hint ? `<span class="ds-stat__hint">${escHtml(hint)}</span>` : ''}
  </div>`;
}

// Tonalité selon le score : vert ≥ 75, ambre ≥ 50, rouge sinon
export function scoreTone(score) {
  const n = Number(score);
  if (n >= 75) return 'good';
  if (n >= 50) return 'warn';
  return 'danger';
}

export function badge(text, tone = 'neutral') {
  const cls = tone === 'neutral' ? 'ds-badge' : `ds-badge ds-badge--${tone}`;
  return `<span class="${cls}">${escHtml(text)}</span>`;
}

export function scoreBadge(score) {
  return badge(`${score}/100`, scoreTone(score));
}

export function bar({ label, pct, tone = '' }) {
  const p = Math.max(0, Math.min(100, Number(pct) || 0));
  return `<div class="ds-bar">
    <div class="ds-bar__top"><span>${escHtml(label)}</span><span>${p} %</span></div>
    <div class="ds-bar__track" role="presentation"><span class="ds-bar__fill${tone ? ` ds-bar__fill--${tone}` : ''}" style="--pct:${p}%"></span></div>
  </div>`;
}

export function sectionTitle(text, action = '') {
  return `<h2 class="ds-section-title"><span class="ds-section-title__txt">${topicTile(text)}<span>${escHtml(text)}</span></span>${action}</h2>`;
}

export function listItem({ title, meta = '', right = '' }) {
  return `<li class="ds-row">
    <div class="ds-row__main"><span class="ds-row__title">${escHtml(title)}</span>${meta ? `<span class="ds-row__meta">${escHtml(meta)}</span>` : ''}</div>
    ${right}
  </li>`;
}

export function emptyState({ title, text }) {
  return `<div class="ds-card ds-empty">${CLOSED_SHOP}
    <h2 class="ds-card__title">${escHtml(title)}</h2>
    <p class="ds-empty__text">${escHtml(text)}</p>
  </div>`;
}

// Petite boutique au rideau baissé : rien à montrer pour l'instant
const CLOSED_SHOP = `<svg class="ds-empty__art" viewBox="0 0 120 96" aria-hidden="true" focusable="false"><rect x="16" y="30" width="88" height="58" rx="4" fill="#DCE4F7"/><rect x="24" y="48" width="72" height="40" fill="#B7B2D6"/><path d="M24 58h72M24 66h72M24 74h72M24 82h72" stroke="#8F8AB5" stroke-width="1.5"/>${[0, 1, 2, 3, 4, 5].map(i => `<path d="M${12 + i * 16} 22h16v20a8 8 0 0 1-16 0Z" fill="${i % 2 ? '#FFFFFF' : '#5B35E5'}"/>`).join('')}<rect x="12" y="16" width="96" height="8" rx="3" fill="#17124A"/><path d="M4 90h112" stroke="#C9C2EC" stroke-width="5" stroke-linecap="round"/></svg>`;

/* ---------- Lot 2 : composants pour les listes et les fiches ---------- */

// Petite vitrine du commerce : store rayé et pictogramme aux couleurs de son métier.
export function avatar(name, category = '') {
  const t = trade(tradeId(name, category));
  const awning = [0, 1, 2, 3, 4].map(i => `<path d="M${4 + i * 8} 6h8v8a4 4 0 0 1-8 0Z" fill="${i % 2 ? '#FFFFFF' : t.color}"/>`).join('');
  return `<span class="ds-avatar" aria-hidden="true"><svg viewBox="0 0 48 48" focusable="false"><path d="M7 10h34v31a3 3 0 0 1-3 3H10a3 3 0 0 1-3-3Z" fill="${t.tint}"/>${awning}<rect x="4" y="3" width="40" height="4" rx="2" fill="${t.color}"/><g transform="translate(13 20) scale(.92)" fill="none" stroke="${t.color}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">${t.glyph}</g></svg></span>`;
}

// Ligne de liste entièrement cliquable (bouton) : attrs porte l'action, ex. data-open-client="…"
export function linkRow({ title, meta = '', right = '', attrs = '', lead = '' }) {
  return `<li><button type="button" class="ds-row ds-row--btn" ${attrs}>
    ${lead}<span class="ds-row__main"><span class="ds-row__title">${escHtml(title)}</span>${meta ? `<span class="ds-row__meta">${escHtml(meta)}</span>` : ''}</span>
    ${right}<span class="ds-row__chev" aria-hidden="true">›</span>
  </button></li>`;
}

// Lien d'apparence « bouton » (appeler, site web, interface actuelle…)
export function linkBtn({ label, href, primary = false, external = false, ico = '' }) {
  const cls = primary ? 'ds-btn ds-btn--primary' : 'ds-btn';
  const ext = external ? ' target="_blank" rel="noopener noreferrer"' : '';
  return `<a class="${cls}" href="${escHtml(href)}"${ext}>${ico ? icon(ico) : ''}${escHtml(label)}</a>`;
}

export function spinnerCard(text) {
  return `<div class="ds-card ds-empty" role="status" aria-live="polite"><span class="ds-spinner" aria-hidden="true"></span><p class="ds-empty__text">${escHtml(text)}</p></div>`;
}

export function errorCard({ title, text, label = 'Réessayer', attrs = 'data-reload' }) {
  return `<div class="ds-card ds-empty ds-empty--error" role="alert">
    <h2 class="ds-card__title">${escHtml(title)}</h2>
    <p class="ds-empty__text">${escHtml(text)}</p>
    ${btn({ label, variant: 'primary', attrs })}
  </div>`;
}

export function searchField({ value = '', placeholder = '', label = 'Rechercher', attrs = '' }) {
  return `<label class="ds-field ds-search"><span class="ds-sr-only">${escHtml(label)}</span>
    <input class="ds-input" type="search" inputmode="search" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="${escHtml(placeholder)}" value="${escHtml(value)}" ${attrs}></label>`;
}

export function chips({ items, current = '', attr, allLabel = 'Tous', ariaLabel = '' }) {
  const mk = (value, label) => `<button type="button" class="ds-chip${value === current ? ' is-on' : ''}" ${attr}="${escHtml(value)}" aria-pressed="${value === current}">${escHtml(label)}</button>`;
  return `<div class="ds-chips" role="group" aria-label="${escHtml(ariaLabel)}">${mk('', allLabel)}${items.map(v => mk(v, v)).join('')}</div>`;
}

// Courbe d'évolution (valeurs de 0 à 100, du plus ancien au plus récent)
export function sparkline(values) {
  if (!values || values.length < 2) return '';
  const w = 240, h = 56, pad = 6, step = (w - pad * 2) / (values.length - 1);
  const pts = values.map((v, i) => [pad + i * step, h - 6 - (Math.max(0, Math.min(100, v)) / 100) * (h - 12)]);
  const d = pts.map(([x, y], i) => (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1)).join(' ');
  const [lx, ly] = pts[pts.length - 1];
  return `<svg class="ds-spark" viewBox="0 0 ${w} ${h}" role="img" aria-label="Évolution du score : de ${values[0]} à ${values[values.length - 1]} sur 100"><path d="${d}"/><circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="4"/></svg>`;
}
