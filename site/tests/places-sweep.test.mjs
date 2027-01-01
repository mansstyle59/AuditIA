import test from 'node:test';
import assert from 'node:assert/strict';
import { startSweep, runPass, splitZone, findTown, communeAt, JOB_TYPES, FAMILIES } from '../src/api/places-sweep.js';
import { JOBS, TEXT_JOBS } from '../src/data/places-search.js';
import { parseNaturalLanguageTarget } from '../src/api/places-model.js';
import { PlacesError } from '../src/api/places.js';

const dist = (a, b) => { const k = 111320, x = (a.lng - b.lng) * k * Math.cos(a.lat * Math.PI / 180), y = (a.lat - b.lat) * k; return Math.hypot(x, y); };
// Faux Google : 20 fiches au plus, les plus proches d'abord
const google = pts => { const f = async (_, z) => { f.n++; return pts.filter(p => z.types.includes(p.t) && dist(z, p) <= z.r).sort((a, b) => dist(z, a) - dist(z, b)).slice(0, 20); }; f.n = 0; return f; };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const C = { lat: 43.18, lng: 3.0 };
const cloud = (n, t, R = 4900) => Array.from({ length: n }, (_, i) => { const a = rnd() * 6.283, d = Math.sqrt(rnd()) * R; return { placeId: t + i, t, lat: C.lat + d * Math.sin(a) / 111320, lng: C.lng + d * Math.cos(a) / (111320 * Math.cos(C.lat * Math.PI / 180)) }; });

test('trouve tous les commerces, bien au-delà de 20', async () => {
  const pts = [...cloud(140, 'restaurant'), ...cloud(55, 'hair_salon'), ...cloud(9, 'plumber')], page = google(pts), sw = startSweep({ ...C, radius: 5000 });
  let guard = 0; while (sw.queue.length && guard++ < 40) await runPass(null, sw, { page });
  assert.equal(sw.queue.length, 0); assert.equal(sw.found.size, pts.length);
});
test('un passage respecte le plafond de demandes et garde le reste en attente', async () => {
  const page = google(cloud(200, 'restaurant')), sw = startSweep({ ...C, radius: 5000 });
  await runPass(null, sw, { page }); assert.equal(page.n, 9); assert.ok(sw.queue.length > 0);
});
test('un métier choisi : une seule demande suffit quand il y a peu de commerces', async () => {
  const page = google(cloud(8, 'florist')), sw = startSweep({ ...C, radius: 5000, job: 'Fleuristes' });
  await runPass(null, sw, { page }); assert.equal(page.n, 1); assert.equal(sw.queue.length, 0); assert.equal(sw.found.size, 8);
});
test('limite atteinte : rien n’est perdu, la zone reste à explorer', async () => {
  let n = 0; const sw = startSweep({ ...C, radius: 5000 });
  await runPass(null, sw, { page: async () => { if (++n > 2) throw new PlacesError('api', 'x', { code: 'rate_limit_exceeded' }); return []; } });
  assert.equal(sw.stop, 'rate'); assert.equal(sw.queue.length + sw.calls, FAMILIES.length);
});
test('échec total : l’erreur est remontée', async () => assert.rejects(runPass(null, startSweep({ ...C, radius: 5000 }), { page: async () => { throw new PlacesError('network', 'x'); } })));
test('les quatre morceaux recouvrent toute la zone', () => { const z = { ...C, r: 5000, types: [] }, q = splitZone(z); cloud(500, 'x', 5000).forEach(p => assert.ok(q.some(k => dist(k, p) <= k.r))); });
test('chaque métier proposé a ses catégories Google', () => JOBS.forEach(j => assert.ok(JOB_TYPES[j], j)));
test('ville : centre, rayon et département ; inconnue : null', async () => {
  const get = async () => ({ ok: true, json: async () => [{ nom: 'Narbonne', centre: { coordinates: [3.0337, 43.1493] }, surface: 17477, codeDepartement: '11' }] });
  const t = await findTown('narbonne', get); assert.equal(t.name, 'Narbonne'); assert.equal(t.lat, 43.1493); assert.ok(t.radius > 7500 && t.radius <= 12000);
  assert.equal(await findTown('Zzz', get), null);
});

test('communeAt retrouve la commune d’une position, null si le service ne répond pas', async () => {
  const get = async () => ({ ok: true, json: async () => [{ nom: 'Azille', code: '11022' }] });
  assert.equal(await communeAt(43.2763, 2.6581, get), 'Azille');
  assert.equal(await communeAt(43.2763, 2.6581, async () => ({ ok: false, json: async () => [] })), null);
  assert.equal(await communeAt(43.2763, 2.6581, async () => { throw new Error('réseau'); }), null);
});

// Types filtrables officiels (Table A, Places API New) parmi ceux qu'AuditIA utilise — vérifiés sur la doc
// Google le 2027-01-01. « general_contractor » n'en fait pas partie : il faisait échouer les recherches
// Maçons et Menuisiers (« Unsupported types »). Aucun type hors de cette liste ne doit partir vers Google.
const TYPES_GOOGLE_OK = new Set(['restaurant', 'cafe', 'bar', 'meal_takeaway', 'meal_delivery', 'pizza_restaurant', 'fast_food_restaurant', 'bakery', 'butcher_shop', 'grocery_store', 'supermarket', 'convenience_store', 'food_store', 'liquor_store', 'hair_salon', 'barber_shop', 'beauty_salon', 'nail_salon', 'spa', 'clothing_store', 'shoe_store', 'jewelry_store', 'gift_shop', 'book_store', 'florist', 'cosmetics_store', 'car_repair', 'car_dealer', 'car_wash', 'tire_shop', 'auto_parts_store', 'plumber', 'electrician', 'painter', 'roofing_contractor', 'locksmith', 'moving_company', 'laundry', 'tailor', 'lodging', 'guest_house', 'bed_and_breakfast', 'pharmacy', 'real_estate_agency', 'insurance_agency', 'veterinary_care', 'travel_agency', 'gym', 'physiotherapist', 'store', 'art_studio', 'school', 'cell_phone_store', 'electronics_store', 'home_improvement_store', 'garden_center', 'hotel', 'lawyer']);
test('aucun type non filtrable n’est envoyé à Google', () => {
  for (const types of [...FAMILIES, ...Object.values(JOB_TYPES)]) types.forEach(t => assert.ok(TYPES_GOOGLE_OK.has(t), t));
  for (const q of ['maçons à Azille', 'menuisiers à Narbonne', 'plombiers à Azille', 'couvreurs à Azille', 'coiffeurs à Azille', 'hôtels à Azille', 'avocats à Azille', 'traiteurs à Azille', 'gîtes à Azille', 'serruriers à Azille']) {
    const ty = parseNaturalLanguageTarget(q).type;
    assert.ok(!ty || TYPES_GOOGLE_OK.has(ty), q + ' → ' + ty);
  }
});
test('Maçons et Menuisiers passent par la recherche texte en ville', () => {
  assert.ok(TEXT_JOBS.includes('Maçons')); assert.ok(TEXT_JOBS.includes('Menuisiers'));
});

test('distance et filtre de rayon : les fiches hors zone sont écartées', async () => {
  const { distMeters, withinRadius } = await import('../src/api/places-sweep.js');
  const centre = { lat: 43.28, lng: 2.65, radius: 10000 };
  assert.ok(distMeters(centre, { lat: 43.28, lng: 2.65 }) === 0);
  assert.ok(withinRadius({ lat: 43.30, lng: 2.66 }, centre));
  assert.equal(withinRadius({ lat: 43.45, lng: 2.90 }, centre), false); // ~25 km : hors rayon malgré le découpage en sous-zones
  assert.equal(withinRadius({ name: 'sans coordonnées' }, centre), true); // pas de coordonnées : on garde
});
