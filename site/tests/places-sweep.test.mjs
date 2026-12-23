import test from 'node:test';
import assert from 'node:assert/strict';
import { startSweep, runPass, splitZone, findTown, JOB_TYPES, FAMILIES } from '../src/api/places-sweep.js';
import { JOBS } from '../src/data/places-search.js';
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
