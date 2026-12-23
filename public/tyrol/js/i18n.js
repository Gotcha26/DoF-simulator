'use strict';
/* =====================================================================
   Langue et unités : tables FR / EN, formateurs, sources du réglage.
   - Dans l'application, la coque envoie { apg: 'locale', lang, units }
     depuis la page parente, au chargement puis à chaque changement.
   - Ouvert seul : ?lang=en&units=imperial dans l'adresse.
   Défauts : français, métrique (pas de détection de la langue du navigateur).
   ===================================================================== */
window.SIM = window.SIM || {};
(function (SIM) {
  const LANGS = ['fr', 'en'], UNITS = ['metric', 'imperial'];
  const LOCALE_TAG = { fr: 'fr-FR', en: 'en-US' };
  const M_PAR_PIED = 0.3048, M_PAR_MILLE = 1609.344;

  // Tables : chaque langue rédige ses phrases ; « {nom} » est remplacé par vars.nom
  const TABLES = { fr: {}, en: {} };
  const add = (fr, en) => { Object.assign(TABLES.fr, fr); Object.assign(TABLES.en, en); };

  add({ 'page.title': 'Simulateur photo — Pré tyrolien' }, { 'page.title': 'Photo simulator — Tyrolean meadow' });

  let lang = 'fr', units = 'metric';
  const subs = [];

  function t(key, vars) {
    let s = TABLES[lang][key];
    if (s === undefined) s = TABLES.fr[key];
    if (s === undefined) return key;
    return vars ? s.replace(/\{(\w+)\}/g, (all, k) => (k in vars ? String(vars[k]) : all)) : s;
  }

  // Nombre à d décimales fixes, séparateur décimal de la langue
  const num = (x, d = 1) => { const s = x.toFixed(d); return lang === 'fr' ? s.replace('.', ',') : s; };
  const int = n => Math.round(n).toLocaleString(LOCALE_TAG[lang]);
  // Libellés du moteur écrits à la française (« 5,6 », « 0,8" »)
  const dec = label => (lang === 'fr' ? label : String(label).replace(/,/g, '.'));

  function dist(m) {
    if (!isFinite(m) || m > 1e4) return '∞';
    if (units === 'imperial') {
      const ft = m / M_PAR_PIED;
      if (ft < 1) return Math.round(ft * 12) + ' in';
      if (ft < 10) return num(ft, 1) + ' ft';
      if (ft < 1000) return Math.round(ft) + ' ft';
      return num(m / M_PAR_MILLE, 1) + ' mi';
    }
    if (m >= 1000) return num(m / 1000, 1) + ' km';
    if (m >= 10) return Math.round(m) + ' m';
    return num(m, 1) + ' m';
  }

  function hour(h) {
    const m = Math.round(h * 60), H = Math.floor(m / 60) % 24, mm = String(m % 60).padStart(2, '0');
    if (lang === 'fr') return `${H} h ${mm}`;
    return `${H % 12 === 0 ? 12 : H % 12}:${mm} ${H < 12 ? 'am' : 'pm'}`;
  }

  // Textes de la page : data-i18n (texte), data-i18n-html, data-i18n-title, data-i18n-aria-label, data-i18n-alt
  function applyStatic(root = document) {
    if (!root || !root.querySelectorAll) return;
    root.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
    root.querySelectorAll('[data-i18n-html]').forEach(el => { el.innerHTML = t(el.dataset.i18nHtml); });
    for (const [attr, data] of [['title', 'i18nTitle'], ['aria-label', 'i18nAriaLabel'], ['alt', 'i18nAlt']]) {
      root.querySelectorAll(`[data-${attr === 'aria-label' ? 'i18n-aria-label' : 'i18n-' + attr}]`)
        .forEach(el => el.setAttribute(attr, t(el.dataset[data])));
    }
  }

  function apply() {
    document.documentElement.lang = lang;
    document.title = t('page.title');
    applyStatic(document);
  }

  function set(p) {
    if (!p || typeof p !== 'object') return;
    let changed = false;
    if (LANGS.includes(p.lang) && p.lang !== lang) { lang = p.lang; changed = true; }
    if (UNITS.includes(p.units) && p.units !== units) { units = p.units; changed = true; }
    if (!changed) return;
    apply();
    subs.forEach(fn => fn());
  }

  SIM.i18n = {
    get lang() { return lang; },
    get units() { return units; },
    set, onChange: fn => { subs.push(fn); }, t, num, int, dec, dist, hour, TABLES, applyStatic,
  };

  // Réglage initial : adresse, sinon défauts
  try {
    const q = new URLSearchParams(location.search);
    set({ lang: q.get('lang'), units: q.get('units') });
  } catch (e) { /* adresse illisible : défauts */ }

  // Réglage par la coque : seulement depuis la page parente
  window.addEventListener('message', e => {
    if (window.parent === window || e.source !== window.parent) return;
    const d = e.data;
    if (d && typeof d === 'object' && d.apg === 'locale') set(d);
  });
})(window.SIM);
