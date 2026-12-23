// AuditIA — contrôle de l'écran Réglages : marque + intégrations API.
import { loadSettings, saveSettings, saveApiSettings, settingsErrorMessage, loadBrand } from '../data/settings.js';
import { isAdminUser, validate, isDirty, EDITABLE_KEYS, API_SERVICES, API_META_KEYS } from '../settings/settings-model.js';
import { settingsView, brandLiveHtml } from './views/settings.js';
import { logoFromFile } from '../settings/logo-file.js';
import { setTheme } from '../core/theme.js';

export function createSettingsController(ctx) {
  const blank = () => ({
    tab: 'brand', open: { logo: true }, logo: '', savedLogo: '', logoMsg: '', status: 'idle', saved: null, draft: null, exists: false, updatedAt: null,
    errors: {}, saving: false, notice: null, gen: 0,
    apiStatus: {}, apiOther: {}, apiSavedOther: {}, apiDraft: {}, apiClear: {},
    apiSaving: false, apiDirty: false, apiNotice: null, apiError: '',
  });
  let s = blank();

  const rerender = () => ctx.rerender();
  const dirty = () => isDirty(s.draft, s.saved) || s.logo !== s.savedLogo;
  // Aperçu et boutons mis à jour pendant la saisie, sans recomposer le formulaire (le champ garde le focus)
  const refreshLive = () => {
    const box = document.getElementById('brandLive'); if (box) box.innerHTML = brandLiveHtml(snapshot());
    const saveBtn = document.querySelector('[data-settings-save]'), cancelBtn = document.querySelector('[data-settings-cancel]');
    if (saveBtn) saveBtn.disabled = !dirty() || s.saving;
    if (cancelBtn) cancelBtn.hidden = !dirty();
  };
  const snapshot = () => ({
    tab: s.tab, open: s.open, logo: s.logo, logoMsg: s.logoMsg, status: s.status, draft: s.draft, saved: s.saved, exists: s.exists, updatedAt: s.updatedAt,
    errors: s.errors, saving: s.saving, notice: s.notice, dirty: dirty(),
    canEdit: isAdminUser(ctx.getUser()),
    apiStatus: s.apiStatus, apiOther: s.apiOther, apiDraft: s.apiDraft,
    apiSaving: s.apiSaving, apiDirty: s.apiDirty, apiNotice: s.apiNotice, apiError: s.apiError,
  });

  async function load() {
    const gen = ++s.gen; const user = ctx.getUser();
    if (!user) return;
    s.status = 'loading'; s.notice = null; rerender();
    try {
      const r = await loadSettings(await ctx.getSupabase(), user.id);
      if (gen !== s.gen || !ctx.getUser()) return;
      const api = r.api || {};
      const other = Object.fromEntries(API_META_KEYS.map(k => [k, String((api.other && api.other[k]) || '')]));
      Object.assign(s, {
        status: r.exists ? 'ready' : 'absent',
        saved: { ...r.values }, draft: { ...r.values }, exists: r.exists,
        logo: r.logo || '', savedLogo: r.logo || '', logoMsg: '',
        updatedAt: r.updatedAt, errors: {},
        apiStatus: api.keys || {}, apiOther: other, apiSavedOther: { ...other },
        apiDraft: {}, apiClear: {}, apiDirty: false, apiNotice: null, apiError: api.error || '',
      });
    } catch (err) {
      if (gen !== s.gen || !ctx.getUser()) return;
      Object.assign(s, { status: 'error', notice: { kind: 'error', text: settingsErrorMessage(err) } });
    }
    rerender();
  }

  async function save() {
    const user = ctx.getUser();
    if (s.saving || !user) return;
    if (!isAdminUser(user)) { s.notice = { kind: 'error', text: settingsErrorMessage({ code: 'FORBIDDEN' }) }; rerender(); return; }
    const v = validate(s.draft);
    if (!v.ok) { s.errors = v.errors; s.tab = 'brand'; Object.assign(s.open, sectionsWith(v.errors)); s.notice = { kind: 'error', text: settingsErrorMessage({ code: 'INVALID' }) }; rerender(); return; }
    s.saving = true; s.errors = {}; s.notice = null; rerender();
    const gen = s.gen;
    try {
      const r = await saveSettings(await ctx.getSupabase(), user, s.draft, s.logo !== s.savedLogo ? s.logo : undefined);
      if (gen !== s.gen || !ctx.getUser()) return;
      Object.assign(s, { saved: { ...r.values }, draft: { ...r.values }, savedLogo: s.logo, logoMsg: '', exists: true, status: 'ready', updatedAt: r.updatedAt, notice: { kind: 'ok', text: 'C’est enregistré. Vos prochains rapports utiliseront ces informations.' } });
      if (ctx.onSaved) ctx.onSaved(await loadBrand(await ctx.getSupabase(), user.id));
    } catch (err) {
      if (gen !== s.gen || !ctx.getUser()) return;
      s.notice = { kind: 'error', text: settingsErrorMessage(err) };
    }
    s.saving = false; rerender();
    // La confirmation s'efface seule (sans recomposer la page : une saisie en cours garde le focus)
    const done = s.notice;
    if (done && done.kind === 'ok') setTimeout(() => { if (s.notice !== done) return; s.notice = null; const m = document.querySelector('.ds-savebar .ds-msg'); if (m) m.remove(); }, 4000);
  }

  async function saveApis() {
    const user = ctx.getUser();
    if (s.apiSaving || !user) return;
    if (!isAdminUser(user)) { s.apiNotice = { kind: 'error', text: settingsErrorMessage({ code: 'FORBIDDEN' }) }; rerender(); return; }

    const values = { ...s.apiOther };
    for (const svc of API_SERVICES) {
      const key = svc.column;
      if (s.apiClear[key]) values[key] = '';
      else if (typeof s.apiDraft[key] === 'string' && s.apiDraft[key].trim()) values[key] = s.apiDraft[key].trim();
    }
    s.apiSaving = true; s.apiNotice = null; rerender();
    const gen = s.gen;
    try {
      const response = await saveApiSettings(await ctx.getSupabase(), user, values);
      if (gen !== s.gen || !ctx.getUser()) return;
      s.apiStatus = response.keys || {};
      s.apiOther = Object.fromEntries(API_META_KEYS.map(k => [k, String((response.other && response.other[k]) || '')]));
      s.apiSavedOther = { ...s.apiOther };
      s.apiDraft = {}; s.apiClear = {}; s.apiDirty = false; s.apiError = '';
      s.apiNotice = { kind: 'ok', text: 'Intégrations enregistrées côté serveur. Les valeurs secrètes restent masquées.' };
    } catch (err) {
      if (gen !== s.gen || !ctx.getUser()) return;
      s.apiNotice = { kind: 'error', text: settingsErrorMessage(err) };
    }
    s.apiSaving = false; rerender();
  }

  const sectionsWith = errors => Object.fromEntries(Object.keys(errors).map(k => [/^(app_name|company_name|tagline)$/.test(k) ? 'identity' : /_color$/.test(k) ? 'colors' : /^signature/.test(k) ? 'signature' : 'contact', true]));

  // Vide les fichiers gardés en mémoire par l'appli (aucune donnée client) puis recharge la dernière version
  async function refreshApp() {
    try { if (window.caches) await Promise.all((await caches.keys()).filter(k => k.startsWith('auditia-')).map(k => caches.delete(k))); } catch (e) { /* ignoré */ }
    location.reload();
  }

  function updateApiSaveState() {
    const button = document.querySelector('[data-api-save]');
    if (button) button.disabled = !s.apiDirty || s.apiSaving;
  }

  return {
    html: () => settingsView(snapshot(), ctx.getUser()),
    load,
    reset: () => { s = Object.assign(blank(), { gen: s.gen + 1 }); },
    open: () => { if (s.status === 'idle' || s.status === 'error') load(); },
    onClick(t) {
      const tab = t.closest('[data-settings-tab]');
      if (tab) { s.tab = tab.dataset.settingsTab; rerender(); return true; } // les saisies en cours restent dans s.draft / s.apiDraft
      const th = t.closest('[data-theme-choice]');
      if (th) { setTheme(th.dataset.themeChoice); rerender(); return true; }
      if (t.closest('[data-app-refresh]')) { refreshApp(); return true; }
      const sum = t.closest('summary[data-set-sec]');
      if (sum) { s.open[sum.dataset.setSec] = !sum.parentElement.open; return true; } // le navigateur ouvre ou ferme la section
      if (t.closest('[data-logo-remove]')) { s.logo = ''; s.logoMsg = 'Logo retiré : pensez à enregistrer.'; rerender(); return true; }
      const sw = t.closest('[data-set-color]');
      if (sw && s.draft && isAdminUser(ctx.getUser())) {
        s.draft[sw.dataset.for] = sw.dataset.setColor;
        const input = document.getElementById('st_' + sw.dataset.for); if (input) input.value = sw.dataset.setColor;
        refreshLive(); return true;
      }
      const go = t.closest('[data-set-goto]');
      if (go) {
        s.open[go.dataset.sec] = true; rerender();
        const el = document.getElementById(go.dataset.setGoto); if (el) { el.scrollIntoView({ block: 'center' }); el.focus({ preventScroll: true }); }
        return true;
      }
      if (t.closest('[data-settings-reload]')) { load(); return true; }
      if (t.closest('[data-settings-cancel]')) {
        if (s.saved) { s.draft = { ...s.saved }; s.logo = s.savedLogo; s.logoMsg = ''; s.errors = {}; s.notice = null; rerender(); }
        return true;
      }
      const reveal = t.closest('[data-api-reveal]');
      if (reveal) {
        const input = document.getElementById('api_' + reveal.dataset.apiReveal);
        if (input) {
          const show = input.type === 'password';
          input.type = show ? 'text' : 'password';
          reveal.textContent = show ? 'Masquer' : 'Afficher';
          reveal.setAttribute('aria-pressed', String(show));
        }
        return true;
      }
      const clear = t.closest('[data-api-clear]');
      if (clear) {
        const key = clear.dataset.apiClear;
        s.apiClear[key] = true; s.apiDraft[key] = ''; s.apiDirty = true;
        const input = document.getElementById('api_' + key);
        if (input) input.value = '';
        clear.textContent = 'Suppression prévue';
        clear.disabled = true;
        updateApiSaveState();
        return true;
      }
      return false;
    },
    onInput(el) {
      const key = el.dataset && el.dataset.settingsField;
      if (key && EDITABLE_KEYS.includes(key) && s.draft && isAdminUser(ctx.getUser())) {
        s.draft[key] = el.value;
        refreshLive();
        return true;
      }
      const apiKey = el.dataset && el.dataset.apiField;
      if (apiKey && isAdminUser(ctx.getUser())) {
        if (API_SERVICES.some(x => x.column === apiKey)) s.apiDraft[apiKey] = el.value;
        else if (API_META_KEYS.includes(apiKey)) s.apiOther[apiKey] = el.value;
        else return false;
        s.apiClear[apiKey] = false;
        s.apiDirty = true;
        updateApiSaveState();
        return true;
      }
      return false;
    },
    // Choix d'un fichier logo : il est réduit sur l'appareil, rien n'est envoyé avant « Enregistrer »
    onChange(el) {
      if (!el.matches || !el.matches('[data-logo-file]')) return false;
      const file = el.files && el.files[0];
      if (!file || !isAdminUser(ctx.getUser())) return true;
      const gen = s.gen; s.logoMsg = 'Préparation du logo…'; rerender();
      logoFromFile(file).then(v => { if (gen === s.gen) { s.logo = v; s.logoMsg = 'Nouveau logo prêt : pensez à enregistrer.'; rerender(); } })
        .catch(err => { if (gen === s.gen) { s.logoMsg = err.message; rerender(); } });
      return true;
    },
    onSubmit(form) {
      if (form.matches('[data-settings-form]')) { save(); return true; }
      if (form.matches('[data-api-settings-form]')) { saveApis(); return true; }
      return false;
    },
  };
}
