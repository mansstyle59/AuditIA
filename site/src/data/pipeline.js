// AuditIA — où en est chaque commerce, et quelle est la prochaine action utile (logique pure, sans affichage ni réseau).
// Un seul calcul pour toutes les pages : Accueil, Clients, Audits et menu disent donc toujours la même chose.
import { clientStat } from './portfolio.js';
import { auditHasAnalysis } from '../audit/scoring.js';
import { norm } from '../core/utils.js';

export const RELANCE_DAYS = 7;    // présenté depuis une semaine : on relance
export const REFRESH_DAYS = 60;   // client : on refait le point au bout de deux mois

export const STEPS = [
  { id: 'analyze', label: 'À analyser', ico: 'search' },
  { id: 'present', label: 'À présenter', ico: 'play' },
  { id: 'follow', label: 'Présentés', ico: 'chat' },
  { id: 'client', label: 'Clients', ico: 'check' },
];
export const FOLLOW = [['', 'À présenter'], ['presente', 'Présenté'], ['client', 'Devenu client'], ['refus', 'Pas intéressé']];

const days = (iso, now) => { const t = new Date(iso || '').getTime(); return Number.isNaN(t) ? null : Math.floor((now - t) / 864e5); };
export const followOf = c => { const f = c && c.details && c.details.suivi; return f && FOLLOW.some(([k]) => k && k === f.etat) ? { etat: f.etat, le: f.le || '' } : { etat: '', le: '' }; };

/* { id, label, why, action, kind, todo, rank } — kind : launch (lancer un audit), audit (ouvrir le résumé), client (ouvrir la fiche).
   todo : une action est utile maintenant. rank : ordre d'importance dans « À faire maintenant ». */
export function clientStep(client, audits, now = Date.now(), stat = clientStat(client, audits)) {
  const f = followOf(client), since = days(f.le, now), age = days(stat.date, now);
  if (f.etat === 'refus') return { id: 'lost', label: 'Pas intéressé', why: 'Rangé : aucune relance prévue.', action: 'Ouvrir', kind: 'client', todo: false, rank: 9 };
  if (stat.sc == null) return { id: 'analyze', label: 'À analyser', why: 'Pas encore de score à lui montrer.', action: 'Analyser', kind: 'launch', todo: true, rank: 2 };
  if (f.etat === 'client') {
    return age != null && age >= REFRESH_DAYS
      ? { id: 'client', label: 'Point à refaire', why: `Client, dernier audit il y a ${age} jours : refaites le point avec lui.`, action: 'Refaire l’audit', kind: 'launch', todo: true, rank: 3 }
      : { id: 'client', label: 'Client', why: 'Audit à jour.', action: 'Ouvrir', kind: 'client', todo: false, rank: 8 };
  }
  if (f.etat === 'presente') {
    return since != null && since >= RELANCE_DAYS
      ? { id: 'follow', label: 'À relancer', why: `Audit présenté il y a ${since} jours, sans suite notée.`, action: 'Relancer', kind: 'client', todo: true, rank: 0 }
      : { id: 'follow', label: 'Présenté', why: since ? `Présenté il y a ${since} jour${since > 1 ? 's' : ''}.` : 'Présenté aujourd’hui.', action: 'Ouvrir', kind: 'client', todo: false, rank: 7 };
  }
  return { id: 'present', label: 'À présenter', why: stat.sc < 50 ? 'Score faible : beaucoup à lui apporter.' : stat.sc < 75 ? 'Score moyen : quelques points à lui montrer.' : 'Bon score : un point rapide suffit.', action: 'Présenter', kind: 'audit', todo: true, rank: 1 };
}

export function pipeline(clients, audits, now = Date.now()) {
  const rows = clients.map(client => { const stat = clientStat(client, audits); return { client, stat, step: clientStep(client, audits, now, stat) }; });
  const count = Object.fromEntries([...STEPS.map(s => s.id), 'lost'].map(id => [id, rows.filter(r => r.step.id === id).length]));
  const todo = rows.filter(r => r.step.todo).sort((x, y) => x.step.rank - y.step.rank || (x.stat.sc ?? 101) - (y.stat.sc ?? 101));
  return { rows, count, todo };
}

/* Bandeau d'accueil : quoi faire en premier, et pourquoi ce commerce plutôt qu'un autre. */
export function firstAction(todo, now = Date.now()) {
  const r = todo[0]; if (!r) return '';
  const name = r.client.name || 'ce commerce', sc = r.stat.sc == null ? null : Math.round(r.stat.sc);
  if (r.step.id === 'follow') return `Commencez par relancer ${name} : audit présenté il y a ${days(followOf(r.client).le, now)} jours, sans suite notée.`;
  if (r.step.id === 'analyze') return `Commencez par analyser ${name} : pas encore de score à lui montrer.`;
  if (r.step.id === 'client') return `Commencez par refaire l’audit de ${name} : le dernier date de ${days(r.stat.date, now)} jours.`;
  const same = todo.filter(x => x.step.id === 'present');
  const why = same.length < 2 ? `son audit est prêt, ${sc} sur 100` : Math.round(same[1].stat.sc) === sc ? `l’un de vos scores les plus faibles à présenter, ${sc} sur 100` : `votre score le plus faible à présenter, ${sc} sur 100`;
  return `Commencez par présenter ${name} : ${why}.`;
}

/* Page Audits : une ligne par commerce (son dernier audit), les plus anciens repliés dessous.
   Un commerce ajouté sans audit y figure aussi : il est à analyser. */
export function auditGroups(clients, audits, { q = '', state = '' } = {}, now = Date.now()) {
  const nq = norm(q), known = new Set(clients.map(c => String(c.id)));
  const at = a => String(a.created_at || a.updated_at || '');
  const groups = pipeline(clients, audits, now).rows.map(r => {
    const mine = audits.filter(a => String(a.client_id) === String(r.client.id)).sort((x, y) => at(y).localeCompare(at(x)));
    const last = mine.find(auditHasAnalysis) || null, main = last || mine[0] || null;
    return { ...r, main, done: !!last, older: mine.filter(a => a !== main), old: !!last && r.step.id !== 'lost' && days(r.stat.date, now) >= REFRESH_DAYS };
  }).concat(audits.filter(a => !known.has(String(a.client_id))).map(a => {
    const done = auditHasAnalysis(a);
    return { client: null, stat: { sc: done ? Number(a.score) || 0 : null, delta: null, date: a.updated_at || a.created_at }, step: { id: done ? 'present' : 'analyze' }, main: a, done, older: [], old: false };
  }));
  const is = { todo: g => g.step.id === 'analyze', done: g => g.done, old: g => g.old };
  const counts = { all: groups.length, todo: groups.filter(is.todo).length, done: groups.filter(is.done).length, old: groups.filter(is.old).length };
  const rows = groups.filter(g => (!is[state] || is[state](g)) && (!nq || norm([g.client && g.client.name, g.client && g.client.city, g.main && g.main.title].filter(Boolean).join(' ')).includes(nq)))
    .sort((x, y) => (is.todo(y) - is.todo(x)) || String(y.stat.date || '').localeCompare(String(x.stat.date || '')));
  return { rows, counts };
}

// Villes les plus présentes dans le portefeuille : raccourcis de la page Prospects
export function topCities(clients, n = 4) {
  const m = new Map();
  clients.forEach(c => { const v = String(c.city || '').trim(); if (v && v.length <= 40 && !/\d/.test(v)) m.set(v, (m.get(v) || 0) + 1); });
  return [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([v]) => v);
}
