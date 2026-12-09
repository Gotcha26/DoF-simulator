'use strict';
/* =====================================================================
   Interface : molettes, viseur, vue aérienne, déclencheur, polaroïds
   ===================================================================== */
(function (SIM) {
  const E = SIM.engine, S = SIM.scene, st = E.state;
  const W = E.W, H = E.H, TAU = Math.PI * 2;
  const $ = id => document.getElementById(id);
  const clamp = S.clamp;
  const fmt = (n, d = 1) => n.toFixed(d).replace('.', ',');
  function fmtDist(m) {
    if (!isFinite(m) || m > 1e4) return '∞';
    if (m >= 1000) return fmt(m / 1000, 1) + ' km';
    if (m >= 100) return Math.round(m) + ' m';
    if (m >= 10) return fmt(m, 0) + ' m';
    return fmt(m, 1) + ' m';
  }
  const shText = k => { const l = E.shLabel(k); return l.endsWith('"') ? l.slice(0, -1) + ' s' : l + ' s'; };
  // Bruit : dépend des photons réellement captés (scène, ND, ouverture, vitesse), pas de l'ISO seul
  function noiseInfo(ex) {
    const p = E.photonInfo(ex), snr = p.snrMid;
    const lvl = snr > 40 ? 0 : snr > 20 ? 1 : snr > 9 ? 2 : 3;
    return { p, snr, lvl, word: ['imperceptible', 'discret', 'visible', 'marqué'][lvl] };
  }
  const lightText = X => (X >= 0.95 ? (X < 1.05 ? '100 %' : '×' + fmt(X, X < 10 ? 1 : 0)) : '1/' + Math.round(1 / X));
  const compText = c3 => (c3 === 0 ? '±0' : (c3 > 0 ? '+' : '−') + fmt(Math.abs(c3) / 3, 1));

  // --- Icônes --------------------------------------------------------
  const sv = (body, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" ${extra}>${body}</svg>`;
  const txt = (t, size = 7.5) => `<text x="12" y="${12 + size * 0.36}" text-anchor="middle" font-size="${size}" font-weight="800" fill="currentColor" stroke="none" font-family="system-ui,sans-serif">${t}</text>`;
  const I = {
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
  const WB_ICON = { auto: I.awb, jour: I.sun, nuageux: I.cloud, ombre: I.shade, tungstene: I.bulb, fluo: I.fluo, flash: I.flash, kelvin: I.kelvin };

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
      key: 'focal', label: 'Focale', icon: I.focal, n: E.FOCALS.length,
      get: () => st.focalIdx, set: i => { st.focalIdx = i; }, text: i => E.FOCALS[i] + ' mm',
      sub: () => { const f = E.FOCALS[st.focalIdx]; return `Champ ${fmt(2 * Math.atan(18 / f) * 180 / Math.PI, f > 200 ? 1 : 0)}° · ${f < 35 ? 'grand-angle' : f <= 70 ? 'standard' : 'téléobjectif'}`; },
    },
    {
      key: 'ap', label: 'Ouverture', icon: I.aperture, n: E.AP_LABELS.length,
      get: () => st.apK - E.AP_MIN, set: i => { st.apK = i + E.AP_MIN; }, text: i => 'f/' + E.AP_LABELS[i],
      lo: () => st.apMin - E.AP_MIN, hi: () => st.apMax - E.AP_MIN,
      auto: () => cur.ex.autoAp,
      sub: () => { if (!cur.r) return ''; const D = E.dof(cur.r.s, cur.ex.f, cur.ex.N); return `Zone nette : ${fmtDist(D.near)} → ${fmtDist(D.far)}`; },
    },
    {
      key: 'sh', label: 'Vitesse', icon: I.shutter, n: E.SH_LABELS.length,
      get: () => st.shK - E.SH_MIN, set: i => { st.shK = i + E.SH_MIN; }, text: i => E.SH_LABELS[i],
      lo: () => st.shMin - E.SH_MIN, hi: () => st.shMax - E.SH_MIN,
      auto: () => cur.ex.autoSh,
      sub: () => { const rot = 360 * S.SPIN * cur.ex.t; return `Moulin : ${rot < 4 ? 'figé' : rot < 25 ? 'légèrement filé' : rot < 180 ? 'filé' : 'disque flou'} (${rot < 10 ? fmt(rot, 1) : Math.round(rot)}° pendant la pose)`; },
    },
    {
      key: 'iso', label: 'Sensibilité', icon: I.iso, n: E.ISO_LABELS.length + 1,
      // Échelle compacte : 0 = AUTO, puis les crans de isoMin à isoMax (aucune position inutile)
      get: () => (st.isoAuto ? 0 : clamp(st.isoK, st.isoMin, st.isoMax) - st.isoMin + 1),
      set: i => { if (i === 0) st.isoAuto = true; else { st.isoAuto = false; st.isoK = st.isoMin + i - 1; } },
      lo: () => 0, hi: () => st.isoMax - st.isoMin + 1,
      text: i => (i === 0 ? 'AUTO · ' + E.isoLabel(cur.ex.isoK) : E.ISO_LABELS[st.isoMin + i - 1]),
      sub: () => `Bruit : ${noiseInfo(cur.ex).word} · lumière captée ${lightText(E.photonInfo(cur.ex).X)}${st.isoAuto ? ' · ISO auto' : ''}`,
    },
    {
      key: 'comp', label: 'Correction expo', icon: I.comp, n: 19,
      get: () => st.comp + 9, set: i => { st.comp = i - 9; }, text: i => compText(i - 9) + ' IL',
      off: () => st.mode === 'M' && !st.isoAuto,
      sub: () => (st.mode === 'M' && !st.isoAuto ? 'Sans effet en M : lire la cellule' : st.comp === 0 ? 'Exposition proposée par la cellule' : st.comp > 0 ? 'Image volontairement plus claire' : 'Image volontairement plus sombre'),
    },
    {
      key: 'wb', label: 'Balance des blancs', icon: I.wb, n: E.WB_ORDER.length,
      get: () => E.WB_ORDER.indexOf(st.wb), set: i => { st.wb = E.WB_ORDER[i]; },
      text: i => { const id = E.WB_ORDER[i]; return id === 'auto' ? 'AWB' : id === 'kelvin' ? st.wbK + ' K' : E.WB_PRESETS[id].label; },
      sub: () => { const w = E.wbInfo(st); return `Lumière ${Math.round(w.Ts / 100) * 100} K · réglage ${Math.round(w.Tw / 100) * 100} K`; },
      extra: 'kelvin',
    },
    {
      key: 'nd', label: 'Filtre ND', icon: I.nd, n: E.ND_FILTERS.length,
      get: () => st.nd, set: i => { st.nd = i; },
      text: i => { const f = E.ND_FILTERS[i]; return f.stops ? `${f.label} · −${f.stops} IL` : 'Aucun'; },
      sub: () => { const s = E.ND_FILTERS[st.nd].stops; return s ? `Lumière divisée par ${Math.pow(2, s).toLocaleString('fr-FR')}` : 'Pour poser plus long ou ouvrir en plein soleil'; },
    },
  ];

  const dialsEl = $('dials');
  for (const d of dialDefs) {
    const el = document.createElement('div');
    el.className = 'dial'; el.dataset.key = d.key;
    el.innerHTML = `<div class="dial-head"><span class="ico">${d.icon}</span><span>${d.label}</span><span class="tag">auto</span></div>
      <div class="dial-val"></div>
      <div class="dial-ctl"><button class="step" data-d="-1" aria-label="moins">‹</button><input type="range" min="0" max="${d.n - 1}" step="1" aria-label="${d.label}"><button class="step" data-d="1" aria-label="plus">›</button></div>
      ${d.extra === 'kelvin' ? '<div class="kelvin"><span>2500</span><input type="range" min="2500" max="10000" step="100" aria-label="Température de couleur"><span>10000</span></div>' : ''}
      <div class="dial-sub"></div>`;
    d.el = el; d.val = el.querySelector('.dial-val'); d.range = el.querySelector('.dial-ctl input'); d.subEl = el.querySelector('.dial-sub');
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
  focusDial.innerHTML = `<div class="dial-head"><span class="ico">${I.focus}</span><span>Mise au point</span></div>
    <div class="dial-val" id="focusVal"></div>
    <div class="seg" id="focusSeg"></div>
    <div class="mf" id="mfRow"><input type="range" min="0" max="100" step="1" style="flex:1;accent-color:var(--accent)" aria-label="Distance de mise au point"></div>
    <div class="dial-sub">Ou cliquer dans le viseur</div>`;
  dialsEl.appendChild(focusDial);
  const mfRow = focusDial.querySelector('#mfRow'), mfRange = mfRow.querySelector('input');
  const mfToDist = v => (v >= 100 ? 1e6 : 0.35 * Math.pow(3000 / 0.35, v / 100));
  const distToMf = d => (d > 1e5 ? 100 : clamp(Math.round(100 * Math.log(d / 0.35) / Math.log(3000 / 0.35)), 0, 99));
  mfRange.addEventListener('input', () => { st.focus = 'manual'; st.manualDist = mfToDist(+mfRange.value); refreshControls(); });

  // --- Boutons segmentés --------------------------------------------
  function makeSeg(container, options, get, set) {
    container.innerHTML = '';
    const btns = options.map(o => {
      const b = document.createElement('button');
      b.type = 'button';
      b.innerHTML = (o.icon || '') + `<span>${o.label}</span>`;
      if (o.title) b.title = o.title;
      b.addEventListener('click', () => { set(o.id); refreshControls(); });
      container.appendChild(b);
      return [o.id, b];
    });
    return () => btns.forEach(([id, b]) => b.classList.toggle('on', get() === id));
  }

  const segRefresh = [];
  segRefresh.push(makeSeg($('focusSeg'), [
    { id: 'girl', label: 'Fillette', title: 'Autofocus sur le visage de la fillette' },
    { id: 'tractor', label: 'Tracteur', title: 'Autofocus continu : suit le tracteur' },
    { id: 'inf', label: '∞', title: 'Mise au point sur l\'infini (montagnes)' },
    { id: 'manual', label: 'Manuel', title: 'Mise au point manuelle à la bague' },
  ], () => (st.focus === 'point' ? null : st.focus), id => {
    if (id === 'manual') st.manualDist = E.focusDistance(st, performance.now() / 1000);
    st.focus = id;
  }));

  const LG = SIM.light;
  segRefresh.push(makeSeg($('lights'), Object.entries(LG.PRESETS).map(([id, P]) => ({
    id, label: P.label, icon: { matin: I.sunset, midi: I.sun, couvert: I.cloud, dore: I.sunset, crepuscule: I.moon }[id],
    title: `${LG.fmtHour(P.hour)} · nuages ${Math.round(P.cover * 100)} %`,
  })), () => st.light, id => { if (id === 'crepuscule') foxUnlock(); st.light = id; st.hour = LG.PRESETS[id].hour; st.cover = LG.PRESETS[id].cover; onChange(); }));

  // Heure et nuages : réglage libre
  const hourIn = $('hour'), coverIn = $('cover');
  hourIn.addEventListener('input', () => { st.hour = +hourIn.value; st.light = 'custom'; onChange(); });
  coverIn.addEventListener('input', () => { st.cover = +coverIn.value / 100; st.light = 'custom'; onChange(); });
  // Position du soleil par rapport à l'axe de visée (rel en radians, + = à droite)
  function sunSide(rel, el) {
    const d = Math.abs(rel) * 180 / Math.PI;
    if (el > 50) return { short: 'lumière zénithale', long: 'Soleil haut : ombres courtes et dures, orbites des yeux dans l\'ombre, peu de modelé. La pire heure pour le portrait.' };
    if (d < 50) return { short: 'contre-jour', long: 'Le soleil est face à l\'objectif : sujets assombris, presque en silhouette ; gare au voile et aux reflets.' };
    if (d < 130) return { short: `lumière latérale (${rel > 0 ? 'droite' : 'gauche'})`, long: 'Lumière de côté : elle sculpte les volumes et étire les ombres en travers du cadre.' };
    return { short: 'lumière frontale', long: 'Le soleil est dans votre dos : sujets bien éclairés, couleurs franches, ombres qui fuient vers le fond.' };
  }
  function refreshLight() {
    const L = LG.compute(st);
    hourIn.value = st.hour; coverIn.value = Math.round(st.cover * 100);
    $('hourVal').textContent = LG.fmtHour(st.hour);
    $('coverVal').textContent = Math.round(st.cover * 100) + ' %';
    $('sunLine').textContent = L.el < -0.5
      ? `Soleil couché (${fmt(L.el, 0)}°) · IL ${fmt(L.ev, 1)} · ${Math.round(L.K / 100) * 100} K`
      : `Soleil à ${Math.round(L.el)}° au ${L.sunDir}, ${sunSide(L.rel - st.yaw, L.el).short} · IL ${fmt(L.ev, 1)} · ${Math.round(L.K / 100) * 100} K`;
  }

  const AIMS = {
    scene: () => ({ yaw: -0.03, pitch: 0.03 }),
    girl: () => { const p = E.girlFace(); return { yaw: Math.atan2(p.x, p.z), pitch: Math.atan2(p.y - 0.12 - S.CAM_H, Math.hypot(p.x, p.z)) }; },
    tractor: () => { const x = (S.TR.x0 + S.TR.x1) / 2, z = (S.TR.z0 + S.TR.z1) / 2; return { yaw: Math.atan2(x, z), pitch: Math.atan2(S.groundH(x, z) + 1.3 - S.CAM_H, Math.hypot(x, z)) }; },
    mountains: () => ({ yaw: 0.06, pitch: 0.19 }),
  };
  segRefresh.push(makeSeg($('aims'), [
    { id: 'scene', label: 'Ensemble' }, { id: 'girl', label: 'Fillette' }, { id: 'tractor', label: 'Tracteur' }, { id: 'mountains', label: 'Montagnes' },
  ], () => st.aim, id => { st.aim = id; Object.assign(st, AIMS[id]()); }));

  segRefresh.push(makeSeg($('supports'), [
    { id: 'hand', label: 'À main levée', icon: I.hand }, { id: 'tripod', label: 'Trépied', icon: I.tripod },
  ], () => st.support, id => { st.support = id; }));

  // --- Matériel : bornes ISO (boîtier) et ouverture (objectif) ------------
  const boundSelects = {
    isoMin: $('isoMin'), isoMax: $('isoMax'), apMin: $('apMin'), apMax: $('apMax'), shMin: $('shMin'), shMax: $('shMax'),
  };
  E.SH_LABELS.forEach((l, i) => { for (const id of ['shMin', 'shMax']) boundSelects[id].add(new Option(l, i + E.SH_MIN)); });
  E.ISO_LABELS.forEach((l, k) => { for (const id of ['isoMin', 'isoMax']) boundSelects[id].add(new Option(l, k)); });
  E.AP_LABELS.forEach((l, i) => { for (const id of ['apMin', 'apMax']) boundSelects[id].add(new Option('f/' + l, i + E.AP_MIN)); });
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
    const lbl = { girl: 'AF · visage', tractor: 'AF-C · suivi', inf: 'Infini', manual: 'MF', point: 'AF · point touché' }[st.focus];
    $('focusVal').textContent = `${lbl} · ${fmtDist(s)}`;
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
    setT(ev.dist, 'MAP ' + fmtDist(r.s));
    setH(ev.stab, st.support === 'hand' ? '<span style="display:inline-block;width:1.3em;vertical-align:middle">' + I.hand + '</span>' : '<span style="display:inline-block;width:1.3em;vertical-align:middle">' + I.tripod + '</span>');
    setT(ev.sh, E.shLabel(ex.shK));
    setT(ev.ap, 'F' + E.apLabel(ex.apK));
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

  // --- Lecture des réglages ----------------------------------------
  function analyse(r, t) {
    const { ex, wb, cam, s } = r;
    const f = ex.f, N = ex.N, T = ex.t;
    const out = [];
    const inF = P => { const p = cam.proj(P.x, P.y, P.z); return !!p && p.u > 0 && p.u < W && p.v > 0 && p.v < H; };
    const gF = E.girlFace(), tP = E.tractorPoint(t), trs = S.tractorState(t);
    const mt = { x: 11500 * Math.tan(cam.yaw), y: 2500, z: 11500 };
    const dG = Math.hypot(gF.x, gF.y - S.CAM_H, gF.z), dT = Math.hypot(tP.x, tP.y - S.CAM_H, tP.z);

    // Cadrage
    const seen = [];
    if (inF(gF)) seen.push('la fillette');
    if (inF(tP)) seen.push(`le tracteur (${Math.round(3.6 * cam.F / dT / W * 100)} % de la largeur)`);
    if (inF(mt)) seen.push('les sommets');
    const hf = 2 * Math.atan(18 / f) * 180 / Math.PI;
    const kind = f < 35 ? 'Grand-angle' : f <= 70 ? 'Focale standard' : 'Téléobjectif';
    out.push({ lvl: 'info', ico: 'i', title: `${kind} ${f} mm — champ horizontal ${fmt(hf, hf < 10 ? 1 : 0)}°`, text: seen.length ? `Dans le cadre : ${seen.join(', ')}.` : 'Ni la fillette, ni le tracteur, ni les sommets dans le cadre.' });

    // Netteté
    const D = E.dof(s, f, N);
    const sharp = d => { const b = E.blurPx(d, s, f, N); return b < 1.3 ? 'net' : b < 5 ? 'légèrement flou' : 'flou'; };
    out.push({ lvl: 'info', ico: 'i', title: `Mise au point à ${fmtDist(s)} — f/${E.apLabel(ex.apK)}`, text: `Zone nette de ${fmtDist(D.near)} à ${fmtDist(D.far)}. Fillette : ${sharp(dG)} · tracteur : ${sharp(dT)} · montagnes : ${sharp(8000)}.` });

    // Mouvement
    const rot = 360 * S.SPIN * T;
    const mw = rot < 4 ? 'figé net' : rot < 25 ? 'légèrement filé' : rot < 180 ? 'filé, les pales se brouillent' : 'transformé en disque coloré';
    const trPx = trs.speed * T * cam.F / dT;
    out.push({ lvl: rot < 4 ? 'ok' : rot < 25 ? 'info' : 'warn', ico: rot < 4 ? '✓' : '!', title: `Vitesse ${shText(ex.shK)} — le moulin tourne de ${rot < 10 ? fmt(rot, 1) : Math.round(rot)}° pendant la pose`, text: `Moulin à vent : ${mw}. Tracteur : ${trPx < 1 ? 'net' : trPx < 6 ? 'un peu filé' : 'filé'} (déplacement ≈ ${fmt(trPx, 1)} px).` });

    // Bougé
    if (st.support === 'hand') {
      const L = cam.F * 0.035 * T;
      out.push({ lvl: L < 1 ? 'ok' : L < 3 ? 'warn' : 'bad', ico: L < 1 ? '✓' : '!', title: `À main levée : vitesse de sécurité ≈ 1/${f} s`, text: L < 1 ? 'Pas de flou de bougé à craindre.' : `Flou de bougé sur toute l'image (≈ ${fmt(L, 1)} px). Monter en ISO, ouvrir le diaphragme ou passer sur trépied.` });
    } else {
      out.push({ lvl: 'ok', ico: '✓', title: 'Sur trépied', text: 'Aucun bougé de l\'appareil, même en pose longue. Les sujets qui bougent, eux, restent flous.' });
    }

    // Exposition
    const dv = ex.delta / 3;
    // Lumière
    const LT = r.light;
    if (LT.el < -0.5) {
      out.push({ lvl: 'info', ico: '☾', title: LT.el > -6 ? 'Heure bleue : soleil couché' : 'Nuit tombante', text: `Soleil ${fmt(-LT.el, 0)}° sous l'horizon : plus d'ombres portées, lumière douce et froide (${Math.round(LT.K / 100) * 100} K), poses longues à prévoir.` });
    } else {
      const sd = sunSide(LT.rel - cam.yaw, LT.el);
      const sh = LT.direct < 0.15 ? 'Ciel couvert : lumière diffuse, ombres presque effacées, couleurs ternes.'
        : `Ombre de la fillette ≈ ${fmt(1.12 * LT.Lf, 1)} m${LT.el < 12 ? ' : soleil bas, ombres longues et lumière chaude.' : '.'}`;
      out.push({ lvl: 'info', ico: '☀', title: `Soleil à ${Math.round(LT.el)}° au ${LT.sunDir} — ${sd.short}`, text: `${sd.long} ${sh}` });
    }

    const settings = `IL ${fmt(ex.ev, 1)} de la scène${ex.nd ? ` · filtre ${ex.ndLabel} (−${ex.nd} IL)` : ''} · f/${E.apLabel(ex.apK)} · ${shText(ex.shK)} · ISO ${E.isoLabel(ex.isoK)}`;
    if (ex.target !== null && ex.target !== 0 && ex.delta === ex.target) {
      out.push({ lvl: 'info', ico: '±', title: `Correction d'exposition ${compText(ex.target)} IL`, text: `Image volontairement plus ${ex.target > 0 ? 'claire' : 'sombre'} que ce que propose la cellule. ${settings}.` });
    } else if (Math.abs(dv) < 0.34) {
      out.push({ lvl: 'ok', ico: '✓', title: 'Exposition correcte', text: settings + '.' });
    } else if (dv > 0) {
      out.push({ lvl: dv > 1.4 ? 'bad' : 'warn', ico: '!', title: `Surexposée de +${fmt(dv, 1)} IL`, text: `Le ciel et les fleurs blanches risquent d'être « brûlés ». ${ex.outOfRange ? 'L\'appareil est en butée : il ne peut pas compenser. ' : ''}${settings}.` });
    } else {
      out.push({ lvl: dv < -1.4 ? 'bad' : 'warn', ico: '!', title: `Sous-exposée de −${fmt(-dv, 1)} IL`, text: `Les ombres se bouchent et le bruit ressort. ${ex.outOfRange ? 'L\'appareil est en butée : il ne peut pas compenser. ' : ''}${settings}.` });
    }

    // Bruit
    const nz = noiseInfo(ex);
    const nMid = Math.round(0.18 * nz.p.X * 20000);
    let ntxt = `Le capteur a reçu ${lightText(nz.p.X)} de la lumière d'une photo bien exposée à 100 ISO : ≈ ${nMid.toLocaleString('fr-FR')} photons pour un gris moyen, rapport signal/bruit ≈ ${Math.round(nz.snr)} : 1.`;
    if (ex.delta <= -3) ntxt += ' Image sous-exposée : moins de photons, et le bruit ressort d\'autant plus dans une image sombre.';
    else if (ex.isoK > 0) ntxt += ' L\'ISO ne crée pas le bruit : il amplifie un signal faible, avec son bruit.';
    out.push({ lvl: ['ok', 'ok', 'warn', 'bad'][nz.lvl], ico: nz.lvl < 2 ? '✓' : '!', title: `Bruit ${nz.word} — ISO ${E.isoLabel(ex.isoK)}${ex.autoIso ? ' (auto)' : ''}`, text: ntxt });

    // Couleur
    const c = wb.cast;
    out.push({ lvl: Math.abs(c) < 0.1 ? 'ok' : Math.abs(c) < 0.35 ? 'info' : 'warn', ico: Math.abs(c) < 0.1 ? '✓' : 'i', title: Math.abs(c) < 0.1 ? 'Couleurs neutres' : c > 0 ? 'Dominante bleue (froide)' : 'Dominante orangée (chaude)', text: `Lumière à ${Math.round(wb.Ts / 100) * 100} K, balance des blancs réglée à ${Math.round(wb.Tw / 100) * 100} K${st.wb === 'auto' ? ' (automatique, qui garde un peu d\'ambiance)' : ''}.` });
    return out;
  }
  function renderList(ul, items) {
    ul.innerHTML = items.map(it => `<li class="${it.lvl}"><span class="dot">${it.ico}</span><div><b>${it.title}</b><span class="t">${it.text}</span></div></li>`).join('');
  }
  let lastAnalysis = 0;
  function updateAnalysis() {
    if (!cur.r) return;
    renderList($('analysis'), analyse(cur.r, performance.now() / 1000));
    lastAnalysis = performance.now();
  }

  // --- Vue aérienne -------------------------------------------------
  const aC = $('aerial'), actx = aC.getContext('2d');
  const AW = aC.width, AH = aC.height, AOX = AW / 2, AOY = AH - 26, AK = 49, ASQ = 0.6;
  const AR = d => AK * Math.log(1 + d / 1.2);
  function amap(x, z) { const d = Math.hypot(x, z), a = Math.atan2(x, z), r = AR(d); return [AOX + r * Math.sin(a), AOY - r * Math.cos(a) * ASQ]; }
  const amapPolar = (a, d) => amap(d * Math.sin(a), d * Math.cos(a));
  const aBg = (function () {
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

    // Anneaux de distance
    g.setLineDash([3, 4]); g.lineWidth = 1;
    for (const d of [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000]) {
      const r = AR(d), major = [1, 10, 100, 1000, 10000].includes(d);
      g.strokeStyle = major ? 'rgba(20,30,40,.45)' : 'rgba(20,30,40,.18)';
      g.beginPath(); g.ellipse(AOX, AOY, r, r * ASQ, 0, Math.PI, TAU); g.stroke();
      if (major) {
        const [u, v] = amapPolar(1.12, d);
        g.font = '600 10.5px system-ui, sans-serif'; g.textAlign = 'left';
        g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.75)'; g.setLineDash([]);
        const lab = d >= 1000 ? d / 1000 + ' km' : d + ' m';
        g.strokeText(lab, u + 3, v - 2); g.fillStyle = '#1b2731'; g.fillText(lab, u + 3, v - 2);
        g.setLineDash([3, 4]); g.lineWidth = 1;
      }
    }
    g.setLineDash([]);
    return c;
  })();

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
    label('tracteur', tu, tv - 17);

    // Ombre portée de la fillette (direction et longueur réelles, échelle logarithmique)
    const LT = r.light;
    if (LT.shadowAlpha > 0.01) {
      const dx = -LT.vec.x, dz = -LT.vec.z, n = Math.hypot(dx, dz) || 1, len = Math.min(60, 1.12 * LT.Lf);
      const [a0u, a0v] = amap(S.GIRL.x, S.GIRL.z), [a1u, a1v] = amap(S.GIRL.x + dx / n * len, S.GIRL.z + dz / n * len);
      actx.strokeStyle = `rgba(15,30,25,${Math.min(0.75, LT.shadowAlpha * 1.8)})`; actx.lineWidth = 3.5; actx.lineCap = 'round';
      actx.beginPath(); actx.moveTo(a0u, a0v); actx.lineTo(a1u, a1v); actx.stroke(); actx.lineCap = 'butt';
    }

    // Fillette
    const [gu, gv] = amap(S.GIRL.x, S.GIRL.z);
    actx.fillStyle = '#f4efe6'; actx.fillRect(gu - 2.5, gv - 6, 1.8, 6); actx.fillRect(gu + 0.7, gv - 6, 1.8, 6);
    actx.fillStyle = '#c8283a'; actx.beginPath(); actx.moveTo(gu - 4.5, gv - 6); actx.lineTo(gu + 4.5, gv - 6); actx.lineTo(gu + 2, gv - 12); actx.lineTo(gu - 2, gv - 12); actx.closePath(); actx.fill();
    actx.fillStyle = '#f0cf6e'; actx.beginPath(); actx.arc(gu, gv - 15, 3.3, 0, TAU); actx.fill();
    const ang = t * S.SPIN * TAU;
    for (let k = 0; k < 4; k++) { actx.fillStyle = ['#e53935', '#fdd835', '#1e88e5', '#43a047'][k]; actx.beginPath(); actx.arc(gu + 6 + Math.cos(ang + k * TAU / 4) * 2, gv - 19 + Math.sin(ang + k * TAU / 4) * 2, 1.6, 0, TAU); actx.fill(); }
    label('fillette', gu - 18, gv - 4);
    label('chalet', ...amap(-42, 150 - 30).map((v, i) => i ? v - 12 : v));

    // Photographe
    actx.save(); actx.translate(AOX, AOY); actx.rotate(yaw);
    actx.fillStyle = '#20242a'; actx.beginPath(); actx.roundRect(-9, -5, 18, 10, 2); actx.fill();
    actx.fillStyle = '#3a3f47'; actx.fillRect(-4.5, -11, 9, 7);
    actx.fillStyle = '#f5b301'; actx.fillRect(-1.5, -12, 3, 2);
    actx.restore();
    label('vous', AOX + 26, AOY + 4);

    // Boussole : le haut de la carte regarde vers le nord (azimut 0°)
    {
      const cx = AW - 36, cy = 38, R0 = 24, H0 = SIM.light.HEADING * Math.PI / 180;
      const at = (az, r) => [cx + Math.sin(az - H0) * r, cy - Math.cos(az - H0) * r];
      actx.fillStyle = 'rgba(255,255,255,.8)'; actx.strokeStyle = 'rgba(20,30,40,.5)'; actx.lineWidth = 1;
      actx.beginPath(); actx.arc(cx, cy, R0, 0, TAU); actx.fill(); actx.stroke();
      actx.font = '700 9px system-ui, sans-serif'; actx.textAlign = 'center'; actx.textBaseline = 'middle'; actx.fillStyle = '#1b2731';
      for (const [lab, az] of [['N', 0], ['E', 90], ['S', 180], ['O', 270]]) { const [u, v] = at(az * Math.PI / 180, R0 - 7); actx.fillText(lab, u, v); }
      if (LT.el > -8) {
        const [u, v] = at(LT.az * Math.PI / 180, R0);
        actx.fillStyle = LT.el > 0 ? S.css(S.mix(S.hex('#ffd23a'), S.hex('#ff7a3a'), LT.golden)) : '#8a8fb0';
        actx.strokeStyle = '#7a4a00'; actx.beginPath(); actx.arc(u, v, 5.5, 0, TAU); actx.fill(); actx.stroke();
      }
      actx.textBaseline = 'alphabetic'; actx.font = '600 10.5px system-ui, sans-serif';
      label(LT.el > -0.5 ? `soleil ${Math.round(LT.el)}°` : 'soleil couché', cx, cy + R0 + 13);
    }

    actx.font = '600 11px system-ui, sans-serif'; actx.textAlign = 'left'; actx.fillStyle = 'rgba(20,30,40,.75)';
    actx.fillText(`Champ ${fmt(2 * hh * 180 / Math.PI, 0)}° · zone nette ${fmtDist(D.near)} → ${fmtDist(D.far)}`, 10, 18);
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
  const nextFrame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const shotsList = [];

  async function shoot() {
    if (busy) return;
    busy = true; shutterBtn.disabled = true; shutterBtn.classList.add('press');
    audio(); click(1, 2600);
    const ex = E.solveExposure(st);
    blackoutTxt.textContent = ex.t >= 0.5 ? `Pose de ${shText(ex.shK)}${ex.t > 4 ? ' (accélérée)' : ''}…` : '';
    blackout.classList.add('on');
    await nextFrame();
    const t0 = performance.now();
    const pc = document.createElement('canvas'); pc.width = W * E.CAPTURE_SCALE; pc.height = H * E.CAPTURE_SCALE;
    const r = E.render(pc.getContext('2d'), t0 / 1000, { capture: true });
    const notes = analyse(r, t0 / 1000);
    const wait = Math.max(0, Math.min(Math.max(ex.t, 0.09), 4) * 1000 - (performance.now() - t0));
    setTimeout(() => {
      if (!shutterOk || ex.t >= 0.5) click(0.8, 1900); // l'échantillon contient déjà ouverture + fermeture
      blackout.classList.remove('on'); shutterBtn.classList.remove('press');
      shots = Math.max(0, shots - 1);
      const shot = {
        url: pc.toDataURL('image/jpeg', 0.92),
        caption: `Mode ${r.ex.mode} · ${r.ex.f} mm · f/${E.apLabel(r.ex.apK)} · ${shText(r.ex.shK)} · ISO ${E.isoLabel(r.ex.isoK)}${r.ex.nd ? ' · ' + r.ex.ndLabel : ''}`,
        file: `photo-${r.ex.f}mm-f${E.apLabel(r.ex.apK).replace(',', '.')}-${E.shLabel(r.ex.shK).replace('/', 'sur').replace('"', 's').replace(',', '.')}-iso${E.isoLabel(r.ex.isoK)}.jpg`,
        notes,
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
  function openModal(shot, develop) {
    currentShot = shot; updateShotNav();
    bigImg.src = shot.url;
    zoom.s = 1; zoom.x = 0; zoom.y = 0; bigImg.style.transform = ''; bigImg.classList.remove('pixel');
    zoomLbl.textContent = 'Ajusté'; bigPhoto.classList.remove('zoomed'); bigPrint.classList.remove('zoomed');
    $('bigCap').textContent = shot.caption;
    renderList($('bigNotes'), shot.notes);
    const dl = $('dlPhoto'); dl.href = shot.url; dl.download = shot.file;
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
    zoomLbl.textContent = zoom.s === 1 ? 'Ajusté' : Math.round(pct) + ' %';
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

  function addPrint(shot) {
    const prints = $('prints');
    const empty = prints.querySelector('.empty'); if (empty) empty.remove();
    const fig = document.createElement('figure');
    fig.className = 'polaroid print';
    fig.style.transform = `rotate(${(Math.random() * 7 - 3.5).toFixed(1)}deg)`;
    fig.innerHTML = `<div class="photo"><img alt="Tirage"></div><figcaption></figcaption><button type="button" class="del" title="Retirer ce tirage" aria-label="Retirer ce tirage">×</button>`;
    fig.querySelector('img').src = shot.url;
    fig.querySelector('figcaption').textContent = shot.caption;
    fig.addEventListener('click', () => openModal(shot, false));
    fig.querySelector('.del').addEventListener('click', e => {
      e.stopPropagation();
      const i = shotsList.indexOf(shot);
      if (i >= 0) shotsList.splice(i, 1);
      fig.classList.add('leaving');
      setTimeout(() => {
        fig.remove();
        if (!prints.querySelector('.print')) prints.innerHTML = '<p class="empty">Aucune photo pour l\'instant. Déclenchez !</p>';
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

  onChange();
  requestAnimationFrame(loop);
})(window.SIM);
