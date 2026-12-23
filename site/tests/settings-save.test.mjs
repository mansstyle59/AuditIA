import test from 'node:test';
import assert from 'node:assert/strict';
import { saveSettings } from '../src/data/settings.js';
import { ADMIN_EMAIL } from '../src/core/config.js';
import { EDITABLE } from '../src/settings/settings-model.js';

// Toutes les colonnes de app_settings sont obligatoires (NOT NULL) : aucune valeur null ne doit partir.
const run = async (values, logo) => {
  let sent; const q = { upsert: p => { sent = p; return q; }, select: () => q, maybeSingle: async () => ({ data: {} }) };
  await saveSettings({ from: () => q }, { id: 'u', email: ADMIN_EMAIL }, values, logo); return sent;
};
const values = Object.fromEntries(EDITABLE.map(f => [f.key, '']));
Object.assign(values, { app_name: 'AuditIA', company_name: 'Webbia', primary_color: '#5b35e5', accent_color: '#ffc93c' });

test('retirer le logo envoie une chaîne vide, jamais null', async () => assert.equal((await run(values, '')).logo_data_url, ''));
test('logo inchangé : la colonne n’est pas envoyée', async () => assert.equal('logo_data_url' in await run(values), false));
test('champs laissés vides : aucune valeur null', async () => Object.entries(await run(values, '')).forEach(([k, v]) => assert.ok(v != null, k)));
