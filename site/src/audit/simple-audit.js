// AuditIA — l'audit en mots simples : le contenu commun de l'écran « Résumé », de l'Audit express et de l'Audit complet.
// Fonction PURE. Chaque phrase s'appuie sur une mesure du dossier ; ce qui n'a pas été mesuré est annoncé comme tel, jamais compté comme un défaut.
import { norm } from '../core/utils.js';

const num = v => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
export const fr = n => String(n).replace('.', ',');
const list = a => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' et ' + a[a.length - 1]);
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const nb = n => ['aucune', 'une', 'deux', 'trois', 'quatre'][n] || String(n);

/* Métier : [indices, un …, des …, ce que le site doit montrer, sujet des photos] */
const JOBS = [
  [/electric/, 'un électricien', 'électriciens', 'vos services, les villes où vous intervenez et un gros bouton pour vous appeler', 'vos chantiers'],
  [/plomb|plumber|chauffag/, 'un plombier', 'plombiers', 'vos services, les villes où vous intervenez et un gros bouton pour vous appeler', 'vos chantiers'],
  [/coiff|ciseau|hair|barb/, 'un salon de coiffure', 'salons de coiffure', 'vos prestations, vos prix et la réservation en ligne', 'vos coiffures'],
  [/beaut|estheti|ongl|nail|\bspa\b|massage/, 'un institut de beauté', 'instituts', 'vos soins, vos prix et la réservation en ligne', 'vos soins et de l’institut'],
  [/boulang|patiss|bakery/, 'une boulangerie', 'boulangeries', 'vos produits, vos horaires et l’itinéraire', 'vos produits'],
  [/fleur|florist/, 'un fleuriste', 'fleuristes', 'vos créations, la commande et la livraison', 'vos bouquets'],
  [/pizz|restaura|brasserie|bistro|\bcafe|\bbar\b|traiteur|snack/, 'un restaurant', 'restaurants', 'votre carte, vos horaires et la réservation', 'vos plats et de la salle'],
  [/garage|car repair|mecani|carross|pneu|automobile/, 'un garage', 'garages', 'vos services, vos horaires et la prise de rendez-vous', 'votre atelier'],
  [/hotel|gite|lodging|heberge|chambre|camping/, 'un hébergement', 'hébergements', 'vos chambres, vos prix et la réservation', 'vos chambres'],
  [/pharmac/, 'une pharmacie', 'pharmacies', 'vos services, vos horaires et l’itinéraire', 'votre pharmacie'],
  [/immobil|real estate/, 'une agence immobilière', 'agences', 'vos biens, votre secteur et l’estimation en ligne', 'votre agence'],
  [/artisan|macon|menuis|peint|couvr|renov|travaux|paysag|serrur|facad/, 'un artisan', 'artisans', 'vos services, les villes où vous intervenez et un gros bouton pour vous appeler', 'vos chantiers'],
];
export function jobOf(c) {
  const d = (c && c.details) || {}, p = s => norm(s).replace(/_/g, ' ');
  const cat = p((c && c.category) || d.category), vague = /artisan|commerce|beaute|autre|alimentation/.test(cat);   // catégorie trop large : le nom est plus précis
  for (const t of [p(d.primaryType), ...(vague ? [p(c && c.name), cat] : [cat, p(c && c.name)])]) { const j = t && JOBS.find(x => x[0].test(t)); if (j) return { one: j[1], many: j[2], site: j[3], photos: j[4] }; }
  return { one: 'un commerce comme le vôtre', many: 'commerces', site: 'ce que vous proposez, vos horaires et un bouton pour vous appeler', photos: 'votre commerce' };
}

/* Adresse affichée ? Une fiche sans rue ne montre que « 11700 Azille, France ». */
export function streetShown(address, city = '') {
  const rest = norm(address).replace(/\b\d{5}\b/g, ' ').replace(norm(city), ' ').replace(/\bfrance\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
  return rest.length >= 4 && /[a-z]{3}/.test(rest);
}

/* Contrôles du site : [défaut en clair, correction en clair], du plus visible au plus technique */
const SITE = [
  ['Performance mobile', 'il est lent sur téléphone', 'l’alléger pour qu’il s’ouvre vite'],
  ['Compatible mobile', 'il ne semble pas prévu pour le téléphone', 'l’adapter au téléphone'],
  ['Prise de contact en ligne', 'on ne peut ni réserver ni écrire', 'ajouter un bouton pour réserver ou écrire'],
  ['Adresse et horaires en clair', 'l’adresse ou les horaires n’y sont pas écrits clairement', 'écrire l’adresse et les horaires sur la page'],
  ['Site sécurisé (HTTPS)', 'son adresse n’est pas sécurisée', 'activer l’adresse sécurisée'],
  ['Balises SEO (titre + description)', 'il se présente mal dans Google', 'écrire un titre et une phrase clairs avec votre ville'],
  ['Ville dans le titre', 'votre ville n’est pas dans son titre', 'ajouter votre ville dans le titre'],
  ['Contenu lisible sur la page', 'il dit peu de choses sur votre métier', 'décrire vos services et votre secteur'],
  ['Données structurées LocalBusiness', 'Google et les assistants le lisent mal', 'ajouter la fiche technique que Google sait lire'],
  ['Description claire', 'il n’a pas de phrase de présentation', 'écrire deux phrases de présentation'],
  ['FAQ détectée', 'il ne répond pas aux questions courantes', 'ajouter quelques questions et réponses'],
  ['Référencement technique (Lighthouse)', 'il a des erreurs techniques', 'corriger ces erreurs'],
  ['Robots IA et robots.txt', 'il bloque certains assistants', 'les autoriser si vous le souhaitez'],
  ['Site web', '', ''],
];
const THEME = {
  google: ['Fiche Google Business', 'Présence reconnue (Google/Maps)', 'Horaires renseignés', 'Téléphone visible', 'Photos sur la fiche Google', 'Cohérence du téléphone', 'Présence sur les mots-clés explorés'],
  site: SITE.map(x => x[0]),
  reviews: ['Note Google', 'Volume d’avis'],
  else: ['Réseaux sociaux reliés', 'Présence dans les annuaires détectés', 'Présence sur plusieurs réseaux'],
};
export const gainText = g => (g >= 0.5 ? `Ça ferait monter votre note d’environ ${fr(g)} point${g >= 2 ? 's' : ''}.` : '');

export function simpleAudit(a, c, an) {
  const d = (c && c.details) || {}, si = (a && a.site) || null, diag = an.diag, job = jobOf(c);
  const name = String((c && c.name) || 'Votre commerce').trim(), city = String((c && c.city) || '').trim();
  const cat = Object.fromEntries((diag.categories || []).map(x => [x.id, x])), sc = id => (cat[id] && cat[id].score != null ? Math.round(cat[id].score) : null);
  const items = new Map((diag.items || []).map(x => [x.label, x])), bad = l => { const x = items.get(l); return !!(x && x.measured && x.ok === false); };

  /* ----- Les faits ----- */
  const hasSite = !!String((c && c.website) || d.website || '').trim(), listing = !!(d.place_id || num(d.rating) != null || num(d.reviews));
  const reviews = num(d.reviews), rating = num(d.rating), photos = num(d.photoCount);
  const addr = d.place_id ? streetShown(d.address, city) : null, tel = !!((c && c.phone) || d.phone), hours = Array.isArray(d.hours) && d.hours.length > 0;
  const nets = [...new Set(((si && si.socials) || []).map(x => x && x.net).filter(Boolean))], dirs = [...new Set(((si && si.directories) || []).map(x => x && x.name).filter(Boolean))];
  const rk = ((si && si.rankings) || []).filter(r => r && !r.error), nm = norm(name), top = r => !!r.found && num(r.pos) != null && num(r.pos) <= 10;
  const own = rk.find(r => nm && norm(r.kw).includes(nm)), words = rk.filter(r => r !== own), wordsOk = words.filter(top).length;
  const lost = own ? !top(own) : null;                       // recherche par nom testée, et introuvable en première page
  const near = an.brief && an.brief.neighbours, n = near && near.rows ? near.rows.filter(x => !x.isSelf) : [];
  const shown = [addr && 'votre adresse', tel && 'votre téléphone', hours && 'vos horaires'].filter(Boolean);
  const best = n.length ? Math.max(...n.map(x => x.reviews)) : null;
  const revTxt = reviews == null ? '' : reviews === 0 ? 'aucun avis' : `${reviews} avis`;

  /* ----- Le problème principal : il donne le ton de tout le document ----- */
  const G = sc('google'), R = sc('reputation'), W = sc('website'), E = sc('social'), K = sc('local_seo'), A = sc('geo');
  const problem = !listing ? 'nolisting' : lost || addr === false ? 'hidden' : !hasSite ? 'nosite' : R != null && R < 50 ? 'reviews' : words.length && wordsOk / words.length < 0.5 ? 'words' : W != null && W < 65 ? 'site' : E != null && E < 50 ? 'else' : 'ok';
  const lacks = [addr === false && 'pas d’adresse affichée', reviews === 0 && 'pas d’avis', !hasSite && 'pas de site trouvé'].filter(Boolean);
  const P = {
    nolisting: ['on ne trouve pas votre fiche Google', 'votre fiche Google reste à créer ou à retrouver.', 'Sans fiche Google confirmée, un client qui cherche près de chez lui ne tombe pas sur vous.'],
    hidden: [lost ? 'on ne vous trouve pas' : 'vous êtes difficile à trouver', 'votre fiche existe, mais on a du mal à vous trouver.', `Votre fiche Google existe, mais elle est difficile à trouver${lacks.length ? ' : ' + list(lacks) : ''}.`],
    nosite: ['il manque un site internet', 'une fiche Google en place, mais pas de site pour convaincre.', 'Votre fiche Google fait son travail. Mais un client qui veut en savoir plus ne trouve pas de site à votre nom.'],
    reviews: ['pas assez d’avis pour rassurer', 'vos clients ne parlent pas encore assez de vous.', `Vous avez ${revTxt || 'peu d’avis'}${rating != null ? `, avec une note de ${fr(rating)} sur 5` : ''}. Quand un client compare, il regarde ça en premier.`],
    words: ['les nouveaux clients ne vous voient pas', own && !lost ? 'ceux qui vous connaissent vous trouvent, les autres moins.' : 'les nouveaux clients ont du mal à vous trouver.', wordsOk ? `En cherchant votre métier sans votre nom, on vous voit en première page ${wordsOk} fois sur ${words.length}.` : 'En cherchant votre métier sans votre nom, on ne vous voit pas en première page.'],
    site: ['votre site n’aide pas assez vos clients', 'votre site peut faire bien mieux pour vous.', 'On vous trouve, mais votre site ne donne pas encore tout ce qu’un client cherche.'],
    else: ['on vous voit surtout sur Google', 'vous êtes peu présent ailleurs que sur Google.', 'Votre fiche est en place. Il reste à être présent dans les annuaires et sur les réseaux.'],
    ok: ['une bonne base, à garder', 'une bonne base, à garder et à renforcer.', 'L’essentiel est en place. Il s’agit maintenant de garder l’avance.'],
  }[problem];

  /* ----- Les notes ----- */
  const notes = [];
  if (G != null) notes.push({ id: 'google', label: 'Votre fiche Google', score: G, text: 'C’est la fiche qui s’affiche sur Google et Google Maps : nom, téléphone, horaires, photos.' + (problem === 'hidden' && G >= 60 ? ' **Attention : cette note dit que la fiche est remplie, pas qu’on vous trouve.**' : shown.length === 3 ? ' La vôtre montre votre adresse, votre téléphone et vos horaires.' : '') });
  if (R != null) notes.push({ id: 'reputation', label: 'Vos avis clients', score: R, text: reviews ? `Les étoiles et les commentaires de vos clients. Vous avez ${reviews} avis${rating != null ? `, avec une note de ${fr(rating)} sur 5` : ''}.` : 'Ce sont les étoiles et les commentaires de vos clients sur Google. Ils donnent confiance.' });
  if (W != null) notes.push({ id: 'website', label: 'Votre site internet', score: W, text: hasSite ? 'Ce sont vos pages sur internet : rapides, lisibles sur téléphone, avec les bonnes informations.' : 'On n’a pas trouvé de site à votre nom. Un client ne peut pas y voir ce que vous proposez.' });
  if (E != null) notes.push({ id: 'social', label: 'Annuaires et réseaux sociaux', score: E, text: nets.length + dirs.length ? `On vous a vu ici : ${list([...nets, ...dirs].slice(0, 5))}.` : 'Pages Jaunes, Facebook, Instagram… On ne vous y a pas trouvé. Y être aide les clients à tomber sur vous.' });
  if (K != null) notes.push({ id: 'local_seo', label: 'Être trouvé sur Google', score: K, text: words.length ? (wordsOk ? `Avec les mots que tapent les clients, vous êtes en première page ${wordsOk} fois sur ${words.length}.` : 'Avec les mots que tapent les clients, on ne vous voit pas en première page.') : 'Avec les mots que tapent les clients.' });
  if (A != null) notes.push({ id: 'geo', label: 'Être compris par les assistants', score: A, text: 'ChatGPT, Gemini et les autres : ce qu’ils peuvent lire sur vous.' });
  const no = [K == null && '**Être trouvé sur Google** (les mots que tapent les clients) : pas mesuré cette fois.', A == null && `**Être cité par les assistants (ChatGPT et autres)** : pas mesurable ${hasSite ? 'cette fois' : 'sans site à lire'}.`, W == null && '**Votre site internet** : pas mesuré cette fois.', R == null && '**Vos avis** : pas mesurés cette fois.'].filter(Boolean);
  const unmeasured = (no.length ? no.join(' ') + ' ' : '') + 'Ce qui n’a pas pu être vérifié n’est jamais compté comme un défaut.';

  /* ----- Ce qui va bien, ce qui fait perdre des clients ----- */
  const good = [], lose = [];
  if (listing) good.push(shown.length ? `Votre fiche Google existe, avec ${list(shown)}.` : 'Votre fiche Google existe.');
  if (R != null && R >= 70 && reviews && (rating == null || rating >= 4)) good.push(`Vos clients vous apprécient : ${reviews} avis${rating != null ? `, ${fr(rating)} sur 5` : ''}.`);
  const solid = hasSite && W != null && W >= 70 && !SITE.slice(0, 4).some(([l]) => bad(l));
  if (solid) good.push('Votre site internet donne l’essentiel à vos clients.');
  if (near && near.rank === 1) good.push('Vous avez le plus d’avis parmi les commerces comparés autour de vous.');
  if (words.length && wordsOk === words.length) good.push('Vous êtes en première page sur toutes les recherches testées.');
  if (nets.length + dirs.length >= 3) good.push(`On vous trouve aussi ailleurs : ${list([...nets, ...dirs].slice(0, 4))}.`);
  if (d.sirene && d.sirene.matched) good.push('Votre entreprise est bien enregistrée au registre officiel des entreprises.');
  if (!listing) lose.push('On n’a pas trouvé de fiche Google à votre nom.');
  if (lost) lose.push('On ne vous trouve pas en première page, même en cherchant votre nom.');
  if (addr === false) lose.push('Votre adresse n’est pas affichée sur votre fiche Google.');
  if (listing && !hours && bad('Horaires renseignés')) lose.push('Vos horaires ne sont pas affichés sur votre fiche Google.');
  if (listing && !tel && bad('Téléphone visible')) lose.push('Votre téléphone n’est pas affiché sur votre fiche Google.');
  if (!hasSite) lose.push('On ne trouve pas de site internet à votre nom.');
  if (reviews === 0) lose.push('Vous n’avez aucun avis de client sur Google.');
  else if (reviews != null && bad('Volume d’avis')) lose.push(`Vous avez peu d’avis : ${reviews}${best > reviews ? `, contre ${best} pour le plus commenté autour de vous` : ''}.`);
  if (bad('Note Google') && rating != null) lose.push(`Votre note est de ${fr(rating)} sur 5 : elle peut faire hésiter.`);
  if (words.length && wordsOk < words.length) lose.push(wordsOk ? `Vous êtes absent de la première page dans ${words.length - wordsOk} recherches sur ${words.length}.` : 'On ne vous voit pas en cherchant votre métier sans votre nom.');
  const siteBad = hasSite ? SITE.filter(([l, t]) => t && bad(l)) : [];
  if (siteBad.length) lose.push(`Votre site : ${list(siteBad.slice(0, 2).map(x => x[1]))}.`);
  if (si && !nets.length && !dirs.length) lose.push('On ne vous trouve sur aucun annuaire ni réseau social.');
  else if (si && !dirs.length && bad('Présence dans les annuaires détectés')) lose.push('On ne vous trouve dans aucun annuaire, comme les Pages Jaunes.');

  /* ----- Ce qu'il faut faire : quatre thèmes au plus ----- */
  const acts = an.actions || [], gain = k => Math.round(acts.filter(x => THEME[k].includes(x.label) && x.gain > 0).reduce((t, x) => t + x.gain, 0) * 10) / 10;
  const has = k => acts.some(x => THEME[k].includes(x.label)), actions = [];
  const gMiss = [addr === false && 'votre adresse n’est pas affichée', !hours && bad('Horaires renseignés') && 'vos horaires manquent', !tel && bad('Téléphone visible') && 'votre téléphone manque', photos != null && bad('Photos sur la fiche Google') && (photos ? `il n’y a que ${photos} photo${photos > 1 ? 's' : ''}` : 'il n’y a pas de photo'), bad('Cohérence du téléphone') && 'deux numéros différents circulent', lost && 'même en cherchant votre nom, on ne vous trouve pas en première page', !lost && words.length && wordsOk < words.length && (wordsOk ? `vous n’êtes en première page que ${wordsOk} fois sur ${words.length}` : 'on ne vous voit pas en première page en cherchant votre métier')].filter(Boolean);
  const gDo = [addr === false && 'afficher votre adresse, ou votre zone si vous vous déplacez', !hours && bad('Horaires renseignés') && 'ajouter vos horaires', !tel && bad('Téléphone visible') && 'ajouter votre téléphone', 'détailler vos services', photos != null && photos < 10 && `ajouter des photos de ${job.photos}`, 'écrire votre nom exactement pareil partout'].filter(Boolean).slice(0, 4);
  if (!listing) actions.push({ id: 'google', title: 'Créer ou retrouver votre fiche Google', short: 'c’est elle qui s’affiche quand on cherche près de chez soi', today: 'on n’a pas trouvé de fiche Google à votre nom.', todo: 'créer ou récupérer la fiche, puis la compléter avec l’adresse, le téléphone, les horaires et des photos.', gain: gain('google') });
  else if (gMiss.length) actions.push({ id: 'google', title: problem === 'hidden' ? 'Rendre votre fiche Google trouvable' : 'Compléter votre fiche Google', short: list(gDo.slice(0, 2)), today: `${gMiss.slice(0, 2).join(', et ')}.`, todo: `${list(gDo)}.`, gain: gain('google') });
  if (!hasSite) actions.push({ id: 'site', title: 'Avoir un site internet', short: `${job.site}`, today: 'on ne trouve pas de site à votre nom. Un client qui veut en savoir plus ne trouve rien qui vous présente.', todo: `un site simple avec ${job.site}.`, gain: gain('site') });
  else if (siteBad.length) actions.push({ id: 'site', title: 'Améliorer votre site internet', short: siteBad[0][2], today: `${list(siteBad.slice(0, 3).map(x => x[1]))}.`, todo: `${list(siteBad.slice(0, 3).map(x => x[2]))}.`, gain: gain('site') });
  if (has('reviews')) actions.push({ id: 'reviews', title: 'Avoir plus d’avis de clients contents', short: 'en demander un à chaque client satisfait, et répondre à tous', today: reviews === 0 ? 'vous n’avez aucun avis. Sans étoiles, les clients hésitent.' : `vous avez ${revTxt || 'peu d’avis'}${rating != null ? ` et ${fr(rating)} sur 5` : ''}.`, todo: 'demander un avis à chaque client content, et répondre à chaque avis reçu.', gain: gain('reviews') });
  if (has('else')) {
    const none = !nets.length && !dirs.length;
    actions.push({ id: 'else', title: 'Être présent là où les gens cherchent', short: dirs.some(x => /jaunes/i.test(x)) ? 'd’autres annuaires de votre métier, et vos réseaux reliés entre eux' : 'les Pages Jaunes, les annuaires de votre métier et une page sur les réseaux', today: none ? 'on ne vous trouve sur aucun annuaire ni réseau social.' : `on vous voit seulement ici : ${list([...nets, ...dirs].slice(0, 4))}.`, todo: list([!dirs.length || bad('Présence dans les annuaires détectés') ? (dirs.some(x => /jaunes/i.test(x)) ? 'vous inscrire sur d’autres annuaires de votre métier' : 'vous inscrire sur les annuaires, comme les Pages Jaunes,') : '', nets.length ? 'relier vos réseaux à votre fiche et à votre site' : 'ouvrir une page simple sur les réseaux sociaux'].filter(Boolean)) + '.', gain: gain('else') });
  }
  // D'abord l'action qui répond au problème principal, ensuite ce qui rapporte le plus de points
  const lead = { nolisting: 'google', hidden: 'google', words: 'google', nosite: 'site', site: 'site', reviews: 'reviews', else: 'else' }[problem];
  actions.sort((x, y) => (y.id === lead) - (x.id === lead) || y.gain - x.gain);
  const SHORT = { google: 'votre fiche Google', site: 'le site internet', reviews: 'les avis', else: 'les annuaires et les réseaux' }, sh = actions.map(x => SHORT[x.id]);
  const flat = ids => list(ids.flatMap(id => (id === 'else' ? ['les annuaires', 'les réseaux'] : [SHORT[id]])));
  const order = [['D’abord', cap(sh[0] || 'garder votre fiche à jour')], ['Ensuite', cap(sh[1] || 'demander des avis régulièrement')], ['En continu', cap(flat(actions.slice(2).map(x => x.id)) || 'les avis et les photos')]];

  /* ----- Concurrents ----- */
  let rivals = null;
  if (n.length && reviews != null) {
    const o = n.slice().sort((x, y) => y.reviews - x.reviews).slice(0, 3), rows = [...o, { name, reviews, rating, isSelf: true }].sort((x, y) => y.reviews - x.reviews || (x.isSelf ? 1 : -1));
    const first = rows[0].isSelf, second = first ? o[0] : null, gap = first ? reviews - second.reviews : best - reviews;
    rivals = { rows, total: near.total, first,
      title: reviews === 0 ? 'Vos concurrents ont des avis, vous non' : first ? 'Vous êtes en tête pour les avis' : 'Vos concurrents ont plus d’avis que vous',
      head: first ? 'Vous êtes en tête pour les avis, gardez l’avance' : reviews === 0 ? 'Vos concurrents ont des avis, vous non' : 'Vos concurrents ont plus d’avis que vous',
      note: first ? `**${gap <= 5 ? 'C’est serré' : 'Vous avez de l’avance'} :** ${reviews} avis pour vous, ${second.reviews} pour ${second.name}. Continuez à en demander.` : `**L’écart :** ${reviews === 0 ? 'aucun avis' : reviews + ' avis'} pour vous, ${best} pour ${rows[0].name}.`,
      intro: `${first ? 'Vous avez le plus d’avis du secteur comparé.' : 'Quand un client compare, il regarde les étoiles et le nombre d’avis.'} On a comparé ${near.total} commerces autour de vous, classés ci-dessous par nombre d’avis (ce n’est pas l’ordre d’affichage sur Google Maps).` };
  }

  const N = actions.length, score = an.hasScore ? Math.round(an.score) : null, label = an.label ? an.label.t : 'Note non calculable';
  const low = notes.filter(x => x.score < 50).sort((x, y) => x.score - y.score).slice(0, 2), LOW = { google: 'votre fiche Google', reputation: 'vos avis', website: 'votre site', social: 'les annuaires et les réseaux', local_seo: 'les recherches par métier', geo: 'les assistants' };
  const boxes = [listing && G >= 60 && ['Votre fiche Google est en place', shown.length ? `${cap(list(shown.map(s => s.replace(/^(votre|vos) /, ''))))} : un client peut vous joindre.` : 'Elle existe et peut être complétée.'], R >= 60 && reviews && (rating == null || rating >= 4) && ['Vos clients vous apprécient', `${reviews} avis${rating != null ? `, note de ${fr(rating)} sur 5` : ''}.`], solid && ['Votre site est utile', 'Il donne l’essentiel à vos clients.'], nets.length + dirs.length >= 2 && ['On vous voit ailleurs', `${cap(list([...nets, ...dirs].slice(0, 3)))}.`], d.sirene && d.sirene.matched && ['Votre entreprise est vérifiable', 'Elle est bien inscrite au registre officiel.']].filter(Boolean).slice(0, 2);
  return {
    name, city, job, score, label, tone: an.label ? an.label.c : 'none', problem, headline: P[1], problemTitle: P[0], lead: P[2],
    measured: diag.measuredCount, total: diag.totalCount, address: String(d.address || '').trim(), phone: String((c && c.phone) || d.phone || '').trim(), category: String((c && c.category) || d.category || '').trim(),
    notes, unmeasured, good: good.slice(0, 4), lose: lose.slice(0, 6), actions, order, rivals, boxes,
    facts: [reviews != null ? [String(reviews), `avis de clients sur Google${best != null && best > reviews ? `. Le plus commenté autour de vous en a ${best}` : near && near.rank === 1 ? '. Vous êtes en tête du secteur comparé' : ''}`] : null, G != null ? [`${G} / 100`, `votre fiche Google : ${addr === false ? 'elle existe, mais sans adresse affichée' : G >= 80 ? 'elle est bien remplie' : 'elle peut être mieux remplie'}`] : null, hasSite && W != null ? [`${W} / 100`, 'votre site internet'] : null].filter(Boolean).slice(0, 2),
    meaning: `${P[2]}${low.length ? ` Vos notes les plus basses : ${list(low.map(x => `${LOW[x.id]} (${x.score}/100)`))}.` : ''} ${problem === 'ok' ? `Un client qui compare plusieurs ${job.many} a de bonnes raisons de vous choisir.` : `Concrètement, un client qui compare plusieurs ${job.many} a moins de raisons de vous choisir, vous.`}`,
    count: N, countWord: cap(nb(N)), countLow: nb(N), themes: flat(actions.map(x => x.id)),
    recap: `${P[2]} ${N ? 'Ça se corrige.' : 'Continuez comme ça.'}`, photos,
  };
}
