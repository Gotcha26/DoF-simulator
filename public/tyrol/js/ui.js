'use strict';
/* =====================================================================
   Interface : molettes, viseur, vue aérienne, déclencheur, polaroïds
   ===================================================================== */
(function (SIM) {
  const E = SIM.engine, S = SIM.scene, st = E.state;
  const W = E.W, H = E.H, TAU = Math.PI * 2;
  const $ = id => document.getElementById(id);
  const clamp = S.clamp;
  // Langue et unités (js/i18n.js) ; lecture d'une prise (js/analysis.js)
  const I = SIM.i18n, A = SIM.analysis, tr = (k, v) => I.t(k, v);
  const fmt = (n, d = 1) => I.num(n, d);
  const fmtDist = m => I.dist(m);
  const shText = k => A.shText(E.shLabel(k));
  const { lightText, compText } = A;
  // Libellés posés une seule fois puis réécrits à chaque changement de langue (pas de nouvel élément ni écouteur)
  const relabelers = [];
  const relabel = () => relabelers.forEach(f => f());

  // --- Icônes --------------------------------------------------------
  const sv = (body, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" ${extra}>${body}</svg>`;
  const txt = (t, size = 7.5) => `<text x="12" y="${12 + size * 0.36}" text-anchor="middle" font-size="${size}" font-weight="800" fill="currentColor" stroke="none" font-family="system-ui,sans-serif">${t}</text>`;
  const Ic = {
    focal: sv('<rect x="2.5" y="7" width="13" height="10" rx="2"/><path d="M15.5 9h3a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-3"/><path d="M6.5 7v10M10.5 7v10"/>'),
    aperture: sv('<circle cx="12" cy="12" r="9.5"/><path d="M14.31 8l5.74 9.94M9.69 8h11.48M7.38 12l5.74-9.94M9.69 16L3.95 6.06M14.31 16H2.83M16.62 12l-5.74 9.94"/>'),
    shutter: sv('<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.6 2.2M9.5 2.5h5M12 2.5v3.5M18.5 6.5l1.5-1.5"/>'),
    iso: sv('<rect x="1.8" y="6" width="20.4" height="12" rx="2"/>' + txt('ISO', 7.2)),
    comp: sv('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 21L21 3M6.5 8.5h5M9 6v5M13 15.5h5"/>'),
    wb: sv('<rect x="1.8" y="6" width="20.4" height="12" rx="2"/>' + txt('WB', 7.2)),
    focus: sv('<path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4"/><circle cx="12" cy="12" r="2.2"/>'),
    nd: sv('<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="6.5" fill="currentColor" fill-opacity=".45"/>'),
    sun: sv('<circle cx="12" cy="12" r="4"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/>'),
    cloud: sv('<path d="M7 18.5h10.5a4 4 0 0 0 .3-8 5.8 5.8 0 0 0-11.2 1.6A3.3 3.3 0 0 0 7 18.5z"/>'),
    shade: sv('<path d="M2.5 11L12 4.5l9.5 6.5"/><path d="M5.5 10v9.5h13V10"/><path d="M8 19.5l7.5-7.5M11.5 19.5l7-7M5.5 16l5-5"/>'),
    bulb: sv('<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>'),
    fluo: sv('<rect x="2.5" y="10" width="19" height="4" rx="2"/><path d="M6 5.5l1 2M12 4.5v3M18 5.5l-1 2M6 18.5l1-2M12 19.5v-3M18 18.5l-1-2"/>'),
    flash: sv('<path d="M13.5 2L4.5 14h7l-1 8 9-12h-7z"/>'),
    awb: sv(txt('AWB', 7.6)),
    kelvin: sv('<rect x="3" y="3" width="18" height="18" rx="2"/>' + txt('K', 11)),
    sunset: sv('<path d="M2 18h20M5 21h14M7 18a5 5 0 0 1 10 0M12 6v3M4.9 10.9l1.6 1.6M19.1 10.9l-1.6 1.6"/>'),
    moon: sv('<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>'),
    hand: sv('<path d="M7 11V6.5a1.5 1.5 0 0 1 3 0V11M10 10V4.5a1.5 1.5 0 0 1 3 0V10M13 10V5.5a1.5 1.5 0 0 1 3 0V11M16 11V8.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7h-.5A6.5 6.5 0 0 1 6 17.8l-2.6-4.4a1.5 1.5 0 0 1 2.5-1.6L7 13.5"/>'),
    tripod: sv('<rect x="7" y="2.5" width="10" height="6" rx="1.2"/><path d="M12 8.5v3M12 11.5L5 21.5M12 11.5l7 10M12 11.5v10"/>'),
  };
  const WB_ICON = { auto: Ic.awb, jour: Ic.sun, nuageux: Ic.cloud, ombre: Ic.shade, tungstene: Ic.bulb, fluo: Ic.fluo, flash: Ic.flash, kelvin: Ic.kelvin };

  // --- Rendu courant ------------------------------------------------
  const view = $('view'), vctx = view.getContext('2d', { willReadFrequently: true });
  let cur = { ex: E.solveExposure(st), r: null };
  let busy = false;

  function onChange() {
    const ex = E.solveExposure(st);
    st.apK = ex.apK; st.shK = ex.shK;
    if (st.isoAuto) st.isoK = ex.isoK;
    cur.ex = ex;
    refreshControls();
  }

  // --- Molettes ------------------------------------------------------
  const dialDefs = [
    {
      key: 'focal', label: 'dial.focal', icon: Ic.focal, n: E.FOCALS.length,
      get: () => st.focalIdx, set: i => { st.focalIdx = i; }, text: i => E.FOCALS[i] + ' mm',
      sub: () => { const f = E.FOCALS[st.focalIdx]; return tr('sub.focal', { deg: fmt(2 * Math.atan(18 / f) * 180 / Math.PI, f > 200 ? 1 : 0), kind: tr(f < 35 ? 'kind.wide' : f <= 70 ? 'kind.std' : 'kind.tele') }); },
    },
    {
      key: 'ap', label: 'dial.ap', icon: Ic.aperture, n: E.AP_LABELS.length,
      get: () => st.apK - E.AP_MIN, set: i => { st.apK = i + E.AP_MIN; }, text: i => 'f/' + I.dec(E.AP_LABELS[i]),
      lo: () => st.apMin - E.AP_MIN, hi: () => st.apMax - E.AP_MIN,
      auto: () => cur.ex.autoAp,
      sub: () => { if (!cur.r) return ''; const D = E.dof(cur.r.s, cur.ex.f, cur.ex.N); return tr('sub.ap', { near: fmtDist(D.near), far: fmtDist(D.far) }); },
    },
    {
      key: 'sh', label: 'dial.sh', icon: Ic.shutter, n: E.SH_LABELS.length,
      get: () => st.shK - E.SH_MIN, set: i => { st.shK = i + E.SH_MIN; }, text: i => I.dec(E.SH_LABELS[i]),
      lo: () => st.shMin - E.SH_MIN, hi: () => st.shMax - E.SH_MIN,
      auto: () => cur.ex.autoSh,
      sub: () => { const rot = 360 * S.SPIN * cur.ex.t; return tr('sub.sh', { state: tr(rot < 4 ? 'mill.s0' : rot < 25 ? 'mill.s1' : rot < 180 ? 'mill.s2' : 'mill.s3'), rot: rot < 10 ? fmt(rot, 1) : Math.round(rot) }); },
    },
    {
      key: 'iso', label: 'dial.iso', icon: Ic.iso, n: E.ISO_LABELS.length + 1,
      // Échelle compacte : 0 = AUTO, puis les crans de isoMin à isoMax (aucune position inutile)
      get: () => (st.isoAuto ? 0 : clamp(st.isoK, st.isoMin, st.isoMax) - st.isoMin + 1),
      set: i => { if (i === 0) st.isoAuto = true; else { st.isoAuto = false; st.isoK = st.isoMin + i - 1; } },
      lo: () => 0, hi: () => st.isoMax - st.isoMin + 1,
      text: i => (i === 0 ? 'AUTO · ' + E.isoLabel(cur.ex.isoK) : E.ISO_LABELS[st.isoMin + i - 1]),
      sub: () => { const nz = A.noiseLevel(cur.ex); return tr('sub.iso', { word: tr('noise.w' + nz.lvl), light: lightText(nz.X), auto: st.isoAuto ? tr('sub.isoAuto') : '' }); },
    },
    {
      key: 'comp', label: 'dial.comp', icon: Ic.comp, n: 19,
      get: () => st.comp + 9, set: i => { st.comp = i - 9; }, text: i => tr('dial.compVal', { c: compText(i - 9) }),
      off: () => st.mode === 'M' && !st.isoAuto,
      sub: () => tr(st.mode === 'M' && !st.isoAuto ? 'sub.comp.off' : st.comp === 0 ? 'sub.comp.zero' : st.comp > 0 ? 'sub.comp.plus' : 'sub.comp.minus'),
    },
    {
      key: 'wb', label: 'dial.wb', icon: Ic.wb, n: E.WB_ORDER.length,
      get: () => E.WB_ORDER.indexOf(st.wb), set: i => { st.wb = E.WB_ORDER[i]; },
      text: i => { const id = E.WB_ORDER[i]; return id === 'auto' ? 'AWB' : id === 'kelvin' ? st.wbK + ' K' : tr('wb.' + id); },
      sub: () => { const w = E.wbInfo(st); return tr('sub.wb', { Ts: Math.round(w.Ts / 100) * 100, Tw: Math.round(w.Tw / 100) * 100 }); },
      extra: 'kelvin',
    },
    {
      key: 'nd', label: 'dial.nd', icon: Ic.nd, n: E.ND_FILTERS.length,
      get: () => st.nd, set: i => { st.nd = i; },
      text: i => { const f = E.ND_FILTERS[i]; return f.stops ? tr('nd.on', { label: f.label, n: f.stops }) : tr('nd.none'); },
      sub: () => { const s = E.ND_FILTERS[st.nd].stops; return s ? tr('sub.nd.on', { x: I.int(Math.pow(2, s)) }) : tr('sub.nd.off'); },
    },
  ];

  const dialsEl = $('dials');
  for (const d of dialDefs) {
    const el = document.createElement('div');
    el.className = 'dial'; el.dataset.key = d.key;
    el.innerHTML = `<div class="dial-head"><span class="ico">${d.icon}</span><span class="dial-name"></span><span class="tag">auto</span></div>
      <div class="dial-val"></div>
      <div class="dial-ctl"><button class="step" data-d="-1">‹</button><input type="range" min="0" max="${d.n - 1}" step="1"><button class="step" data-d="1">›</button></div>
      ${d.extra === 'kelvin' ? '<div class="kelvin"><span>2500</span><input type="range" min="2500" max="10000" step="100"><span>10000</span></div>' : ''}
      <div class="dial-sub"></div>`;
    d.el = el; d.val = el.querySelector('.dial-val'); d.range = el.querySelector('.dial-ctl input'); d.subEl = el.querySelector('.dial-sub');
    relabelers.push(() => {
      el.querySelector('.dial-name').textContent = tr(d.label);
      d.range.setAttribute('aria-label', tr(d.label));
      el.querySelector('.step[data-d="-1"]').setAttribute('aria-label', tr('dial.minus'));
      el.querySelector('.step[data-d="1"]').setAttribute('aria-label', tr('dial.plus'));
      const k = el.querySelector('.kelvin input'); if (k) k.setAttribute('aria-label', tr('dial.kelvin'));
    });
    d.range.addEventListener('input', () => { d.set(+d.range.value); onChange(); });
    el.querySelectorAll('.step').forEach(b => b.addEventListener('click', () => { d.set(clamp(d.get() + +b.dataset.d, d.lo ? d.lo() : 0, d.hi ? d.hi() : d.n - 1)); onChange(); }));
    if (d.extra === 'kelvin') {
      d.kel = el.querySelector('.kelvin'); d.kelRange = d.kel.querySelector('input');
      d.kelRange.addEventListener('input', () => { st.wbK = +d.kelRange.value; onChange(); });
    }
    dialsEl.appendChild(el);
  }

  // Molette de mise au point (spécifique)
  const focusDial = document.createElement('div');
  focusDial.className = 'dial';
  focusDial.innerHTML = `<div class="dial-head"><span class="ico">${Ic.focus}</span><span class="dial-name"></span></div>
    <div class="dial-val" id="focusVal"></div>
    <div class="seg" id="focusSeg"></div>
    <div class="mf" id="mfRow"><input type="range" min="0" max="100" step="1" style="flex:1;accent-color:var(--accent)"></div>
    <div class="dial-sub"></div>`;
  dialsEl.appendChild(focusDial);
  const mfRow = focusDial.querySelector('#mfRow'), mfRange = mfRow.querySelector('input');
  relabelers.push(() => {
    focusDial.querySelector('.dial-name').textContent = tr('dial.focus');
    focusDial.querySelector('.dial-sub').textContent = tr('focus.hint');
    mfRange.setAttribute('aria-label', tr('focus.mfAria'));
  });
  const mfToDist = v => (v >= 100 ? 1e6 : 0.35 * Math.pow(3000 / 0.35, v / 100));
  const distToMf = d => (d > 1e5 ? 100 : clamp(Math.round(100 * Math.log(d / 0.35) / Math.log(3000 / 0.35)), 0, 99));
  mfRange.addEventListener('input', () => { st.focus = 'manual'; st.manualDist = mfToDist(+mfRange.value); refreshControls(); });

  // --- Boutons segmentés --------------------------------------------
  // label et title : fonctions, réévaluées à chaque changement de langue
  function makeSeg(container, options, get, set) {
    container.innerHTML = '';
    const btns = options.map(o => {
      const b = document.createElement('button');
      b.type = 'button';
      b.innerHTML = (o.icon || '') + '<span></span>';
      b.addEventListener('click', () => { set(o.id); refreshControls(); });
      container.appendChild(b);
      relabelers.push(() => {
        b.querySelector('span').textContent = o.label();
        if (o.title) b.title = o.title();
      });
      return [o.id, b];
    });
    return () => btns.forEach(([id, b]) => b.classList.toggle('on', get() === id));
  }

  const segRefresh = [];
  segRefresh.push(makeSeg($('focusSeg'), [
    { id: 'girl', label: () => tr('focus.girl'), title: () => tr('focus.girlTitle') },
    { id: 'tractor', label: () => tr('focus.tractor'), title: () => tr('focus.tractorTitle') },
    { id: 'inf', label: () => '∞', title: () => tr('focus.infTitle') },
    { id: 'manual', label: () => tr('focus.manual'), title: () => tr('focus.manualTitle') },
  ], () => (st.focus === 'point' ? null : st.focus), id => {
    if (id === 'manual') st.manualDist = E.focusDistance(st, performance.now() / 1000);
    st.focus = id;
  }));

  const LG = SIM.light;
  segRefresh.push(makeSeg($('lights'), Object.entries(LG.PRESETS).map(([id, P]) => ({
    id, label: () => tr('light.' + id), icon: { matin: Ic.sunset, midi: Ic.sun, couvert: Ic.cloud, dore: Ic.sunset, crepuscule: Ic.moon }[id],
    title: () => tr('light.title', { hour: I.hour(P.hour), pct: Math.round(P.cover * 100) }),
  })), () => st.light, id => { if (id === 'crepuscule') foxUnlock(); st.light = id; st.hour = LG.PRESETS[id].hour; st.cover = LG.PRESETS[id].cover; onChange(); }));

  // Heure et nuages : réglage libre
  const hourIn = $('hour'), coverIn = $('cover');
  hourIn.addEventListener('input', () => { st.hour = +hourIn.value; st.light = 'custom'; onChange(); });
  coverIn.addEventListener('input', () => { st.cover = +coverIn.value / 100; st.light = 'custom'; onChange(); });
  function refreshLight() {
    const L = LG.compute(st);
    hourIn.value = st.hour; coverIn.value = Math.round(st.cover * 100);
    $('hourVal').textContent = I.hour(st.hour);
    $('coverVal').textContent = tr('pct', { n: Math.round(st.cover * 100) });
    const K = Math.round(L.K / 100) * 100, ev = fmt(L.ev, 1);
    $('sunLine').textContent = L.el < -0.5
      ? tr('sunline.set', { el: fmt(L.el, 0), ev, K })
      : tr('sunline.up', { el: Math.round(L.el), dir: tr('compass.' + L.sunDir), side: A.sunShort(A.sunSide(L.rel - st.yaw, L.el)), ev, K });
  }

  const AIMS = {
    scene: () => ({ yaw: -0.03, pitch: 0.03 }),
    girl: () => { const p = E.girlFace(); return { yaw: Math.atan2(p.x, p.z), pitch: Math.atan2(p.y - 0.12 - S.CAM_H, Math.hypot(p.x, p.z)) }; },
    tractor: () => { const x = (S.TR.x0 + S.TR.x1) / 2, z = (S.TR.z0 + S.TR.z1) / 2; return { yaw: Math.atan2(x, z), pitch: Math.atan2(S.groundH(x, z) + 1.3 - S.CAM_H, Math.hypot(x, z)) }; },
    mountains: () => ({ yaw: 0.06, pitch: 0.19 }),
  };
  segRefresh.push(makeSeg($('aims'), ['scene', 'girl', 'tractor', 'mountains'].map(id => ({ id, label: () => tr('aim.' + id) })),
    () => st.aim, id => { st.aim = id; Object.assign(st, AIMS[id]()); }));

  segRefresh.push(makeSeg($('supports'), [
    { id: 'hand', label: () => tr('support.hand'), icon: Ic.hand }, { id: 'tripod', label: () => tr('support.tripod'), icon: Ic.tripod },
  ], () => st.support, id => { st.support = id; }));

  // --- Matériel : bornes ISO (boîtier) et ouverture (objectif) ------------
  const boundSelects = {
    isoMin: $('isoMin'), isoMax: $('isoMax'), apMin: $('apMin'), apMax: $('apMax'), shMin: $('shMin'), shMax: $('shMax'),
  };
  E.SH_LABELS.forEach((l, i) => { for (const id of ['shMin', 'shMax']) boundSelects[id].add(new Option(l, i + E.SH_MIN)); });
  E.ISO_LABELS.forEach((l, k) => { for (const id of ['isoMin', 'isoMax']) boundSelects[id].add(new Option(l, k)); });
  E.AP_LABELS.forEach((l, i) => { for (const id of ['apMin', 'apMax']) boundSelects[id].add(new Option('f/' + l, i + E.AP_MIN)); });
  // Libellés des options : séparateur décimal de la langue (les valeurs ne changent pas)
  relabelers.push(() => {
    for (const id of ['shMin', 'shMax']) [...boundSelects[id].options].forEach((o, i) => { o.text = I.dec(E.SH_LABELS[i]); });
    for (const id of ['apMin', 'apMax']) [...boundSelects[id].options].forEach((o, i) => { o.text = 'f/' + I.dec(E.AP_LABELS[i]); });
  });
  // La borne modifiée gagne : si mini dépasse maxi (ou l'inverse), l'autre la suit.
  function setBounds(key, value) {
    st[key] = value;
    if (st.isoMin > st.isoMax) { if (key === 'isoMin') st.isoMax = value; else st.isoMin = value; }
    if (st.apMin > st.apMax) { if (key === 'apMin') st.apMax = value; else st.apMin = value; }
    if (st.shMin > st.shMax) { if (key === 'shMin') st.shMax = value; else st.shMin = value; }
    st.apK = clamp(st.apK, st.apMin, st.apMax);
    st.shK = clamp(st.shK, st.shMin, st.shMax);
    if (!st.isoAuto) st.isoK = clamp(st.isoK, st.isoMin, st.isoMax);
    onChange();
  }
  for (const [key, el] of Object.entries(boundSelects)) el.addEventListener('change', () => setBounds(key, +el.value));

  const modeBtns = [...document.querySelectorAll('#modes button')];
  modeBtns.forEach(b => b.addEventListener('click', () => { st.mode = b.dataset.mode; onChange(); }));

  function refreshControls() {
    const ex = cur.ex;
    for (const d of dialDefs) {
      const auto = !!(d.auto && d.auto()), off = !!(d.off && d.off());
      d.el.classList.toggle('auto', auto); d.el.classList.toggle('off', off);
      const i = d.get();
      d.range.min = d.lo ? d.lo() : 0; d.range.max = d.hi ? d.hi() : d.n - 1;
      d.range.value = i;
      d.val.textContent = d.text(i);
      d.subEl.textContent = d.sub ? d.sub() : '';
      if (d.kel) { d.kel.classList.toggle('on', st.wb === 'kelvin'); d.kelRange.value = st.wbK; }
    }
    modeBtns.forEach(b => b.classList.toggle('on', b.dataset.mode === st.mode));
    segRefresh.forEach(f => f());
    for (const [key, el] of Object.entries(boundSelects)) el.value = st[key];
    refreshLight();
    const s = cur.r ? cur.r.s : E.focusDistance(st, performance.now() / 1000);
    $('focusVal').textContent = `${tr('af.' + st.focus)} · ${fmtDist(s)}`;
    mfRow.classList.toggle('on', st.focus === 'manual');
    if (st.focus === 'manual') mfRange.value = distToMf(st.manualDist);
    updateAnalysis();
    void ex;
  }

  // --- Viseur : affichages ------------------------------------------
  const meterEl = $('meter');
  (function buildMeter() {
    let s = '<svg viewBox="0 0 260 30" aria-hidden="true">';
    const nums = ['3', '2', '1', '0', '1', '2', '3'];
    for (let k = -9; k <= 9; k++) {
      const x = 130 + k * 13, big = k % 3 === 0;
      s += `<line x1="${x}" x2="${x}" y1="${big ? 10 : 12.5}" y2="17" stroke="#fff" stroke-width="${big ? 1.6 : 1}"/>`;
      if (big) s += `<text x="${x}" y="8" fill="#fff" font-size="8" text-anchor="middle" font-family="system-ui" font-weight="700">${nums[k / 3 + 3]}</text>`;
    }
    s += '<text x="4" y="16.5" fill="#fff" font-size="11" font-weight="800" font-family="system-ui">−</text><text x="250" y="16.5" fill="#fff" font-size="11" font-weight="800" font-family="system-ui">+</text>';
    s += '<rect id="mBar" x="130" y="18" width="0" height="3" fill="#fff"/>';
    s += '<path class="ptr" id="mPtr" d="M0 19 L-5 28 L5 28 Z" fill="#fff"/>';
    s += '</svg>';
    meterEl.innerHTML = s;
  })();
  const mBar = document.getElementById('mBar'), mPtr = document.getElementById('mPtr');

  const af = $('af'), histC = $('hist'), hctx = histC.getContext('2d');
  const ev = { mode: $('evMode'), af: $('evAf'), focal: $('evFocal'), dist: $('evDist'), stab: $('evStab'), sh: $('evShutter'), ap: $('evAperture'), iso: $('evIso'), wb: $('evWb'), shots: $('evShots'), nd: $('evNd') };
  const setT = (el, t) => { if (el.textContent !== t) el.textContent = t; };
  const setH = (el, h) => { if (el._h !== h) { el.innerHTML = h; el._h = h; } };
  let shots = 999;

  function updateEVF(r, t) {
    const ex = r.ex;
    setT(ev.mode, st.mode);
    setT(ev.af, st.focus === 'tractor' ? 'AF-C' : (st.focus === 'manual' || st.focus === 'inf') ? 'MF' : 'AF-S');
    setT(ev.focal, ex.f + ' mm');
    setT(ev.dist, tr('evf.focus', { d: fmtDist(r.s) }));
    setH(ev.stab, st.support === 'hand' ? '<span style="display:inline-block;width:1.3em;vertical-align:middle">' + Ic.hand + '</span>' : '<span style="display:inline-block;width:1.3em;vertical-align:middle">' + Ic.tripod + '</span>');
    setT(ev.sh, I.dec(E.shLabel(ex.shK)));
    setT(ev.ap, 'F' + I.dec(E.apLabel(ex.apK)));
    setT(ev.iso, (ex.autoIso ? 'ISO AUTO ' : 'ISO ') + E.isoLabel(ex.isoK));
    ev.sh.classList.toggle('auto', ex.autoSh); ev.ap.classList.toggle('auto', ex.autoAp); ev.iso.classList.toggle('auto', ex.autoIso);
    const blink = ex.outOfRange;
    ev.sh.classList.toggle('blink', blink && ex.autoSh); ev.ap.classList.toggle('blink', blink && ex.autoAp && !ex.autoSh);
    setH(ev.wb, WB_ICON[st.wb] + (st.wb === 'kelvin' ? `<span>${st.wbK}</span>` : ''));
    setT(ev.shots, `[ ${shots} ]`);
    setT(ev.nd, ex.nd ? ex.ndLabel : '');
    ev.nd.style.display = ex.nd ? '' : 'none';

    // Cellule : en M, écart à l'exposition « juste » ; sinon, correction demandée
    const v = ex.target === null ? ex.delta : ex.target;
    const vc = clamp(v, -9, 9);
    const x = 130 + vc * 13;
    mPtr.setAttribute('transform', `translate(${x},0)`);
    mBar.setAttribute('x', Math.min(130, x)); mBar.setAttribute('width', Math.abs(x - 130));
    meterEl.classList.toggle('blink', Math.abs(v) > 9 || (ex.target === null ? false : ex.outOfRange));

    // Collimateur AF
    const m = E.focusMarker(st, r.cam, t);
    if (m && m.u > 0 && m.u < W && m.v > 0 && m.v < H) {
      af.classList.add('on'); af.classList.toggle('track', st.focus === 'tractor');
      af.style.left = (m.u / W * 100) + '%'; af.style.top = (m.v / H * 100) + '%';
    } else af.classList.remove('on');

    // Histogramme
    const hs = E.hist; let max = 1;
    for (let i = 1; i < 63; i++) max = Math.max(max, hs[i]);
    hctx.clearRect(0, 0, 128, 56);
    hctx.fillStyle = 'rgba(255,255,255,.85)';
    for (let i = 0; i < 64; i++) {
      const h = Math.min(54, Math.sqrt(hs[i] / max) * 54);
      hctx.fillRect(i * 2, 56 - h, 2, h);
    }
  }

  // --- Lecture des réglages (faits et rédaction : js/analysis.js) ----
  function renderList(ul, items) {
    ul.innerHTML = items.map(it => `<li class="${it.lvl}"><span class="dot">${it.ico}</span><div><b>${it.title}</b><span class="t">${it.text}</span></div></li>`).join('');
  }
  let lastAnalysis = 0;
  function updateAnalysis() {
    if (!cur.r) return;
    renderList($('analysis'), A.notes(A.facts(cur.r, performance.now() / 1000, st)));
    lastAnalysis = performance.now();
  }

  // --- Vue aérienne -------------------------------------------------
  const aC = $('aerial'), actx = aC.getContext('2d');
  const AW = aC.width, AH = aC.height, AOX = AW / 2, AOY = AH - 26, AK = 49, ASQ = 0.6;
  const AR = d => AK * Math.log(1 + d / 1.2);
  function amap(x, z) { const d = Math.hypot(x, z), a = Math.atan2(x, z), r = AR(d); return [AOX + r * Math.sin(a), AOY - r * Math.cos(a) * ASQ]; }
  const amapPolar = (a, d) => amap(d * Math.sin(a), d * Math.cos(a));
  // Fond pré-calculé (terrain, sprites, anneaux de distance) ; recalculé quand les unités changent
  function buildAerialBg() {
    const c = document.createElement('canvas'); c.width = AW; c.height = AH;
    const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, AH); gr.addColorStop(0, '#b7d4ec'); gr.addColorStop(1, '#e6f0f7');
    g.fillStyle = gr; g.fillRect(0, 0, AW, AH);
    const ell = (d, col) => { const r = AR(d); g.beginPath(); g.ellipse(AOX, AOY, r, r * ASQ, 0, 0, TAU); g.fillStyle = col; g.fill(); };
    ell(14000, '#8aa58f'); ell(3200, '#5d8467'); ell(2100, '#456e50'); ell(240, '#3a6644');
    const r170 = AR(S.CREST_Z);
    const mg = g.createRadialGradient(AOX, AOY, 0, AOX, AOY, r170); mg.addColorStop(0, '#a6d56c'); mg.addColorStop(1, '#7cb24a');
    g.save(); g.translate(AOX, AOY); g.scale(1, ASQ); g.beginPath(); g.arc(0, 0, r170, 0, TAU); g.restore(); g.fillStyle = mg; g.fill();

    const items = S.buildItems();
    const sprites = [];
    // Montagnes (sprites triangulaires)
    for (const it of items.filter(i => i.type === 'ridge' && i.z > 3000)) {
      for (let a = -1.5; a <= 1.5; a += 0.075) {
        const x = it.z * Math.sin(a), h = S.ridgeH(it, x);
        const [u, v] = amapPolar(a, it.z);
        const hp = 8 + (h - it.base) / it.amp * 12;
        sprites.push({ v, draw: () => {
          g.beginPath(); g.moveTo(u - 15, v); g.lineTo(u, v - hp); g.lineTo(u + 15, v); g.closePath();
          g.fillStyle = it.z > 8000 ? '#8ea2bb' : '#6d8199'; g.fill();
          g.beginPath(); g.moveTo(u - 15 * 0.35, v - hp * 0.65); g.lineTo(u, v - hp); g.lineTo(u + 15 * 0.35, v - hp * 0.65); g.closePath();
          g.fillStyle = '#f4f7fb'; g.fill();
        } });
      }
    }
    for (const it of items) {
      if (it.type === 'fir') {
        const [u, v] = amap(it.x, it.z), k = 0.5 + 0.5 * v / AH;
        sprites.push({ v, draw: () => { g.beginPath(); g.moveTo(u, v - 11 * k); g.lineTo(u + 3.5 * k, v); g.lineTo(u - 3.5 * k, v); g.closePath(); g.fillStyle = '#1f4a2b'; g.fill(); } });
      } else if (it.type === 'chalet') {
        const [u, v] = amap(it.x, it.z);
        sprites.push({ v, draw: () => {
          g.fillStyle = '#ece6da'; g.fillRect(u - 6, v - 5, 12, 5); g.fillStyle = '#7b4a26'; g.fillRect(u - 6, v - 9, 12, 4);
          g.beginPath(); g.moveTo(u - 8, v - 8); g.lineTo(u, v - 13); g.lineTo(u + 8, v - 8); g.closePath(); g.fillStyle = '#4a2c18'; g.fill();
        } });
      } else if (it.type === 'flower' && ((it.x * 1000) | 0) % 3 === 0) {
        const [u, v] = amap(it.x, it.z);
        sprites.push({ v, draw: () => { g.fillStyle = it.col; g.fillRect(u - 0.8, v - 0.8, 1.6, 1.6); } });
      }
    }
    sprites.sort((a, b) => a.v - b.v).forEach(s => s.draw());

    // Anneaux de distance : valeurs rondes dans l'unité choisie, seuls les majeurs sont étiquetés
    g.setLineDash([3, 4]); g.lineWidth = 1;
    for (const ring of aerialRings()) {
      const r = AR(ring.m);
      g.strokeStyle = ring.lab ? 'rgba(20,30,40,.45)' : 'rgba(20,30,40,.18)';
      g.beginPath(); g.ellipse(AOX, AOY, r, r * ASQ, 0, Math.PI, TAU); g.stroke();
      if (ring.lab) {
        const [u, v] = amapPolar(1.12, ring.m);
        g.font = '600 10.5px system-ui, sans-serif'; g.textAlign = 'left';
        g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.75)'; g.setLineDash([]);
        g.strokeText(ring.lab, u + 3, v - 2); g.fillStyle = '#1b2731'; g.fillText(ring.lab, u + 3, v - 2);
        g.setLineDash([3, 4]); g.lineWidth = 1;
      }
    }
    g.setLineDash([]);
    return c;
  }
  const FT = 0.3048, MI = 1609.344;
  // { m : rayon en mètres, lab : étiquette des anneaux majeurs }
  function aerialRings() {
    if (I.units === 'imperial') {
      return [
        { m: 3 * FT, lab: '3 ft' }, { m: 10 * FT }, { m: 30 * FT, lab: '30 ft' }, { m: 100 * FT }, { m: 300 * FT, lab: '300 ft' },
        { m: 1000 * FT }, { m: 0.5 * MI }, { m: MI, lab: '1 mi' }, { m: 2 * MI }, { m: 5 * MI, lab: '5 mi' },
      ];
    }
    return [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000].map(d => ({
      m: d, lab: [1, 10, 100, 1000, 10000].includes(d) ? (d >= 1000 ? d / 1000 + ' km' : d + ' m') : undefined,
    }));
  }
  let aBg = buildAerialBg(), aBgUnits = I.units;

  function label(text, u, v) {
    actx.font = '600 11px system-ui, sans-serif'; actx.textAlign = 'center';
    actx.lineWidth = 3; actx.strokeStyle = 'rgba(255,255,255,.85)'; actx.strokeText(text, u, v);
    actx.fillStyle = '#18222b'; actx.fillText(text, u, v);
  }

  function drawAerial(r, t) {
    const { cam, ex, s } = r;
    actx.drawImage(aBg, 0, 0);
    const yaw = cam.yaw, hh = cam.hh, FAR = 40000;
    // Cône de champ
    actx.beginPath(); actx.moveTo(AOX, AOY);
    for (let k = 0; k <= 30; k++) { const [u, v] = amapPolar(yaw - hh + 2 * hh * k / 30, FAR); actx.lineTo(u, v); }
    actx.closePath(); actx.fillStyle = 'rgba(255,200,60,.22)'; actx.fill();
    actx.strokeStyle = 'rgba(230,160,0,.9)'; actx.lineWidth = 1.5;
    for (const a of [yaw - hh, yaw + hh]) { const [u, v] = amapPolar(a, FAR); actx.beginPath(); actx.moveTo(AOX, AOY); actx.lineTo(u, v); actx.stroke(); }
    // Zone de netteté et plan de mise au point
    const D = E.dof(s, ex.f, ex.N);
    const n = Math.max(0.3, D.near), fa = Math.min(FAR, D.far);
    actx.beginPath();
    for (let k = 0; k <= 30; k++) { const [u, v] = amapPolar(yaw - hh + 2 * hh * k / 30, n); k ? actx.lineTo(u, v) : actx.moveTo(u, v); }
    for (let k = 30; k >= 0; k--) { const [u, v] = amapPolar(yaw - hh + 2 * hh * k / 30, fa); actx.lineTo(u, v); }
    actx.closePath(); actx.fillStyle = 'rgba(60,180,255,.35)'; actx.fill();
    if (s < 1e5) {
      actx.beginPath();
      for (let k = 0; k <= 30; k++) { const [u, v] = amapPolar(yaw - hh + 2 * hh * k / 30, s); k ? actx.lineTo(u, v) : actx.moveTo(u, v); }
      actx.strokeStyle = '#0a9be6'; actx.lineWidth = 2.5; actx.stroke();
    }
    // Axe optique
    { const [u, v] = amapPolar(yaw, FAR); actx.setLineDash([5, 4]); actx.strokeStyle = 'rgba(160,100,0,.8)'; actx.lineWidth = 1; actx.beginPath(); actx.moveTo(AOX, AOY); actx.lineTo(u, v); actx.stroke(); actx.setLineDash([]); }

    // Trajet et tracteur
    const [p0u, p0v] = amap(S.TR.x0, S.TR.z0), [p1u, p1v] = amap(S.TR.x1, S.TR.z1);
    actx.setLineDash([2, 3]); actx.strokeStyle = 'rgba(120,60,20,.7)'; actx.lineWidth = 1.2;
    actx.beginPath(); actx.moveTo(p0u, p0v); actx.lineTo(p1u, p1v); actx.stroke(); actx.setLineDash([]);
    const tr = S.tractorState(t);
    const [tu, tv] = amap(tr.x, tr.z);
    actx.save(); actx.translate(tu, tv); actx.scale(tr.dir, 1);
    actx.fillStyle = '#c4161c'; actx.fillRect(-8, -9, 15, 6); actx.fillRect(-8, -14, 6, 5);
    actx.fillStyle = '#1d1d1d'; actx.beginPath(); actx.arc(-5, -3, 4, 0, TAU); actx.arc(5, -2, 2.4, 0, TAU); actx.fill();
    actx.restore();
    label(I.t('aerial.tractor'), tu, tv - 17);

    // Ombre portée de la fillette (direction et longueur réelles, échelle logarithmique)
    const LT = r.light;
    if (LT.direct > 0.01) {
      const dx = -LT.vec.x, dz = -LT.vec.z, n = Math.hypot(dx, dz) || 1, len = Math.min(60, 1.12 * LT.Lf);
      const [a0u, a0v] = amap(S.GIRL.x, S.GIRL.z), [a1u, a1v] = amap(S.GIRL.x + dx / n * len, S.GIRL.z + dz / n * len);
      actx.strokeStyle = `rgba(15,30,25,${Math.min(0.75, LT.direct * 0.42 * 1.8)})`; actx.lineWidth = 3.5; actx.lineCap = 'round';
      actx.beginPath(); actx.moveTo(a0u, a0v); actx.lineTo(a1u, a1v); actx.stroke(); actx.lineCap = 'butt';
    }

    // Fillette
    const [gu, gv] = amap(S.GIRL.x, S.GIRL.z);
    actx.fillStyle = '#f4efe6'; actx.fillRect(gu - 2.5, gv - 6, 1.8, 6); actx.fillRect(gu + 0.7, gv - 6, 1.8, 6);
    actx.fillStyle = '#c8283a'; actx.beginPath(); actx.moveTo(gu - 4.5, gv - 6); actx.lineTo(gu + 4.5, gv - 6); actx.lineTo(gu + 2, gv - 12); actx.lineTo(gu - 2, gv - 12); actx.closePath(); actx.fill();
    actx.fillStyle = '#f0cf6e'; actx.beginPath(); actx.arc(gu, gv - 15, 3.3, 0, TAU); actx.fill();
    const ang = t * S.SPIN * TAU;
    for (let k = 0; k < 4; k++) { actx.fillStyle = ['#e53935', '#fdd835', '#1e88e5', '#43a047'][k]; actx.beginPath(); actx.arc(gu + 6 + Math.cos(ang + k * TAU / 4) * 2, gv - 19 + Math.sin(ang + k * TAU / 4) * 2, 1.6, 0, TAU); actx.fill(); }
    label(I.t('aerial.girl'), gu - 18, gv - 4);
    label(I.t('aerial.chalet'), ...amap(-42, 150 - 30).map((v, i) => i ? v - 12 : v));

    // Photographe
    actx.save(); actx.translate(AOX, AOY); actx.rotate(yaw);
    actx.fillStyle = '#20242a'; actx.beginPath(); actx.roundRect(-9, -5, 18, 10, 2); actx.fill();
    actx.fillStyle = '#3a3f47'; actx.fillRect(-4.5, -11, 9, 7);
    actx.fillStyle = '#f5b301'; actx.fillRect(-1.5, -12, 3, 2);
    actx.restore();
    label(I.t('aerial.you'), AOX + 26, AOY + 4);

    // Boussole : le haut de la carte regarde vers le nord (azimut 0°)
    {
      const cx = AW - 36, cy = 38, R0 = 24, H0 = SIM.light.HEADING * Math.PI / 180;
      const at = (az, r) => [cx + Math.sin(az - H0) * r, cy - Math.cos(az - H0) * r];
      actx.fillStyle = 'rgba(255,255,255,.8)'; actx.strokeStyle = 'rgba(20,30,40,.5)'; actx.lineWidth = 1;
      actx.beginPath(); actx.arc(cx, cy, R0, 0, TAU); actx.fill(); actx.stroke();
      actx.font = '700 9px system-ui, sans-serif'; actx.textAlign = 'center'; actx.textBaseline = 'middle'; actx.fillStyle = '#1b2731';
      for (const [lab, az] of [[I.t('compass.N'), 0], [I.t('compass.E'), 90], [I.t('compass.S'), 180], [I.t('compass.O'), 270]]) { const [u, v] = at(az * Math.PI / 180, R0 - 7); actx.fillText(lab, u, v); }
      if (LT.el > -8) {
        const [u, v] = at(LT.az * Math.PI / 180, R0);
        actx.fillStyle = LT.el > 0 ? S.css(S.mix(S.hex('#ffd23a'), S.hex('#ff7a3a'), LT.golden)) : '#8a8fb0';
        actx.strokeStyle = '#7a4a00'; actx.beginPath(); actx.arc(u, v, 5.5, 0, TAU); actx.fill(); actx.stroke();
      }
      actx.textBaseline = 'alphabetic'; actx.font = '600 10.5px system-ui, sans-serif';
      label(LT.el > -0.5 ? I.t('aerial.sun', { el: Math.round(LT.el) }) : I.t('aerial.sunset'), cx, cy + R0 + 13);
    }

    actx.font = '600 11px system-ui, sans-serif'; actx.textAlign = 'left'; actx.fillStyle = 'rgba(20,30,40,.75)';
    actx.fillText(I.t('aerial.line', { deg: fmt(2 * hh * 180 / Math.PI, 0), near: fmtDist(D.near), far: fmtDist(D.far) }), 10, 18);
  }

  // --- Son du déclencheur (échantillon audio/declencheur.mp3, repli synthétisé) ---
  // Élément <audio> préchargé dès l'ouverture : prêt au premier déclic, et fonctionne aussi en file://
  let AC = null, shutterOk = false;
  const shutterSnd = new Audio('audio/declencheur.mp3');
  shutterSnd.preload = 'auto';
  shutterSnd.addEventListener('canplaythrough', () => { shutterOk = true; });
  shutterSnd.addEventListener('error', () => { shutterOk = false; });
  shutterSnd.load();
  function audio() {
    if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = null; } }
    if (AC && AC.state === 'suspended') AC.resume();
    return AC;
  }
  function click(strength, freq) {
    if (shutterOk) {
      const s = shutterSnd.cloneNode(); s.volume = Math.min(1, strength);
      const p = s.play(); if (p) p.catch(() => { });
      return;
    }
    const ac = AC; if (!ac) return;
    const when = ac.currentTime + 0.005;
    const len = Math.floor(ac.sampleRate * 0.07), buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ac.sampleRate * 0.007));
    const src = ac.createBufferSource(); src.buffer = buf;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = 0.9;
    const g = ac.createGain(); g.gain.value = 1.1 * strength;
    src.connect(bp).connect(g).connect(ac.destination); src.start(when);
    const o = ac.createOscillator(), og = ac.createGain();
    o.frequency.setValueAtTime(170, when); o.frequency.exponentialRampToValueAtTime(55, when + 0.05);
    og.gain.setValueAtTime(0.4 * strength, when); og.gain.exponentialRampToValueAtTime(0.001, when + 0.06);
    o.connect(og).connect(ac.destination); o.start(when); o.stop(when + 0.07);
  }

  // --- Déclenchement ------------------------------------------------
  const shutterBtn = $('shutter'), blackout = $('blackout'), blackoutTxt = $('blackoutTxt');
  // Texte de l'écran noir d'une pose longue ; réécrit si la langue change pendant la pose
  let poseEx = null;
  const writeBlackout = () => { const ex = poseEx; blackoutTxt.textContent = ex && ex.t >= 0.5 ? tr('blackout', { sh: shText(ex.shK), fast: ex.t > 4 ? tr('blackout.fast') : '' }) : ''; };
  const nextFrame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const shotsList = [];

  async function shoot() {
    if (busy) return;
    busy = true; shutterBtn.disabled = true; shutterBtn.classList.add('press');
    audio(); click(1, 2600);
    const ex = E.solveExposure(st);
    poseEx = ex; writeBlackout();
    blackout.classList.add('on');
    await nextFrame();
    const t0 = performance.now();
    const pc = document.createElement('canvas'); pc.width = W * E.CAPTURE_SCALE; pc.height = H * E.CAPTURE_SCALE;
    const r = E.render(pc.getContext('2d'), t0 / 1000, { capture: true });
    const facts = A.facts(r, t0 / 1000, st);   // faits figés ici ; textes composés à l'affichage
    const wait = Math.max(0, Math.min(Math.max(ex.t, 0.09), 4) * 1000 - (performance.now() - t0));
    setTimeout(() => {
      if (!shutterOk || ex.t >= 0.5) click(0.8, 1900); // l'échantillon contient déjà ouverture + fermeture
      blackout.classList.remove('on'); shutterBtn.classList.remove('press');
      shots = Math.max(0, shots - 1);
      const shot = {
        url: pc.toDataURL('image/jpeg', 0.92), facts,
      };
      shotsList.unshift(shot);
      addPrint(shot);
      openModal(shot, true);
      busy = false; shutterBtn.disabled = false;
    }, wait);
  }

  // --- Polaroïds ----------------------------------------------------
  const modal = $('modal'), bigPrint = $('bigPrint'), bigImg = $('bigImg');
  let currentShot = null;
  function updateShotNav() {
    const i = shotsList.indexOf(currentShot), n = shotsList.length;
    $('shotPos').textContent = i >= 0 ? `${i + 1} / ${n}` : '';
    $('shotPrev').disabled = i <= 0; $('shotNext').disabled = i < 0 || i >= n - 1;
  }
  // d = -1 : plus récente (à gauche sur la planche) ; d = +1 : plus ancienne
  function stepShot(d) {
    const j = shotsList.indexOf(currentShot) + d;
    if (j >= 0 && j < shotsList.length) openModal(shotsList[j], false);
  }
  $('shotPrev').addEventListener('click', () => stepShot(-1));
  $('shotNext').addEventListener('click', () => stepShot(1));
  // Légende, notes et nom de fichier du tirage ouvert, dans la langue et les unités courantes
  function showShotText(shot) {
    $('bigCap').textContent = A.caption(shot.facts);
    renderList($('bigNotes'), A.notes(shot.facts));
    $('dlPhoto').download = A.file(shot.facts);
  }
  function openModal(shot, develop) {
    currentShot = shot; updateShotNav();
    bigImg.src = shot.url;
    zoom.s = 1; zoom.x = 0; zoom.y = 0; bigImg.style.transform = ''; bigImg.classList.remove('pixel');
    zoomLbl.textContent = tr('loupe.fitLbl'); bigPhoto.classList.remove('zoomed'); bigPrint.classList.remove('zoomed');
    showShotText(shot);
    $('dlPhoto').href = shot.url;
    bigPrint.classList.remove('develop');
    bigPrint.style.animation = 'none'; void bigPrint.offsetWidth; bigPrint.style.animation = '';
    if (develop) { void bigImg.offsetWidth; bigPrint.classList.add('develop'); }
    modal.classList.add('on'); modal.setAttribute('aria-hidden', 'false');
  }
  // --- Loupe sur le tirage -------------------------------------------
  // zoom.s : facteur CSS appliqué à l'image ajustée ; 100 % = 1 pixel photo par pixel écran.
  const bigPhoto = $('bigPhoto'), zoomLbl = $('zoomLbl');
  const zoom = { s: 1, x: 0, y: 0 };
  const natRatio = () => (bigImg.naturalWidth || W * E.CAPTURE_SCALE) / (bigPhoto.clientWidth || 1);
  function applyZoom() {
    const w = bigPhoto.clientWidth, h = bigPhoto.clientHeight;
    zoom.x = clamp(zoom.x, w - w * zoom.s, 0); zoom.y = clamp(zoom.y, h - h * zoom.s, 0);
    bigImg.style.transform = zoom.s === 1 ? '' : `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.s})`;
    const pct = zoom.s / natRatio() * 100;
    bigImg.classList.toggle('pixel', pct > 101);
    zoomLbl.textContent = zoom.s === 1 ? tr('loupe.fitLbl') : tr('pct', { n: Math.round(pct) });
    bigPhoto.classList.toggle('zoomed', zoom.s > 1);
    bigPrint.classList.toggle('zoomed', zoom.s > 1);
  }
  function zoomAt(ns, px, py) {
    ns = clamp(ns, 1, natRatio() * 4);
    if (px == null) { px = bigPhoto.clientWidth / 2; py = bigPhoto.clientHeight / 2; }
    const k = ns / zoom.s;
    zoom.x = px - (px - zoom.x) * k; zoom.y = py - (py - zoom.y) * k; zoom.s = ns;
    applyZoom();
  }
  const resetZoom = () => { zoom.s = 1; zoom.x = 0; zoom.y = 0; applyZoom(); };
  const localXY = e => { const r = bigPhoto.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  bigPhoto.addEventListener('wheel', e => { e.preventDefault(); zoomAt(zoom.s * (e.deltaY < 0 ? 1.25 : 0.8), ...localXY(e)); }, { passive: false });
  bigPhoto.addEventListener('dblclick', e => { if (e.target.closest('.zoombar')) return; zoom.s > 1 ? resetZoom() : zoomAt(natRatio(), ...localXY(e)); });
  bigPhoto.querySelectorAll('.zoombar button').forEach(b => b.addEventListener('click', e => {
    e.stopPropagation();
    const z = b.dataset.z;
    if (z === 'in') zoomAt(zoom.s * 1.5); else if (z === 'out') zoomAt(zoom.s / 1.5);
    else if (z === '1') zoomAt(natRatio()); else resetZoom();
  }));
  let pan = null;
  bigPhoto.addEventListener('pointerdown', e => {
    if (zoom.s <= 1 || e.target.closest('.zoombar')) return;
    pan = { x: e.clientX, y: e.clientY, zx: zoom.x, zy: zoom.y };
    bigPhoto.setPointerCapture(e.pointerId); bigPhoto.classList.add('dragging');
  });
  bigPhoto.addEventListener('pointermove', e => { if (!pan) return; zoom.x = pan.zx + e.clientX - pan.x; zoom.y = pan.zy + e.clientY - pan.y; applyZoom(); });
  const endPan = () => { pan = null; bigPhoto.classList.remove('dragging'); };
  bigPhoto.addEventListener('pointerup', endPan); bigPhoto.addEventListener('pointercancel', endPan);

  function closeModal() { modal.classList.remove('on'); modal.setAttribute('aria-hidden', 'true'); }
  $('closeModal').addEventListener('click', closeModal);
  modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });

  // Textes d'un polaroïd de la planche (réécrits à chaque changement de langue ou d'unités)
  function labelPrint(fig) {
    fig.querySelector('img').alt = tr('print.alt');
    const del = fig.querySelector('.del'); del.title = tr('print.del'); del.setAttribute('aria-label', tr('print.del'));
    fig.querySelector('figcaption').textContent = A.caption(fig._shot.facts);
  }
  function rewritePrints() {
    document.querySelectorAll('#prints .print').forEach(labelPrint);
    if (currentShot) { showShotText(currentShot); if (modal.classList.contains('on')) applyZoom(); }
  }
  function addPrint(shot) {
    const prints = $('prints');
    const empty = prints.querySelector('.empty'); if (empty) empty.remove();
    const fig = document.createElement('figure');
    fig.className = 'polaroid print';
    fig.style.transform = `rotate(${(Math.random() * 7 - 3.5).toFixed(1)}deg)`;
    fig.innerHTML = `<div class="photo"><img></div><figcaption></figcaption><button type="button" class="del">×</button>`;
    fig._shot = shot;
    fig.querySelector('img').src = shot.url;
    labelPrint(fig);
    fig.addEventListener('click', () => openModal(shot, false));
    fig.querySelector('.del').addEventListener('click', e => {
      e.stopPropagation();
      const i = shotsList.indexOf(shot);
      if (i >= 0) shotsList.splice(i, 1);
      fig.classList.add('leaving');
      setTimeout(() => {
        fig.remove();
        if (!prints.querySelector('.print')) { prints.innerHTML = '<p class="empty" data-i18n="prints.empty"></p>'; prints.firstChild.textContent = tr('prints.empty'); }
      }, 250);
    });
    prints.prepend(fig);
  }

  // --- Interactions viseur -----------------------------------------
  let drag = null;
  view.addEventListener('pointerdown', e => { view.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY, moved: false, yaw: st.yaw, pitch: st.pitch }; });
  view.addEventListener('pointermove', e => {
    if (!drag) return;
    const rect = view.getBoundingClientRect(), k = W / rect.width;
    const dx = (e.clientX - drag.x) * k, dy = (e.clientY - drag.y) * k;
    if (!drag.moved && Math.hypot(dx, dy) < 5) return;
    drag.moved = true;
    const F = E.FOCALS[st.focalIdx] * W / 36;
    st.yaw = clamp(drag.yaw - dx / F, -0.95, 0.95);
    st.pitch = clamp(drag.pitch + dy / F, -0.5, 0.6);
    st.aim = 'free';
    segRefresh.forEach(f => f());
  });
  view.addEventListener('pointerup', e => {
    if (!drag) return;
    const moved = drag.moved; drag = null;
    if (moved) return;
    const rect = view.getBoundingClientRect();
    const u = (e.clientX - rect.left) / rect.width * W, v = (e.clientY - rect.top) / rect.height * H;
    const p = E.pick(st, u, v);
    if (p.kind === 'point') st.focusPoint = p.point;
    st.focus = p.kind;
    refreshControls();
  });

  document.addEventListener('keydown', e => {
    if (e.code === 'Escape') { closeModal(); return; }
    const tag = (document.activeElement && document.activeElement.tagName) || '';
    if (e.code === 'Space' && tag !== 'INPUT' && tag !== 'BUTTON') { e.preventDefault(); if (modal.classList.contains('on')) closeModal(); shoot(); return; }
    if (tag === 'INPUT') return;
    if (modal.classList.contains('on')) {   // photo ouverte : les flèches parcourent les tirages, la scène ne bouge pas
      if (e.code === 'ArrowLeft') { e.preventDefault(); stepShot(-1); }
      else if (e.code === 'ArrowRight') { e.preventDefault(); stepShot(1); }
      else if (e.code.startsWith('Arrow')) e.preventDefault();
      return;
    }
    const step = Math.atan(18 / E.FOCALS[st.focalIdx]) * 0.15;
    const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
    if (moves[e.code]) {
      e.preventDefault();
      st.yaw = clamp(st.yaw + moves[e.code][0], -0.95, 0.95); st.pitch = clamp(st.pitch + moves[e.code][1], -0.5, 0.6);
      st.aim = 'free'; segRefresh.forEach(f => f());
    }
  });
  shutterBtn.addEventListener('click', shoot);

  // --- Le renard du crépuscule --------------------------------------
  // 4 s après le choix du préréglage Crépuscule, le renard entre en scène ; la bande son ne démarre
  // que FOX.lead s plus tard, quand il est arrivé (son arrivée est ainsi lente et bien visible).
  // Le son sert d'horloge (audio.currentTime) : l'image reste calée sur les cris.
  // Rejouable : il suffit de quitter Crépuscule puis d'y revenir.
  const FOX_DELAY = 4;
  const foxSnd = new Audio('audio/renard.mp3');
  foxSnd.preload = 'auto';
  let foxPhase = 'idle', foxStart = 0;   // idle → waiting → playing → done (jusqu'à la sortie de Crépuscule)
  // Appelé dans le geste de l'utilisateur : les navigateurs n'autorisent ensuite la lecture différée qu'à cette condition
  function foxUnlock() {
    if (foxPhase !== 'idle') return;
    foxSnd.muted = true;
    const p = foxSnd.play();
    const back = () => { foxSnd.pause(); foxSnd.currentTime = 0; foxSnd.muted = false; };
    if (p) p.then(back).catch(() => { foxSnd.muted = false; }); else back();
  }
  function foxReset() { foxSnd.pause(); foxSnd.currentTime = 0; foxPhase = 'idle'; S.FOX.origin = null; }
  function foxTick(t) {
    const here = st.light === 'crepuscule';
    if (!here) { if (foxPhase !== 'idle') foxReset(); return; }   // sortie de Crépuscule : interrompu ou terminé, il pourra rejouer
    if (foxPhase === 'done') return;
    if (foxPhase === 'idle') { foxPhase = 'waiting'; foxStart = t + FOX_DELAY + S.FOX.lead; S.FOX.origin = foxStart; return; }
    if (foxPhase === 'waiting') {
      if (t < foxStart) return;
      foxPhase = 'playing';
      foxSnd.currentTime = 0;
      const p = foxSnd.play(); if (p) p.catch(() => { });
      return;
    }
    if (!foxSnd.paused && !foxSnd.ended && foxSnd.currentTime > 0.02) S.FOX.origin = t - foxSnd.currentTime;
    if (t - S.FOX.origin > S.FOX.end) { S.FOX.origin = null; foxPhase = 'done'; }
  }

  // --- Boucle de visée ----------------------------------------------
  let last = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    if (busy || document.hidden || now - last < 45) return;
    last = now;
    const t = now / 1000;
    foxTick(t);
    cur.r = E.render(vctx, t, { hist: true });
    cur.ex = cur.r.ex;
    updateEVF(cur.r, t);
    drawAerial(cur.r, t);
    if (now - lastAnalysis > 400) { updateAnalysis(); refreshLight(); const ap = dialDefs[1]; ap.subEl.textContent = ap.sub(); $('focusVal').textContent = $('focusVal').textContent.replace(/· [^·]+$/, '· ' + fmtDist(cur.r.s)); }
  }

  // Langue ou unités changées (message de la coque) : tout est réécrit, rien n'est recréé ni réinitialisé
  I.onChange(() => {
    relabel();
    if (I.units !== aBgUnits) { aBg = buildAerialBg(); aBgUnits = I.units; }
    refreshControls();
    rewritePrints();
    writeBlackout();
  });

  relabel();
  onChange();
  requestAnimationFrame(loop);
})(window.SIM);
