// Résumé client : chaque chiffre vient du dossier, une donnée absente n'est jamais un défaut.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { auditAnalysis } from '../src/data/audits.js';
import { visibilityAudit } from '../src/audit/scoring.js';

const client = { name: 'Salon Élise', city: 'Narbonne', category: 'coiffure', website: 'https://salon.example', phone: '0468000000', details: { place_id: 'x', rating: 4.3, reviews: 18, hours: ['Lun 9h-18h'], phone: '0468000000' } };
const site = {
  pageRead: true, title: true, titleText: 'Salon Élise', metaDesc: true, viewport: true, tel: [], booking: [], whatsapp: false, hoursOnSite: false, addressOnSite: true, words: 90, localSchema: false, ldTypes: [], legal: false,
  socials: [{ net: 'Facebook', url: 'https://facebook.com/x' }], directories: [],
  rankings: [{ kw: 'Salon Élise Narbonne', pos: 1, found: true }, { kw: 'coiffeur Narbonne', pos: null, found: false }, { kw: 'barbier Narbonne', pos: 14, found: true }],
  competitors: { total: 3, selfRank: 3, averageReviews: 46, list: [{ name: 'A', reviews: 80, website: 'https://a.fr' }, { name: 'B', reviews: 40, website: '' }, { name: 'Salon Élise', reviews: 18, isSelf: true }] },
};
const scan = { scores: { performance: 41, seo: 90 }, metrics: { 'Plus grand contenu (LCP)': '5.2 s' } };
const brief = (s = site, c = client, sc = scan) => auditAnalysis({ id: 1, status: 'Analysé', site: s, scan: sc }, c).brief;
const q = (b, id) => b.questions.find(x => x.id === id);

test('la recherche par nom est séparée de la recherche par métier', () => {
  const f = q(brief(), 'found');
  assert.equal(f.tone, 'bad'); assert.equal(f.short, '0 sur 2');
  assert.match(f.text, /votre nom, on vous trouve/); assert.match(f.proof, /coiffeur Narbonne/);
});
test('la moyenne des voisins exclut le commerce audité', () => {
  assert.equal(brief().neighbours.avgReviews, 60); assert.equal(brief().neighbours.count, 2);
  assert.match(q(brief(), 'trust').text, /60 en moyenne/);
});
test('la vitesse et les manques du site sont dits en clair', () => {
  const s = q(brief(), 'site');
  assert.equal(s.tone, 'bad'); assert.match(s.text, /5,2 s/); assert.match(s.text, /numéro à toucher/); assert.match(s.proof, /mentions légales/);
});
test('sans mesure, le résumé dit « pas mesuré » et n’accuse pas', () => {
  const b = brief({ pageRead: false, hasWebsite: true, socials: [], directories: [] }, { ...client, details: {} }, null);
  ['trust', 'site', 'ai'].forEach(id => assert.equal(q(b, id).tone, 'none', id));
});
test('trois priorités au plus, sans doublon, et aucune promesse', () => {
  const b = brief(); assert.ok(b.priorities.length <= 3 && b.priorities.length > 0);
  assert.equal(new Set(b.priorities.map(p => p.title)).size, b.priorities.length);
  assert.doesNotMatch(b.message, /undefined|null|NaN|garanti/);
});
test('« Ville dans le titre » : jugé sur le vrai titre, ignoré si le titre n’a pas été enregistré', () => {
  const crit = s => visibilityAudit({ site: { ...site, ...s } }, client).items.find(x => x.label === 'Ville dans le titre');
  assert.equal(crit({ titleText: 'Coiffeur à Narbonne' }).ok, true);
  assert.equal(crit({ titleText: 'Salon Élise' }).ok, false);
  assert.equal(crit({ titleText: '', title: true }), undefined);
});
