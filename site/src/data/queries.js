// AuditIA — chargement des données réelles (lecture seule).
// Mêmes requêtes et même ordre que refreshData() de l'ancienne interface (clients et audits,
// du plus récent au plus ancien). Les droits d'accès restent ceux de Supabase (RLS, non modifiés).

/* Colonnes légères pour la liste des audits au démarrage : le scan et l'analyse de site (les champs
   les plus lourds de chaque audit) ne sont plus téléchargés pour tous les audits à chaque ouverture.
   Le dossier et le rapport chargent la ligne complète à la demande (loadAuditFull). */
const AUDIT_LIGHT_COLUMNS = 'id, user_id, client_id, title, status, score, created_at, updated_at';

export async function loadWorkspaceData(client) {
  const [c, a] = await Promise.all([
    client.from('clients').select('*').order('created_at', { ascending: false }),
    client.from('audits').select(AUDIT_LIGHT_COLUMNS).order('created_at', { ascending: false }),
  ]);
  if (c.error) throw c.error;
  if (a.error) throw a.error;
  return { clients: c.data || [], audits: a.data || [] };
}

// Ligne complète d'un audit (scan, site, checklist inclus), chargée seulement à l'ouverture du dossier ou du rapport.
export async function loadAuditFull(client, id) {
  const r = await client.from('audits').select('*').eq('id', id).single();
  if (r.error) throw r.error;
  return r.data;
}

// Message lisible pour l'utilisateur à partir d'une erreur Supabase ou réseau.
export function dataErrorMessage(err) {
  const raw = String((err && (err.message || err.error_description)) || '');
  if (/fetch|network/i.test(raw)) return 'Connexion impossible. Vérifiez votre réseau internet.';
  if (/jwt|token|expired|401|not authenticated/i.test(raw)) return 'Votre session n’est plus valide. Reconnectez-vous.';
  return 'Les données n’ont pas pu être chargées.' + (raw ? ' (' + raw.slice(0, 140) + ')' : '');
}

/* ---------- Lot 3 : clé Google Places et ajout d'un commerce ---------- */

// Ajoute un commerce au portefeuille (même insertion que l'ancienne interface).
export async function insertClient(client, row) {
  const r = await client.from('clients').insert(row).select().single();
  if (r.error) throw r.error;
  return r.data;
}

// Supprime un commerce ; ses audits partent avec lui (clé étrangère en cascade). Vérifie que la ligne a bien disparu.
export async function deleteClient(client, id) {
  const r = await client.from('clients').delete().eq('id', id).select('id');
  if (r.error) throw r.error;
  if (!r.data || !r.data.length) throw new Error('Aucune ligne supprimée');
}

// Crée le dossier d'audit d'un client (même insertion que l'ancienne interface : startAuditFor).
export async function insertAudit(client, row) {
  const r = await client.from('audits').insert(row).select().single();
  if (r.error) throw r.error;
  return r.data;
}

// Suivi commercial : relit la fiche, change uniquement `suivi`, puis vérifie que la ligne a bien été écrite.
export async function saveFollow(client, id, etat) {
  const r = await client.from('clients').select('details').eq('id', id).single();
  if (r.error) throw r.error;
  const details = { ...(r.data.details || {}) };
  if (etat) details.suivi = { etat, le: new Date().toISOString() }; else delete details.suivi;
  const w = await client.from('clients').update({ details }).eq('id', id).select('details').single();
  if (w.error) throw w.error;
  return w.data.details || details;
}
