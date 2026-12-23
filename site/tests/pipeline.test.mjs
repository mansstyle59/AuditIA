import test from 'node:test';
import assert from 'node:assert/strict';
import { clientStep, pipeline, auditGroups, topCities } from '../src/data/pipeline.js';
import { saveFollow } from '../src/data/queries.js';
import { buildTarget, parseTarget, sortProspects } from '../src/data/places-search.js';
const NOW = Date.parse('2026-12-23T12:00:00Z'), ago = n => new Date(NOW - n * 864e5).toISOString();
const audit = (id, client_id, score, n) => ({ id, client_id, score, status: score == null ? 'À démarrer' : 'Analysé', created_at: ago(n), updated_at: ago(n) });
const c = (id, suivi, extra = {}) => ({ id, name: 'C' + id, city: 'Narbonne', details: suivi ? { suivi } : {}, ...extra });
const step = (cl, au) => clientStep(cl, au, NOW);

test('sans analyse : à analyser, même avec un dossier vide', () => {
  assert.equal(step(c(1), []).id, 'analyze');
  assert.equal(step(c(1), [audit('a', 1, null, 1)]).kind, 'launch');
});
test('analysé : à présenter ; présenté : relance seulement après 7 jours', () => {
  const au = [audit('a', 1, 40, 3)];
  assert.equal(step(c(1), au).id, 'present');
  assert.equal(step(c(1, { etat: 'presente', le: ago(2) }), au).todo, false);
  assert.equal(step(c(1, { etat: 'presente', le: ago(8) }), au).label, 'À relancer');
});
test('client : audit à refaire après 60 jours ; refus : jamais dans les choses à faire', () => {
  assert.equal(step(c(1, { etat: 'client', le: ago(90) }), [audit('a', 1, 70, 10)]).todo, false);
  assert.equal(step(c(1, { etat: 'client', le: ago(90) }), [audit('a', 1, 70, 61)]).kind, 'launch');
  assert.equal(step(c(1, { etat: 'refus' }), []).todo, false);
});
test('un état inconnu ou abîmé est ignoré', () => assert.equal(step(c(1, { etat: 'x' }), [audit('a', 1, 40, 3)]).id, 'present'));
test('ordre des choses à faire : relance, présentation du plus faible, analyse', () => {
  const p = pipeline([c(1), c(2), c(3), c(4, { etat: 'presente', le: ago(9) })], [audit('a', 1, 80, 1), audit('b', 2, 30, 1), audit('d', 4, 50, 9)], NOW);
  assert.deepEqual(p.todo.map(r => r.client.id), [4, 2, 1, 3]);
  assert.deepEqual(p.count, { analyze: 1, present: 2, follow: 1, client: 0, lost: 0 });
});
test('audits : une ligne par commerce, le dernier analysé en tête, les autres repliés', () => {
  const g = auditGroups([c(1), c(2)], [audit('v', 1, 40, 20), audit('n', 1, 55, 2)], {}, NOW);
  assert.equal(g.rows.length, 2); assert.equal(g.rows[0].client.id, 2); assert.equal(g.rows[1].main.id, 'n');
  assert.deepEqual(g.rows[1].older.map(a => a.id), ['v']); assert.deepEqual(g.counts, { all: 2, todo: 1, done: 1, old: 0 });
  assert.equal(auditGroups([c(1)], [], { q: 'zzz' }, NOW).rows.length, 0);
});
test('villes : les plus fréquentes, sans adresse complète', () => assert.deepEqual(topCities([c(1), c(2), c(3, null, { city: 'Ginestas' }), c(4, null, { city: '11120 Ginestas' })]), ['Narbonne', 'Ginestas']));
test('suivi : seul « suivi » change, le reste de la fiche est conservé', async () => {
  let row = { details: { place_id: 'p', sirene: { matched: true } } };
  const db = { from: () => { let up; const q = { select: () => q, eq: () => q, update: v => { up = v; return q; }, single: async () => { if (up) row = { ...row, ...up }; return { data: row }; } }; return q; } };
  const d = await saveFollow(db, 1, 'presente');
  assert.equal(d.suivi.etat, 'presente'); assert.equal(d.place_id, 'p'); assert.ok(d.sirene.matched);
  assert.deepEqual(await saveFollow(db, 1, ''), { place_id: 'p', sirene: { matched: true } });
});
test('recherche guidée : la phrase construite est bien comprise', () => {
  const p = parseTarget(buildTarget({ job: 'Coiffeurs', city: 'Narbonne', noSite: true, low: true, known: true }));
  assert.equal(p.type, 'hair_salon'); assert.ok(p.noWebsite && p.lowRating); assert.equal(p.minReviews, 20); assert.equal(p.query, 'Coiffeurs à Narbonne');
  assert.equal(parseTarget(buildTarget({ job: '', city: 'Ginestas' })).query, 'Commerces à Ginestas');
});
test('prospects : meilleur potentiel d’abord, déjà suivis à la fin', () => {
  const r = sortProspects([{ placeId: 'a', name: 'A', website: 'x', hours: ['l'], rating: 5, reviews: 90 }, { placeId: 'b', name: 'B', reviews: 2 }, { placeId: 'z', name: 'Z', reviews: 0 }], [{ id: 1, name: 'Z', details: { place_id: 'z' } }]);
  assert.deepEqual(r.map(x => x.placeId), ['b', 'a', 'z']);
});
