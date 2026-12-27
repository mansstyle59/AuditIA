// AuditIA — apparence choisie sur cet appareil : automatique, claire ou sombre.
// Le thème sombre est une feuille à part (styles/dark.css) : on change seulement quand elle s'applique.
const KEY = 'auditia-theme';
const MEDIA = { auto: 'auto', light: 'not all', dark: 'all' };
// Automatique : clair de 8 h à 18 h, sombre sinon (heure de l'appareil).
export function estNuit(d = new Date()) { const h = d.getHours(); return h < 8 || h >= 18; }

export function getTheme() {
  try { const v = localStorage.getItem(KEY); return MEDIA[v] ? v : 'auto'; } catch (e) { return 'auto'; }
}
export function applyTheme(v = getTheme()) {
  const link = document.getElementById('themeDark');
  const dark = v === 'dark' || (v !== 'light' && estNuit());
  if (link) link.media = dark ? 'all' : 'not all';
  // Couleur de la barre du navigateur : celle du thème affiché
  document.querySelectorAll('meta[name="theme-color"]').forEach(m => m.setAttribute('content', dark ? '#262244' : '#EFE9FE'));
}
export function setTheme(v) {
  try { if (v === 'auto') localStorage.removeItem(KEY); else localStorage.setItem(KEY, v); } catch (e) { /* mémoire indisponible : le choix vaut pour cette visite */ }
  applyTheme(MEDIA[v] ? v : 'auto');
}

// Page restée ouverte : bascule seule à 8 h et à 18 h (les minuteries dorment en arrière-plan sur iPhone).
if (typeof window !== 'undefined' && window.addEventListener) {
  const suivre = () => { if (getTheme() === 'auto') applyTheme('auto'); };
  setInterval(suivre, 15000);
  document.addEventListener('visibilitychange', suivre);
  window.addEventListener('pageshow', suivre);
  window.addEventListener('focus', suivre);
}
