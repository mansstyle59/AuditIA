// AuditIA — suivi commercial d'un commerce (présenté, client, pas intéressé), noté dans clients.details.suivi.
import { saveFollow, dataErrorMessage } from '../data/queries.js';
import { followOf } from '../data/pipeline.js';

export function createFollowController(ctx) {
  let s = { id: null, busy: false, error: '' };
  async function set(id, etat) {
    if (s.busy) return;
    const client = ctx.getData().clients.find(c => String(c.id) === String(id));
    if (!client || followOf(client).etat === etat) return;
    // Une analyse en cours réécrira la fiche à la fin : on attend pour ne pas perdre le suivi
    if (ctx.runningClientId() != null && String(ctx.runningClientId()) === String(id)) { s = { id, busy: false, error: 'Analyse en cours pour ce commerce ou cette entreprise : notez le suivi dès qu’elle est terminée.' }; ctx.rerender(); return; }
    const user = ctx.getUser();
    s = { id, busy: true, error: '' }; ctx.rerender();
    try {
      const details = await saveFollow(await ctx.getSupabase(), id, etat);
      if (ctx.getUser() !== user) return;
      const d = ctx.getData();
      ctx.setData({ ...d, clients: d.clients.map(c => String(c.id) === String(id) ? { ...c, details } : c) });
      s = { id, busy: false, error: '' };
    } catch (err) {
      if (ctx.getUser() !== user) return;
      s = { id, busy: false, error: 'Suivi non enregistré. ' + dataErrorMessage(err) };
    }
    ctx.rerender();
  }
  return {
    state: id => (String(s.id) === String(id) ? s : {}),
    reset() { s = { id: null, busy: false, error: '' }; },
    onClick(t) { const b = t.closest('[data-follow]'); if (!b) return false; set(b.dataset.followClient, b.dataset.follow); return true; },
  };
}
