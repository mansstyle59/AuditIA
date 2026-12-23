// AuditIA — données d'audit pour la nouvelle interface (logique pure, sans affichage ni réseau).
// Réutilise le moteur de score existant : visibilityAudit, actionPlan, improvementPlan, auditUnmeasured…
import { auditHasAnalysis, visibilityAudit, visibilityVerdict, visibilityLabel, actionPlan, auditActions, improvementPlan, unifiedRecommendations, auditUnmeasured } from '../audit/scoring.js';
import { simpleAudit } from '../audit/simple-audit.js';
import { clientBrief } from '../audit/client-brief.js';
import { checklistTemplate } from '../core/config.js';

export const AUDIT_TITLE = 'Audit de visibilité numérique';
const stamp = a => String(a.updated_at || a.created_at || '');

/* Même règle que l'ancienne interface (startAuditFor) : on reprend le dossier non analysé du client
   au lieu d'en créer un doublon. */
export function reusableAudit(audits, clientId) {
  return audits.find(a => String(a.client_id) === String(clientId) && !auditHasAnalysis(a)) || null;
}

// Ligne insérée dans `audits` : identique à l'ancienne interface.
export function newAuditRow(userId, clientId, title) {
  return {
    user_id: userId, client_id: clientId,
    title: String(title || AUDIT_TITLE).trim() || AUDIT_TITLE,
    status: 'À démarrer', score: 0,
    checklist: checklistTemplate.map(([label, detail]) => ({ label, detail, done: false })),
  };
}

// Date de l'analyse : celle réellement enregistrée par le moteur, sinon la dernière mise à jour.
export function auditDate(a) {
  const iso = (a.site && a.site.analyzedAt) || (a.scan && a.scan.analyzedAt) || a.updated_at || a.created_at || '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

/* Tout ce que le dossier affiche, calculé avec les fonctions du moteur existant — aucune valeur ajoutée à la main. */
export function auditAnalysis(a, c) {
  const done = auditHasAnalysis(a);
  if (!done) return { done: false };
  const diag = visibilityAudit(a, c);
  const lighthouse = a.scan && a.scan.scores ? a.scan.scores : null;
  const an = {
    done: true, diag,
    score: diag.index, hasScore: diag.hasScore,
    verdict: visibilityVerdict(diag.index, diag),
    label: diag.hasScore ? visibilityLabel(diag.index) : null,
    plan: actionPlan(a, c, diag),
    actions: auditActions(a, c, diag),
    recommendations: unifiedRecommendations(improvementPlan(a, c), actionPlan(a, c, diag)),
    unmeasured: auditUnmeasured(a, c),
    lighthouse,
    scan: a.scan || null,
    site: a.site || null,
  };
  an.brief = clientBrief(a, c, an); // résumé client en mots simples, calculé à partir des mêmes mesures
  an.simple = simpleAudit(a, c, an); // audit en mots simples : écran, Audit express et Audit complet
  return an;
}

// Historique : les audits du même client, du plus récent au plus ancien.
export function clientAuditHistory(audits, clientId) {
  return audits.filter(a => String(a.client_id) === String(clientId)).slice().sort((x, y) => stamp(y).localeCompare(stamp(x)));
}

/* Résultat d'un audit à appliquer localement dès l'enregistrement confirmé (comme l'ancienne interface),
   sans attendre le rechargement réseau. */
export function applyAuditResult(data, { auditId, clientId, payload, newDetails }) {
  return {
    ...data,
    audits: data.audits.map(x => String(x.id) === String(auditId) ? { ...x, ...payload } : x),
    clients: newDetails ? data.clients.map(x => String(x.id) === String(clientId) ? { ...x, details: newDetails } : x) : data.clients,
  };
}
