// AuditIA — classement des concurrents locaux. Fonctions pures.
// Deux fiches Google du même nom = le même commerce (fiche en double) : on n'en garde qu'une, la plus visible.
import { norm } from '../core/utils.js';

export function dedupeCompetitors(entries) {
  const byName = new Map();
  for (const x of entries || []) {
    const k = norm(x.name || '');
    if (!k) continue;
    const cur = byName.get(k);
    if (!cur) { byName.set(k, { ...x }); continue; }
    const keep = (x.reviews || 0) > (cur.reviews || 0) ? { ...cur, ...x } : { ...cur };
    keep.isSelf = !!(cur.isSelf || x.isSelf);
    keep.website = cur.website || x.website || '';
    byName.set(k, keep);
  }
  return [...byName.values()];
}

// Rang par nombre d'avis (puis note) : la place du commerce, ses voisins de rang, et le seuil des 10 premiers.
export function rankCompetitors(entries) {
  const all = dedupeCompetitors(entries);
  all.sort((a, b) => (b.reviews - a.reviews) || ((b.rating || 0) - (a.rating || 0)) || String(a.name).localeCompare(String(b.name), 'fr'));
  all.forEach((x, i) => { x.rank = i + 1; });
  const self = all.find(x => x.isSelf) || null;
  const top = all.slice(0, 8);
  if (self && !top.some(x => x.isSelf)) { top.pop(); top.push(self); top.sort((a, b) => a.rank - b.rank); }
  const ahead = self ? all.filter(x => x.rank < self.rank) : [];
  const rated = all.filter(x => x.rating != null);
  return {
    total: all.length, selfRank: self ? self.rank : null, selfFound: !!self,
    leader: all[0] || null, nextAhead: ahead.length ? ahead[ahead.length - 1] : null,
    averageRating: rated.length ? rated.reduce((n, x) => n + x.rating, 0) / rated.length : null,
    averageReviews: all.length ? Math.round(all.reduce((n, x) => n + (x.reviews || 0), 0) / all.length) : 0,
    list: top,
    around: self ? all.filter(x => Math.abs(x.rank - self.rank) <= 1) : [],
    reviewsAtRank10: all.length >= 10 ? all[9].reviews : null,
  };
}
