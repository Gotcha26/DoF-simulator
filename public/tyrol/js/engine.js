'use strict';
/* =====================================================================
   Moteur optique simplifié
   - Projection perspective (capteur 24 × 36 mm, focale variable)
   - Profondeur de champ : scène découpée en tranches de distance,
     chacune floutée selon son cercle de confusion
   - Flou de mouvement : sujets mobiles moyennés pendant la pose
   - Exposition, bruit ISO, balance des blancs : traitement pixel
   ===================================================================== */
(function (SIM) {
  const S = SIM.scene;
  const W = 960, H = 640, M = 90, CW = W + 2 * M, CH = H + 2 * M;
  const O = SIM.optics;     // formules partagées (js/optics.js)
  const SENSOR_W = 36;      // mm
  const COC = 0.03;         // mm, cercle de confusion admissible (plein format)
  const clamp = S.clamp;

  // --- Échelles normalisées (pas d'un tiers d'IL) --------------------
  const FOCALS = [14, 16, 18, 20, 24, 28, 35, 40, 50, 60, 70, 85, 100, 135, 150, 200, 250, 300, 400, 500, 600];
  // Ouverture : N = 2^(k/6), k de 3 (f/1,4) à 27 (f/22)
  const AP_LABELS = ['1,4', '1,6', '1,8', '2', '2,2', '2,5', '2,8', '3,2', '3,5', '4', '4,5', '5', '5,6', '6,3', '7,1', '8', '9', '10', '11', '13', '14', '16', '18', '20', '22'];
  const AP_MIN = 3, AP_MAX = 27;
  // Vitesse : t = 2^(-k/3), k de -15 (30 s) à 39 (1/8000 s)
  const SH_LABELS = ['30"', '25"', '20"', '15"', '13"', '10"', '8"', '6"', '5"', '4"', '3,2"', '2,5"', '2"', '1,6"', '1,3"', '1"', '0,8"', '0,6"', '0,5"', '0,4"', '0,3"',
    '1/4', '1/5', '1/6', '1/8', '1/10', '1/13', '1/15', '1/20', '1/25', '1/30', '1/40', '1/50', '1/60', '1/80', '1/100', '1/125', '1/160', '1/200', '1/250',
    '1/320', '1/400', '1/500', '1/640', '1/800', '1/1000', '1/1250', '1/1600', '1/2000', '1/2500', '1/3200', '1/4000', '1/5000', '1/6400', '1/8000'];
  const SH_MIN = -15, SH_MAX = 39;
  // ISO = 100 · 2^(k/3), k de 0 (100) à 27 (51 200)
  const ISO_LABELS = ['100', '125', '160', '200', '250', '320', '400', '500', '640', '800', '1000', '1250', '1600', '2000', '2500', '3200', '4000', '5000', '6400', '8000', '10000', '12800', '16000', '20000', '25600', '32000', '40000', '51200'];
  const ISO_MAX = 27;

  const WB_PRESETS = {
    auto: { label: 'Automatique', short: 'AWB' },
    jour: { label: 'Lumière du jour', K: 5200 },
    nuageux: { label: 'Nuageux', K: 6000 },
    ombre: { label: 'Ombre', K: 7000 },
    tungstene: { label: 'Tungstène', K: 3200 },
    fluo: { label: 'Fluorescent', K: 4000 },
    flash: { label: 'Flash', K: 5500 },
    kelvin: { label: 'Température (K)' },
  };
  const WB_ORDER = ['auto', 'jour', 'nuageux', 'ombre', 'tungstene', 'fluo', 'flash', 'kelvin'];
  // Filtres gris neutres : facteur d'atténuation et nombre d'IL retirés
  const ND_FILTERS = [
    { stops: 0, label: 'Aucun' },
    { stops: 1, label: 'ND2' },
    { stops: 2, label: 'ND4' },
    { stops: 3, label: 'ND8' },
    { stops: 4, label: 'ND16' },
    { stops: 6, label: 'ND64' },
    { stops: 10, label: 'ND1000' },
    { stops: 15, label: 'ND32000' },
  ];

  const apLabel = k => AP_LABELS[k - AP_MIN];
  const shLabel = k => SH_LABELS[k - SH_MIN];
  const isoLabel = k => ISO_LABELS[k];

  // --- État de l'appareil -------------------------------------------
  const state = {
    mode: 'A',
    focalIdx: FOCALS.indexOf(50),
    apK: 15, shK: 24, isoK: 0, isoAuto: false,
    // Bornes du matériel (crans), dans la plage absolue : boîtier ISO 100–12800 et 30" à 1/4000 s, objectif f/4,5–f/22
    isoMin: 0, isoMax: ISO_LABELS.indexOf('12800'),
    apMin: AP_MIN + AP_LABELS.indexOf('4,5'), apMax: AP_MAX,
    shMin: SH_MIN, shMax: SH_MIN + SH_LABELS.indexOf('1/4000'),
    comp: 0,                    // en tiers d'IL
    wb: 'auto', wbK: 5200,
    light: 'midi', hour: 13.25, cover: 0.15,   // heure légale, couverture nuageuse 0–1
    nd: 0,                      // indice dans ND_FILTERS
    aim: 'scene', yaw: -0.03, pitch: 0.03,
    focus: 'girl', manualDist: 5, focusPoint: null,
    support: 'hand',
  };

  // --- Exposition (tout est compté en tiers d'IL) -------------------
  // Équation : apK + shK = 3·(EV − ND) + isoK − 3·correction
  function solveExposure(st) {
    const L = SIM.light.compute(st);
    const nd = ND_FILTERS[st.nd].stops;
    const E3 = Math.round(3 * (L.ev - nd));           // le filtre ND retire de la lumière avant le capteur
    const f = FOCALS[st.focalIdx];
    const isoMin = st.isoMin, isoMax = st.isoMax, apMin = st.apMin, apMax = st.apMax, shMin = st.shMin, shMax = st.shMax;
    const shMinAuto = Math.min(Math.ceil(3 * Math.log2(Math.max(f, 60)) - 1e-9), shMax); // 1/focale, sans exiger plus que le boîtier ne sait faire
    let ap = clamp(st.apK, apMin, apMax), sh = clamp(st.shK, shMin, shMax), iso = st.isoAuto ? isoMin : clamp(st.isoK, isoMin, isoMax);
    const c3 = st.comp;
    const cAp = v => clamp(v, apMin, apMax), cSh = v => clamp(v, shMin, shMax), cIso = v => clamp(v, isoMin, isoMax);

    if (st.mode === 'M') {
      if (st.isoAuto) iso = cIso(ap + sh - E3 + c3);
    } else if (st.mode === 'A') {
      sh = E3 + iso - c3 - ap;
      if (st.isoAuto && sh < shMinAuto) { iso = cIso(iso + shMinAuto - sh); sh = E3 + iso - c3 - ap; }
      sh = cSh(sh);
    } else if (st.mode === 'S') {
      ap = E3 + iso - c3 - sh;
      if (st.isoAuto && ap < apMin) { iso = cIso(iso + apMin - ap); ap = E3 + iso - c3 - sh; }
      ap = cAp(ap);
    } else { // P : programme
      let total = E3 + iso - c3;
      ap = cAp(Math.min(24, Math.round(12 + (total - 30) * 0.4)));
      sh = total - ap;
      if (sh < shMinAuto) {
        const open = Math.min(shMinAuto - sh, ap - apMin);
        ap -= open; sh += open;
        if (st.isoAuto && sh < shMinAuto) { iso = cIso(iso + shMinAuto - sh); total = E3 + iso - c3; sh = total - ap; }
      }
      if (sh > shMax) { ap = cAp(ap + sh - shMax); sh = total - ap; }
      sh = cSh(sh); ap = cAp(ap);
    }
    const delta = E3 + iso - ap - sh;                  // > 0 : surexposition
    const target = (st.mode === 'M' && !st.isoAuto) ? null : c3;
    return {
      mode: st.mode, apK: ap, shK: sh, isoK: iso, f,
      N: Math.pow(2, ap / 6), t: Math.pow(2, -sh / 3), iso: 100 * Math.pow(2, iso / 3),
      delta, target, outOfRange: target !== null && delta !== target, ev: L.ev, nd, ndLabel: ND_FILTERS[st.nd].label,
      autoAp: st.mode === 'S' || st.mode === 'P', autoSh: st.mode === 'A' || st.mode === 'P', autoIso: st.isoAuto,
    };
  }

  // --- Balance des blancs -------------------------------------------
  function kelvinRGB(T) {
    const t = T / 100;
    let r, g, b;
    if (t <= 66) {
      r = 255; g = 99.4708025861 * Math.log(t) - 161.1195681661;
      b = t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
    } else {
      r = 329.698727446 * Math.pow(t - 60, -0.1332047592);
      g = 288.1221695283 * Math.pow(t - 60, -0.0755148492); b = 255;
    }
    return [r, g, b].map(v => Math.pow(clamp(v, 1, 255) / 255, 2.2));
  }
  function wbInfo(st) {
    const Ts = SIM.light.compute(st).K;
    let Tw;
    if (st.wb === 'auto') Tw = Ts * 0.85 + 5500 * 0.15;   // l'automatisme garde un peu d'ambiance
    else if (st.wb === 'kelvin') Tw = st.wbK;
    else Tw = WB_PRESETS[st.wb].K;
    const a = kelvinRGB(Ts), b = kelvinRGB(Tw);
    let g = [a[0] / b[0], a[1] / b[1], a[2] / b[2]];
    const n = 0.2126 * g[0] + 0.7152 * g[1] + 0.0722 * g[2];
    g = g.map(v => v / n);
    return { Ts, Tw, gains: g, cast: Math.log2(g[2] / g[0]) };
  }

  // --- Caméra --------------------------------------------------------
  function makeCam(st) {
    const f = FOCALS[st.focalIdx];
    const F = f * W / SENSOR_W;
    const cY = Math.cos(st.yaw), sY = Math.sin(st.yaw), cP = Math.cos(st.pitch), sP = Math.sin(st.pitch);
    const camH = S.CAM_H;
    return {
      f, F, yaw: st.yaw, pitch: st.pitch,
      hh: Math.atan(18 / f), vh: Math.atan(12 / f),
      proj(x, y, z) {
        const dy = y - camH;
        const x1 = x * cY - z * sY, z1 = x * sY + z * cY;
        const y2 = dy * cP - z1 * sP, z2 = dy * sP + z1 * cP;
        if (z2 < 0.05) return null;
        const k = F / z2;
        return { u: W / 2 + x1 * k, v: H / 2 - y2 * k, s: k, d: z2 };
      },
      ray(u, v) {
        const x = (u - W / 2) / F, y = -(v - H / 2) / F;
        const y1 = y * cP + sP, z1 = -y * sP + cP;
        const dx = x * cY + z1 * sY, dz = -x * sY + z1 * cY;
        const n = Math.hypot(dx, y1, dz);
        return { x: dx / n, y: y1 / n, z: dz / n };
      },
    };
  }

  // --- Profondeur de champ (formules dans js/optics.js) --------------
  function dof(sM, f, N) { return O.dof(sM, f, N, COC); }
  // Diamètre du cercle de flou, en pixels de l'image (960 px = 36 mm)
  function blurPx(dM, sM, f, N) { return O.blurMm(dM, sM, f, N) * W / SENSOR_W; }

  // --- Découpage en tranches de distance ----------------------------
  const BOUNDS = [0.3, 1.2, 2.0, 3.0, 4.0, 4.6, 5.5, 8, 13, 22, 40, 78, 112, 260, 3000, 1e9];
  const NS = BOUNDS.length - 1;
  // Tranche i = [BOUNDS[i], BOUNDS[i+1]) : fillette dans [4,6 ; 5,5[, tracteur dans [78 ; 112[
  // renard dans [13 ; 22[ (z = 20 m) : sa tranche n'est redessinée à chaque image que pendant la séquence
  const GIRL_SLICE = 5, TRACTOR_SLICE = 11, FOX_SLICE = 8;
  const GROUPS = { bg: [14, 13, 12], midFar: [10, 9], midFox: [8], midNear: [7, 6], fg: [4, 3, 2, 1, 0] };
  function sliceOf(z) {
    if (z < BOUNDS[1]) return 0;
    for (let i = 1; i < NS; i++) if (z < BOUNDS[i + 1]) return i;
    return NS - 1;
  }
  const sliceDist = i => (i === NS - 1 ? 1e6 : Math.sqrt(BOUNDS[i] * BOUNDS[i + 1]));

  const buckets = Array.from({ length: NS }, () => []);
  for (const it of S.buildItems()) buckets[sliceOf(it.z)].push(it);
  for (const b of buckets) b.sort((a, c) => c.z - a.z);

  // --- Canvas de travail --------------------------------------------
  function mk(w, h, read) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    return { canvas: c, ctx: c.getContext('2d', read ? { willReadFrequently: true } : undefined) };
  }
  // Un jeu de tampons par résolution : ×1 pour la visée, ×2 pour la prise de vue
  // (les coordonnées de dessin restent « logiques » en 960 × 640, le contexte est mis à l'échelle).
  const CAPTURE_SCALE = 2;
  const bufSets = {};
  function buffers(k) {
    if (bufSets[k]) return bufSets[k];
    const cw = CW * k, ch = CH * k;
    return (bufSets[k] = {
      k, cw, ch, groupKey: '', acc: null,
      tmp: mk(cw, ch), tmpRead: mk(cw, ch, true), accC: mk(cw, ch), comp: mk(cw, ch), small: mk(cw, ch),
      out: mk(W * k, H * k, true),
      groups: { bg: mk(cw, ch), midFar: mk(cw, ch), midFox: mk(cw, ch), midNear: mk(cw, ch), fg: mk(cw, ch) },
    });
  }

  const FILTER_OK = (() => { const c = document.createElement('canvas').getContext('2d'); if (typeof c.filter !== 'string') return false; c.filter = 'blur(2px)'; return c.filter === 'blur(2px)'; })();
  // sigma exprimé en pixels logiques
  function blurDraw(B, dst, src, sigma) {
    const s = sigma * B.k;
    if (s < 0.35) { dst.drawImage(src, 0, 0); return; }
    if (FILTER_OK) { dst.filter = `blur(${s.toFixed(2)}px)`; dst.drawImage(src, 0, 0); dst.filter = 'none'; return; }
    // Repli (navigateurs sans ctx.filter) : réduction puis agrandissement lissé
    const r = Math.max(1, s / 1.5), w = Math.max(1, Math.round(B.cw / r)), h = Math.max(1, Math.round(B.ch / r));
    B.small.ctx.clearRect(0, 0, B.cw, B.ch); B.small.ctx.imageSmoothingQuality = 'high';
    B.small.ctx.drawImage(src, 0, 0, w, h);
    dst.imageSmoothingQuality = 'high';
    dst.drawImage(B.small.canvas, 0, 0, w, h, 0, 0, B.cw, B.ch);
  }

  // --- Dessin des éléments ------------------------------------------
  const TAU = S.TAU;
  let LT = null;                    // lumière courante (voir light.js), fixée au début de render()
  function skyColor(el) { return S.css(S.mix(LT.hor, LT.zen, Math.pow(clamp(el / 0.9, 0, 1), 0.55))); }
  function azRange(cam) {
    const m = cam.hh * 0.3 + 0.02;
    return [clamp(cam.yaw - cam.hh - m, -1.45, 1.45), clamp(cam.yaw + cam.hh + m, -1.45, 1.45)];
  }
  const boxes = { girl: null, tractor: null };
  // Direction du soleil → position à l'écran (même hors du cadre)
  function sunScreen(cam) { const v = LT.vec, D = 1e6; return cam.proj(v.x * D, v.y * D + S.CAM_H, v.z * D); }
  // Sujet à contre-jour : plus sombre ; éclairé de face : un peu plus clair
  function subjectFilter() {
    if (!FILTER_OK) return 'none';
    const front = -LT.vec.z;
    const f = 1 + LT.direct * (0.1 * Math.max(0, front) - 0.32 * Math.max(0, -front));
    return Math.abs(f - 1) < 0.02 ? 'none' : `brightness(${f.toFixed(3)})`;
  }

  // --- Ombres portées ------------------------------------------------
  // Une ombre est un polygone au sol (x, z). Pour un point à la hauteur y au-dessus du sol,
  // l'ombre tombe à y · Lf mètres, à l'opposé du soleil (Lf = 1 / tan(hauteur du soleil)).
  const GIRL_PROFILE = [[0, 0.24], [0.35, 0.13], [0.36, 0.42], [0.6, 0.24], [0.78, 0.3], [0.85, 0.07], [0.88, 0.2], [1.0, 0.21], [1.08, 0.12], [1.12, 0.02]];
  const FIR_PROFILE = [[0, 0.05], [0.1, 0.05], [0.1, 0.48], [1, 0.01]];
  const casters = [];
  for (const b of buckets) for (const it of b) if (it.type === 'fir' || it.type === 'chalet') casters.push(it);
  const CLOUD_SH = (() => { const R = S.rng(77); return Array.from({ length: 12 }, () => ({ x: -110 + R() * 220, z: 18 + R() * 150, rx: 10 + R() * 22, rz: 7 + R() * 14, rank: R() })); })();

  function shadowBasis() { const dx = -LT.vec.x, dz = -LT.vec.z, n = Math.hypot(dx, dz) || 1; return { ux: dx / n, uz: dz / n, Lf: LT.Lf }; }
  // Objet à peu près de révolution (fillette, sapin) : largeur w(y) perpendiculaire à l'ombre
  function profileShadow(B, x0, z0, prof) {
    const px = -B.uz, pz = B.ux, L = [], R = [];
    for (const [y, w] of prof) {
      const cx = x0 + B.ux * y * B.Lf, cz = z0 + B.uz * y * B.Lf;
      L.push([cx + px * w / 2, cz + pz * w / 2]); R.push([cx - px * w / 2, cz - pz * w / 2]);
    }
    return L.concat(R.reverse());
  }
  const flatShadow = (B, pts3) => pts3.map(([x, y, z]) => [x + B.ux * y * B.Lf, z + B.uz * y * B.Lf]);
  function hull(P) {
    P = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], up = [];
    for (const p of P) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
    for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
    return lo.slice(0, -1).concat(up.slice(0, -1));
  }
  // Boîte (tracteur, chalet) : enveloppe de l'emprise au sol et de l'emprise décalée du toit
  function boxShadow(B, cx, cz, ax, az, hl, hw, h) {
    const base = [[hl, hw], [hl, -hw], [-hl, -hw], [-hl, hw]].map(([a, b]) => [cx + ax * a - az * b, cz + az * a + ax * b]);
    return hull(base.concat(base.map(([x, z]) => [x + B.ux * h * B.Lf, z + B.uz * h * B.Lf])));
  }
  function mkShadow(pts, alpha) {
    let zmin = Infinity, zmax = -Infinity;
    for (const p of pts) { if (p[1] < zmin) zmin = p[1]; if (p[1] > zmax) zmax = p[1]; }
    return { pts, zmin, zmax, fill: `rgba(16,30,48,${alpha.toFixed(3)})` };
  }

  let shadowKey = '', staticShadows = [];
  function buildStaticShadows() {
    const key = LT.hour + '|' + LT.cover;
    if (key === shadowKey) return staticShadows;
    shadowKey = key; staticShadows = [];
    const a = LT.shadowAlpha;
    if (a > 0.01) {
      const B = shadowBasis(), G = S.GIRL;
      staticShadows.push(mkShadow(profileShadow(B, G.x, G.z, GIRL_PROFILE), a));
      staticShadows.push(mkShadow(profileShadow(B, G.x + 0.245, G.z, [[0.86, 0.02], [1.2, 0.02]]), a));
      for (let k = 0; k < 4; k++) {
        const ang = k * Math.PI / 2;
        const blade = [[0, 0], [0, 0.09], [0.067, 0.067]].map(([bx, by]) => [G.x + 0.247 + bx * Math.cos(ang) - by * Math.sin(ang), 1.2 + bx * Math.sin(ang) + by * Math.cos(ang), G.z]);
        staticShadows.push(mkShadow(flatShadow(B, blade), a));
      }
      for (const it of casters) {
        if (it.type === 'fir') staticShadows.push(mkShadow(profileShadow(B, it.x, it.z, FIR_PROFILE.map(([y, w]) => [y * it.h, w * it.h])), a));
        else staticShadows.push(mkShadow(boxShadow(B, it.x, it.z, 1, 0, 5, 4, 7.5), a));
      }
    }
    const ca = LT.cloudShadowAlpha;
    if (ca > 0.01) {
      for (const cs of CLOUD_SH) {
        if (cs.rank >= LT.cover) continue;
        const pts = [];
        for (let k = 0; k < 16; k++) { const t = k * TAU / 16; pts.push([cs.x + Math.cos(t) * cs.rx, cs.z + Math.sin(t) * cs.rz]); }
        staticShadows.push(mkShadow(pts, ca));
      }
    }
    return staticShadows;
  }
  function tractorShadow(t) {
    if (LT.shadowAlpha <= 0.01) return null;
    const st = S.tractorState(t);
    return mkShadow(boxShadow(shadowBasis(), st.x, st.z, st.ux, st.uz, 1.8, 0.9, 2.4), LT.shadowAlpha);
  }
  // Projection d'une ombre : Path2D calculé une fois par caméra, null si hors du cadre.
  // Le pas de découpage (pour suivre le relief) grandit avec la distance.
  function shadowPath(cam, sp) {
    if (sp._cam === cam) return sp._path;
    sp._cam = cam; sp._path = null;
    const path = new Path2D(), P = sp.pts, n = P.length;
    let cnt = 0, u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (let i = 0; i < n; i++) {
      const [x0, z0] = P[i], [x1, z1] = P[(i + 1) % n];
      const step = Math.max(1.5, 0.04 * Math.max(1, Math.min(z0, z1)));
      const seg = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / step));
      for (let k = 0; k < seg; k++) {
        const x = x0 + (x1 - x0) * k / seg, z = z0 + (z1 - z0) * k / seg;
        const p = cam.proj(x, S.groundH(x, z) + 0.005, z);
        if (!p) continue;
        cnt++ ? path.lineTo(p.u, p.v) : path.moveTo(p.u, p.v);
        if (p.u < u0) u0 = p.u; if (p.u > u1) u1 = p.u; if (p.v < v0) v0 = p.v; if (p.v > v1) v1 = p.v;
      }
    }
    if (cnt < 3 || u1 < -M || u0 > W + M || v1 < -M || v0 > H + M) return null;
    path.closePath();
    sp._path = path;
    return path;
  }
  let activeShadows = [];

  function drawItem(c, cam, it, t) {
    switch (it.type) {
      case 'sky': {
        const g = c.createLinearGradient(0, -M, 0, H + M);
        for (let k = 0; k <= 6; k++) {
          const v = -M + (H + 2 * M) * k / 6;
          g.addColorStop(k / 6, skyColor(cam.pitch + Math.atan((H / 2 - v) / cam.F)));
        }
        c.fillStyle = g; c.fillRect(-M, -M, CW, CH);
        // Halo et disque solaire
        const sp = sunScreen(cam);
        const R = Math.min(4000, cam.F * 0.9);
        // Le halo n'est dessiné que s'il peut atteindre l'image (un centre très lointain crée des artefacts)
        if (sp && LT.el > -10 && Math.hypot(sp.u - W / 2, sp.v - H / 2) < R + Math.hypot(W, H) / 2 + M) {
          const a = (0.25 + 0.55 * LT.golden) * (1 - LT.ov * 0.6) * S.smooth(-9, -1, LT.el);
          const g2 = c.createRadialGradient(sp.u, sp.v, 0, sp.u, sp.v, R);
          g2.addColorStop(0, S.css(LT.glow, a)); g2.addColorStop(0.25, S.css(LT.glow, a * 0.45)); g2.addColorStop(1, S.css(LT.glow, 0));
          c.fillStyle = g2; c.fillRect(-M, -M, CW, CH);
          if (LT.el > -0.6 && LT.ov < 0.9) {
            c.fillStyle = S.css(S.mix(S.hex('#fff8e6'), LT.glow, LT.golden * 0.5), 1 - LT.ov);
            c.beginPath(); c.arc(sp.u, sp.v, Math.max(1.6, 0.0046 * cam.F), 0, TAU); c.fill();
          }
        }
        break;
      }
      case 'cloud': {
        if (it.rank >= LT.cover) break;
        const ce = Math.cos(it.el), D = 1e5;
        const p = cam.proj(Math.sin(it.az) * ce * D, Math.sin(it.el) * D + S.CAM_H, Math.cos(it.az) * ce * D);
        if (!p) break;
        const r = it.w * cam.F;
        if (p.u + r < -M || p.u - r > W + M || p.v + r < -M || p.v - r > H + M) break;
        c.save(); c.translate(p.u, p.v); S.drawCloud(c, r, it.seed, LT.cloudTop, LT.cloudBase); c.restore();
        break;
      }
      case 'ridge': {
        const [a0, a1] = azRange(cam), n = 160;
        const pts = [];
        let vmin = Infinity;
        for (let i = 0; i <= n; i++) {
          const a = a0 + (a1 - a0) * i / n, x = it.z * Math.tan(a), h = S.ridgeH(it, x);
          const p = cam.proj(x, h, it.z);
          if (!p) continue;
          pts.push([p.u, p.v, x, h]);
          if (p.v < vmin) vmin = p.v;
        }
        if (pts.length < 2) break;
        const pb = cam.proj(it.z * Math.tan(cam.yaw), it.base * 0.3, it.z);
        const g = c.createLinearGradient(0, vmin, 0, pb ? Math.max(pb.v, vmin + 1) : vmin + 200);
        g.addColorStop(0, S.haze(it.top, it.z)); g.addColorStop(1, S.haze(it.bottom, it.z));
        const bottom = H + M + 600;
        const outline = () => { c.beginPath(); c.moveTo(pts[0][0], bottom); for (const p of pts) c.lineTo(p[0], p[1]); c.lineTo(pts[pts.length - 1][0], bottom); c.closePath(); };
        outline(); c.fillStyle = g; c.fill();
        if (it.snow) {
          c.beginPath();
          for (const p of pts) c.lineTo(p[0], p[1]);
          for (let i = pts.length - 1; i >= 0; i--) {
            const [, , x, h] = pts[i];
            const q = cam.proj(x, Math.min(h, S.snowH(it, x)), it.z);
            if (q) c.lineTo(q.u, q.v);
          }
          c.closePath();
          c.fillStyle = S.haze(LT.snow, it.z * 0.7); c.fill();   // rougeoiement des sommets au couchant
        }
        // Faces tournées à l'opposé du soleil (pente lissée sur ~2,5 % de la distance)
        if (LT.direct > 0.03 && Math.abs(LT.vec.x) > 0.05) {
          // Chaque face à l'ombre est un biseau (fin côté sommet, large côté vallée) qui s'estompe vers le bas :
          // pas d'arêtes verticales franches.
          const span = it.z * 0.025, depth = it.amp * 0.8;
          const alpha = 0.32 * LT.direct * Math.min(1, Math.abs(LT.vec.x) * 1.6);
          let run = null;
          const flush = () => {
            if (run && run.length > 2) {
              const first = run[0], last = run[run.length - 1];
              const peakFirst = first[3] > last[3];               // le biseau part du sommet
              const top = peakFirst ? first : last, low = peakFirst ? last : first;
              const xLow = low[2] + (top[2] - low[2]) * 0.4;      // bord inférieur incliné, pas vertical
              const qTop = cam.proj(top[2], top[3] - depth * 0.08, it.z), qLow = cam.proj(xLow, low[3] - depth, it.z);
              if (qTop && qLow) {
                const vTop = Math.min(first[1], last[1]), vBot = qLow.v;
                const g = c.createLinearGradient(0, vTop, 0, Math.max(vTop + 1, vBot));
                g.addColorStop(0, S.css([20, 30, 55], alpha)); g.addColorStop(1, S.css([20, 30, 55], 0));
                c.beginPath(); c.moveTo(run[0][0], run[0][1]);
                for (let i = 1; i < run.length; i++) c.lineTo(run[i][0], run[i][1]);
                if (peakFirst) { c.lineTo(qLow.u, qLow.v); c.lineTo(qTop.u, qTop.v); } else { c.lineTo(qTop.u, qTop.v); c.lineTo(qLow.u, qLow.v); }
                c.closePath(); c.fillStyle = g; c.fill();
              }
            }
            run = null;
          };
          for (const p of pts) {
            const slope = S.ridgeH(it, p[2] + span) - S.ridgeH(it, p[2] - span);
            if (slope * LT.vec.x > 0) (run = run || []).push(p); else flush();
          }
          flush();
        }
        // Ombres des nuages sur les versants
        if (LT.cloudShadowAlpha > 0.01 && it.snow) {
          c.save(); outline(); c.clip();
          const R = S.rng((it.seed * 1000) | 0), nC = Math.round(LT.cover * 14);
          c.fillStyle = S.css([20, 30, 50], LT.cloudShadowAlpha * 0.8);
          for (let k = 0; k < 14; k++) {
            const xa = (R() * 2 - 1) * 1.3, fr = R(), rw = 0.04 + R() * 0.06;
            if (k >= nC) continue;
            const x = it.z * Math.tan(xa), p = cam.proj(x, it.base + it.amp * (0.1 + fr * 0.7), it.z);
            if (!p) continue;
            const rx = rw * it.z * p.s;
            c.beginPath(); c.ellipse(p.u, p.v, rx, rx * 0.35, 0, 0, TAU); c.fill();
          }
          c.restore();
        }
        break;
      }
      case 'strip': {
        const [a0, a1] = azRange(cam), n = 36;
        let first = true, uL = 0, uR = 0;
        c.beginPath();
        for (let i = 0; i <= n; i++) {
          const a = a0 + (a1 - a0) * i / n, x = it.z * Math.tan(a);
          const p = cam.proj(x, S.groundH(x, it.z), it.z);
          if (!p) continue;
          if (first) { c.moveTo(p.u, p.v); uL = p.u; first = false; } else c.lineTo(p.u, p.v);
          uR = p.u;
        }
        if (first) break;
        c.lineTo(uR, H + M + 600); c.lineTo(uL, H + M + 600); c.closePath();
        c.fillStyle = it.col; c.fill();
        // Ombres qui tombent sur cette bande de pré (les bandes plus proches repeindront le reste)
        if (activeShadows.length) {
          const zN = it.z / 1.055;
          let clipped = false;
          for (const sp of activeShadows) {
            if (sp.zmax < zN || sp.zmin > it.z) continue;
            const path = shadowPath(cam, sp);
            if (!path) continue;
            if (!clipped) { c.save(); c.clip(); clipped = true; }
            c.fillStyle = sp.fill; c.fill(path);
          }
          if (clipped) c.restore();
        }
        break;
      }
      case 'grass': {
        const p = cam.proj(it.x, it.y, it.z);
        if (!p) break;
        const hp = it.h * p.s;
        if (hp < 2 || p.u < -M || p.u > W + M || p.v - hp > H + M || p.v < -M) break;
        c.strokeStyle = it.col; c.lineWidth = Math.max(0.7, 0.005 * p.s);
        c.beginPath();
        c.moveTo(p.u, p.v); c.quadraticCurveTo(p.u + it.lean * hp * 0.2, p.v - hp * 0.6, p.u + it.lean * hp, p.v - hp);
        c.moveTo(p.u + 0.01 * p.s, p.v); c.quadraticCurveTo(p.u - it.lean * hp * 0.1, p.v - hp * 0.5, p.u - it.lean * hp * 0.6 + 0.01 * p.s, p.v - hp * 0.8);
        c.stroke();
        break;
      }
      case 'flower': {
        const p = cam.proj(it.x, it.y + it.stem, it.z);
        if (!p || p.u < -M || p.u > W + M || p.v < -M || p.v > H + M + 40) break;
        const r = it.size * p.s;
        if (r < 0.8) {
          c.globalAlpha = 0.35 + r * 0.6; c.fillStyle = it.col;
          c.fillRect(p.u - 0.7, p.v - 0.7, 1.4, 1.4); c.globalAlpha = 1;
          break;
        }
        const stem = it.stem * p.s;
        if (stem > 2) {
          c.strokeStyle = '#3d7526'; c.lineWidth = Math.max(0.6, 0.004 * p.s);
          c.beginPath(); c.moveTo(p.u, p.v); c.lineTo(p.u + stem * 0.06, p.v + stem); c.stroke();
        }
        if (it.daisy && r > 3) {
          c.fillStyle = '#ffffff';
          for (let k = 0; k < 9; k++) {
            const a = k * TAU / 9;
            c.beginPath(); c.ellipse(p.u + Math.cos(a) * r * 0.55, p.v + Math.sin(a) * r * 0.4, r * 0.48, r * 0.17, a, 0, TAU); c.fill();
          }
          c.fillStyle = '#f5c518'; c.beginPath(); c.arc(p.u, p.v, r * 0.32, 0, TAU); c.fill();
        } else {
          c.fillStyle = it.col; c.beginPath(); c.arc(p.u, p.v, r, 0, TAU); c.fill();
          if (r > 2) { c.fillStyle = it.daisy ? '#f5c518' : 'rgba(60,30,10,0.35)'; c.beginPath(); c.arc(p.u, p.v, r * 0.35, 0, TAU); c.fill(); }
        }
        break;
      }
      case 'fir': {
        const p = cam.proj(it.x, it.y, it.z);
        if (!p) break;
        const hp = it.h * p.s;
        if (p.u + hp * 0.3 < -M || p.u - hp * 0.3 > W + M || p.v - hp > H + M || p.v < -M) break;
        // Côté éclairé : d'autant plus marqué que la lumière est directe et rasante
        const lit = S.mix(it.rgb, it.lit, LT.direct * Math.min(1, Math.abs(LT.vec.x) * 1.5 + 0.25));
        c.save(); c.translate(p.u, p.v); c.scale(p.s, p.s);
        S.drawFir(c, it.h, S.haze(it.rgb, it.z), S.haze(lit, it.z), LT.vec.x >= 0 ? 1 : -1);
        c.restore();
        break;
      }
      case 'chalet': {
        const p = cam.proj(it.x, it.y, it.z);
        if (!p) break;
        const w = 7 * p.s;
        if (p.u + w < -M || p.u - w > W + M || p.v - 9 * p.s > H + M || p.v < -M) break;
        drawSubject(c, p, [-7.2, -9.2, 7.2, 0.1], g => S.drawChalet(g));
        break;
      }
    }
  }

  // Dessine un sujet (coordonnées en mètres autour de son ancrage au sol). Si un filtre de luminosité
  // s'applique (contre-jour), le sujet passe par une vignette : un seul drawImage filtré au lieu
  // d'un filtre par forme, beaucoup plus rapide.
  const sprite = mk(16, 16);
  function drawSubject(c, p, box, drawFn) {
    const f = subjectFilter();
    if (f === 'none') { c.save(); c.translate(p.u, p.v); c.scale(p.s, p.s); drawFn(c); c.restore(); return; }
    const T = c.getTransform(), sc = p.s * T.a;
    const [x0, y0, x1, y1] = box;
    const w = Math.ceil((x1 - x0) * sc) + 4, h = Math.ceil((y1 - y0) * sc) + 4;
    if (w > 4096 || h > 4096) { c.save(); c.translate(p.u, p.v); c.scale(p.s, p.s); drawFn(c); c.restore(); return; }
    if (sprite.canvas.width < w || sprite.canvas.height < h) { sprite.canvas.width = Math.max(w, sprite.canvas.width); sprite.canvas.height = Math.max(h, sprite.canvas.height); }
    const sx = sprite.ctx, ox = -x0 * sc + 2, oy = -y0 * sc + 2;
    sx.setTransform(1, 0, 0, 1, 0, 0); sx.clearRect(0, 0, w, h);
    sx.setTransform(sc, 0, 0, sc, ox, oy); drawFn(sx);
    const du = T.a * p.u + T.e, dv = T.d * p.v + T.f;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.filter = f;
    c.drawImage(sprite.canvas, 0, 0, w, h, du - ox, dv - oy, w, h);
    c.restore();
  }

  function drawGirlAt(c, cam, t) {
    const G = S.GIRL, p = cam.proj(G.x, S.groundH(G.x, G.z), G.z);
    if (!p) { boxes.girl = null; return; }
    boxes.girl = { u0: p.u - 0.3 * p.s, u1: p.u + 0.38 * p.s, v0: p.v - 1.32 * p.s, v1: p.v };
    drawSubject(c, p, [-0.4, -1.35, 0.5, 0.06], g => S.drawGirl(g, t));
  }
  function drawFoxAt(c, cam, f) {
    const p = cam.proj(f.x, S.groundH(f.x, f.z), f.z);
    if (p) drawSubject(c, p, [-1.0, -0.95, 1.0, 0.08], g => S.drawFox(g, f));
  }
  function drawTractorAt(c, cam, t) {
    const st = S.tractorState(t), p = cam.proj(st.x, st.y, st.z);
    if (!p) { boxes.tractor = null; return; }
    boxes.tractor = { u0: p.u - 2 * p.s, u1: p.u + 2 * p.s, v0: p.v - 2.8 * p.s, v1: p.v };
    drawSubject(c, p, [-2.6, -4.6, 2.6, 0.2], g => S.drawTractor(g, st, t));
  }

  function renderSlice(c, cam, idx, t) {
    const k = c.canvas.width / CW;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, c.canvas.width, c.canvas.height);
    c.setTransform(k, 0, 0, k, M * k, M * k);
    activeShadows = buildStaticShadows();
    const dyn = [];
    if (idx === GIRL_SLICE) dyn.push({ z: S.GIRL.z, draw: () => drawGirlAt(c, cam, t) });
    if (idx === FOX_SLICE) { const fox = S.foxState(t); if (fox) dyn.push({ z: fox.z, draw: () => drawFoxAt(c, cam, fox) }); }
    if (idx === TRACTOR_SLICE) {
      dyn.push({ z: S.tractorState(t).z, draw: () => drawTractorAt(c, cam, t) });
      const ts = tractorShadow(t);
      if (ts) activeShadows = activeShadows.concat([ts]);
    }
    let di = 0;
    for (const it of buckets[idx]) {
      while (di < dyn.length && dyn[di].z > it.z) dyn[di++].draw();
      drawItem(c, cam, it, t);
    }
    while (di < dyn.length) dyn[di++].draw();
    c.setTransform(1, 0, 0, 1, 0, 0);
  }

  // --- Mise au point ------------------------------------------------
  function girlFace() { const G = S.GIRL; return { x: G.x, y: S.groundH(G.x, G.z) + G.face, z: G.z }; }
  function tractorPoint(t) { const s = S.tractorState(t); return { x: s.x, y: s.y + 1.3, z: s.z }; }
  const dist3 = p => Math.hypot(p.x, p.y - S.CAM_H, p.z);

  function focusDistance(st, t) {
    switch (st.focus) {
      case 'girl': return dist3(girlFace());
      case 'tractor': return dist3(tractorPoint(t));
      case 'inf': return 1e6;
      case 'point': return st.focusPoint ? dist3(st.focusPoint) : 5;
      default: return st.manualDist;
    }
  }
  function focusMarker(st, cam, t) {
    let P = null;
    if (st.focus === 'girl') P = girlFace();
    else if (st.focus === 'tractor') P = tractorPoint(t);
    else if (st.focus === 'point') P = st.focusPoint;
    if (!P) return null;
    const p = cam.proj(P.x, P.y, P.z);
    return p ? { u: p.u, v: p.v } : null;
  }

  // Toucher l'écran : quel est l'objet sous le doigt ?
  function pick(st, u, v) {
    const inBox = b => b && u >= b.u0 && u <= b.u1 && v >= b.v0 && v <= b.v1;
    if (inBox(boxes.girl)) return { kind: 'girl' };
    if (inBox(boxes.tractor)) return { kind: 'tractor' };
    const cam = makeCam(st), r = cam.ray(u, v);
    for (let d = 0.3; d < 420; d *= 1.012) {
      const x = r.x * d, y = S.CAM_H + r.y * d, z = r.z * d;
      if (z > S.CREST_Z + 40) break;
      if (z > 0 && y <= S.groundH(x, z)) return { kind: 'point', point: { x, y, z } };
    }
    return { kind: 'inf' };
  }

  // --- Cache des tranches immobiles ---------------------------------
  const qS = s => (s > 1e5 ? 'inf' : Math.round(Math.log(s) * 50));
  function sigmaFor(idx, s, f, N) { return Math.min(42, blurPx(sliceDist(idx), s, f, N) * 0.4); }
  function ensureGroups(B, st, cam, ex, s) {
    const key = [st.focalIdx, st.yaw.toFixed(4), st.pitch.toFixed(4), qS(s), ex.apK, LT.hour, LT.cover].join('|');
    if (key === B.groupKey) return;
    B.groupKey = key;
    const sQ = s > 1e5 ? 1e6 : Math.exp(qS(s) / 50);
    for (const name of Object.keys(GROUPS)) {
      const g = B.groups[name];
      g.ctx.clearRect(0, 0, B.cw, B.ch);
      for (const idx of GROUPS[name]) {
        renderSlice(B.tmp.ctx, cam, idx, 0);
        blurDraw(B, g.ctx, B.tmp.canvas, sigmaFor(idx, sQ, cam.f, ex.N));
      }
    }
  }

  // Moyenne des positions d'un sujet mobile pendant la pose
  function accumulate(B, cam, idx, t0, T, K) {
    if (!B.acc) B.acc = new Float32Array(B.cw * B.ch * 4);
    const acc = B.acc;
    acc.fill(0);
    for (let k = 0; k < K; k++) {
      const tk = t0 + (K === 1 ? 0 : T * k / (K - 1));
      renderSlice(B.tmpRead.ctx, cam, idx, tk);
      const d = B.tmpRead.ctx.getImageData(0, 0, B.cw, B.ch).data;
      for (let i = 0; i < d.length; i += 4) {
        const a = d[i + 3];
        if (!a) continue;
        const af = a / 255;
        acc[i] += d[i] * af; acc[i + 1] += d[i + 1] * af; acc[i + 2] += d[i + 2] * af; acc[i + 3] += af;
      }
    }
    const img = B.accC.ctx.createImageData(B.cw, B.ch), o = img.data;
    for (let i = 0; i < o.length; i += 4) {
      const A = acc[i + 3];
      if (A <= 0) continue;
      o[i] = acc[i] / A; o[i + 1] = acc[i + 1] / A; o[i + 2] = acc[i + 2] / A; o[i + 3] = A / K * 255;
    }
    B.accC.ctx.putImageData(img, 0, 0);
    return B.accC.canvas;
  }

  // --- Développement : photons, bruit, exposition, balance des blancs ---
  /* Modèle physique simplifié :
     - un blanc de la scène, correctement exposé à 100 ISO, apporte FULL photons au photosite ;
     - la lumière réellement captée vaut X = 2^((IL scène − ND − ouverture − vitesse) / 3) fois cela :
       elle ne dépend PAS de l'ISO ;
     - le bruit de photons (√n) et le bruit de lecture (READ électrons) sont ensuite amplifiés
       avec le signal par le gain ISO.
     Conséquence : à ISO égal, une image sous-exposée a reçu moins de photons. Son rapport
     signal/bruit est plus faible, et le gamma étire ses tons sombres : le bruit s'y voit davantage.
     Monter l'ISO à lumière égale n'ajoute pas de bruit : il rend visible celui d'un signal trop faible. */
  const FULL = 20000, READ = 3, READ2 = READ * READ;
  function photonInfo(ex) {
    const X = Math.pow(2, (ex.delta - ex.isoK) / 3);   // lumière captée, relative à « 100 ISO bien exposé »
    const gain = Math.pow(2, ex.isoK / 3);
    const n = 0.18 * X * FULL;                         // photons d'un gris moyen
    return { X, gain, snrMid: n / Math.sqrt(n + READ2), snrShadow: 0.02 * X * FULL / Math.sqrt(0.02 * X * FULL + READ2) };
  }

  const NZ_BITS = 20, NZ_MASK = (1 << NZ_BITS) - 1, NZ = new Float32Array(1 << NZ_BITS);
  for (let i = 0; i < NZ.length; i += 2) {
    const u = Math.random() || 1e-9, v = Math.random(), r = Math.sqrt(-2 * Math.log(u));
    NZ[i] = r * Math.cos(TAU * v); NZ[i + 1] = r * Math.sin(TAU * v);
  }
  const LIN = new Float32Array(256);
  for (let i = 0; i < 256; i++) LIN[i] = Math.pow(i / 255, 2.2);
  const tone = y => (y < 0.8 ? y : 0.8 + 0.2 * (1 - Math.exp(-(y - 0.8) / 0.2)));
  // Encodage sortie : linéaire [0 ; ENC_MAX] → 0–255 (courbe + gamma), en table
  const ENC_SIZE = 8192, ENC_MAX = 4, ENC_SC = ENC_SIZE / ENC_MAX, ENC = new Float32Array(ENC_SIZE + 1);
  for (let i = 0; i <= ENC_SIZE; i++) ENC[i] = 255 * Math.pow(tone(i / ENC_SC), 1 / 2.2);
  const enc = y => ENC[y <= 0 ? 0 : y >= ENC_MAX ? ENC_SIZE : (y * ENC_SC) | 0];
  const hist = new Uint32Array(64);

  function develop(B, dstCtx, ex, wb, wantHist) {
    const img = B.out.ctx.getImageData(0, 0, W * B.k, H * B.k), d = img.data;
    const { X, gain } = photonInfo(ex);
    const ph = X * FULL, k = gain / FULL;
    const gR = wb.gains[0] * k, gG = wb.gains[1] * k, gB = wb.gains[2] * k;
    const o1 = (Math.random() * NZ_MASK) | 0, o2 = (Math.random() * NZ_MASK) | 0, o3 = (Math.random() * NZ_MASK) | 0, o4 = (Math.random() * NZ_MASK) | 0;
    if (wantHist) hist.fill(0);
    for (let i = 0, p = 0; i < d.length; i += 4, p++) {
      // Photons reçus par canal, bruit de photons + lecture (en partie commun aux trois canaux)
      const nr = LIN[d[i]] * ph, ng = LIN[d[i + 1]] * ph, nb = LIN[d[i + 2]] * ph;
      const sh = 0.7 * NZ[(o1 + p) & NZ_MASK];
      const r = enc((nr + Math.sqrt(nr + READ2) * (sh + 0.71 * NZ[(o2 + p * 3) & NZ_MASK])) * gR);
      const g = enc((ng + Math.sqrt(ng + READ2) * (sh + 0.71 * NZ[(o3 + p * 5) & NZ_MASK])) * gG);
      const b = enc((nb + Math.sqrt(nb + READ2) * (sh + 0.71 * NZ[(o4 + p * 7) & NZ_MASK])) * gB);
      d[i] = r; d[i + 1] = g; d[i + 2] = b;
      if (wantHist) hist[((r * 0.3 + g * 0.59 + b * 0.11) | 0) >> 2]++;
    }
    dstCtx.putImageData(img, 0, 0);
  }

  // --- Rendu complet -------------------------------------------------
  // En visée : 960 × 640. En prise de vue : ×CAPTURE_SCALE, pour pouvoir zoomer sur le tirage.
  function render(dstCtx, t, opts) {
    opts = opts || {};
    const B = buffers(opts.capture ? CAPTURE_SCALE : 1), sc = B.k;
    const st = state, ex = solveExposure(st), wb = wbInfo(st), cam = makeCam(st), s = focusDistance(st, t);
    LT = SIM.light.compute(st);
    S.setHaze(LT.haze);
    ensureGroups(B, st, cam, ex, s);
    const c = B.comp.ctx;
    c.clearRect(0, 0, B.cw, B.ch);
    c.drawImage(B.groups.bg.canvas, 0, 0);
    const T = opts.capture ? ex.t : 0;
    const K = !opts.capture || T < 1 / 4000 ? 1 : clamp(Math.ceil(T * 500) + 2, 3, 40);
    const dyn = idx => {
      let src;
      if (K > 1) src = accumulate(B, cam, idx, t, T, K);
      else { renderSlice(B.tmp.ctx, cam, idx, t); src = B.tmp.canvas; }
      blurDraw(B, c, src, sigmaFor(idx, s, cam.f, ex.N));
    };
    dyn(TRACTOR_SLICE);
    c.drawImage(B.groups.midFar.canvas, 0, 0);
    if (S.FOX.origin != null) dyn(FOX_SLICE); else c.drawImage(B.groups.midFox.canvas, 0, 0);
    c.drawImage(B.groups.midNear.canvas, 0, 0);
    dyn(GIRL_SLICE);
    c.drawImage(B.groups.fg.canvas, 0, 0);

    // Flou de bougé (à main levée) : petit déplacement angulaire pendant la pose
    const o = B.out.ctx;
    o.globalAlpha = 1; o.clearRect(0, 0, W * sc, H * sc);
    // Saturation : plus vive en lumière dorée, plus terne par ciel couvert
    o.filter = FILTER_OK && Math.abs(LT.sat - 1) > 0.02 ? `saturate(${LT.sat.toFixed(3)})` : 'none';
    const L = opts.capture && st.support === 'hand' ? Math.min(170, cam.F * 0.035 * T) : 0;
    if (L > 0.7) {
      const ang = Math.random() * Math.PI, n = Math.min(28, Math.ceil(L * 1.5) + 2);
      for (let k = 0; k < n; k++) {
        const p = k / (n - 1) - 0.5, wob = Math.sin(p * Math.PI * 2) * 0.15 * L;
        o.globalAlpha = 1 / (k + 1);
        o.drawImage(B.comp.canvas, (-M + Math.cos(ang) * L * p - Math.sin(ang) * wob) * sc, (-M + Math.sin(ang) * L * p + Math.cos(ang) * wob) * sc);
      }
      o.globalAlpha = 1;
    } else o.drawImage(B.comp.canvas, -M * sc, -M * sc);

    o.filter = 'none';
    develop(B, dstCtx, ex, wb, !!opts.hist && sc === 1);
    return { ex, wb, cam, s, shake: L, samples: K, scale: sc, photons: photonInfo(ex), light: LT };
  }

  SIM.engine = {
    W, H, FOCALS, AP_LABELS, SH_LABELS, ISO_LABELS, AP_MIN, AP_MAX, SH_MIN, SH_MAX, ISO_MAX,
    WB_PRESETS, WB_ORDER, ND_FILTERS, apLabel, shLabel, isoLabel,
    state, solveExposure, wbInfo, makeCam, dof, blurPx, focusDistance, focusMarker, pick,
    girlFace, tractorPoint, render, hist, boxes, CAPTURE_SCALE, photonInfo,
  };
})(window.SIM);
