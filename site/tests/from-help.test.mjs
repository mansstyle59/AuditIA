import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHelpLink, withPlace } from '../src/ui/from-help.js';
const id = '3d5a7f2e-1111-4222-8333-444455556666';
test('lien Help FormIA : seuls des identifiants sont acceptés', () => {
  assert.deepEqual(parseHelpLink(`#client=${id}&action=audit`), { client: id, launch: true });
  assert.deepEqual(parseHelpLink(`#client=${id}`), { client: id, launch: false });
  assert.deepEqual(parseHelpLink(`#audit=${id}`), { audit: id });
  for (const h of ['', '#access_token=x&type=recovery', '#client=<img>', '#audit=1']) assert.equal(parseHelpLink(h), null);
});
test('fiche Google : ce qui est déjà noté est gardé', () => {
  const r = withPlace({ user_id: 'u', name: 'Garage', city: 'Narbonne', category: 'Autre', phone: '01', website: null, details: { siret: '9', suivi: { etat: 'presente', le: 'x' } } },
    { placeId: 'P', name: 'Garage X', city: 'Béziers', phone: '02', website: 'https://g.fr', category: 'Garage', rating: 4.5, reviews: 12 });
  assert.equal(r.city, 'Narbonne'); assert.equal(r.phone, '01'); assert.equal(r.website, 'https://g.fr'); assert.equal(r.category, 'Garage');
  assert.equal(r.details.place_id, 'P'); assert.equal(r.details.siret, '9'); assert.equal(r.details.suivi.etat, 'presente'); assert.equal(r.details.reviews, 12);
});
