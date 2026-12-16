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
