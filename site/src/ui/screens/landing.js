// AuditIA — page d'accueil publique (avant connexion) : composition marketing, affichage uniquement.
// Mobile et ordinateur ont des compositions différentes (menu, illustration, grille) ; le texte est commun.
// Aucune statistique commerciale : seuls des faits du produit sont affichés. Les rapports montrés sont des exemples fictifs.
import { streetSvg, storefrontSvg, featIcon, reportPreviewHtml, EXAMPLE_STREET } from '../illustrations.js';
import { icon } from '../components/ui.js';
import { navIcon } from '../components/nav-icons.js';

const TAGLINE = 'Auditer mieux, décider plus clairement';

const NAV = [
  { id: 'top', label: 'Accueil', ico: 'home' },
  { id: 'fonctionnalites', label: 'Fonctionnalités', ico: 'bolt' },
  { id: 'exemples', label: 'Exemples de rapports', ico: 'file' },
  { id: 'contenu-audit', label: 'Contenu de l’audit', ico: 'chart' },
  { id: 'apropos', label: 'À propos', ico: 'shop' },
];

const WHY = [
  { ico: 'search', tone: 'blue', title: 'Audit complet', text: 'Analyse de votre visibilité et de votre présence en ligne.' },
  { ico: 'file', tone: 'violet', title: 'Rapport pro', text: 'Un rapport clair, illustré et prêt à remettre à vos clients.' },
  { ico: 'bolt', tone: 'yellow', title: 'Plan d’action', text: 'Des recommandations concrètes et priorisées pour progresser.' },
  { ico: 'target', tone: 'pink', title: 'Visibilité locale', text: 'Repérez ce qui freine un commerce local et ce qu’il faut corriger en premier.' },
];

const FOR_WHO = [
  { shop: 'mode', score: 80, label: 'Commerçants indépendants', text: 'Boutiques, fleuristes, bijouteries, coiffeurs' },
  { shop: 'restaurant', score: 80, label: 'Restaurants et cafés', text: 'Restaurants, boulangeries, bars, traiteurs' },
  { shop: 'artisan', score: 80, label: 'Artisans et services', text: 'Plombiers, électriciens, garages, multiservices' },
];

const TABS = [
  { id: 'top', label: 'Accueil', ico: 'home' },
  { id: 'fonctionnalites', label: 'Fonctions', ico: 'bolt' },
  { id: 'exemples', label: 'Exemples', ico: 'chart' },
  { id: 'connexion', label: 'Connexion', ico: 'user' },
];

const scrollBtn = (id, label, cls) => `<button type="button" class="${cls}" data-scroll="${id}">${label}</button>`;

function header() {
  return `<header class="ds-l-head" id="top">
    <div class="ds-l-wrap ds-l-head__in">
      <a class="ds-l-logo" href="./" aria-label="AuditIA par WebbIA — accueil"><img class="ds-logo--light" src="./auditia-logo.svg?v=9" alt="AuditIA par WebbIA" width="224" height="72"><img class="ds-logo--dark" src="./auditia-logo-dark.svg?v=9" alt="AuditIA par WebbIA" width="224" height="72"></a>
      <nav class="ds-l-nav" aria-label="Navigation du site">${NAV.map((n, i) => scrollBtn(n.id, n.label, 'ds-l-nav__item' + (i === 0 ? ' is-active' : ''))).join('')}</nav>
      <div class="ds-l-cta">${scrollBtn('connexion', 'Connexion', 'ds-btn ds-l-btn')}${scrollBtn('connexion', 'Lancer un audit', 'ds-btn ds-btn--primary ds-l-btn')}</div>
      <button type="button" class="ds-l-burger" data-menu-toggle aria-expanded="false" aria-controls="lMenu" aria-label="Ouvrir le menu">${icon('menu')}</button>
    </div>
    <nav class="ds-l-menu" id="lMenu" aria-label="Menu" hidden>
      ${NAV.map(n => scrollBtn(n.id, icon(n.ico) + n.label, 'ds-l-menu__item')).join('')}
      ${scrollBtn('connexion', 'Connexion', 'ds-l-menu__item ds-l-menu__item--cta')}
    </nav>
  </header>`;
}

function hero() {
  return `<section class="ds-l-hero" aria-labelledby="lTitle"><div class="ds-l-wrap ds-l-hero__in">
    <div class="ds-l-hero__text">
      <h1 id="lTitle" class="ds-l-title">Votre vitrine est-elle allumée sur Google et dans les IA&nbsp;?</h1>
      <p class="ds-l-lead">AuditIA mesure la visibilité d’un commerce local, lui donne un score sur 100 et prépare le plan d’action pour l’améliorer.</p>
      <div class="ds-l-actions">${scrollBtn('exemples', 'Voir un exemple', 'ds-btn ds-btn--sun ds-l-btn ds-l-btn--lg')}${scrollBtn('fonctionnalites', 'Découvrir AuditIA', 'ds-btn ds-btn--ghost ds-l-btn ds-l-btn--lg')}</div>
    </div>
    <div class="ds-l-hero__visual">${streetSvg(EXAMPLE_STREET, { cls: 'ds-street--wide', label: 'Illustration : une rue de cinq commerces. Les plus visibles ont leur vitrine allumée. Scores fictifs.' })}${streetSvg(EXAMPLE_STREET.slice(0, 3), { cls: 'ds-street--narrow', label: 'Illustration : une rue de trois commerces. Les plus visibles ont leur vitrine allumée. Scores fictifs.' })}</div>
  </div></section>
  <p class="ds-l-caption ds-l-wrap">Scores fictifs, pour l’illustration.</p>`;
}

function why() {
  return `<section class="ds-l-split ds-l-wrap" id="fonctionnalites" aria-labelledby="lWhy">
    <div>
      <h2 id="lWhy" class="ds-l-h2">Pourquoi choisir AuditIA&nbsp;?</h2>
      <ul class="ds-l-why">${WHY.map(w => `<li>${featIcon(w.ico, w.tone)}<div><h3>${w.title}</h3><p>${w.text}</p></div></li>`).join('')}</ul>
    </div>
    <div id="exemples">
      <h2 class="ds-l-h2">Aperçu d’un rapport</h2>
      ${reportPreviewHtml()}
    </div>
  </section>`;
}

function forWho() {
  return `<section class="ds-l-forwho ds-l-wrap" aria-labelledby="lFor">
    <h2 id="lFor" class="ds-l-h2">Pour qui&nbsp;?</h2>
    <ul class="ds-l-for">${FOR_WHO.map(f => `<li class="ds-l-for__card"><span class="ds-l-for__art">${storefrontSvg(f.shop, f.score)}</span><span class="ds-l-for__txt"><strong>${f.label}</strong><span>${f.text}</span></span></li>`).join('')}</ul>
  </section>`;
}

function auditDetails() {
  const areas = [
    ['google', 'blue', 'Fiche établissement', 'Informations, catégories, coordonnées, horaires et cohérence des données publiques.'],
    ['search', 'green', 'Référencement local', 'Présence locale, pages utiles, titres, contenus et éléments SEO accessibles.'],
    ['chart', 'violet', 'Visibilité & concurrence', 'Repères de visibilité et comparaison des informations disponibles, sans promesse de classement.'],
    ['star', 'yellow', 'Avis & confiance', 'Volume et qualité apparente des avis, réponses et signaux de confiance visibles.'],
    ['gauge', 'pink', 'Performance du site', 'Temps de chargement et indicateurs techniques disponibles, notamment via PageSpeed.'],
    ['bolt', 'violet', 'Priorités d’amélioration', 'Actions classées par impact estimé, effort et urgence pour guider les prochaines étapes.'],
  ];
  const steps = [
    ['1', 'Choisissez le commerce', 'Recherchez l’établissement ou renseignez ses informations principales.'],
    ['2', 'Lancez l’analyse', 'AuditIA rassemble les données accessibles et évalue les différents axes.'],
    ['3', 'Passez à l’action', 'Consultez le score, les constats et les recommandations dans le dossier et le PDF.'],
  ];
  return `<section class="ds-l-wrap ds-l-details" id="contenu-audit" aria-labelledby="lDetails">
    <h2 id="lDetails" class="ds-l-h2">Que contient un audit AuditIA ?</h2>
    <p class="ds-l-section-lead">Une vue structurée de la présence en ligne du commerce, avec des constats compréhensibles et des pistes concrètes.</p>
    <ul class="ds-l-audit-grid">${areas.map(([ico, tone, title, text]) => `<li>${featIcon(ico, tone)}<div><h3>${title}</h3><p>${text}</p></div></li>`).join('')}</ul>
    <div class="ds-l-deliverables">
      <div><h3>Des résultats faciles à exploiter</h3><p>Retrouvez les éléments clés dans l’espace AuditIA et préparez un rapport PDF professionnel à partager avec votre client.</p></div>
      <ul class="ds-l-deliver-list">
        <li><strong>Score sur 100</strong><span>Un repère synthétique, à lire avec le détail des critères.</span></li>
        <li><strong>Constats et points à améliorer</strong><span>Les éléments repérés pendant l’analyse, avec leur contexte.</span></li>
        <li><strong>Plan d’action priorisé</strong><span>Des recommandations organisées pour avancer étape par étape.</span></li>
      </ul>
    </div>
  </section>
  <section class="ds-l-wrap ds-l-process" aria-labelledby="lProcess">
    <h2 id="lProcess" class="ds-l-h2">Simple, de la recherche au rapport</h2>
    <ol class="ds-l-steps">${steps.map(([num,title,text]) => `<li><span class="ds-l-step-num">${num}</span><div><h3>${title}</h3><p>${text}</p></div></li>`).join('')}</ol>
    <p class="ds-l-disclaimer">Les résultats dépendent des informations accessibles et des services connectés. Un score est un indicateur d’aide à la décision, pas une garantie de positionnement Google ni de croissance commerciale.</p>
  </section>`;
}

function cta() {
  return `<section class="ds-l-wrap"><div class="ds-l-banner">
    <div class="ds-l-banner__text"><h2>Passez à l’action avec AuditIA</h2><p>Obtenez un audit professionnel et un plan personnalisé pour développer votre activité.</p></div>
    ${storefrontSvg('fleuriste', 80)}
    ${scrollBtn('connexion', 'Lancer un audit maintenant', 'ds-btn ds-btn--sun ds-l-btn ds-l-btn--lg')}
  </div></section>`;
}

function about() {
  return `<section class="ds-l-wrap ds-l-about" id="apropos" aria-labelledby="lAbout">
    <h2 id="lAbout" class="ds-l-h2">À propos</h2>
    <p>AuditIA, par WebbIA, est un assistant de visibilité locale : il analyse la présence en ligne d’un commerce (fiche Google, site web, référencement, visibilité dans les outils d’IA), puis prépare un rapport PDF et un plan d’action.</p>
  </section>`;
}

export function landingScreen({ loginCard }) {
  return `<div class="ds-landing">
    ${header()}
    <main>
      ${hero()}
      ${why()}
      ${forWho()}
      ${auditDetails()}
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
