// AuditIA — résumé client : traduit un audit en phrases simples, à lire ou à montrer en une minute.
// Fonction PURE. Règle absolue : chaque chiffre vient du dossier. Une donnée absente donne « pas mesuré », jamais un défaut.
import { norm } from '../core/utils.js';

const num = v => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const fr = n => String(n).replace('.', ',');
const pl = (n, one, many) => (n > 1 ? many : one);
const list = a => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' et ' + a[a.length - 1]);

/* Contrôles techniques → langage d'un commerçant : le problème, pourquoi ça compte, ce qu'on fait. */
const PLAIN = {
  'Fiche Google Business': ['Votre fiche Google n’est pas confirmée', 'C’est elle qui s’affiche sur Google et dans Maps quand on vous cherche.', 'Créer ou récupérer la fiche Google, puis la compléter.'],
  'Site web': ['Aucun site web n’est renseigné', 'Un client qui hésite n’a nulle part où vérifier vos services et vos prix.', 'Créer une page simple : services, horaires, téléphone, itinéraire.'],
  'Site sécurisé (HTTPS)': ['Votre site n’est pas en adresse sécurisée', 'Les navigateurs peuvent afficher « Non sécurisé » à vos visiteurs.', 'Activer le certificat de sécurité.'],
  'Note Google': ['Votre note Google est sous 4 sur 5', 'C’est l’une des premières choses qu’un client compare.', 'Répondre aux avis et solliciter les clients satisfaits.'],
  'Volume d’avis': ['Vous avez peu d’avis Google', 'Plus d’avis récents rassurent ceux qui ne vous connaissent pas.', 'Demander un avis à chaque client content, avec un QR code en caisse.'],
  'Horaires renseignés': ['Vos horaires n’apparaissent pas', 'Un client qui ne sait pas si c’est ouvert peut aller ailleurs.', 'Ajouter les horaires, jours fériés compris.'],
  'Téléphone visible': ['Votre téléphone n’apparaît pas', 'Impossible de vous appeler depuis le résultat Google.', 'Ajouter le numéro sur la fiche.'],
  'Performance mobile': ['Votre site est lent sur téléphone', 'Un visiteur pressé peut repartir avant que la page s’affiche.', 'Alléger les images et la page d’accueil.'],
  'Référencement technique (Lighthouse)': ['Votre site a des erreurs techniques pour Google', 'Elles compliquent la lecture de vos pages par Google.', 'Corriger les points relevés par l’outil de Google.'],
  'Balises SEO (titre + description)': ['Votre site se présente mal dans Google', 'Le titre et la phrase affichés sous votre lien sont absents ou incomplets.', 'Écrire un titre et une description clairs, avec la ville.'],
  'Compatible mobile': ['Votre site ne semble pas prévu pour le téléphone', 'C’est là que beaucoup de clients vous cherchent.', 'Adapter l’affichage au mobile.'],
  'Réseaux sociaux reliés': ['Vos réseaux ne sont pas reliés à votre site', 'Vos visiteurs ne voient pas que vous êtes actif.', 'Ajouter les liens sur le site.'],
  'Photos sur la fiche Google': ['Votre fiche Google a peu de photos', 'Les photos aident un client à se projeter avant de venir.', 'Ajouter devanture, intérieur, produits et équipe.'],
  'Prise de contact en ligne': ['On ne peut pas réserver ni écrire depuis votre site', 'Le soir ou le dimanche, la demande est perdue.', 'Ajouter un bouton réserver, écrire ou WhatsApp.'],
  'Présence sur les mots-clés explorés': ['On ne vous trouve pas dans les recherches testées', 'Ceux qui ne connaissent pas votre nom tombent sur d’autres commerces.', 'Travailler la fiche Google et des pages « activité + ville ».'],
  'Présence reconnue (Google/Maps)': ['Votre fiche Google n’est pas confirmée', 'C’est elle qui s’affiche sur Google et dans Maps quand on vous cherche.', 'Créer ou récupérer la fiche Google, puis la compléter.'],
  'Données structurées LocalBusiness': ['Google et les IA lisent mal votre site', 'Il manque la carte d’identité technique : qui, où, quand, quel numéro.', 'Ajouter au site une fiche technique que Google et les IA savent lire.'],
  'Contenu lisible sur la page': ['Votre page d’accueil dit peu de choses', 'Google et les IA ont peu de texte pour comprendre votre métier.', 'Décrire vos services, votre zone et vos points forts.'],
  'Adresse et horaires en clair': ['Adresse ou horaires introuvables dans le texte du site', 'Le client les cherche en premier, les IA aussi.', 'Écrire l’adresse et les horaires en toutes lettres sur la page.'],
  'Cohérence du téléphone': ['Deux numéros différents circulent', 'Un client peut appeler le mauvais numéro.', 'Mettre le même numéro partout.'],
  'Ville dans le titre': ['Votre ville n’est pas dans le titre du site', 'Google relie moins bien votre site à votre ville.', 'Ajouter activité + ville dans le titre.'],
  'Description claire': ['Votre site n’a pas de phrase de présentation pour Google', 'Google en choisit une à votre place.', 'Écrire deux phrases avec l’activité et la ville.'],
  'Présence dans les annuaires détectés': ['Vous êtes peu présent dans les annuaires', 'Ce sont autant d’endroits où un client peut vous trouver.', 'S’inscrire sur les annuaires utiles à votre métier.'],
  'Présence sur plusieurs réseaux': ['Vous êtes peu visible sur les réseaux', 'Des clients y vérifient si le commerce est actif.', 'Ouvrir ou relier Facebook et Instagram.'],
  'Robots IA et robots.txt': ['Votre site bloque certains assistants IA', 'Ils peuvent ne pas lire votre site.', 'Autoriser les assistants IA à lire le site, si vous le souhaitez.'],
  'FAQ détectée': ['Votre site ne répond pas aux questions courantes', 'Ce sont ces réponses que les IA reprennent.', 'Ajouter 4 à 6 questions de vrais clients.'],
};
/* Ordre de présentation : ce qui fait perdre un client tout de suite d'abord, la technique ensuite. */
const ORDER = ['Fiche Google Business', 'Présence reconnue (Google/Maps)', 'Site web', 'Horaires renseignés', 'Téléphone visible', 'Note Google', 'Présence sur les mots-clés explorés', 'Volume d’avis', 'Performance mobile', 'Compatible mobile', 'Prise de contact en ligne', 'Cohérence du téléphone', 'Adresse et horaires en clair', 'Photos sur la fiche Google', 'Site sécurisé (HTTPS)', 'Données structurées LocalBusiness', 'Balises SEO (titre + description)', 'Description claire', 'Contenu lisible sur la page', 'Présence sur plusieurs réseaux', 'Présence dans les annuaires détectés', 'Réseaux sociaux reliés', 'Ville dans le titre', 'Référencement technique (Lighthouse)', 'FAQ détectée', 'Robots IA et robots.txt'];
const TIME = { '15 min': 'environ 15 minutes', '1 h': 'environ 1 heure', Projet: 'un petit projet', Continu: 'un effort régulier' };

export const plainTitle = label => (PLAIN[label] ? PLAIN[label][0] : '');

function neighbours(si, d) {
  const cp = si && si.competitors;
  if (!cp || !Array.isArray(cp.list) || !cp.list.length) return null;
  const others = cp.list.filter(x => !x.isSelf);
  if (!others.length) return null;
  const total = num(cp.total) || cp.list.length, avgAll = num(cp.averageReviews), mine = num(d.reviews);
  const selfIn = !!cp.selfRank && mine != null;
  // Moyenne des AUTRES commerces : on retire le commerce audité quand il fait partie du groupe comparé
  const count = selfIn ? total - 1 : total;
  const avgReviews = avgAll == null || count < 1 ? null : Math.max(0, Math.round((avgAll * total - (selfIn ? mine : 0)) / count));
  const rank = num(cp.selfRank);
  const rowOf = x => ({ name: String(x.name || 'Commerce'), reviews: num(x.reviews) || 0, rating: num(x.rating), isSelf: !!x.isSelf, rank: num(x.rank) });
  // Schéma lisible en rendez-vous : les 3 premiers, puis les voisins directs du commerce audité, avec son rang.
  let rows;
  if (rank && rank > 4 && Array.isArray(cp.around) && cp.around.length) {
    const tops = cp.list.filter(x => (num(x.rank) || 99) <= 3).map(rowOf);
    const around = cp.around.map(rowOf).sort((a, b) => (a.rank || 0) - (b.rank || 0)).filter(x => !tops.some(t => t.rank === x.rank));
    rows = around.length ? [...tops, { gap: true }, ...around] : cp.list.slice(0, 8).map(rowOf);
  } else {
    rows = cp.list.slice(0, 8).map(rowOf);
  }
  const r10 = num(cp.reviewsAtRank10);
  return {
    count, avgReviews, rank, total,
    withSite: others.filter(x => x.website).length, shown: others.length,
    rows, reviewsAtRank10: r10,
    gapToTop10: rank && rank > 10 && r10 != null && mine != null ? Math.max(0, r10 - mine) : 0,
    inTop10: !!(rank && rank <= 10),
  };
}

export function clientBrief(a, c, an) {
  const d = (c && c.details) || {}, si = (a && a.site) || null, sc = (a && a.scan) || null;
  const name = String((c && c.name) || 'Ce commerce').trim(), city = String((c && c.city) || '').trim();
  const rating = num(d.rating), reviews = num(d.reviews);
  const hasSite = !!String((c && c.website) || d.website || '').trim();
  const hasGoogle = !!(d.place_id || d.address || rating != null || reviews != null);
  const near = neighbours(si, d);
  const page = !!(si && si.pageRead);
  const questions = [];
  const ask = (id, icon, q, tone, short, text, proof = '', line = '') => questions.push({ id, icon, q, tone, short, text, proof, line: line || text });

  /* 1. Est-ce qu'on vous trouve ? — on sépare la recherche par nom (on vous connaît déjà) et par activité (nouveaux clients) */
  const usable = si && Array.isArray(si.rankings) ? si.rankings.filter(r => r && !r.error) : [];
  const nName = norm(name);
  const isName = r => !!nName && norm(r.kw).includes(nName);
  const byName = usable.find(isName), byJob = usable.filter(r => !isName(r));
  const seen = r => !!r.found && num(r.pos) != null && num(r.pos) <= 10;
  if (byJob.length) {
    const ok = byJob.filter(seen).length, miss = byJob.find(r => !seen(r));
    const nameTxt = byName ? (seen(byName) ? 'En tapant votre nom, on vous trouve. ' : 'Même en tapant votre nom, vous n’êtes pas dans les 10 premiers résultats. ') : '';
    ask('found', 'search', 'On vous trouve ?', ok === 0 ? 'bad' : ok / byJob.length >= 0.6 ? 'good' : 'warn', `${ok} sur ${byJob.length}`,
      `${nameTxt}${ok ? `En cherchant votre métier, vous apparaissez en première page ${ok} fois sur ${byJob.length}.` : 'Mais en cherchant votre métier, vous n’apparaissez pas en première page.'.replace(/^Mais e/, nameTxt && seen(byName) ? 'Mais e' : 'E')}`,
      miss ? `Exemple testé sans vous : « ${miss.kw} »` : '',
      ok === byJob.length ? 'Vous êtes en première page sur toutes les recherches testées.' : ok ? `Absent de ${byJob.length - ok} ${pl(byJob.length - ok, 'recherche', 'recherches')} sur ${byJob.length}.` : 'Absent des recherches de nouveaux clients.');
  } else ask('found', 'search', 'On vous trouve ?', hasGoogle ? 'none' : 'bad', hasGoogle ? 'Fiche trouvée' : 'Pas de fiche', hasGoogle ? 'Votre fiche Google existe. Les recherches par métier n’ont pas pu être testées cette fois.' : 'Aucune fiche Google n’est confirmée dans ce dossier : à vérifier ensemble.');

  /* 2. Est-ce qu'on vous fait confiance ? */
  if (rating != null || reviews != null) {
    const avg = near && near.avgReviews;
    const low = (rating != null && rating < 4) || (reviews != null && reviews < 10);
    const high = rating != null && rating >= 4.3 && reviews != null && (avg ? reviews >= avg * 0.8 : reviews >= 50);
    const cmp = avg != null && reviews != null ? (reviews >= avg ? ` C’est au-dessus de la moyenne des ${near.count} commerces comparés (${avg}).` : ` Les ${near.count} commerces comparés autour de vous en ont ${avg} en moyenne.`) : '';
    ask('trust', 'star', 'On vous fait confiance ?', low ? 'bad' : high ? 'good' : 'warn', rating != null ? `${fr(rating)}/5` : `${reviews} avis`,
      `${rating != null ? `Votre note est de ${fr(rating)} sur 5` : 'Vous avez des avis'}${reviews != null ? `, avec ${reviews} avis Google.` : '.'}${cmp}`,
      near && near.rank ? `N° ${near.rank} sur ${near.total} par nombre d’avis (ce n’est pas le classement Google Maps)` : '',
      reviews == null ? '' : avg != null ? `${reviews} avis. Autour de vous : ${avg} en moyenne.` : `${reviews} avis Google.`);
  } else ask('trust', 'star', 'On vous fait confiance ?', 'none', 'Pas mesuré', 'La note et les avis Google n’ont pas été récupérés.');

  /* 3. Votre site donne-t-il envie ? */
  const perf = sc && sc.scores ? num(sc.scores.performance) : null;
  const lcpRaw = sc && sc.metrics ? String(sc.metrics['Plus grand contenu (LCP)'] || '') : '';
  const lcpM = /([\d.,]+)\s*s\b/.exec(lcpRaw.replace(/\u00a0/g, ' '));
  const lcp = lcpM ? num(lcpM[1].replace(',', '.')) : null;
  const legal = page && si.legal != null ? !!si.legal : null;
  if (!hasSite) ask('site', 'globe', 'Votre site donne envie ?', 'bad', 'Pas de site', 'Aucun site web n’est renseigné. Le client n’a que votre fiche Google pour se décider.', near && near.shown ? `${near.withSite} des ${near.shown} commerces les plus commentés autour de vous ont un site` : '', 'Aucun site pour rassurer un client qui hésite.');
  else {
    const pb = [];
    if (page && !(si.tel && si.tel.length)) pb.push('un numéro à toucher pour appeler');
    if (page && !si.hoursOnSite) pb.push('les horaires');
    if (page && si.booking && !si.booking.length && !si.whatsapp) pb.push('un moyen de réserver ou d’écrire');
    const speed = lcp != null ? `Sur téléphone, l’essentiel met ${fr(lcp)} s à s’afficher${lcp > 2.5 ? ' (Google recommande 2,5 s ou moins)' : ', c’est rapide'}.` : perf != null ? `Google note sa vitesse sur téléphone ${perf} sur 100.` : '';
    const missTxt = pb.length ? ` Pas trouvé sur la page lue : ${list(pb)}.` : page ? ' Téléphone, horaires et contact sont bien là.' : '';
    const known = perf != null || lcp != null || page;
    const slow = perf != null ? perf < 50 : lcp != null && lcp > 4, mid = perf != null ? perf < 75 : lcp != null && lcp > 2.5;
    ask('site', 'globe', 'Votre site donne envie ?', !known ? 'none' : slow || pb.length >= 3 ? 'bad' : mid || pb.length ? 'warn' : 'good', lcp != null ? `${fr(lcp)} s` : perf != null ? `${perf}/100` : page ? 'Page lue' : 'Pas mesuré',
      known ? (speed + missTxt).trim() : 'Le site n’a pas pu être lu cette fois : rien n’est compté contre vous.',
      legal === false ? 'Pas de lien « mentions légales » repéré sur la page : elles sont obligatoires sur un site professionnel' : '',
      !known ? '' : [slow || mid ? 'Lent sur téléphone' : perf != null || lcp != null ? 'Rapide sur téléphone' : '', pb.length ? `${pb.length} ${pl(pb.length, 'info manque', 'infos manquent')}` : page ? 'infos utiles présentes' : ''].filter(Boolean).join(', ').replace(/^./, m => m.toUpperCase()) + '.');
  }

  /* 4. Les assistants IA vous comprennent-ils ? */
  const geo = an && an.diag && an.diag.geo ? num(an.diag.geo.score) : null;
  if (!hasSite) ask('ai', 'spark', 'Les IA vous comprennent ?', 'warn', 'Peu d’infos', 'Sans site, les assistants IA n’ont que Google et les annuaires pour parler de vous.', '', 'Sans site, elles savent peu de choses sur vous.');
  else if (!page || geo == null) ask('ai', 'spark', 'Les IA vous comprennent ?', 'none', 'Pas mesuré', 'Le site n’a pas pu être lu cette fois : rien n’est compté contre vous.');
  else {
    const miss = [];
    if (!si.localSchema) miss.push('votre carte d’identité technique');
    if (!(si.addressOnSite && si.hoursOnSite)) miss.push('l’adresse et les horaires écrits en clair');
    if ((num(si.words) || 0) < 150) miss.push('assez de texte sur votre métier');
    ask('ai', 'spark', 'Les IA vous comprennent ?', geo >= 75 ? 'good' : geo >= 50 ? 'warn' : 'bad', `${Math.round(geo)}/100`,
      miss.length ? `Pour bien parler de vous, il manque à ChatGPT ou Gemini : ${list(miss)}.` : 'Ils trouvent sur votre site l’essentiel pour parler de vous.', 'Nous mesurons la lisibilité de votre site, pas les réponses de chaque IA',
      miss.length ? `Il leur manque ${miss.length} ${pl(miss.length, 'info clé', 'infos clés')}.` : 'Elles trouvent l’essentiel sur vous.');
  }

  /* 5. Et ailleurs ? */
  if (si) {
    const nets = [...new Set((si.socials || []).map(x => x && x.net).filter(Boolean))], dirs = [...new Set((si.directories || []).map(x => x && x.name).filter(Boolean))];
    const n = nets.length + dirs.length;
    ask('else', 'share', 'On vous voit ailleurs ?', n >= 4 ? 'good' : n >= 2 ? 'warn' : 'bad', n ? `${n} ${pl(n, 'endroit', 'endroits')}` : 'Rien trouvé',
      n ? `Trouvé : ${list([...nets, ...dirs].slice(0, 6))}.` : 'Aucun réseau social ni annuaire trouvé pendant la recherche. Vous en avez peut-être : à vérifier ensemble.', '', n ? list([...nets, ...dirs].slice(0, 3)) + (n > 3 ? `, et ${n - 3} de plus.` : '.') : 'Aucun réseau ni annuaire trouvé.');
  } else ask('else', 'share', 'On vous voit ailleurs ?', 'none', 'Pas mesuré', 'La recherche de réseaux et d’annuaires n’a pas été lancée.');

  /* Les trois choses à faire d'abord, en mots simples et sans doublon */
  const used = new Set(), priorities = [];
  const todo = ((an && an.actions) || []).filter(x => PLAIN[x.label]).sort((x, y) => ORDER.indexOf(x.label) - ORDER.indexOf(y.label));
  for (const x of todo) {
    const t = PLAIN[x.label]; if (used.has(t[0]) || priorities.length === 3) continue;
    used.add(t[0]);
    priorities.push({ title: t[0], why: t[1], fix: t[2], time: TIME[x.effort] || '' });
  }
  const quick = ((an && an.actions) || []).filter(x => PLAIN[x.label] && (x.effort === '15 min' || x.effort === '1 h')).length;

  const good = questions.filter(x => x.tone === 'good'), known = questions.filter(x => x.tone !== 'none');
  // La phrase d'accroche suit l'étiquette du score, pour ne jamais se contredire
  const lab = an && an.hasScore && an.label ? an.label.c : '';
  const headline = !known.length || !lab ? 'Pas encore assez de données pour conclure.'
    : lab === 'ok' ? 'Votre vitrine en ligne est bien allumée.'
      : lab === 'mid' ? 'Votre vitrine en ligne n’est qu’à moitié allumée.'
        : 'Votre vitrine en ligne est presque éteinte.';

  const strongest = good[0] ? { trust: `votre note de ${rating != null ? fr(rating) + ' sur 5' : 'confiance'}`, found: 'on vous trouve bien sur Google', site: 'votre site est rapide et complet', ai: 'votre site est bien lisible par les IA', else: 'vous êtes présent à plusieurs endroits' }[good[0].id] : '';
  const low = s => (/^(Google|ChatGPT)/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));
  const pitch = [
    `J’ai regardé comment ${name} apparaît en ligne${city ? ' à ' + city : ''}.`,
    strongest ? `Le point fort : ${strongest}.` : '',
    priorities.length ? `Ce qui peut vous coûter des clients : ${low(priorities[0].title)}${priorities[1] ? `, et ${low(priorities[1].title)}` : ''}.` : 'Je n’ai pas relevé de point urgent à corriger.',
    priorities.length ? `Je commencerais par ceci : ${low(priorities[0].fix)}` : '',
  ].filter(Boolean);
  const message = `Bonjour,\n\n${pitch.join(' ')}\n\nJ’ai préparé un rapport clair avec les priorités. Voulez-vous que je vous le présente en 5 minutes ?`;

  const answers = [
    ['« C’est quoi, être visible dans les IA ? »', 'De plus en plus de gens demandent un commerce à ChatGPT ou Gemini. Pour vous citer, l’IA doit trouver des informations claires sur vous.'],
    ['« Vous me garantissez la première place ? »', 'Non, personne ne peut le garantir. On corrige ce qui est mesuré, puis on refait l’audit pour comparer.'],
    ['« J’ai déjà Facebook. »', 'C’est utile pour vos habitués. Mais quelqu’un qui cherche un commerce près de lui passe souvent par Google.'],
    ['« C’est long à faire ? »', quick ? `${quick} ${pl(quick, 'correction demande', 'corrections demandent')} une heure ou moins chacune. Le reste se fait petit à petit.` : 'Cela dépend des points à corriger : on commence par le plus utile.'],
  ];
  return { name, city, headline, score: an && an.hasScore ? an.score : null, label: an && an.label ? an.label.t : '', questions, priorities, neighbours: near, pitch, message, answers };
}
