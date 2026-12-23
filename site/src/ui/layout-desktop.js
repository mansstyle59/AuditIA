// AuditIA — coquille ordinateur : barre latérale fixe, en-tête de page, contenu en colonnes.
import { NAV, icon, navBadge } from './components/ui.js';
import { navIcon } from './components/nav-icons.js';
import { escHtml } from '../core/utils.js';
import { brandMarkHtml, brandNameHtml } from './components/brand.js';

export function desktopShell({ title, active, body, account = null, brand = null, counts = {} }) {
  const entry = item => {
    const current = item.id === active;
    return `<button type="button" class="ds-d-nav__item${current ? ' is-active' : ''}" data-nav="${item.id}"${current ? ' aria-current="page"' : ''}>
      <span class="ds-d-nav__ico">${navIcon(item.icon)}</span><span>${escHtml(item.label)}</span>${navBadge(counts[item.id])}
    </button>`;
  };
  // Le travail en haut, les réglages et le compte en bas
  const main = NAV.filter(n => n.id !== 'settings').map(entry).join('');
  const settings = NAV.filter(n => n.id === 'settings').map(entry).join('');
  const initial = account && account.email ? escHtml(account.email.charAt(0).toUpperCase()) : '';

  return `<div class="ds-desktop">
    <aside class="ds-d-sidebar">
      <div class="ds-d-brand"><span class="ds-d-brand__mark" aria-hidden="true" data-brand-mark>${brandMarkHtml(brand)}</span><span class="ds-d-brand__name" data-brand-name>${brandNameHtml(brand)}</span></div>
      <nav class="ds-d-nav" aria-label="Navigation principale">${main}<span class="ds-d-nav__push"></span>${settings}</nav>
      ${account ? `<div class="ds-d-account"><span class="ds-d-account__pic" aria-hidden="true">${initial}</span><span class="ds-d-account__mail">${escHtml(account.email)}</span><button type="button" class="ds-d-account__out" data-logout aria-label="Se déconnecter" title="Se déconnecter">${icon('logout')}</button></div>` : ''}
    </aside>
    <main class="ds-d-main" id="contenu">
      <div class="ds-d-inner">
        <header class="ds-d-header"><h1 class="ds-d-title">${escHtml(title)}</h1></header>
        ${body}
      </div>
    </main>
  </div>`;
}
