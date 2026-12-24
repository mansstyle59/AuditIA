// AuditIA — arrivée depuis Help FormIA (page « Audits »).
// Lien : #client=<id>&action=audit (préparer l'audit d'un commerce) ou #audit=<id> (ouvrir un dossier).
// Un lien ne lance jamais rien seul : le lancement demande toujours un geste ici, dans AuditIA.
import { autocomplete, placeDetails } from '../api/places.js';
import { clientRowFromPlace } from '../data/places-search.js';
import { escHtml } from '../core/utils.js';

const ID = /^[0-9a-f-]{36}$/i;
export function parseHelpLink(hash) {
  const p = new URLSearchParams(String(hash || '').replace(/^#/, ''));
  const client = p.get('client') || '', audit = p.get('audit') || '';
  if (ID.test(audit)) return { audit };
  return ID.test(client) ? { client, launch: p.get('action') === 'audit' } : null;
}

/* Fiche complétée avec Google : ce qui est déjà noté (nom, ville, site, téléphone, suivi) est gardé. */
export function withPlace(client, place) {
  const row = clientRowFromPlace(place, client.user_id, {}, 'Google Places');
  const old = client.details || {}, website = client.website || row.website, phone = client.phone || row.phone;
  return {
    city: client.city || row.city, website, phone,
    category: client.category && client.category !== 'Autre' ? client.category : row.category,
    details: { ...old, ...row.details, website, phone, ...(old.siret ? { siret: old.siret } : {}), ...(old.suivi ? { suivi: old.suivi } : {}) },
  };
}

/* ctx : getData(), setData(d), getSupabase(), openClient(id), openAudit(id), confirm(clientId), launch(clientId) */
export function createHelpArrival(ctx) {
  async function complete(client, placeId) {
    const place = await placeDetails(ctx.getSupabase, placeId), patch = withPlace(client, place);
    const sb = await ctx.getSupabase(), r = await sb.from('clients').update(patch).eq('id', client.id).select().single();
    if (r.error) throw r.error;
    const d = ctx.getData();
    ctx.setData({ ...d, clients: d.clients.map(c => String(c.id) === String(client.id) ? r.data : c) });
  }

  function choose(client) {
    if (document.querySelector('.ds-confirm-overlay')) return;
    const el = document.createElement('div'), from = document.activeElement;
    el.className = 'ds-confirm-overlay';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'dsPlaceTitle');
    el.innerHTML = `<div class="ds-confirm ds-card ds-place">
      <h3 class="ds-card__title" id="dsPlaceTitle">Quelle est sa fiche Google ?</h3>
      <p class="ds-confirm__text">Choisissez <b>${escHtml(client.name)}</b> dans la liste : l’audit démarre aussitôt.</p>
      <form class="ds-place__q"><input class="ds-input" type="search" aria-label="Nom et ville" value="${escHtml([client.name, client.city].filter(Boolean).join(' '))}"><button class="ds-btn">Chercher</button></form>
      <div class="ds-place__l" aria-live="polite"></div>
      <div class="ds-d-actions"><button type="button" class="ds-btn" data-none>Il n’a pas de fiche : lancer</button><button type="button" class="ds-btn" data-no>Annuler</button></div>
    </div>`;
    document.body.appendChild(el);
    const box = el.querySelector('.ds-place__l'), input = el.querySelector('input');
    const close = () => { document.removeEventListener('keydown', onKey); el.remove(); if (from && document.contains(from) && from.focus) from.focus(); };
    const onKey = e => { if (e.key === 'Escape') close(); };
    const find = async () => {
      box.textContent = 'Recherche sur Google…';
      try {
        const l = await autocomplete(ctx.getSupabase, input.value);
        box.innerHTML = l.length ? l.map(x => `<button type="button" class="ds-place__i" data-place="${escHtml(x.placeId)}"><b>${escHtml(x.main)}</b><small>${escHtml(x.secondary)}</small></button>`).join('') : 'Aucune fiche trouvée. Essayez avec un autre nom.';
      } catch (e) { box.textContent = (e && e.message) || 'Google ne répond pas. Réessayez.'; }
    };
    document.addEventListener('keydown', onKey);
    el.querySelector('form').addEventListener('submit', e => { e.preventDefault(); find(); });
    el.addEventListener('click', async e => {
      if (e.target === el || e.target.closest('[data-no]')) { close(); return; }
      if (e.target.closest('[data-none]')) { close(); ctx.launch(client.id); return; }
      const b = e.target.closest('[data-place]');
      if (!b) return;
      el.querySelectorAll('button').forEach(x => { x.disabled = true; });
      b.querySelector('small').textContent = 'Lecture de la fiche…';
      try { await complete(client, b.dataset.place); close(); ctx.launch(client.id); }
      catch (err) { el.querySelectorAll('button').forEach(x => { x.disabled = false; }); b.querySelector('small').textContent = 'La fiche n’a pas pu être lue. Réessayez.'; }
    });
    input.focus(); find();
  }

  return function arrive(link) {
    const d = ctx.getData();
    if (link.audit) { if (d.audits.some(a => String(a.id) === link.audit)) ctx.openAudit(link.audit); return; }
    const c = d.clients.find(x => String(x.id) === link.client);
    if (!c) return;
    ctx.openClient(c.id);
    if (!link.launch) return;
    if (c.details && c.details.place_id) ctx.confirm(c.id); else choose(c);
  };
}
