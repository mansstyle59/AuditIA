import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { RDV_URL } from '../src/ui/screens/landing.js';
const lire = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('accueil : le texte écrit dans la page est celui de l’application', () => {
  execFileSync(process.execPath, [new URL('../../tools/accueil.mjs', import.meta.url).pathname, '--check']);
});
test('accueil : « Demander mon audit » mène au formulaire de rendez-vous', () => {
  assert.match(RDV_URL, /\/help\/rdv\/\?sujet=audit#[a-z0-9]{24,}$/);
  assert.ok(lire('index.html').split(RDV_URL).length > 3);
});
test('accueil : référencement, sans donnée inventée', () => {
  const h = lire('index.html');
  assert.match(h, /<link rel="canonical" href="https:\/\/mansstyle59\.github\.io\/AuditIA\/">/);
  assert.doesNotMatch(h, /noindex/);
  const ld = JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(h)[1]);
  assert.ok(ld['@graph'].some(x => x['@type'] === 'Service' && x.areaServed.some(a => a.name === 'Narbonne')));
  assert.doesNotMatch(JSON.stringify(ld), /address|telephone|aggregateRating|review/i);
});
test('ancienne adresse : la fin du lien est conservée', () => {
  assert.match(lire('nouvelle-interface.html'), /location\.replace\('\.\/' \+ location\.search \+ location\.hash\)/);
});
