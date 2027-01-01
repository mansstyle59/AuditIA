// AuditIA — page d'accueil publique (avant connexion) : composition marketing, affichage uniquement.
// Mobile et ordinateur ont des compositions différentes (menu, illustration, grille) ; le texte est commun.
// Aucune statistique commerciale : seuls des faits du produit sont affichés. Les rapports montrés sont des exemples fictifs.
import { streetSvg, storefrontSvg, reportPreviewHtml, EXAMPLE_STREET } from '../illustrations.js';
import { icon } from '../components/ui.js';
import { navIcon } from '../components/nav-icons.js';

const TAGLINE = 'Auditer mieux, décider plus clairement';

// Prise de rendez-vous téléphonique avec WebbIA (page de réservation de Help FormIA, sujet déjà écrit).
export const RDV_URL = 'https://maitriser-claude.dewulf-denis.workers.dev/help/rdv/?sujet=audit#448f168a495f4c30bc0dbb3baf57285280db3416';

const NAV = [
  { id: 'top', label: 'Accueil', ico: 'home' },
  { id: 'exemples', label: 'Le rapport', ico: 'file' },
  { id: 'pourqui', label: 'Pour qui', ico: 'shop' },
  { id: 'etapes', label: 'Comment ça se passe', ico: 'chart' },
  { id: 'apropos', label: 'À propos', ico: 'user' },
];

const FOR_WHO = [
  { shop: 'mode', score: 80, label: 'Commerçants indépendants', text: 'Boutiques, fleuristes, bijouteries, coiffeurs' },
  { shop: 'restaurant', score: 80, label: 'Restaurants et cafés', text: 'Restaurants, boulangeries, bars, traiteurs' },
  { shop: 'artisan', score: 80, label: 'Artisans et services', text: 'Plombiers, électriciens, garages, multiservices' },
];

const STEPS = [
  ['Vous choisissez un créneau', 'WebbIA vous appelle à l’heure choisie. Vous parlez de votre commerce ou de votre entreprise et de ce que vous attendez.'],
  ['Nous faisons l’analyse', 'Fiche Google, avis, site, annuaires, recherches locales et réponses des IA : tout ce qu’un client peut voir de vous.'],
  ['Vous recevez votre rapport', 'Un PDF en mots simples, avec votre note, les constats et les actions à faire dans l’ordre.'],
];

const TABS = [
  { id: 'top', label: 'Accueil', ico: 'home' },
  { id: 'exemples', label: 'Le rapport', ico: 'chart' },
  { id: 'etapes', label: 'Étapes', ico: 'bolt' },
  { id: 'connexion', label: 'Connexion', ico: 'user' },
];

const askBtn = cls => `<a class="${cls}" href="${RDV_URL}">Demander mon audit</a>`;
const scrollBtn = (id, label, cls) => `<button type="button" class="${cls}" data-scroll="${id}">${label}</button>`;

function header() {
  return `<header class="ds-l-head" id="top">
    <div class="ds-l-wrap ds-l-head__in">
      <a class="ds-l-logo" href="./" aria-label="AuditIA par WebbIA — accueil"><img class="ds-logo--light" src="./auditia-logo.svg?v=9" alt="AuditIA par WebbIA" width="224" height="72"><img class="ds-logo--dark" src="./auditia-logo-dark.svg?v=9" alt="AuditIA par WebbIA" width="224" height="72"></a>
      <nav class="ds-l-nav" aria-label="Navigation du site">${NAV.map((n, i) => scrollBtn(n.id, n.label, 'ds-l-nav__item' + (i === 0 ? ' is-active' : ''))).join('')}</nav>
      <div class="ds-l-cta">${scrollBtn('connexion', 'Connexion', 'ds-btn ds-l-btn')}${askBtn('ds-btn ds-btn--primary ds-l-btn')}</div>
      <button type="button" class="ds-l-burger" data-menu-toggle aria-expanded="false" aria-controls="lMenu" aria-label="Ouvrir le menu">${icon('menu')}</button>
    </div>
    <nav class="ds-l-menu" id="lMenu" aria-label="Menu" hidden>
      ${NAV.map(n => scrollBtn(n.id, icon(n.ico) + n.label, 'ds-l-menu__item')).join('')}
      ${scrollBtn('connexion', icon('user') + 'Connexion', 'ds-l-menu__item')}
      ${askBtn('ds-l-menu__item ds-l-menu__item--cta')}
    </nav>
  </header>`;
}

function hero() {
  return `<section class="ds-l-hero" aria-labelledby="lTitle"><div class="ds-l-wrap ds-l-hero__in">
    <div class="ds-l-hero__text">
      <h1 id="lTitle" class="ds-l-title">Votre vitrine est-elle allumée sur Google et dans les IA&nbsp;?</h1>
      <p class="ds-l-lead">À Narbonne et dans l’Aude, AuditIA mesure la visibilité de votre commerce ou de votre entreprise, lui donne une note sur 100 et vous dit quoi corriger en premier.</p>
      <div class="ds-l-actions">${askBtn('ds-btn ds-btn--sun ds-l-btn ds-l-btn--lg')}${scrollBtn('exemples', 'Voir un exemple', 'ds-btn ds-btn--ghost ds-l-btn ds-l-btn--lg')}</div>
    </div>
    <div class="ds-l-hero__visual">${streetSvg(EXAMPLE_STREET, { cls: 'ds-street--wide', label: 'Illustration : une rue de cinq commerces. Les plus visibles ont leur vitrine allumée. Scores fictifs.' })}${streetSvg(EXAMPLE_STREET.slice(0, 3), { cls: 'ds-street--narrow', label: 'Illustration : une rue de trois commerces. Les plus visibles ont leur vitrine allumée. Scores fictifs.' })}</div>
  </div></section>
  <p class="ds-l-caption ds-l-wrap">Scores fictifs, pour l’illustration.</p>`;
}

function report() {
  return `<section class="ds-l-wrap ds-l-report" id="exemples" aria-labelledby="lReport">
    <div class="ds-l-report__intro">
      <h2 id="lReport" class="ds-l-h2">Ce que vous lisez dans votre rapport</h2>
      <p class="ds-l-section-lead">Six notes expliquées simplement, ce qui a été constaté, puis les actions classées par ordre d’effet. Voici un extrait, pour une fleuriste inventée.</p>
    </div>
    ${reportPreviewHtml()}
  </section>`;
}

function forWho() {
  return `<section class="ds-l-forwho ds-l-wrap" id="pourqui" aria-labelledby="lFor">
    <h2 id="lFor" class="ds-l-h2">Pour qui&nbsp;?</h2>
    <ul class="ds-l-for">${FOR_WHO.map(f => `<li class="ds-l-for__card"><span class="ds-l-for__art">${storefrontSvg(f.shop, f.score)}</span><span class="ds-l-for__txt"><strong>${f.label}</strong><span>${f.text}</span></span></li>`).join('')}</ul>
  </section>`;
}

function process() {
  return `<section class="ds-l-wrap ds-l-process" id="etapes" aria-labelledby="lProcess">
    <h2 id="lProcess" class="ds-l-h2">Comment ça se passe</h2>
    <ol class="ds-l-steps">${STEPS.map(([title, text], i) => `<li><span class="ds-l-step-num">${i + 1}</span><div><h3>${title}</h3><p>${text}</p></div></li>`).join('')}</ol>
    <p class="ds-l-disclaimer">Les résultats dépendent des informations accessibles au moment de l’analyse. La note aide à décider. Elle ne garantit ni une position sur Google, ni une hausse de chiffre d’affaires.</p>
  </section>`;
}

function cta() {
  return `<section class="ds-l-wrap"><div class="ds-l-banner">
    <div class="ds-l-banner__text"><h2>Et votre commerce ou votre entreprise, on les voit&nbsp;?</h2><p>Choisissez un créneau. WebbIA vous appelle et prépare votre audit.</p></div>
    ${storefrontSvg('fleuriste', 80)}
    ${askBtn('ds-btn ds-btn--sun ds-l-btn ds-l-btn--lg')}
  </div></section>`;
}

function about() {
  return `<section class="ds-l-wrap ds-l-about" id="apropos" aria-labelledby="lAbout">
    <h2 id="lAbout" class="ds-l-h2">À propos</h2>
    <p>AuditIA est l’outil d’audit de WebbIA. Il analyse ce que vos clients voient de vous en ligne : fiche Google, avis, site web, annuaires, recherches locales et réponses des assistants comme ChatGPT ou Gemini.</p>
    <p>WebbIA travaille avec les commerces, les artisans, les restaurants et les entreprises de services de Narbonne, de Ginestas et du reste de l’Aude.</p>
  </section>`;
}

export function landingScreen({ loginCard }) {
  return `<div class="ds-landing">
    ${header()}
    <main>
      ${hero()}
      ${report()}
      ${forWho()}
      ${process()}
      ${cta()}
      ${about()}
      <section class="ds-l-login ds-l-wrap" id="connexion" aria-label="Connexion">${loginCard}</section>
    </main>
    <footer class="ds-l-foot ds-l-wrap"><p>AuditIA par WebbIA. ${TAGLINE}.</p><p>Les illustrations et rapports présentés sont des exemples fictifs de démonstration.</p></footer>
    <nav class="ds-l-tabbar" aria-label="Navigation principale">${TABS.map((t, i) => `<button type="button" class="ds-l-tab${i === 0 ? ' is-active' : ''}" data-scroll="${t.id}"><span class="ds-l-tab__ico">${navIcon(t.ico)}</span><span>${t.label}</span></button>`).join('')}</nav>
  </div>`;
}

// Interactions de la page publique (défilement, menu). Renvoie true si le clic a été traité.
export function landingClick(target, root) {
  const toggle = target.closest('[data-menu-toggle]');
  const menu = root.querySelector('#lMenu');
  if (toggle && menu) {
    const open = menu.hidden;
    menu.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.innerHTML = icon(open ? 'close' : 'menu');
    toggle.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
    return true;
  }
  const go = target.closest('[data-scroll]');
  if (!go || !root.querySelector('.ds-landing')) return false;
  const id = go.dataset.scroll;
  if (menu && !menu.hidden) {
    menu.hidden = true;
    const t = root.querySelector('[data-menu-toggle]');
    if (t) { t.innerHTML = icon('menu'); t.setAttribute('aria-expanded', 'false'); t.setAttribute('aria-label', 'Ouvrir le menu'); }
  }
  const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const behavior = smooth ? 'smooth' : 'auto';
  if (id === 'top') window.scrollTo({ top: 0, behavior });
  else { const el = root.querySelector('#' + id); if (el) el.scrollIntoView({ behavior, block: 'start' }); }
  root.querySelectorAll('.ds-l-tab, .ds-l-nav__item').forEach(b => b.classList.toggle('is-active', b.dataset.scroll === id));
  return true;
}
