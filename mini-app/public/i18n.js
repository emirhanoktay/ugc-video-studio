// Minimal i18n layer (vanilla). Interface language only — the video language is a separate setting.
// Translation files: /i18n/<lang>.json (flat keys). Fallback language: tr.

(function () {
  const FALLBACK = 'tr';
  const SUPPORTED = ['tr', 'en'];
  const STORAGE_KEY = 'uiLang';

  const dict = {};
  let lang = FALLBACK;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (SUPPORTED.includes(saved)) lang = saved;
  } catch {}

  async function load(code) {
    if (dict[code]) return;
    try {
      const r = await fetch('/i18n/' + code + '.json');
      dict[code] = await r.json();
    } catch (e) {
      console.warn('[i18n] could not load', code, e);
      dict[code] = {};
    }
  }

  function has(key) {
    return dict[lang]?.[key] !== undefined || dict[FALLBACK]?.[key] !== undefined;
  }

  function t(key, vars) {
    let s = dict[lang]?.[key];
    if (s === undefined) {
      console.warn('[i18n] missing key "' + key + '" for "' + lang + '", falling back to ' + FALLBACK);
      s = dict[FALLBACK]?.[key];
    }
    if (s === undefined) {
      console.warn('[i18n] missing key "' + key + '" in fallback too');
      return key;
    }
    if (vars) s = s.replace(/\{(\w+)\}/g, (m, name) => (name in vars ? String(vars[name]) : m));
    return s;
  }

  function readVars(el) {
    if (!el.dataset.i18nVars) return undefined;
    try { return JSON.parse(el.dataset.i18nVars); } catch { return undefined; }
  }

  function apply(root) {
    root = root || document;
    root.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n, readVars(el)); });
    root.querySelectorAll('[data-i18n-html]').forEach(el => { el.innerHTML = t(el.dataset.i18nHtml, readVars(el)); });
    root.querySelectorAll('[data-i18n-placeholder]').forEach(el => { el.placeholder = t(el.dataset.i18nPlaceholder); });
    root.querySelectorAll('[data-i18n-title]').forEach(el => { el.title = t(el.dataset.i18nTitle); });
    root.querySelectorAll('[data-i18n-alt]').forEach(el => { el.alt = t(el.dataset.i18nAlt); });
    document.documentElement.lang = lang;
    document.title = t('meta.title');
    document.querySelectorAll('[data-lang]').forEach(b => {
      b.classList.toggle('active', b.dataset.lang === lang);
      b.setAttribute('aria-pressed', b.dataset.lang === lang ? 'true' : 'false');
    });
  }

  // Dynamic text that must follow language changes: store key + vars on the element.
  function set(el, key, vars) {
    el.dataset.i18n = key;
    if (vars) el.dataset.i18nVars = JSON.stringify(vars); else delete el.dataset.i18nVars;
    el.textContent = t(key, vars);
  }

  // Plain text (user data, server messages): not translated, and detaches any earlier key.
  function raw(el, text) {
    delete el.dataset.i18n;
    delete el.dataset.i18nVars;
    el.textContent = text;
  }

  async function setLang(code) {
    if (!SUPPORTED.includes(code)) return;
    await load(code);
    lang = code;
    try { localStorage.setItem(STORAGE_KEY, code); } catch {}
    apply();
    document.dispatchEvent(new CustomEvent('i18n:change', { detail: { lang } }));
  }

  const ready = Promise.all([load(FALLBACK), load(lang)]).then(() => apply());

  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-lang]');
    if (b) setLang(b.dataset.lang);
  });

  window.i18n = { t, set, raw, has, apply, setLang, getLang: () => lang, ready };
  window.t = t;
})();
