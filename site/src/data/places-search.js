// AuditIA — logique pure de la recherche de commerces et d’entreprises (aucun réseau, aucun affichage).
import { norm } from '../core/utils.js';
import { nearbyOpportunity, parseNaturalLanguageTarget } from '../api/places-model.js';

export const CATEGORIES = ['Commerce', 'Restaurant', 'Artisan', 'Beauté & bien-être', 'Automobile', 'Hébergement', 'Autre'];

// Analyse la phrase avec parseNaturalLanguageTarget (inchangé). Ses règles d'activité utilisent \b, qui ne reconnaît pas
// une lettre accentuée en début ou fin de mot (« Électriciens », « café ») : on retente alors sans accents,
// uniquement pour trouver le type d'activité. Le texte envoyé à Google garde ses accents.
export function parseTarget(raw) {
  const parsed = parseNaturalLanguageTarget(raw);
  if (!parsed.type) {
    const plain = parseNaturalLanguageTarget(String(raw || '').normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
    if (plain.type) parsed.type = plain.type;
  }
  return parsed;
}

// Recherche guidée (métier, ville)
export const JOBS = ['Restaurants', 'Pâtisseries', 'Boulangeries', 'Cafés', 'Bars', 'Boucheries', 'Épiceries', 'Traiteurs', 'Coiffeurs', 'Barbiers', 'Instituts de beauté', 'Ongleries', 'Fleuristes', 'Garages', 'Carrossiers', 'Plombiers', 'Électriciens', 'Peintres', 'Maçons', 'Menuisiers', 'Couvreurs', 'Serruriers', 'Jardiniers et paysagistes', 'Hôtels', 'Gîtes et chambres d’hôtes', 'Pharmacies', 'Opticiens', 'Vétérinaires', 'Salles de sport', 'Agences immobilières', 'Photographes', 'Bijouteries', 'Pressing', 'Auto-écoles', 'Déménageurs', 'Entreprises de nettoyage', 'Tatoueurs', 'Dépannage informatique'];
// Métiers sans catégorie Google exploitable pour le balayage par types : la recherche guidée par ville passe
// alors par la recherche texte (« Photographes Narbonne »), précise. Leurs catégories JOB_TYPES ne servent
// qu’à l’onglet « Près de moi », où le résultat reste approximatif pour ces métiers-là.
export const TEXT_JOBS = ['Maçons', 'Menuisiers', 'Jardiniers et paysagistes', 'Opticiens', 'Photographes', 'Auto-écoles', 'Entreprises de nettoyage', 'Tatoueurs'];
// Tri des résultats déjà reçus : aucun nouvel appel à Google
export const VIEWS = [['', 'Tous', () => true], ['noSite', 'Sans site web', p => !p.website], ['low', 'Note sous 4', p => p.rating != null && p.rating < 4], ['few', 'Moins de 30 avis', p => Number(p.reviews || 0) < 30]];

// Meilleur potentiel d'abord ; les commerces déjà suivis passent à la fin.
export function sortProspects(rows, clients) {
  const key = p => (findDuplicate(clients, p) ? -1 : nearbyOpportunity(p).score);
  return rows.map(p => [key(p), p]).sort((a, b) => b[0] - a[0] || (a[1].reviews || 0) - (b[1].reviews || 0)).map(x => x[1]);
}

// Filtres reconnus dans la phrase (mêmes règles que l'ancienne interface) appliqués aux résultats Google.
export function applyFilters(rows, parsed) {
  let out = rows;
  if (parsed.noWebsite) out = out.filter(p => !p.website);
  if (parsed.lowRating) out = out.filter(p => p.rating != null && p.rating < 4);
  if (parsed.minReviews) out = out.filter(p => Number(p.reviews || 0) >= parsed.minReviews);
  return { rows: out, removed: rows.length - out.length };
}

export function filterLabels(parsed) {
  const l = [];
  if (parsed.noWebsite) l.push('Sans site web');
  if (parsed.lowRating) l.push('Note sous 4/5');
  if (parsed.minReviews) l.push('Au moins ' + parsed.minReviews + ' avis');
  return l;
}

// Doublon : même identifiant Google (place_id), sinon même nom et même ville (accents et casse ignorés).
export function findDuplicate(clients, candidate) {
  const pid = String(candidate.placeId || '');
  const name = norm(candidate.name), city = norm(candidate.city);
  for (const c of clients || []) {
    const d = c.details || {};
    if (pid && String(d.place_id || '') === pid) return { client: c, reason: 'place_id' };
  }
  if (!name) return null;
  for (const c of clients || []) {
    if (norm(c.name) !== name) continue;
    const cc = norm(c.city);
    if (!city || !cc || cc === city) return { client: c, reason: 'nom_ville' };
  }
  return null;
}

export function normalizeWebsite(value) {
  const w = String(value || '').trim();
  if (!w) return null;
  return /^https?:\/\//i.test(w) ? w : 'https://' + w;
}

// Ligne `clients` à enregistrer : mêmes colonnes et même structure `details` que l'ancienne interface.
export function clientRowFromPlace(place, userId, over = {}, source = 'Google Places') {
  const website = normalizeWebsite(over.website != null ? over.website : place.website);
  const name = String(over.name != null ? over.name : place.name || '').trim();
  const city = String(over.city != null ? over.city : (place.city || place.address || '')).trim();
  const category = String(over.category || place.category || 'Autre').trim() || 'Autre';
  return {
    user_id: userId, name, city, category, website, phone: place.phone || null,
    details: {
      place_id: place.placeId || null, address: place.address || '', category, primaryType: place.primaryType || '',
      phone: place.phone || null, rating: place.rating == null ? null : place.rating, reviews: place.reviews || 0,
      status: place.status || '', hours: place.hours || null, website: website || place.website || null,
      editorialSummary: place.summary || '', photoCount: place.photoCount == null ? null : place.photoCount,
      domainCreated: null, source, fetchedAt: new Date().toISOString(),
    },
  };
}

// Ajout sans fiche Google (saisie libre) : seuls les champs du formulaire sont enregistrés.
export function clientRowFromForm(f, userId) {
  return {
    user_id: userId, name: String(f.name || '').trim(), city: String(f.city || '').trim(),
    category: String(f.category || 'Autre').trim() || 'Autre', website: normalizeWebsite(f.website),
  };
}

// Ajout depuis le registre officiel (recherche par SIRET, sans fiche Google) :
// les coordonnées officielles sont conservées dans `details`, avec le SIRET et le SIREN.
export function clientRowFromSirene(b, userId) {
  const category = String(b.category || 'Autre').trim() || 'Autre';
  return {
    user_id: userId, name: String(b.name || '').trim(), city: String(b.city || '').trim(),
    category, website: null, phone: null,
    details: {
      place_id: null, address: b.address || '', category, primaryType: '', phone: null,
      rating: null, reviews: 0, status: b.closed ? 'CLOSED_PERMANENTLY' : '', hours: null,
      website: null, editorialSummary: '', photoCount: null, domainCreated: null,
      siret: b.siret || '', siren: b.siren || '',
      source: 'Registre officiel (SIRET)', fetchedAt: new Date().toISOString(),
    },
  };
}
