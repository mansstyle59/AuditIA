// AuditIA — illustrations originales : la rue commerçante (SVG en ligne, aucun appel réseau).
// Principe : une boutique bien visible a sa vitrine allumée ; peu visible, elle reste sombre ; jamais analysée, son rideau est baissé.
// Dans l'espace connecté, les scores affichés sont ceux des vrais audits. Sur la page publique, ce sont des exemples signalés comme tels.
import { escHtml } from '../core/utils.js';
import { icon } from './components/ui.js';
import { trade } from './components/trades.js';

const WALLS = ['#F8E3C8', '#F3C7B0', '#DCE4F7', '#F2D08F', '#D5E6D3'];
const TILES = '#B9553A';
const PIN = { good: '#15803D', warn: '#B45309', danger: '#C1281F', none: '#5F5A85' };
const toneOf = s => (s == null ? 'none' : s >= 75 ? 'good' : s >= 50 ? 'warn' : 'danger');

const glyph = (id, x, y, size, color, w = 2) => `<g transform="translate(${x} ${y}) scale(${size / 24})" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${trade(id).glyph}</g>`;

// Une façade de 112 de large, posée au sol à y = 230.
function facade({ x, id, score, wall, h, pin = true }) {
  const t = trade(id), top = 230 - h, closed = score == null, lit = !closed && score >= 50;
  const glass = lit ? '#FFE19A' : '#2B2560';
  const upper = score != null && score >= 75 ? '#FFE19A' : '#3A3375';
  const wh = Math.min(32, 124 - (top + 20)); // la fenêtre s'arrête au-dessus de l'enseigne
  const win = wx => `<rect x="${wx}" y="${top + 20}" width="20" height="${wh}" rx="2" fill="${upper}"/><path d="M${wx + 10} ${top + 20}v${wh}M${wx} ${top + 22 + wh / 2}h20" stroke="#fff" stroke-width="1.5"/><rect x="${wx - 9}" y="${top + 19}" width="8" height="${wh + 2}" rx="1" fill="${t.color}"/><rect x="${wx + 21}" y="${top + 19}" width="8" height="${wh + 2}" rx="1" fill="${t.color}"/>`;
  const stripes = Array.from({ length: 7 }, (_, i) => {
    const sx = x + i * 16;
    return `<path d="M${sx} 146h16v20a8 8 0 0 1-16 0Z" fill="${i % 2 ? '#fff' : t.color}"/>`;
  }).join('');
  const shutter = Array.from({ length: 6 }, (_, i) => `<path d="M${x + 8} ${183 + i * 8}h96" stroke="#8F8AB5" stroke-width="1.5"/>`).join('');
  const front = closed
    ? `<rect x="${x + 8}" y="168" width="96" height="62" fill="#B7B2D6"/>${shutter}`
    : `<rect x="${x + 8}" y="168" width="60" height="50" rx="2" fill="${glass}"/><rect x="${x + 76}" y="168" width="28" height="62" rx="2" fill="${t.color}"/><rect x="${x + 80}" y="175" width="20" height="34" rx="2" fill="${glass}"/><circle cx="${x + 81.5}" cy="215" r="1.8" fill="#fff"/>
       ${glyph(id, x + 25, 185, 27, lit ? t.color : '#7C76B8', 1.9)}<rect x="${x + 6}" y="218" width="64" height="12" fill="${t.color}" opacity=".85"/>`;
  const label = closed ? '?' : String(Math.round(score));
  const pinSvg = pin ? `<g transform="translate(${x + 56} ${top - 20})"><path d="M0 14 -7 5h14Z" fill="${PIN[toneOf(score)]}"/><rect x="-21" y="-17" width="42" height="24" rx="12" fill="${PIN[toneOf(score)]}" stroke="#fff" stroke-width="2"/><text x="0" y="0" text-anchor="middle" font-size="14" font-weight="800" fill="#fff" font-family="inherit">${label}</text></g>` : '';
  return `<g>${lit ? `<ellipse cx="${x + 46}" cy="236" rx="54" ry="7" fill="#FFD36B" opacity=".45"/>` : ''}
    <rect x="${x}" y="${top}" width="112" height="${h}" fill="${wall}"/>
    <path d="M${x - 4} ${top + 4}l7-15h106l7 15Z" fill="${TILES}"/><path d="M${x - 4} ${top + 4}h120" stroke="#8E3B26" stroke-width="3"/>
    ${win(x + 21)}${win(x + 71)}
    <rect x="${x + 4}" y="130" width="104" height="17" rx="3" fill="#241C5C"/><path d="M${x + 30} 138.500h52" stroke="${closed ? '#7C76B8' : '#FFC93C'}" stroke-width="4" stroke-linecap="round"/>
    ${front}${stripes}${pinSvg}</g>`;
}

const cypress = (x, s = 1) => `<g transform="translate(${x} 230) scale(${s})"><path d="M0-86c10 20 13 42 12 60-1 12-6 18-12 18s-11-6-12-18c-1-18 2-40 12-60Z" fill="#1E6B52"/><path d="M0-86c10 20 13 42 12 60-1 12-6 18-12 18Z" fill="#175743"/><rect x="-2" y="-9" width="4" height="9" fill="#6B4430"/></g>`;
const lamp = x => `<g><circle cx="${x}" cy="160" r="15" fill="#FFD36B" opacity=".28"/><path d="M${x} 230v-62" stroke="#120D38" stroke-width="3.5" stroke-linecap="round"/><path d="M${x - 5} 168l2-13h6l2 13Z" fill="#FFE19A" stroke="#120D38" stroke-width="1.5"/></g>`;
const HEIGHTS = [158, 176, 152, 170, 162];

// Rue complète. shops : [{ id, score, name }] (1 à 5). Le ciel est celui du bandeau qui la contient ;
// le trottoir et les collines débordent du dessin (overflow visible) pour courir sur toute la largeur du bandeau.
export function streetSvg(shops, { label = '', cls = '' } = {}) {
  const list = shops.slice(0, 5), W = list.length * 124 + 92;
  const houses = list.map((s, i) => facade({ x: 52 + i * 124, id: s.id, score: s.score, wall: WALLS[i % 5], h: HEIGHTS[i % 5] })).join('');
  return `<svg class="ds-street ${cls}" viewBox="0 0 ${W} 252" role="img" aria-label="${escHtml(label)}" xmlns="http://www.w3.org/2000/svg">
    <path d="M-260 236C-120 190 ${W * 0.1} 150 ${W * 0.36} 178S${W * 0.62} 128 ${W * 0.76} 152S${W + 160} 190 ${W + 400} 236Z" fill="#5427B8"/>
    ${cypress(22, 1.1)}${cypress(W - 20, 0.9)}${houses}
    <rect x="-3000" y="230" width="6000" height="24" fill="#C9C2EC"/><rect x="-3000" y="230" width="6000" height="4" fill="#E9E5FB"/>
    ${list.slice(1).map((_, i) => lamp(52 + (i + 1) * 124 - 6)).join('')}</svg>`;
}

// Vitrine seule (fiche client, états vides, « Pour qui ? »)
export function storefrontSvg(id, score, { pin = false, label = '' } = {}) {
  const a11y = label ? `role="img" aria-label="${escHtml(label)}"` : 'aria-hidden="true" focusable="false"';
  return `<svg class="ds-storefront" viewBox="0 ${pin ? 20 : 56} 132 ${pin ? 220 : 184}" ${a11y} xmlns="http://www.w3.org/2000/svg">${facade({ x: 10, id, score, wall: WALLS[(id.length + 1) % 5], h: 158, pin })}<rect y="230" width="132" height="10" fill="#C9C2EC"/></svg>`;
}

/* ---------- Page publique : exemples fictifs ---------- */
export const EXAMPLE_STREET = [
  { id: 'boulangerie', score: 84 }, { id: 'coiffure', score: 41 }, { id: 'restaurant', score: 76 }, { id: 'garage', score: null }, { id: 'fleuriste', score: 62 },
];

// Pastille d'icône colorée
export const featIcon = (name, tone = 'violet') => `<span class="ds-tile ds-tile--${tone}">${icon(name)}</span>`;

// Exemple de rapport : score, axes et première action
export function reportPreviewHtml() {
  const score = 62, c = 2 * Math.PI * 46;
  const axes = [['google', 'Fiche Google', 81, 'good'], ['star', 'Avis clients', 74, 'warn'], ['globe', 'Site web', 48, 'danger'], ['spark', 'Visibilité dans les IA', 35, 'danger']];
  return `<figure class="ds-rp" aria-label="Exemple fictif de rapport AuditIA">
    <figcaption class="ds-rp__head"><strong>Fleuriste, centre-ville</strong><span class="ds-badge ds-badge--demo">Exemple fictif</span></figcaption>
    <div class="ds-rp__top">
      <svg class="ds-rp__ring" viewBox="0 0 110 110" role="img" aria-label="Score d’exemple : ${score} sur 100"><circle cx="55" cy="55" r="46" fill="none" stroke="var(--ds-bg-3)" stroke-width="10"/><circle cx="55" cy="55" r="46" fill="none" stroke="var(--ds-warn)" stroke-width="10" stroke-linecap="round" stroke-dasharray="${(c * score / 100).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 55 55)"/><text x="55" y="62" text-anchor="middle" class="ds-rp__num">${score}</text><text x="55" y="78" text-anchor="middle" class="ds-rp__sub">sur 100</text></svg>
      <ul class="ds-rp__axes">${axes.map(([ico, label, v, tone]) => `<li>${icon(ico)}<span>${label}</span><b>${v}</b><span class="ds-bar__track"><span class="ds-bar__fill ds-bar__fill--${tone}" style="--pct:${v}%"></span></span></li>`).join('')}</ul>
      <div class="ds-rp__shop">${storefrontSvg('fleuriste', score)}</div>
    </div>
    <div class="ds-rp__next">${featIcon('bolt', 'yellow')}<p><strong>À faire en premier</strong>Ajouter les horaires et le téléphone sur la page d’accueil du site.</p></div>
  </figure>`;
}
