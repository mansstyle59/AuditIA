import test from 'node:test';
import assert from 'node:assert/strict';
import { prospectsView } from '../src/ui/views/prospects.js';

const base = { tab: 'nearby', key: { status: 'ready' }, notice: null, adding: false, view: '', shown: 30, auto: true, autoIn: 30,
  guide: { job: '', city: null }, near: { job: '', km: 10 },
  nl: { q: '', status: 'idle', rows: [], sweep: null }, siret: { q: '', status: 'idle', business: null, googleRows: [] },
  annuaire: { job: '', city: '', status: 'idle', rows: [], page: 0, pages: 0, town: '' }, social: {}, manual: { q: '', status: 'idle', suggestions: [], picked: null, pickStatus: 'idle' } };
const sweepWith = n => ({ queue: Array.from({ length: n }, () => ({ types: ['store'], lat: 43.2, lng: 2.9, r: 5000 })), found: new Map(), calls: 9, dense: 0, stop: '' });
const state = left => ({ ...base, nearby: { status: 'done', rows: [], raw: 0, error: '', errKind: '', city: '', msg: '', sweep: sweepWith(left), where: 'à moins de 10 km', town: '' } });

test('estimation d’attente affichée selon la file restante', () => {
  assert.match(prospectsView(state(27), [], []), /fin estimée dans ~3 min/);
  assert.match(prospectsView(state(27), [], []), /sur 27 en attente · fin estimée : ~3 min/);
  assert.match(prospectsView(state(5), [], []), /fin estimée dans moins d’1 minute/);
});
