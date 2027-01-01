// AuditIA — recherche complète de commerces et d’entreprises dans une zone.
// Google renvoie au plus 20 fiches par demande : on interroge famille de métiers par famille, et une zone qui
// en renvoie 20 est redécoupée en quatre, jusqu'à ce que chaque morceau en contienne moins de 20.
// Le nombre de demandes par passage est plafonné (quota du serveur : 10 par minute, 150 par jour) ; le reste attend l'accord de l'utilisateur.
import { nearbyPage, PlacesError, MAX_RESULTS } from './places.js';

export const FAMILIES = [
  ['restaurant', 'cafe', 'bar', 'meal_takeaway', 'pizza_restaurant', 'fast_food_restaurant'],
  ['bakery', 'butcher_shop', 'grocery_store', 'supermarket', 'convenience_store', 'food_store', 'liquor_store'],
  ['hair_salon', 'barber_shop', 'beauty_salon', 'nail_salon', 'spa'],
  ['clothing_store', 'shoe_store', 'jewelry_store', 'gift_shop', 'book_store', 'florist', 'cosmetics_store'],
  ['car_repair', 'car_dealer', 'car_wash', 'tire_shop', 'auto_parts_store'],
  ['plumber', 'electrician', 'painter', 'roofing_contractor', 'locksmith', 'moving_company', 'laundry', 'tailor'],
  ['lodging'],
  ['pharmacy', 'real_estate_agency', 'insurance_agency', 'veterinary_care', 'travel_agency', 'gym', 'physiotherapist'],
  ['store'],
];
export const JOB_TYPES = {
  Restaurants: ['restaurant'], 'Pâtisseries': ['bakery'], Boulangeries: ['bakery'], 'Cafés': ['cafe', 'bar'], Bars: ['bar'], Boucheries: ['butcher_shop'],
  'Épiceries': ['grocery_store', 'convenience_store', 'food_store'], Traiteurs: ['meal_takeaway', 'meal_delivery'],
  Coiffeurs: ['hair_salon', 'barber_shop'], Barbiers: ['barber_shop'], 'Instituts de beauté': ['beauty_salon', 'nail_salon', 'spa'], Ongleries: ['nail_salon'],
  Fleuristes: ['florist'], Garages: ['car_repair', 'tire_shop'], Carrossiers: ['car_repair'], Plombiers: ['plumber'], 'Électriciens': ['electrician'],
  Peintres: ['painter'], 'Maçons': ['home_improvement_store'], Menuisiers: ['home_improvement_store'], Couvreurs: ['roofing_contractor'], Serruriers: ['locksmith'],
  'Jardiniers et paysagistes': ['garden_center'], 'Hôtels': ['lodging'], 'Gîtes et chambres d’hôtes': ['guest_house', 'bed_and_breakfast', 'lodging'],
  Pharmacies: ['pharmacy'], Opticiens: ['store'], 'Vétérinaires': ['veterinary_care'], 'Salles de sport': ['gym'], 'Agences immobilières': ['real_estate_agency'],
  Photographes: ['art_studio', 'store'], Bijouteries: ['jewelry_store'], Pressing: ['laundry'], 'Auto-écoles': ['school'], 'Déménageurs': ['moving_company'],
  'Entreprises de nettoyage': ['store'], Tatoueurs: ['store'], 'Dépannage informatique': ['cell_phone_store', 'electronics_store'],
};
export const CALLS_PER_PASS = 9;
const MIN_RADIUS = 250, PARALLEL = 5;

export const startSweep = ({ lat, lng, radius, job = '' }) => ({
  queue: (JOB_TYPES[job] ? [JOB_TYPES[job]] : FAMILIES).map(types => ({ types, lat, lng, r: radius })), found: new Map(), calls: 0, dense: 0,
  origin: { lat, lng, radius },
});

// Distance en mètres entre deux positions {lat, lng}.
export function distMeters(a, b) {
  if (!a || !b || typeof a.lat !== 'number' || typeof b.lat !== 'number') return null;
  const dLat = (b.lat - a.lat) * 111320, dLng = (b.lng - a.lng) * 111320 * Math.cos(a.lat * Math.PI / 180);
  return Math.round(Math.hypot(dLat, dLng));
}
// Vrai si la fiche est dans le rayon demandé autour du centre (+ 5 % de tolérance) ; sans coordonnées, on la garde.
export const withinRadius = (place, origin) => {
  const d = origin && place ? distMeters(origin, place) : null;
  return d == null || d <= origin.radius * 1.05;
};

// Quatre cercles qui recouvrent entièrement le cercle d'origine
export function splitZone(z) {
  const d = z.r / 2, dLat = d / 111320, dLng = d / (111320 * Math.cos(z.lat * Math.PI / 180));
  return [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => ({ ...z, lat: z.lat + a * dLat, lng: z.lng + b * dLng, r: Math.ceil(z.r * 0.7072) }));
}

/* Un passage : au plus CALLS_PER_PASS demandes, les zones les plus larges d'abord. Modifie et renvoie `sweep`.
   stop : raison d'arrêt prématuré ('rate' = limite par minute, 'day' = quota du jour, 'error' = demandes en échec, à reprendre). */
export async function runPass(getClient, sweep, { page = nearbyPage, onProgress = () => {}, alive = () => true, max = CALLS_PER_PASS } = {}) {
  let left = max, firstError = null, ok = 0; const retry = [];
  sweep.stop = '';
  const worker = async () => {
    while (left > 0 && !sweep.stop && sweep.queue.length && alive()) {
      sweep.queue.sort((a, b) => (b.r - a.r) || ((distMeters(sweep.origin, a) ?? 0) - (distMeters(sweep.origin, b) ?? 0)));
      const z = sweep.queue.shift(); left--;
      try {
        const rows = await page(getClient, z); ok++; sweep.calls++;
        rows.forEach(p => { if (!sweep.found.has(p.placeId)) sweep.found.set(p.placeId, p); });
        if (rows.length >= MAX_RESULTS) { if (z.r > MIN_RADIUS) sweep.queue.push(...splitZone(z)); else sweep.dense++; }
        onProgress(sweep);
      } catch (e) {
        retry.push(z); firstError = firstError || e;
        if (e.kind === 'config') throw e;
        if (e.code === 'rate_limit_exceeded') sweep.stop = 'rate';
        else if (e.code === 'daily_quota_exceeded') sweep.stop = 'day';
      }
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));
  sweep.queue.push(...retry);
  if (!ok && firstError && !sweep.found.size) throw firstError;
  if (retry.length && !sweep.stop) sweep.stop = 'error';
  return sweep;
}

// Commune où se trouve une position (géocodage inverse, service public geo.api.gouv.fr). null si aucune.
export async function communeAt(lat, lng, get = fetch) {
  const u = new URL('https://geo.api.gouv.fr/communes');
  u.searchParams.set('lat', String(lat)); u.searchParams.set('lon', String(lng));
  u.searchParams.set('fields', 'nom,code'); u.searchParams.set('limit', '1');
  const c = new AbortController(), t = setTimeout(() => c.abort(), 8000);
  try {
    const r = await get(u.toString(), { signal: c.signal }); if (!r.ok) return null;
    const list = await r.json();
    return Array.isArray(list) && list[0] && list[0].nom ? list[0].nom : null;
  } catch (e) { return null; } finally { clearTimeout(t); }
}

// Commune française (service public geo.api.gouv.fr) : centre et rayon qui la couvre. null si elle est inconnue.
export async function findTown(input, get = fetch) {
  const cp = (String(input).match(/\b\d{5}\b/) || [])[0], name = String(input).replace(/\d+|[()]/g, ' ').trim();
  const u = new URL('https://geo.api.gouv.fr/communes');
  if (name) u.searchParams.set('nom', name); if (cp) u.searchParams.set('codePostal', cp);
  u.searchParams.set('fields', 'nom,code,centre,surface,codeDepartement'); u.searchParams.set('boost', 'population'); u.searchParams.set('limit', '10');
  const c = new AbortController(), t = setTimeout(() => c.abort(), 8000);
  try {
    const r = await get(u.toString(), { signal: c.signal }); if (!r.ok) throw new Error('http');
    const list = await r.json(), plain = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const x = list.find(v => plain(v.nom) === plain(name)) || (cp && !name ? list[0] : null);
    if (!x || !x.centre) return null;
    return { name: x.nom, code: x.code || '', dep: x.codeDepartement, lng: x.centre.coordinates[0], lat: x.centre.coordinates[1], radius: Math.round(Math.min(12000, Math.max(1500, Math.sqrt((x.surface || 1000) / 100 / Math.PI) * 1350))) };
  } catch (e) { throw new PlacesError('network', 'La ville n’a pas pu être localisée. Vérifiez votre connexion puis réessayez.'); } finally { clearTimeout(t); }
}
