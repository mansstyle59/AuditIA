// AuditIA — recherche d'entreprise par SIRET ou SIREN dans le registre officiel de l'État.
// API « Recherche d'entreprises » (annuaire des entreprises) : publique, gratuite, sans clé, CORS ouvert.
// Le navigateur l'appelle directement : aucune fonction serveur, aucun secret.
// Sert à retrouver une entreprise que Google Places ne remonte pas (fiche absente ou sans adresse).

const SIRENE_BASE = 'https://recherche-entreprises.api.gouv.fr/search';

// Nettoyage : on ne garde que les chiffres (les espaces de saisie sont ignorés).
export function cleanSiret(value) {
  return String(value || '').replace(/\D/g, '');
}

// Format valide : SIRET = 14 chiffres, SIREN = 9 chiffres.
export function isValidSiret(value) {
  const n = cleanSiret(value);
  return n.length === 14 || n.length === 9;
}

// Catégorie AuditIA déduite du code activité (NAF/APE) du registre.
export function categoryFromNaf(naf) {
  const code = String(naf || '').trim();
  if (/^55/.test(code)) return 'Hébergement'; // hôtels et hébergement
  if (/^56/.test(code)) return 'Restaurant'; // restauration
  if (/^(41|42|43)/.test(code)) return 'Artisan'; // construction et travaux
  if (/^45/.test(code)) return 'Automobile'; // commerce et réparation de véhicules
  if (/^(46|47)/.test(code)) return 'Commerce'; // commerce de gros et de détail
  if (/^96/.test(code)) return 'Beauté & bien-être'; // coiffure, soins de beauté, autres services personnels
  return 'Autre';
}

// Libellés d'activité courants, pour afficher autre chose qu'un code.
const NAF_LABELS = {
  '43.21A': 'Travaux d’installation électrique',
  '43.22A': 'Plomberie, chauffage',
  '43.22B': 'Plomberie, chauffage',
  '56.10A': 'Restauration traditionnelle',
  '56.10C': 'Restauration rapide',
  '47.11F': 'Commerce de détail',
  '96.02A': 'Coiffure',
  '96.02B': 'Soins de beauté',
  '45.20A': 'Entretien et réparation de véhicules',
  '55.10Z': 'Hôtels et hébergement similaire',
};

// Dirigeant principal du registre (personne physique) : « Prenoms NOM » remis en casse lisible.
const titleCase = v => String(v || '').toLowerCase().replace(/(^|[\s'’-])([a-zà-ÿ])/g, (m, a, b) => a + b.toUpperCase());
export function leaderOf(result) {
  const d = Array.isArray(result && result.dirigeants) ? result.dirigeants.find(x => x && x.nom) : null;
  return d ? (titleCase(d.prenoms) + ' ' + titleCase(d.nom)).trim() : '';
}

// Codes activité (NAF) de l'annuaire pour chaque métier proposé par AuditIA : c'est la mécanique
// « annuaire officiel » (la même que Help FormIA), à côté de la recherche Google Places.
export const JOB_NAF = {
  Restaurants: ['56.10A', '56.10B', '56.10C'], 'Pâtisseries': ['10.71D', '47.24Z'], Boulangeries: ['10.71C', '47.24Z'],
  'Cafés': ['56.30Z'], Bars: ['56.30Z'], Boucheries: ['47.22Z', '10.13B'], 'Épiceries': ['47.11B', '47.11C', '47.11D'],
  Traiteurs: ['56.21Z', '10.13B'], Coiffeurs: ['96.02A'], Barbiers: ['96.02A'], 'Instituts de beauté': ['96.02B'],
  Ongleries: ['96.02B'], Fleuristes: ['47.76Z'], Garages: ['45.20A', '45.20B'], Carrossiers: ['45.20A'],
  Plombiers: ['43.22A', '43.22B'], 'Électriciens': ['43.21A'], Peintres: ['43.34Z'], 'Maçons': ['43.99C', '41.20A'],
  Menuisiers: ['43.32A'], Couvreurs: ['43.91B', '43.91A'], Serruriers: ['43.32B'], 'Jardiniers et paysagistes': ['81.30Z'],
  'Hôtels': ['55.10Z'], 'Gîtes et chambres d’hôtes': ['55.20Z'], Pharmacies: ['47.73Z'], Opticiens: ['47.78A'],
  'Vétérinaires': ['75.00Z'], 'Salles de sport': ['93.13Z', '85.51Z'], 'Agences immobilières': ['68.31Z'],
  Photographes: ['74.20Z'], Bijouteries: ['47.77Z'], Pressing: ['96.01B'], 'Auto-écoles': ['85.53Z'],
  'Déménageurs': ['49.42Z'], 'Entreprises de nettoyage': ['81.21Z', '81.22Z'], Tatoueurs: ['96.09Z'],
  'Dépannage informatique': ['95.11Z', '95.12Z'],
};

// Recherche dans l'annuaire officiel : un métier (ses codes NAF) dans une commune (code INSEE), page par page.
// Renvoie { rows, total, pages } ; les entreprises présentes sous deux codes ne sont gardées qu'une fois.
export async function searchAnnuaire({ job, commune, page = 1 }) {
  const codes = JOB_NAF[job] || [];
  if (!codes.length || !commune) return { rows: [], total: 0, pages: 0 };
  const lists = await Promise.all(codes.map(async code => {
    let res;
    try {
      res = await fetch(SIRENE_BASE + '?activite_principale=' + encodeURIComponent(code) + '&code_commune=' + encodeURIComponent(commune) + '&etat_administratif=A&per_page=25&page=' + page, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(12000),
      });
    } catch (e) {
      throw new Error('L’annuaire officiel ne répond pas. Vérifiez votre connexion, puis réessayez.');
    }
    if (!res.ok) throw new Error('L’annuaire officiel a refusé la recherche (' + res.status + '). Réessayez dans un instant.');
    return (await res.json().catch(() => null)) || { results: [], total_results: 0, total_pages: 0 };
  }));
  const seen = new Set(), rows = [];
  let total = 0, pages = 0;
  lists.forEach(d => {
    total += d.total_results || 0; pages = Math.max(pages, d.total_pages || 0);
    (d.results || []).forEach(r => { const b = sireneToBusiness(r); if (b && b.siret && !seen.has(b.siret)) { seen.add(b.siret); rows.push(b); } });
  });
  rows.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  return { rows, total, pages };
}

// Transforme un résultat brut de l'API en fiche entreprise exploitable par l'interface.
// Pur et testable : aucun réseau ici.
export function sireneToBusiness(result) {
  if (!result || typeof result !== 'object') return null;
  const siege = result.siege || {};
  // Établissement correspondant au SIRET cherché, sinon le siège.
  const match = Array.isArray(result.matching_etablissements)
    ? result.matching_etablissements.find(e => e && e.est_siege) || result.matching_etablissements[0]
    : null;
  const etab = match && match.siret ? match : siege;
  const tradeName = (Array.isArray(etab.liste_enseignes) && etab.liste_enseignes[0]) || etab.nom_commercial || siege.nom_commercial || '';
  const legalName = result.nom_complet || result.nom_raison_sociale || '';
  const name = String(tradeName || legalName || '').trim();
  if (!name) return null;
  const naf = etab.activite_principale || result.activite_principale || '';
  const closed = (etab.etat_administratif || result.etat_administratif || 'A') !== 'A';
  return {
    name,
    leader: leaderOf(result),
    legalName: String(legalName || '').trim(),
    address: String(etab.adresse || '').trim(),
    city: String(etab.libelle_commune || '').trim(),
    category: categoryFromNaf(naf),
    activity: NAF_LABELS[naf] || '',
    naf,
    siret: String(etab.siret || siege.siret || '').trim(),
    siren: String(result.siren || '').trim(),
    closed,
  };
}

// Recherche par numéro : renvoie la fiche entreprise, ou null si le registre ne connaît pas ce numéro.
// Lève une Error avec un message en français en cas de problème réseau.
export async function searchSirene(number) {
  const q = cleanSiret(number);
  let res;
  try {
    res = await fetch(SIRENE_BASE + '?q=' + encodeURIComponent(q), {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(12000),
    });
  } catch (e) {
    throw new Error('Le registre officiel ne répond pas. Vérifiez votre connexion, puis réessayez.');
  }
  if (!res.ok) throw new Error('Le registre officiel a refusé la recherche (' + res.status + '). Réessayez dans un instant.');
  const data = await res.json().catch(() => null);
  const first = data && Array.isArray(data.results) ? data.results[0] : null;
  return first ? sireneToBusiness(first) : null;
}
