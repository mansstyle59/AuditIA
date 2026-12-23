// AuditIA — vue « Prospects » : recherche de commerces, commerces proches, ajout manuel.
// Affichage seulement : l'état et les appels réseau sont gérés par search-controller.js.
import { badge, btn, card, icon, linkBtn, emptyState, errorCard, spinnerCard, avatar } from '../components/ui.js';
import { pageBand } from './hero.js';
import { escHtml, safeHttpUrl } from '../../core/utils.js';
import { nearbyOpportunity } from '../../api/places-model.js';
import { topCities } from '../../data/pipeline.js';
import { clientStat } from '../../data/portfolio.js';
import { CATEGORIES, JOBS, filterLabels, findDuplicate } from '../../data/places-search.js';

const TABS = [['nl', 'Par métier', 'search'], ['nearby', 'Près de moi', 'target'], ['siret', 'Par SIRET', 'file'], ['manual', 'Ajouter', 'plus']];
const EXAMPLES = ['Restaurants à Narbonne sans site web', 'Plombiers dans l’Aude avec au moins 20 avis', 'Coiffeurs près de Carcassonne mal notés'];

function tabsHtml(tab) {
  return `<div class="ds-setnav ds-setnav--row" role="tablist" aria-label="Façon de chercher">${TABS.map(([id, label, ico]) =>
    `<button type="button" role="tab" class="ds-setnav__btn${tab === id ? ' is-on' : ''}" aria-selected="${tab === id}" data-ps-tab="${id}">${icon(ico)}<b>${escHtml(label)}</b></button>`).join('')}</div>`;
}

// ---------- fiche d'un commerce trouvé ----------
function statusLabel(s) {
  return s === 'CLOSED_PERMANENTLY' ? 'Fermé définitivement' : s === 'CLOSED_TEMPORARILY' ? 'Fermé temporairement' : '';
}

// Commerce déjà suivi : la suite logique est son audit, ou sa fiche s'il est déjà analysé
function knownActions(client, audits) {
  const done = clientStat(client, audits).sc != null, id = escHtml(client.id);
  return `<span class="ds-place__dup">${badge(done ? 'Déjà suivi et analysé' : 'Dans votre portefeuille', 'good')}</span>${done ? '' : btn({ label: 'Lancer l’audit', variant: 'primary', ico: 'search', attrs: `data-audit-launch="${id}"` })}${btn({ label: 'Voir la fiche', attrs: `data-open-client="${id}"` })}`;
}

export function placeCard(p, index, src, clients, adding, audits = []) {
  const opp = nearbyOpportunity(p);
  const dup = findDuplicate(clients, p);
  const tone = opp.closed ? 'danger' : opp.score >= 60 ? 'good' : opp.score >= 30 ? 'warn' : 'neutral';
  const meta = [p.category, p.address].filter(Boolean).join(', ');
  const rating = p.rating != null ? `★ ${p.rating} (${p.reviews || 0} avis)` : 'Pas de note';
  const closed = statusLabel(p.status);
  const site = safeHttpUrl(p.website);
  const reasons = opp.reasons.length ? `<ul class="ds-place__why">${opp.reasons.map(r => `<li>${escHtml(r)}</li>`).join('')}</ul>` : '';
  const action = dup
    ? knownActions(dup.client, audits)
    : btn({ label: adding ? 'Ajout…' : 'Ajouter au portefeuille', variant: 'primary', ico: 'plus', attrs: `data-ps-add="${index}" data-ps-src="${src}"${adding ? ' disabled' : ''}` });
  const tel = String(p.phone || '').replace(/[^\d+]/g, '');
  const contact = `${tel ? linkBtn({ label: 'Appeler', ico: 'phone', href: 'tel:' + tel }) : ''}${linkBtn({ label: 'Voir sur Google', ico: 'globe', href: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([p.name, p.address].filter(Boolean).join(' ')) + (p.placeId ? '&query_place_id=' + encodeURIComponent(p.placeId) : ''), external: true })}`;
  const level = opp.closed ? 'Fermé' : opp.score >= 60 ? 'Fort potentiel' : opp.score >= 30 ? 'Potentiel moyen' : 'Peu à améliorer';
  return `<article class="ds-card ds-place">
    <div class="ds-place__head">${avatar(p.name, p.category)}<div class="ds-place__id"><h3 class="ds-place__name">${escHtml(p.name)}</h3><p class="ds-row__meta">${escHtml(meta)}</p></div></div>
    <div class="ds-place__badges">${badge(level, tone)}${badge(rating)}${site ? badge('Site web') : badge('Sans site web', 'warn')}${closed ? badge(closed, 'danger') : ''}</div>
    ${reasons}
    <div class="ds-place__actions">${action}</div><div class="ds-place__contact">${contact}</div>
  </article>`;
}

function resultsList(rows, src, clients, adding, audits) {
  return `<div class="ds-places">${rows.map((p, i) => placeCard(p, i, src, clients, adding, audits)).join('')}</div>`;
}

function configCard(err) {
  return `<div class="ds-card ds-empty ds-empty--error" role="alert"><h2 class="ds-card__title">Clé Google Places manquante</h2>
    <p class="ds-empty__text">${escHtml(err || 'Aucune clé Google Places n’est enregistrée.')} Enregistrez-la dans Réglages, rubrique « API et intégrations ».</p>
    <div class="ds-d-actions">${btn({ label: 'Ouvrir les réglages', variant: 'primary', ico: 'settings', attrs: 'data-nav="settings"' })}</div></div>`;
}

function failure(kind, message, retry) {
  if (kind === 'config') return configCard(message);
  const title = kind === 'network' ? 'Connexion impossible' : kind === 'timeout' ? 'Délai dépassé' : 'Erreur Google Places';
  return errorCard({ title, text: message, attrs: `data-ps-retry="${retry}"` });
}

// ---------- onglet 1 : recherche en langage naturel ----------
function nlForm(s, clients) {
  const g = s.guide, cities = topCities(clients), city = g.city == null ? cities[0] || '' : g.city, busy = s.nl.status === 'loading';
  const check = (name, label) => `<label class="ds-check"><input type="checkbox" name="${name}" data-psg="${name}"${g[name] ? ' checked' : ''}><span>${label}</span></label>`;
  return `<form class="ds-card ds-psearch" id="psGuideForm" novalidate>
    <div class="ds-form-grid"><label class="ds-field"><span class="ds-field__label">Quel métier ?</span><select class="ds-input" name="job" data-psg="job"><option value="">Tous les commerces</option>${JOBS.map(j => `<option${g.job === j ? ' selected' : ''}>${escHtml(j)}</option>`).join('')}</select></label>
    <label class="ds-field"><span class="ds-field__label">Dans quelle ville ?</span><input class="ds-input" name="city" type="text" autocomplete="off" maxlength="80" placeholder="Ex. Narbonne" value="${escHtml(city)}" data-psg="city"></label></div>
    ${cities.length > 1 ? `<div class="ds-chips" role="group" aria-label="Villes de vos commerces">${cities.map(v => `<button type="button" class="ds-chip" data-ps-city="${escHtml(v)}">${escHtml(v)}</button>`).join('')}</div>` : ''}
    <fieldset class="ds-checks"><legend class="ds-field__label">Seulement ceux qui sont</legend>${check('noSite', 'Sans site web')}${check('low', 'Notés sous 4 sur 5')}${check('known', 'Connus : 20 avis et plus')}</fieldset>
    ${btn({ label: busy ? 'Recherche…' : 'Rechercher', variant: 'primary', block: true, ico: 'search', type: 'submit', attrs: busy ? 'disabled' : '' })}
  </form>
  <details class="ds-morefilters"><summary>Ou décrivez avec vos mots</summary><form class="ds-card ds-psearch" id="psNlForm" novalidate>
    <label class="ds-field"><span class="ds-field__label">Votre recherche</span><input class="ds-input" name="query" type="search" autocomplete="off" maxlength="200" placeholder="Ex. Restaurants à Narbonne sans site web" value="${escHtml(s.nl.q)}" data-ps-nlq></label>
    <div class="ds-chips" role="group" aria-label="Exemples">${EXAMPLES.map(e => `<button type="button" class="ds-chip" data-ps-example="${escHtml(e)}">${escHtml(e)}</button>`).join('')}</div>
    ${btn({ label: 'Rechercher', ico: 'search', type: 'submit', attrs: busy ? 'disabled' : '' })}</form></details>`;
}

// Avant toute recherche : les critères réellement utilisés pour classer les résultats (nearbyOpportunity)
const goodProspect = () => card({ title: 'Ce qui fait un bon prospect', body: `<ul class="ds-why">${[['globe', 'violet', 'Pas de site web', 'C’est le critère qui compte le plus.'], ['star', 'yellow', 'Une note sous 4 sur 5', 'Ou aucune note : ses avis sont à travailler.'], ['chat', 'blue', 'Moins de 30 avis', 'Il se fait dépasser par ses voisins.'], ['clock', 'green', 'Des horaires absents', 'Sa fiche Google est incomplète.']].map(([i, t, a, b]) => `<li><span class="ds-tile ds-tile--${t}">${icon(i)}</span><span><b>${a}</b><small>${b}</small></span></li>`).join('')}</ul><p class="ds-hint">Les résultats sont classés selon ces points, à vérifier avant de démarcher.</p>` });

function notes(parsedLabels, extra) {
  const n = [];
  if (parsedLabels.length) n.push(`<p class="ds-note">Filtres reconnus : ${parsedLabels.map(escHtml).join(', ')}</p>`);
  extra.forEach(t => n.push(`<p class="ds-note ds-note--warn" role="status">${escHtml(t)}</p>`));
  return n.join('');
}

function nlOut(s, clients, audits) {
  const n = s.nl;
  if (n.status === 'loading') return spinnerCard('Recherche des établissements correspondant à votre demande…');
  if (n.status === 'error') return failure(n.errKind, n.error, 'nl');
  if (n.status !== 'done') return goodProspect();
  const extra = [];
  if (n.removed > 0) extra.push(`Résultats partiels : ${n.removed} établissement${n.removed > 1 ? 's' : ''} écarté${n.removed > 1 ? 's' : ''} par les filtres.`);
  if (n.raw >= 20) extra.push('Google renvoie au plus 20 établissements : précisez la ville ou l’activité pour affiner.');
  const head = notes(filterLabels(n.parsed), extra);
  if (!n.rows.length) return head + emptyState({ title: 'Aucun résultat', text: 'Aucun établissement ne correspond. Essayez une formulation plus courte, ou retirez un critère.' });
  return head + `<p class="ds-row__meta" aria-live="polite">${n.rows.length} établissement${n.rows.length > 1 ? 's' : ''} trouvé${n.rows.length > 1 ? 's' : ''}, le meilleur potentiel d’abord</p>` + resultsList(n.rows, 'nl', clients, s.adding, audits);
}

// ---------- onglet 2 : commerces proches ----------
function nearbyOut(s, clients, audits) {
  const n = s.nearby;
  if (n.status === 'loading') return spinnerCard(n.msg || 'Recherche des établissements proches…');
  if (n.status === 'error') return failure(n.errKind, n.error, 'nearby');
  const denied = n.status === 'denied';
  const city = `<form class="ds-card ds-psearch" id="psCityForm" novalidate>
    <p class="ds-note ds-note--warn" role="alert">${escHtml(n.error)}</p>
    <p class="ds-empty__text">Pas de position ? Indiquez une ville : la recherche utilisera Google Places par ville (sans rayon de 5 km).</p>
    <label class="ds-field"><span class="ds-field__label">Ville</span><input class="ds-input" name="city" type="text" autocomplete="off" maxlength="80" placeholder="Ex. Narbonne" value="${escHtml(n.city)}"></label>
    <div class="ds-d-actions">${btn({ label: 'Chercher dans cette ville', variant: 'primary', type: 'submit' })}${btn({ label: 'Réessayer la localisation', attrs: 'data-ps-nearby' })}</div></form>`;
  if (denied) return city;
  if (n.status !== 'done') return goodProspect();
  const where = n.mode === 'city' ? `dans « ${n.city} »` : 'dans un rayon de 5 km';
  const extra = n.raw >= 20 ? ['Google renvoie au plus 20 établissements : la liste peut être incomplète.'] : [];
  if (!n.rows.length) return notes([], extra) + emptyState({ title: 'Aucun résultat', text: `Aucun commerce trouvé ${where}. Essayez la recherche en langage naturel.` });
  return notes([], extra) + `<p class="ds-row__meta" aria-live="polite">${n.rows.length} commerce${n.rows.length > 1 ? 's' : ''} ${where}, le meilleur potentiel d’abord</p>` + resultsList(n.rows, 'nearby', clients, s.adding, audits);
}

// ---------- onglet 3 : recherche par SIRET ----------
function siretForm(s) {
  return `<form class="ds-card ds-psearch" id="psSiretForm" novalidate>
    <label class="ds-field"><span class="ds-field__label">Numéro SIRET (14 chiffres) ou SIREN (9 chiffres)</span>
      <input class="ds-input" name="siret" type="text" inputmode="numeric" autocomplete="off" maxlength="20" placeholder="Ex. 509 853 396 00034" value="${escHtml(s.siret.q)}" data-ps-siretq></label>
    <p class="ds-note">Le registre officiel de l’État donne le nom et l’adresse exacts de l’entreprise, même quand sa fiche Google est absente ou incomplète.</p>
    <div class="ds-d-actions">${btn({ label: s.siret.status === 'loading' ? 'Recherche…' : 'Rechercher', variant: 'primary', ico: 'search', type: 'submit', attrs: s.siret.status === 'loading' ? 'disabled' : '' })}</div>
  </form>`;
}

function siretBusinessCard(b, clients, adding, audits) {
  const dup = findDuplicate(clients, { name: b.name, city: b.city });
  const meta = [b.activity || b.category, b.address].filter(Boolean).join(' · ');
  const action = dup
    ? knownActions(dup.client, audits)
    : btn({ label: adding ? 'Ajout…' : 'Ajouter au portefeuille', variant: 'primary', ico: 'plus', attrs: `data-ps-add-siret${adding ? ' disabled' : ''}` });
  return `<article class="ds-card ds-place">
    <div class="ds-place__head">${avatar(b.name, b.category || b.activity)}<div class="ds-place__id"><h3 class="ds-place__name">${escHtml(b.name)}</h3><p class="ds-row__meta">${escHtml(meta)}</p></div></div>
    <div class="ds-place__badges">${badge('Registre officiel')}${badge('SIRET ' + b.siret)}${b.closed ? badge('Fermé', 'danger') : ''}${badge('Aucune fiche Google trouvée', 'warn')}</div>
    <p class="ds-note">Entreprise trouvée au registre officiel, mais Google ne remonte pas sa fiche : l’audit Google complet n’est pas possible pour le moment. Vous pouvez quand même l’ajouter à votre portefeuille avec ses coordonnées officielles.</p>
    <div class="ds-place__actions">${action}</div>
  </article>`;
}

function siretOut(s, clients, audits) {
  const n = s.siret;
  if (n.status === 'loading') return spinnerCard('Recherche dans le registre officiel…');
  if (n.status === 'error') return errorCard({ title: 'Recherche impossible', text: n.error, attrs: 'data-ps-retry="siret"' });
  if (n.status !== 'done') return emptyState({ title: 'Retrouver une entreprise par son numéro', text: 'SIRET ou SIREN : utile quand la recherche par nom ne trouve rien sur Google.' });
  if (!n.business) return emptyState({ title: 'Aucun résultat', text: 'Le registre officiel ne connaît pas ce numéro. Vérifiez les chiffres, puis réessayez.' });
  const parts = [];
  if (n.googleRows && n.googleRows.length) {
    parts.push(`<p class="ds-row__meta" aria-live="polite">Entreprise retrouvée au registre officiel, fiche Google correspondante ci-dessous</p>`);
    parts.push(resultsList(n.googleRows, 'siret', clients, s.adding, audits));
  } else {
    parts.push(siretBusinessCard(n.business, clients, s.adding, audits));
  }
  return parts.join('');
}

// ---------- onglet 4 : ajout manuel ----------
function addForm(s, clients) {
  const p = s.manual.picked;
  const dup = p.placeId || p.name ? findDuplicate(clients, p) : null;
  const d = [];
  if (p.address) d.push(['Adresse', p.address]);
  if (p.phone) d.push(['Téléphone', p.phone]);
  if (p.rating != null) d.push(['Note Google', `★ ${p.rating} (${p.reviews || 0} avis)`]);
  if (Array.isArray(p.hours) && p.hours.length) d.push(['Horaires', p.hours.length + ' jours renseignés']);
  if (statusLabel(p.status)) d.push(['Statut', statusLabel(p.status)]);
  const info = d.length ? `<dl class="ds-kv">${d.map(([k, v]) => `<div><dt>${escHtml(k)}</dt><dd>${escHtml(v)}</dd></div>`).join('')}</dl>` : '';
  const src = p.placeId ? '<p class="ds-note">Fiche chargée depuis Google Places. Vous pouvez corriger les champs avant l’ajout.</p>' : '<p class="ds-note">Saisie libre : seuls ces champs seront enregistrés.</p>';
  const dupHtml = dup ? `<p class="ds-note ds-note--warn" role="alert">« ${escHtml(dup.client.name)} » est déjà dans votre portefeuille.</p><div class="ds-d-actions">${btn({ label: 'Voir la fiche', attrs: `data-open-client="${escHtml(dup.client.id)}"` })}</div>` : '';
  return `<form class="ds-card ds-psearch" id="psAddForm" novalidate>
    <h2 class="ds-card__title">${p.placeId ? 'Commerce sélectionné' : 'Nouveau commerce'}</h2>${src}${info}
    <div class="ds-form-grid">
      <label class="ds-field"><span class="ds-field__label">Nom</span><input class="ds-input" name="name" required maxlength="120" value="${escHtml(p.name || '')}"></label>
      <label class="ds-field"><span class="ds-field__label">Ville</span><input class="ds-input" name="city" maxlength="120" value="${escHtml(p.city || '')}"></label>
      <label class="ds-field"><span class="ds-field__label">Catégorie</span><select class="ds-input" name="category">${CATEGORIES.map(c => `<option${(p.category || 'Autre') === c ? ' selected' : ''}>${escHtml(c)}</option>`).join('')}</select></label>
      <label class="ds-field"><span class="ds-field__label">Site web</span><input class="ds-input" name="website" type="text" inputmode="url" autocapitalize="none" placeholder="https://…" value="${escHtml(p.website || '')}"></label>
    </div>
    ${dupHtml}
    <div class="ds-d-actions">${btn({ label: s.adding ? 'Ajout…' : 'Ajouter au portefeuille', variant: 'primary', type: 'submit', attrs: s.adding || dup ? 'disabled' : '' })}${btn({ label: 'Annuler', attrs: 'data-ps-cancel' })}</div>
  </form>`;
}

function manualOut(s, clients) {
  const m = s.manual;
  if (m.picked) return addForm(s, clients);
  if (s.key.status === 'missing') return emptyState({ title: 'Saisie libre', text: 'La clé Google Places n’est pas configurée : les fiches Google ne sont pas disponibles. Utilisez « Saisir à la main ».' });
  if (m.pickStatus === 'loading') return spinnerCard('Chargement de la fiche…');
  const pickErr = m.pickStatus === 'error' ? `<p class="ds-note ds-note--warn" role="alert">${escHtml(m.pickError)}</p>` : '';
  let list = '';
  if (m.status === 'loading') list = '<p class="ds-row__meta" role="status">Recherche…</p>';
  else if (m.status === 'error') list = `<p class="ds-note ds-note--warn" role="alert">${escHtml(m.error)}</p>`;
  else if (m.status === 'done' && !m.suggestions.length) list = '<p class="ds-row__meta" role="status">Aucun commerce trouvé. Essayez le nom et la ville.</p>';
  else if (m.suggestions.length) list = `<ul class="ds-list ds-suggest">${m.suggestions.map(x => `<li><button type="button" class="ds-row ds-row--btn" data-ps-pick="${escHtml(x.placeId)}"><span class="ds-row__main"><span class="ds-row__title">${escHtml(x.main)}</span>${x.secondary ? `<span class="ds-row__meta">${escHtml(x.secondary)}</span>` : ''}</span><span class="ds-row__chev" aria-hidden="true">›</span></button></li>`).join('')}</ul>`;
  return pickErr + list;
}

function manualHead(s) {
  const noKey = s.key.status === 'missing';
  const search = noKey ? '' : `<label class="ds-field"><span class="ds-field__label">Nom du commerce (Google propose les fiches)</span>
      <input class="ds-input" type="search" autocomplete="off" maxlength="120" placeholder="Ex. Boulangerie Dupont Carcassonne" value="${escHtml(s.manual.q)}" data-ps-ac></label>`;
  return `<div class="ds-card ds-psearch">${search}<div class="ds-d-actions">${btn({ label: 'Saisir à la main', ico: 'plus', attrs: 'data-ps-manual' })}</div></div>`;
}

// ---------- vue complète ----------
export function noticeHtml(n) {
  if (!n) return '';
  const cls = n.kind === 'ok' ? 'ds-msg ds-msg--ok' : n.kind === 'dup' ? 'ds-msg ds-msg--warn' : 'ds-msg ds-msg--error';
  const link = n.clientId ? ` <button type="button" class="ds-linkbtn" data-open-client="${escHtml(n.clientId)}">Voir la fiche</button> <button type="button" class="ds-linkbtn" data-audit-launch="${escHtml(n.clientId)}">Lancer l’audit</button>` : '';
  return `<div class="${cls}" role="${n.kind === 'error' ? 'alert' : 'status'}">${escHtml(n.text)}${link}</div>`;
}

export function outHtml(s, clients, audits = []) {
  if (s.tab === 'nl') return s.key.status === 'missing' ? configCard('') : nlOut(s, clients, audits);
  if (s.tab === 'nearby') return s.key.status === 'missing' ? configCard('') : nearbyOut(s, clients, audits);
  if (s.tab === 'siret') return siretOut(s, clients, audits);
  return manualOut(s, clients);
}

export function prospectsView(s, clients, audits = []) {
  const keyBusy = s.key.status === 'loading';
  if (s.key.status === 'error') return errorCard({ title: 'Clé Google Places illisible', text: s.key.error, attrs: 'data-ps-keyretry' });
  const head = s.tab === 'nl' ? nlForm(s, clients)
    : s.tab === 'nearby' ? `<div class="ds-card ds-psearch"><p class="ds-empty__text">Les commerces à moins de 5 km, classés par potentiel. Votre téléphone vous demandera l’accès à votre position.</p><div class="ds-d-actions">${btn({ label: s.nearby.status === 'loading' ? 'Recherche…' : 'Chercher autour de moi', variant: 'primary', ico: 'target', attrs: 'data-ps-nearby' + (s.nearby.status === 'loading' ? ' disabled' : '') })}</div></div>`
      : s.tab === 'siret' ? siretForm(s)
        : manualHead(s);
  const body = keyBusy && s.tab !== 'manual' && s.tab !== 'siret' ? spinnerCard('Préparation de la recherche…') : outHtml(s, clients, audits);
  return `${pageBand({ title: 'Trouvez votre prochain client', text: 'Choisissez un métier et une ville : AuditIA repère les vitrines à rallumer.', shop: 'coiffure', score: 30 })}
    <div class="ds-d-stack">${tabsHtml(s.tab)}<div id="psNotice">${noticeHtml(s.notice)}</div>
    <div class="ds-psplit"><div class="ds-psplit__form">${s.key.status === 'missing' && s.tab !== 'manual' && s.tab !== 'siret' ? '' : head}</div><div class="ds-psplit__out ds-d-stack" id="psOut">${body}</div></div></div>`;
}
