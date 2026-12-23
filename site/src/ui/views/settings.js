// AuditIA — LOT 6 : écran Réglages (profil, marque, services). Même vue en HTML ; la mise en page mobile / ordinateur est faite en CSS.
import { icon, card, btn, badge, spinnerCard, errorCard } from '../components/ui.js';
import { pageBand } from './hero.js';
import { accountCard } from './account.js';
import { escHtml } from '../../core/utils.js';
import { EDITABLE, API_SERVICES, API_META_FIELDS } from '../../settings/settings-model.js';

const fmt = iso => { try { return new Date(iso).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' }); } catch (e) { return ''; } };

function field(f, s) {
  const v = s.draft[f.key] == null ? '' : s.draft[f.key]; const err = s.errors[f.key];
  const dis = !s.canEdit || s.saving ? 'disabled' : '';
  const id = 'st_' + f.key; const eid = id + '_e';
  const common = `id="${id}" data-settings-field="${f.key}" ${dis} ${err ? `aria-invalid="true" aria-describedby="${eid}"` : ''}`;
  const input = f.long
    ? `<textarea class="ds-input ds-textarea" rows="3" maxlength="${f.max}" ${common}>${escHtml(v)}</textarea>`
    : f.type === 'color'
      ? `<input class="ds-input ds-color" type="color" value="${escHtml(v)}" ${common}>`
      : `<input class="ds-input" type="${f.type === 'email' ? 'email' : f.type === 'tel' ? 'tel' : 'text'}" ${f.type === 'url' ? 'inputmode="url" autocapitalize="off"' : ''} maxlength="${f.max}" value="${escHtml(v)}" autocomplete="off" ${common}>`;
  return `<div class="ds-field"><label class="ds-field__label" for="${id}">${escHtml(f.label)}${f.required ? ' *' : ''}</label>${input}${err ? `<p class="ds-field__err" id="${eid}" role="alert">${escHtml(err)}</p>` : ''}</div>`;
}

const API_ICONS = { google_places_api_key: 'google', pagespeed_api_key: 'gauge', google_maps_api_key: 'globe', bing_webmaster_api_key: 'search', openai_api_key: 'spark', logo_dev_publishable_key: 'star' };

function apiField(svc, s) {
  const status = s.apiStatus && s.apiStatus[svc.column] || {};
  const configured = !!status.configured;
  const stored = !!status.stored;
  const disabled = !s.canEdit || s.apiSaving ? 'disabled' : '';
  const id = 'api_' + svc.column;
  const placeholder = stored
    ? 'Clé enregistrée — saisir une nouvelle valeur pour remplacer'
    : status.server
      ? 'Secret serveur actif — saisir une surcharge facultative'
      : 'Coller la clé API ici';
  const state = configured
    ? (stored ? badge('Clé enregistrée', 'neutral') : badge('Secret serveur', 'neutral'))
    : badge('À configurer', 'warn');
  const keyInput = `<div class="ds-api-keyline"><input class="ds-input" id="${id}" type="password" data-api-field="${svc.column}" value="${escHtml(s.apiDraft && s.apiDraft[svc.column] || '')}" placeholder="${escHtml(placeholder)}" autocomplete="new-password" autocapitalize="off" spellcheck="false" ${disabled}><button type="button" class="ds-btn ds-api-action" data-api-reveal="${svc.column}" ${disabled}>Afficher</button></div>`;
  const clear = stored
    ? `<button type="button" class="ds-api-clear" data-api-clear="${svc.column}" ${disabled}>Supprimer la clé enregistrée</button>`
    : '';
  const usage = svc.used
    ? '<span class="ds-api-use ds-api-use--active">Utilisée par les audits</span>'
    : stored
      ? '<span class="ds-api-use">Enregistrée, pas encore utilisée par les audits</span>'
      : '';
  const hint = status.hint ? `<small class="ds-api-hint">${escHtml(status.source || 'Clé disponible')} · ${escHtml(status.hint)}</small>` : `<small class="ds-api-hint">${escHtml(status.source || 'Aucune clé enregistrée')}</small>`;
  return `<article class="ds-api-service">
    <div class="ds-api-service__top"><span class="ds-tile ds-tile--${configured ? 'green' : 'violet'}">${icon(API_ICONS[svc.column] || 'key')}</span><div class="ds-api-service__txt"><h4>${escHtml(svc.label)}</h4><p>${escHtml(svc.role)}</p></div>${state}</div>
    ${usage}${keyInput}${hint}
    <div class="ds-api-service__actions"><a class="ds-api-link" href="${escHtml(svc.url)}" target="_blank" rel="noopener noreferrer">${escHtml(svc.link)} ↗</a>${clear}</div>
  </article>`;
}

function servicesCard(s) {
  const primary = API_SERVICES.filter(x => x.group === 'core').map(x => apiField(x, s)).join('');
  const other = API_SERVICES.filter(x => x.group === 'other').map(x => apiField(x, s)).join('');
  const fields = API_META_FIELDS.map(f => {
    const id = 'api_' + f.key;
    const value = s.apiOther && s.apiOther[f.key] || '';
    const disabled = !s.canEdit || s.apiSaving ? 'disabled' : '';
    const control = f.type === 'textarea'
      ? `<textarea class="ds-input ds-textarea" id="${id}" rows="3" maxlength="${f.max}" data-api-field="${f.key}" placeholder="${escHtml(f.hint)}" ${disabled}>${escHtml(value)}</textarea>`
      : `<input class="ds-input" id="${id}" type="${f.type === 'url' ? 'url' : 'text'}" maxlength="${f.max}" data-api-field="${f.key}" value="${escHtml(value)}" placeholder="${escHtml(f.hint)}" autocomplete="off" ${disabled}>`;
    return `<div class="ds-field"><label class="ds-field__label" for="${id}">${escHtml(f.label)}</label>${control}</div>`;
  }).join('');
  const note = s.apiError
    ? `<p class="ds-msg ds-msg--warn">${escHtml(s.apiError)}</p>`
    : '<p class="ds-hint">Les clés sensibles sont envoyées uniquement à la fonction serveur AuditIA. Elles ne sont jamais relues en clair dans le navigateur, ni placées dans le cache local.</p>';
  const notice = s.apiNotice ? `<p class="ds-msg ds-msg--${s.apiNotice.kind === 'ok' ? 'ok' : 'error'}" role="${s.apiNotice.kind === 'ok' ? 'status' : 'alert'}">${escHtml(s.apiNotice.text)}</p>` : '';
  const actions = s.canEdit
    ? `<div class="ds-savebar ds-api-savebar"><span class="ds-api-savehint">${s.apiSaving ? 'Enregistrement sécurisé…' : 'Les changements sont enregistrés sur votre compte.'}</span><button type="submit" class="ds-btn ds-btn--primary" data-api-save ${!s.apiDirty || s.apiSaving ? 'disabled' : ''}>${s.apiSaving ? 'Enregistrement…' : 'Enregistrer les intégrations'}</button></div>`
    : '<p class="ds-msg ds-msg--warn">Lecture seule : seul le compte administrateur peut modifier les intégrations.</p>';
  return card({
    title: 'API et intégrations',
    body: `<form data-api-settings-form novalidate>
      <p class="ds-api-intro">Gérez les connexions utilisées par AuditIA. Les clés Google Places et PageSpeed peuvent être remplacées ici sans les exposer dans le navigateur.</p>
      <fieldset class="ds-api-group"><legend>Services utilisés par les audits</legend><div class="ds-api-grid">${primary}</div></fieldset>
      <details class="ds-api-more"${API_SERVICES.some(x => !x.used && s.apiDraft && s.apiDraft[x.column]) ? ' open' : ''}><summary>Autres intégrations (facultatif)</summary><p class="ds-hint">Ces connecteurs sont conservés dans vos réglages. Une clé enregistrée ne signifie pas que l’intégration est déjà activée dans le moteur d’audit.</p><div class="ds-api-grid">${other}</div>
      <fieldset class="ds-api-group"><legend>Propriétés et informations complémentaires</legend><div class="ds-fgrid">${fields}</div></fieldset></details>
      ${note}${notice}${actions}
    </form>`,
  });
}

function brandCard(s) {
  if (s.status === 'loading' || s.status === 'idle') return spinnerCard('Chargement des réglages…');
  if (s.status === 'error' && !s.draft) return errorCard({ title: 'Réglages indisponibles', text: s.notice ? s.notice.text : '', attrs: 'data-settings-reload' });
  const groups = [['Marque', ['app_name', 'company_name', 'tagline']], ['Coordonnées', ['contact_email', 'phone', 'website', 'address']], ['Signature des rapports', ['signature_name', 'signature_role', 'signature_text']], ['Couleurs', ['primary_color', 'accent_color']]];
  const byKey = Object.fromEntries(EDITABLE.map(f => [f.key, f]));
  const sections = groups.map(([t, keys]) => `<fieldset class="ds-fset"><legend>${t}</legend><div class="ds-fgrid">${keys.map(k => field(byKey[k], s)).join('')}</div></fieldset>`).join('');
  const msgs = [];
  if (s.status === 'absent') msgs.push('<p class="ds-msg ds-msg--warn">Aucun réglage enregistré pour ce compte : les valeurs par défaut sont affichées. Elles seront créées à votre premier enregistrement.</p>');
  if (!s.canEdit) msgs.push('<p class="ds-msg ds-msg--warn">Lecture seule : seul le compte administrateur peut modifier les réglages.</p>');
  if (s.notice) msgs.push(`<p class="ds-msg ds-msg--${s.notice.kind === 'ok' ? 'ok' : 'error'}" role="${s.notice.kind === 'ok' ? 'status' : 'alert'}">${escHtml(s.notice.text)}</p>`);
  const meta = s.updatedAt ? `<p class="ds-hint">Dernier enregistrement : ${escHtml(fmt(s.updatedAt))}.</p>` : '';
  const actions = s.canEdit
    ? `<div class="ds-savebar"><button type="button" class="ds-btn" data-settings-cancel ${s.dirty ? '' : 'hidden'}>Annuler</button><button type="submit" class="ds-btn ds-btn--primary" data-settings-save ${!s.dirty || s.saving ? 'disabled' : ''}>${s.saving ? 'Enregistrement…' : 'Enregistrer'}</button></div>` : '';
  return card({
    title: 'Marque et signature',
    body: `<form data-settings-form novalidate>${msgs.join('')}${sections}${meta}<p class="ds-hint">Le logo déjà enregistré apparaît sur vos rapports PDF.</p>${actions}</form>`,
  });
}

// Aperçu de l'enseigne : nom, slogan et couleurs tels qu'ils sont saisis
function brandPreview(s) {
  const d = s.draft || {};
  const hex = v => (/^#[0-9a-f]{6}$/i.test(String(v || '')) ? v : '');
  return `<div class="ds-brandprev"><span class="ds-brandprev__sw" style="--c:${hex(d.primary_color) || '#5B35E5'}"></span><span class="ds-brandprev__txt"><strong>${escHtml(d.company_name || d.app_name || 'AuditIA')}</strong><span>${escHtml(d.tagline || 'Ajoutez un slogan pour vos rapports')}</span></span></div>`;
}

const TABS = [['brand', 'Marque', 'shop'], ['services', 'Connexions', 'key'], ['account', 'Compte', 'user']];

export function settingsView(s, user) {
  const core = API_SERVICES.filter(x => x.used);
  const on = core.filter(x => s.apiStatus && s.apiStatus[x.column] && s.apiStatus[x.column].configured).length;
  const known = s.status === 'ready' || s.status === 'absent';
  const tab = TABS.some(([id]) => id === s.tab) ? s.tab : 'brand';
  const hint = { brand: known ? 'Nom, coordonnées, signature' : 'Chargement…', services: known ? `${on} sur ${core.length} en service` : 'Chargement…', account: 'Accès et déconnexion' };
  const nav = `<div class="ds-setnav" role="tablist" aria-label="Rubriques des réglages">${TABS.map(([id, label, ico]) => `<button type="button" role="tab" class="ds-setnav__btn${tab === id ? ' is-on' : ''}" aria-selected="${tab === id}" data-settings-tab="${id}">${icon(ico)}<span class="ds-setnav__txt"><b>${label}</b><small>${escHtml(hint[id])}</small></span></button>`).join('')}</div>`;
  const panel = tab === 'account' ? accountCard(user) : tab === 'services' ? servicesCard(s) : `${known ? brandPreview(s) : ''}${brandCard(s)}`;
  return `${pageBand({ title: 'Votre enseigne', text: 'Votre nom, votre signature sur les rapports et les services reliés à AuditIA.', shop: 'boutique' })}
    <div class="ds-settings">${nav}<div class="ds-settings__main" role="tabpanel">${panel}</div></div>`;
}
