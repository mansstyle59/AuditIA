import test from 'node:test';
import assert from 'node:assert/strict';
import { clientStep, pipeline, auditGroups, topCities } from '../src/data/pipeline.js';
import { saveFollow } from '../src/data/queries.js';
import { sortProspects } from '../src/data/places-search.js';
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
test('prospects : meilleur potentiel d’abord, déjà suivis à la fin', () => {
  const r = sortProspects([{ placeId: 'a', name: 'A', website: 'x', hours: ['l'], rating: 5, reviews: 90 }, { placeId: 'b', name: 'B', reviews: 2 }, { placeId: 'z', name: 'Z', reviews: 0 }], [{ id: 1, name: 'Z', details: { place_id: 'z' } }]);
  assert.deepEqual(r.map(x => x.placeId), ['b', 'a', 'z']);
});

test('accueil : la première action dit pourquoi ce commerce', async () => {
  const { firstAction } = await import('../src/data/pipeline.js');
  const now = Date.parse('2026-12-24T12:00:00Z');
  const row = (id, name, sc, suivi) => ({ client: { name, details: suivi ? { suivi } : {} }, stat: { sc, date: '2026-10-15T12:00:00Z' }, step: { id } });
  assert.equal(firstAction([], now), '');
  assert.match(firstAction([row('present', 'A', 41), row('present', 'B', 60)], now), /présenter A : votre score le plus faible à présenter, 41 sur 100/);
  assert.match(firstAction([row('present', 'A', 41), row('present', 'B', 41)], now), /l’un de vos scores les plus faibles/);
  assert.match(firstAction([row('present', 'A', 41)], now), /son audit est prêt, 41 sur 100/);
  assert.match(firstAction([row('follow', 'A', 41, { etat: 'presente', le: '2026-12-15T12:00:00Z' })], now), /relancer A : audit présenté il y a 9 jours/);
  assert.match(firstAction([row('analyze', 'A', null)], now), /analyser A : pas encore de score/);
  assert.match(firstAction([row('client', 'A', 80)], now), /refaire l’audit de A : le dernier date de 70 jours/);
});
