import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { buildReport } from '../src/report/report-model.js';
import { makeSimple, simplePdf, simpleSvgPages } from '../src/report/simple-render.js';
import { streetShown } from '../src/audit/simple-audit.js';
import { defaultBrand } from '../src/settings/brand.js';
const { jsPDF } = createRequire(import.meta.url)('../vendor/jspdf.umd.min.js');
const T = '2026-12-16T10:00:00Z', audit = (site, scan = null) => ({ id: 'a', client_id: 'c', status: 'Analysé', created_at: T, updated_at: T, site: { analyzedAt: T, socials: [], directories: [], ...site }, scan });
const long = 'Le Comptoir des Vignerons et des Artisans de la Garrigue et du Canal du Midi réunis';
const CASES = {
  'sans site ni avis': [audit({ hasWebsite: false }), { id: 'c', name: 'AS Énergie', city: 'Azille', details: { place_id: 'x', address: '11700 Azille, France', reviews: 0, phone: '06', hours: ['l'] } }],
  'dossier presque vide': [audit({ hasWebsite: false }), { id: 'c', name: 'X', details: {} }],
  'nom très long, tout mesuré': [audit({ hasWebsite: true, pageRead: true, words: 20, tel: [], booking: [], ldTypes: [], geo: { robots: { blocked: ['a'], total: 2 }, llms: false, faq: false, lists: false, digits: 0, dated: false }, competitors: { total: 12, selfRank: 9, averageReviews: 90, list: [1, 2, 3, 4].map(i => ({ name: long + i, reviews: 900 * i, rating: 4 })) }, rankings: [{ kw: 'a', found: false }, { kw: 'b', found: false }] }, { scores: { performance: 12, seo: 20 }, metrics: {} }), { id: 'c', name: long, city: 'Saint-Nazaire-d’Aude', website: 'https://exemple.fr', details: { place_id: 'x', address: '125 avenue de la République et des Cévennes, 11120 Saint-Nazaire-d’Aude', rating: 3.1, reviews: 4, photoCount: 1 } }],
};
const texts = d => d.pages.map(p => p.filter(o => o.t === 'text').map(o => o.s).join(' ')).join(' ');

for (const [name, [a, c]] of Object.entries(CASES)) test(`${name} : 1 page express, 4 pages complètes, rien ne déborde`, () => {
  const m = buildReport(a, c, [a], new Date(T)); m.brand = { ...defaultBrand(), company: 'WebbIA' };
  for (const [kind, n] of [['express', 1], ['complet', 4]]) {
    const d = makeSimple(jsPDF, kind, m); assert.equal(d.pages.length, n); assert.equal(simplePdf(jsPDF, kind, m).internal.getNumberOfPages(), n); assert.equal(simpleSvgPages(jsPDF, kind, m).length, n);
    d.pages.forEach(p => p.forEach(o => { assert.ok(o.y <= 294 && o.x >= 0 && o.x <= 210, `${kind} ${o.t} ${o.s || ''} ${o.x} ${o.y}`); assert.ok(Number.isFinite(o.x + o.y)); }));
    if (kind === 'complet') d.pages.forEach((p, i) => { const body = p.filter(o => o.t === 'text' && o.y < 284); assert.ok(Math.max(...body.map(o => o.y)) <= 280, 'page ' + (i + 1)); });
    assert.doesNotMatch(texts(d), /undefined|null|NaN|\*\*/);
  }
});
test('les gains annoncés ne dépassent jamais ce qui manque à la note', () => Object.values(CASES).forEach(([a, c]) => {
  const s = buildReport(a, c, [a]).simple, total = s.actions.reduce((t, x) => t + x.gain, 0); assert.ok(total <= 100 - s.score + 1.5, `${total} pour ${s.score}`);
}));
test('adresse : une rue compte, une ville seule non', () => {
  assert.equal(streetShown('4 rue de la Peyrade, 11120 Ginestas', 'Ginestas'), true); assert.equal(streetShown('11700 Azille, France', 'Azille'), false); assert.equal(streetShown('', 'Azille'), false);
});
test('non mesuré : jamais présenté comme un défaut', () => {
  const [a, c] = CASES['sans site ni avis'], s = buildReport(a, c, [a]).simple;
  assert.match(s.unmeasured, /Être trouvé sur Google/); assert.ok(!s.lose.some(t => /en cherchant votre nom/.test(t)));
});
