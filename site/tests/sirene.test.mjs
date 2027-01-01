// Tests unitaires de la recherche par SIRET (fonctions pures). Lancer : node --test site/tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanSiret, isValidSiret, categoryFromNaf, sireneToBusiness, leaderOf, JOB_NAF } from '../src/api/sirene.js';
import { JOBS } from '../src/data/places-search.js';
import { clientRowFromSirene } from '../src/data/places-search.js';

test('le SIRET est nettoyé et validé (espaces ignorés, SIREN accepté)', () => {
  assert.equal(cleanSiret('509 853 396 00034'), '50985339600034');
  assert.equal(isValidSiret('509 853 396 00034'), true);
  assert.equal(isValidSiret('509853396'), true);
  assert.equal(isValidSiret('12345'), false);
  assert.equal(isValidSiret(''), false);
});

test('la catégorie suit le code activité', () => {
  assert.equal(categoryFromNaf('43.21A'), 'Artisan');
  assert.equal(categoryFromNaf('56.10A'), 'Restaurant');
  assert.equal(categoryFromNaf('55.10Z'), 'Hébergement');
  assert.equal(categoryFromNaf('96.02A'), 'Beauté & bien-être');
  assert.equal(categoryFromNaf('45.20A'), 'Automobile');
  assert.equal(categoryFromNaf('47.11F'), 'Commerce');
  assert.equal(categoryFromNaf(''), 'Autre');
});

// Réponse réelle (extraite) de l'API pour le SIRET 50985339600034, le 16/12/2026.
const apiSample = {
  siren: '509853396',
  nom_complet: 'ANTHONY SORIANO (AS ENERGIE SERVICES)',
  activite_principale: '43.21A',
  etat_administratif: 'A',
  siege: {
    siret: '50985339600034',
    adresse: '1 RUE DU MARCHE 11700 AZILLE',
    libelle_commune: 'AZILLE',
    nom_commercial: 'AS ENERGIE SERVICES',
    activite_principale: '43.21A',
    etat_administratif: 'A',
    est_siege: true,
  },
  matching_etablissements: [],
};

test('extraction du cas réel AS Energie Services', () => {
  const b = sireneToBusiness(apiSample);
  assert.equal(b.name, 'AS ENERGIE SERVICES');
  assert.equal(b.address, '1 RUE DU MARCHE 11700 AZILLE');
  assert.equal(b.city, 'AZILLE');
  assert.equal(b.category, 'Artisan');
  assert.equal(b.siret, '50985339600034');
  assert.equal(b.siren, '509853396');
  assert.equal(b.closed, false);
});

test('un établissement fermé est signalé', () => {
  const closed = JSON.parse(JSON.stringify(apiSample));
  closed.siege.etat_administratif = 'F';
  assert.equal(sireneToBusiness(closed).closed, true);
});

test('la ligne client conserve SIRET, SIREN et la source registre', () => {
  const row = clientRowFromSirene(sireneToBusiness(apiSample), 'user-1');
  assert.equal(row.name, 'AS ENERGIE SERVICES');
  assert.equal(row.city, 'AZILLE');
  assert.equal(row.details.siret, '50985339600034');
  assert.equal(row.details.siren, '509853396');
  assert.equal(row.details.source, 'Registre officiel (SIRET)');
  assert.equal(row.details.place_id, null);
});

test('chaque métier proposé a ses codes NAF pour l’annuaire', () => JOBS.forEach(j => assert.ok(JOB_NAF[j] && JOB_NAF[j].length, j)));

test('le dirigeant du registre est extrait et remis en casse lisible', () => {
  assert.equal(leaderOf({ dirigeants: [{ nom: 'LABOUCHEIX', prenoms: 'FRANCK' }] }), 'Franck Laboucheix');
  assert.equal(leaderOf({ dirigeants: [] }), '');
  assert.equal(leaderOf({}), '');
  const b = sireneToBusiness({ siren: '1', nom_complet: 'X', dirigeants: [{ nom: 'DUPONT', prenoms: 'MARIE' }], siege: {} });
  assert.equal(b.leader, 'Marie Dupont');
});
