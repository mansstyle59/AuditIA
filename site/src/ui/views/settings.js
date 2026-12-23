// AuditIA — LOT 6 : écran Réglages (profil, marque, services). Même vue en HTML ; la mise en page mobile / ordinateur est faite en CSS.
import { icon, card, btn, badge, spinnerCard, errorCard } from '../components/ui.js';
import { pageBand } from './hero.js';
import { brandFrom } from '../../settings/brand.js';
import { getTheme } from '../../core/theme.js';
import { accountCard } from './account.js';
import { escHtml } from '../../core/utils.js';
import { EDITABLE, API_SERVICES, API_META_FIELDS } from '../../settings/settings-model.js';

const fmt = iso => { try { return new Date(iso).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' }); } catch (e) { return ''; } };

// Couleurs proposées : toutes lisibles avec du texte blanc (principale) ou sur fond foncé (accent)
const PALETTE = {
  primary_color: [['#5b35e5', 'Violet WebbIA'], ['#1f5fd6', 'Bleu'], ['#0b7f78', 'Vert canard'], ['#b3261e', 'Rouge'], ['#17124a', 'Indigo nuit']],
  accent_color: [['#ffc93c', 'Jaune WebbIA'], ['#c4b5fd', 'Lavande'], ['#7fe3ab', 'Menthe'], ['#ffb3aa', 'Corail clair'], ['#93bbff', 'Bleu clair']],
};

function field(f, s) {
  const v = s.draft[f.key] == null ? '' : s.draft[f.key]; const err = s.errors[f.key];
  const dis = !s.canEdit || s.saving ? 'disabled' : '';
  const id = 'st_' + f.key; const eid = id + '_e';
  const common = `id="${id}" data-settings-field="${f.key}" ${dis} ${err ? `aria-invalid="true" aria-describedby="${eid}"` : ''}`;
  const input = f.long
    ? `<textarea class="ds-input ds-textarea" rows="3" maxlength="${f.max}" ${common}>${escHtml(v)}</textarea>`
    : f.type === 'color'
      ? `<span class="ds-swatches"><input class="ds-input ds-color" type="color" value="${escHtml(v)}" ${common}>${PALETTE[f.key].map(([c, n]) => `<button type="button" class="ds-swatch" style="--c:${c}" data-set-color="${c}" data-for="${f.key}" aria-label="${n}" title="${n}" ${dis}></button>`).join('')}</span>`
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
  const byKey = Object.fromEntries(EDITABLE.map(f => [f.key, f]));
  const dis = !s.canEdit || s.saving ? 'disabled' : '';
  const logoBody = `<div class="ds-logo-edit"><span class="ds-logo-edit__box">${s.logo ? `<img src="${escHtml(s.logo)}" alt="Votre logo">` : '<span>Aucun logo</span>'}</span>
    <div class="ds-logo-edit__act"><label class="ds-btn${dis ? ' is-disabled' : ''}">${icon('plus')}${s.logo ? 'Changer le logo' : 'Ajouter un logo'}<input class="ds-sr-only" type="file" accept="image/png,image/jpeg,image/webp" data-logo-file ${dis}></label>${s.logo ? `<button type="button" class="ds-btn" data-logo-remove ${dis}>Retirer</button>` : ''}</div>
    <p class="ds-hint" role="status">${escHtml(s.logoMsg || 'PNG, JPEG ou WebP. Il apparaît en haut de vos audits. Sans logo ici, c’est celui de WebbIA.')}</p></div>`;
  const text = (keys, empty) => keys.map(k => s.draft[k]).filter(Boolean).join(', ') || empty;
  const SECTIONS = [
    ['logo', 'Logo', 'star', 'yellow', s.logo ? 'Logo ajouté' : 'À ajouter', logoBody],
    ['identity', 'Nom et slogan', 'shop', 'violet', text(['company_name', 'tagline'], 'À compléter'), ['company_name', 'tagline', 'app_name']],
    ['contact', 'Coordonnées', 'phone', 'blue', text(['phone', 'contact_email', 'website', 'address'], 'À compléter'), ['contact_email', 'phone', 'website', 'address']],
    ['signature', 'Signature des rapports', 'user', 'green', text(['signature_name', 'signature_role'], 'À compléter'), ['signature_name', 'signature_role', 'signature_text']],
    ['colors', 'Couleurs des rapports', 'spark', 'pink', 'Principale et accent', ['primary_color', 'accent_color']],
  ];
  const sections = SECTIONS.map(([id, t, ico, tone, sub, c]) => `<details class="ds-setsec"${s.open[id] ? ' open' : ''}><summary data-set-sec="${id}"><span class="ds-tile ds-tile--${tone}">${icon(ico)}</span><span class="ds-setsec__txt"><b>${t}</b><small>${escHtml(sub)}</small></span><span class="ds-setsec__chev" aria-hidden="true">›</span></summary><div class="ds-setsec__body">${Array.isArray(c) ? `<div class="ds-fgrid">${c.map(k => field(byKey[k], s)).join('')}</div>` : c}</div></details>`).join('');
  const msgs = [];
  if (s.status === 'absent') msgs.push('<p class="ds-msg ds-msg--warn">Aucun réglage enregistré pour ce compte : les valeurs par défaut sont affichées. Elles seront créées à votre premier enregistrement.</p>');
  if (!s.canEdit) msgs.push('<p class="ds-msg ds-msg--warn">Lecture seule : seul le compte administrateur peut modifier les réglages.</p>');
  const notice = s.notice ? `<p class="ds-msg ds-msg--${s.notice.kind === 'ok' ? 'ok' : 'error'}" role="${s.notice.kind === 'ok' ? 'status' : 'alert'}">${escHtml(s.notice.text)}</p>` : '';
  const meta = s.updatedAt ? `<p class="ds-hint">Dernier enregistrement : ${escHtml(fmt(s.updatedAt))}.</p>` : '';
  const actions = s.canEdit
    ? `<div class="ds-savebar">${notice}<button type="button" class="ds-btn" data-settings-cancel ${s.dirty ? '' : 'hidden'}>Annuler</button><button type="submit" class="ds-btn ds-btn--primary" data-settings-save ${!s.dirty || s.saving ? 'disabled' : ''}>${s.saving ? 'Enregistrement…' : 'Enregistrer'}</button></div>` : notice;
  return `<form data-settings-form novalidate class="ds-setform">${msgs.join('')}${sections}${meta}${actions}</form>`;
}

// Ce qui manque encore pour des rapports complets
const NEEDED = [['logo', 'Logo', 'logo', ''], ['company_name', 'Nom', 'identity'], ['contact_email', 'E-mail', 'contact'], ['phone', 'Téléphone', 'contact'], ['website', 'Site web', 'contact'], ['address', 'Ville', 'contact'], ['signature_name', 'Nom affiché', 'signature'], ['signature_role', 'Fonction', 'signature']];

// Aperçu fidèle de la couverture du PDF (mêmes règles : brandFrom), rafraîchi pendant la saisie
export function brandLiveHtml(s) {
  const d = s.draft || {}, b = brandFrom({ ...d, logo_data_url: s.logo });
  const missing = NEEDED.filter(([k]) => (k === 'logo' ? !s.logo : !String(d[k] || '').trim())), pct = Math.round((NEEDED.length - missing.length) / NEEDED.length * 100);
  const wanted = String(d.primary_color || '').toLowerCase();
  const refused = /^#[0-9a-f]{6}$/.test(wanted) && !['#7657ed', '#5b5fef'].includes(wanted) && b.primary.toLowerCase() !== wanted;
  const own = !/^#5b35e5$/i.test(b.primary), webbia = !b.company || /webb\s?ia/i.test(b.company);
  return `<div class="ds-doc" style="--p:${escHtml(own ? b.primary : '#8B1FD9')};--t:${escHtml(own ? b.primary : '#9B00C8')}" role="img" aria-label="Aperçu de la première page de vos audits PDF">
    ${b.logo || webbia ? `<img class="ds-doc__logo" src="${escHtml(b.logo || './assets/webbia-logo.png')}" alt="">` : `<b class="ds-doc__co">${escHtml(b.company)}</b>`}
    <div class="ds-doc__arc"></div><div class="ds-doc__band">AUDIT COMPLET</div>
    <div class="ds-doc__t">Votre client :<em>être trouvé et choisi par vos clients, expliqué simplement.</em></div>
    <div class="ds-doc__row"><div class="ds-doc__note"><small>VOTRE NOTE DE VISIBILITÉ</small><b>72</b> / 100</div><div class="ds-doc__by"><b>${escHtml(b.signature.name || b.company || 'Votre nom')}</b><small>${escHtml([b.company, b.contact.email, b.contact.phone].filter(Boolean).join(', ') || 'Vos coordonnées')}</small></div></div>
  </div>
  <div class="ds-complete"><b>${pct === 100 ? 'Votre enseigne est complète' : `Enseigne complète à ${pct} %`}</b><span class="ds-bar__track"><span class="ds-bar__fill ds-bar__fill--${pct === 100 ? 'good' : 'warn'}" style="--pct:${pct}%"></span></span>
    ${missing.length ? `<div class="ds-chips">${missing.map(([k, l, sec]) => `<button type="button" class="ds-chip" data-set-goto="${k === 'logo' ? '' : 'st_' + k}" data-sec="${sec}">${l} à ajouter</button>`).join('')}</div>` : ''}
    ${refused ? '<p class="ds-note ds-note--warn">Cette couleur est trop claire pour du texte blanc : vos audits garderont le violet. Choisissez-en une plus foncée.</p>' : ''}</div>`;
}

function appearanceCard() {
  const cur = getTheme();
  return card({ title: 'Apparence', body: `<div class="ds-themes" role="group" aria-label="Apparence de l’application">${[['auto', 'Automatique', 'Comme votre téléphone'], ['light', 'Clair', 'Toujours clair'], ['dark', 'Sombre', 'Toujours sombre']].map(([id, l, t]) => `<button type="button" class="ds-theme${cur === id ? ' is-on' : ''}" aria-pressed="${cur === id}" data-theme-choice="${id}"><span class="ds-theme__pic ds-theme__pic--${id}" aria-hidden="true"><i></i><i></i></span><b>${l}</b><small>${t}</small></button>`).join('')}</div><p class="ds-hint">Ce choix vaut pour cet appareil. Si les couleurs restent ternes dans Safari, une extension modifie le site : désactivez-la pour cette page.</p>` });
}

function refreshCard() {
  return card({ title: 'Version de l’application', body: `<p class="ds-hint">L’écran semble ancien ? Rechargez la dernière version. Vos clients et vos audits ne sont pas touchés.</p>${btn({ label: 'Actualiser l’application', ico: 'refresh', attrs: 'data-app-refresh' })}` });
}

const TABS = [['brand', 'Marque', 'shop'], ['services', 'Connexions', 'key'], ['account', 'Appli', 'settings']];

export function settingsView(s, user) {
  const core = API_SERVICES.filter(x => x.used);
  const on = core.filter(x => s.apiStatus && s.apiStatus[x.column] && s.apiStatus[x.column].configured).length;
  const known = s.status === 'ready' || s.status === 'absent';
  const tab = TABS.some(([id]) => id === s.tab) ? s.tab : 'brand';
  const hint = { brand: known ? 'Logo, nom, signature' : 'Chargement…', services: known ? `${on} sur ${core.length} en service` : 'Chargement…', account: 'Apparence et compte' };
  const nav = `<div class="ds-setnav" role="tablist" aria-label="Rubriques des réglages">${TABS.map(([id, label, ico]) => `<button type="button" role="tab" class="ds-setnav__btn${tab === id ? ' is-on' : ''}" aria-selected="${tab === id}" data-settings-tab="${id}">${icon(ico)}<span class="ds-setnav__txt"><b>${label}</b><small>${escHtml(hint[id])}</small></span></button>`).join('')}</div>`;
  const panel = tab === 'account' ? appearanceCard() + accountCard(user) + refreshCard() : tab === 'services' ? servicesCard(s) : `<div class="ds-brandtab">${known || s.draft ? `<div class="ds-brandtab__live" id="brandLive" aria-live="off">${brandLiveHtml(s)}</div>` : ''}<div>${brandCard(s)}</div></div>`;
  return `${pageBand({ title: 'Votre enseigne', text: 'Votre nom, votre signature sur les rapports et les services reliés à AuditIA.', shop: 'boutique' })}
    <div class="ds-settings">${nav}<div class="ds-settings__main" role="tabpanel">${panel}</div></div>`;
}
