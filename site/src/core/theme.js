// AuditIA — apparence choisie sur cet appareil : automatique, claire ou sombre.
// Le thème sombre est une feuille à part (styles/dark.css) : on change seulement quand elle s'applique.
const KEY = 'auditia-theme';
const MEDIA = { auto: '(prefers-color-scheme: dark)', light: 'not all', dark: 'all' };

export function getTheme() {
  try { const v = localStorage.getItem(KEY); return MEDIA[v] ? v : 'auto'; } catch (e) { return 'auto'; }
}
export function applyTheme(v = getTheme()) {
  const link = document.getElementById('themeDark');
  if (link) link.media = MEDIA[v] || MEDIA.auto;
  // Couleur de la barre du navigateur : suit le choix, ou l'appareil en automatique
  document.querySelectorAll('meta[name="theme-color"]').forEach(m => {
    const own = m.dataset.tone;
    m.setAttribute('content', v === 'dark' ? '#161238' : v === 'light' ? '#FFFFFF' : own === 'dark' ? '#161238' : '#FFFFFF');
  });
}
export function setTheme(v) {
  try { if (v === 'auto') localStorage.removeItem(KEY); else localStorage.setItem(KEY, v); } catch (e) { /* mémoire indisponible : le choix vaut pour cette visite */ }
  applyTheme(MEDIA[v] ? v : 'auto');
}
