import test from 'node:test';
import assert from 'node:assert/strict';
import { dedupeCompetitors, rankCompetitors } from '../src/audit/competitors-model.js';

test('deux fiches du même nom fusionnent (fiche Google en double)', () => {
  const out = dedupeCompetitors([
    { name: 'Les Artistes', reviews: 33, rating: 4.5 },
    { name: 'Les Artistes', reviews: 10, rating: 4.0 },
    { name: 'Maçonnerie Q', reviews: 4, rating: null },
  ]);
  assert.equal(out.length, 2);
  assert.equal(out.find(x => x.name === 'Les Artistes').reviews, 33);
});

test('classement : rang du commerce, voisins de rang et seuil des 10 premiers', () => {
  const entries = Array.from({ length: 15 }, (_, i) => ({ name: 'Commerce ' + (i + 1), reviews: 100 - i * 5, rating: 4 }));
  entries.push({ name: 'Chez Moi', reviews: 12, rating: 4.2, isSelf: true });
  const r = rankCompetitors(entries);
  assert.equal(r.total, 16);
  assert.equal(r.selfFound, true);
  // Chez Moi (12 avis) se place après 100,95,...,35,30 → rang 16 ? valeurs: 100-5i pour i=0..14 → 100..30 ; 12 < 30 → rang 16
  assert.equal(r.selfRank, 16);
  assert.deepEqual(r.around.map(x => x.rank), [15, 16]);
  assert.equal(r.reviewsAtRank10, 55);
  assert.ok(r.list.some(x => x.isSelf));
});

test('le commerce audité garde son rang même fusionné avec sa fiche en double', () => {
  const r = rankCompetitors([
    { name: 'Les Artistes', reviews: 33, rating: 4.5 },
    { name: 'Les Artistes', reviews: 10, rating: 4.0, isSelf: true },
    { name: 'Autre', reviews: 50, rating: 4.1 },
  ]);
  assert.equal(r.total, 2);
  assert.equal(r.selfRank, 2);
  assert.equal(r.list.find(x => x.isSelf).reviews, 33);
});
