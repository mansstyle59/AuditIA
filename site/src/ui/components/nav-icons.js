// AuditIA — icônes du menu : formes pleines à quatre couleurs (.n1 principale, .n2 claire, .n3 accent, .n4 fond).
// Violet, lilas et orange, comme les menus de FormIA et de l’administration (voir --ds-ico-* dans tokens.css).
const teeth = [0, 45, 90, 135, 180, 225, 270, 315].map(a => `<rect class="n1" x="11.4" y="2.2" width="5.2" height="6" rx="1.6" transform="rotate(${a} 14 14)"/>`).join('');
const page = '<path class="n1" d="M7.5 2.5h9L23.5 9.5V22.5a3 3 0 0 1-3 3h-13a3 3 0 0 1-3-3v-17a3 3 0 0 1 3-3Z"/><path class="n2" d="M16.5 2.5 23.5 9.5h-5a2 2 0 0 1-2-2Z"/><rect class="n4" x="8.5" y="16.5" width="2.8" height="5" rx="1.2"/><rect class="n4" x="12.6" y="14" width="2.8" height="7.5" rx="1.2"/><rect class="n3" x="16.7" y="11.5" width="2.8" height="10" rx="1.2"/>';
const SET = {
  // Boutique : store, façade, porte
  home: '<path class="n2" d="M5 12h18v11a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 5 23Z"/><rect class="n3" x="11.2" y="16.5" width="5.6" height="9" rx="1.4"/><path class="n1" d="M6.4 2.5h15.2a2 2 0 0 1 1.9 1.4l2 6.8a3.83 3.83 0 0 1-7.67 0 3.83 3.83 0 0 1-7.66 0 3.83 3.83 0 0 1-7.67 0l2-6.8a2 2 0 0 1 1.9-1.4Z"/>',
  // Deux clients
  users: '<circle class="n3" cx="19.8" cy="9.6" r="3.7"/><path class="n3" d="M18.5 15.2c4.6-.6 7.8 2.8 7.8 6.8a2 2 0 0 1-2 2h-6Z"/><circle class="n1" cx="10.5" cy="8.2" r="5"/><path class="n1" d="M1.7 23.2a8.8 8.8 0 0 1 17.6 0 2.3 2.3 0 0 1-2.3 2.3H4a2.3 2.3 0 0 1-2.3-2.3Z"/>',
  file: page,
  // Repère sur la carte
  target: '<ellipse class="n2" cx="14" cy="23.4" rx="8.5" ry="2.8"/><path class="n1" d="M14 1.8a9 9 0 0 1 9 9c0 6-6.2 11-8.2 12.5a1.3 1.3 0 0 1-1.6 0C11.2 21.8 5 16.8 5 10.8a9 9 0 0 1 9-9Z"/><circle class="n3" cx="14" cy="10.7" r="3.9"/>',
  // Roue de réglage
  settings: `${teeth}<circle class="n1" cx="14" cy="14" r="8.6"/><circle class="n3" cx="14" cy="14" r="3.8"/>`,
  bolt: '<circle class="n2" cx="14" cy="14" r="11.5"/><path class="n1" d="M15.6 4.5 7.8 14.7a.9.9 0 0 0 .7 1.5h4.2l-1 6.6c-.1.9 1 1.3 1.5.6l7.2-9.8a.9.9 0 0 0-.7-1.4h-3.9l1.3-7.1c.2-.9-1-1.4-1.5-.6Z"/>',
  chart: page,
  user: '<circle class="n3" cx="14" cy="8.5" r="5.5"/><path class="n1" d="M3.8 23.2a10.2 10.2 0 0 1 20.4 0 2.3 2.3 0 0 1-2.3 2.3H6.1a2.3 2.3 0 0 1-2.3-2.3Z"/>',
};
export const navIcon = name => `<svg class="ds-navico" viewBox="0 0 28 28" aria-hidden="true" focusable="false">${SET[name] || ''}</svg>`;
