import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizePlace } from '../src/api/places-model.js';
test('normalizePlace conserve les coordonnées quand Google les fournit', () => {
  const p = normalizePlace({ id: 'x', displayName: { text: 'Garage' }, location: { latitude: 43.28, longitude: 2.65 } });
  assert.equal(p.lat, 43.28); assert.equal(p.lng, 2.65);
  const q = normalizePlace({ id: 'y', displayName: { text: 'Sans lieu' } });
  assert.equal(q.lat, null); assert.equal(q.lng, null);
});
