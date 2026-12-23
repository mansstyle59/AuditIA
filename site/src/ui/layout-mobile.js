// AuditIA — coquille mobile : en-tête opaque, contenu, barre de navigation fixe en bas.
import { NAV, navBadge } from './components/ui.js';
import { navIcon } from './components/nav-icons.js';
import { escHtml } from '../core/utils.js';
import { brandMarkHtml, brandNameHtml } from './components/brand.js';

export function mobileShell({ title, active, body, brand = null, counts = {} }) {
  const tabs = NAV.map(item => {
    const current = item.id === active;
    return `<button type="button" class="ds-m-tab${current ? ' is-active' : ''}" data-nav="${item.id}"${current ? ' aria-current="page"' : ''}>
      <span class="ds-m-tab__ico">${navIcon(item.icon)}${navBadge(counts[item.id])}</span><span>${escHtml(item.label)}</span>
    </button>`;
  }).join('');

  return `<div class="ds-mobile">
    <header class="ds-m-header">
      <span class="ds-m-mark" aria-hidden="true" data-brand-mark>${brandMarkHtml(brand)}</span>
      <div class="ds-m-head"><span class="ds-m-brand" data-brand-name>${brandNameHtml(brand)}</span>
      <h1 class="ds-m-title">${escHtml(title)}</h1></div>
    </header>
    <main class="ds-m-main" id="contenu">${body}</main>
    <nav class="ds-m-tabbar" aria-label="Navigation principale">${tabs}</nav>
  </div>`;
}
