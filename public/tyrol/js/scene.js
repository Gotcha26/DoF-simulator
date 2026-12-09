'use strict';
/* =====================================================================
   Scène tyrolienne procédurale — unités : mètres.
   Repère monde : x vers la droite, y vers le haut, z vers l'avant.
   Le photographe est à l'origine, accroupi (objectif à 0,9 m du sol).
   ===================================================================== */
window.SIM = window.SIM || {};
(function (SIM) {
  const TAU = Math.PI * 2;

  // --- Outils --------------------------------------------------------
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = (a, b, x) => { const s = clamp((x - a) / (b - a), 0, 1); return s * s * (3 - 2 * s); };
  function hex(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function mix(a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
  function css(c, alpha) {
    return alpha == null
      ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`
      : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${alpha})`;
  }
  let HAZE = hex('#b8cbe0');
  // Perspective atmosphérique : plus c'est loin, plus la couleur tend vers celle de l'air
  // (bleutée le jour, dorée au couchant : voir light.js).
  function haze(h, d) {
    const c = typeof h === 'string' ? hex(h) : h;
    const k = (1 - Math.exp(-d / 6500)) * 0.88;
    return css(mix(c, HAZE, k));
  }
  const setHaze = c => { HAZE = c; };

  // --- Terrain -------------------------------------------------------
  const CAM_H = 0.9;
  const CREST_Z = 170, CREST_H = 18;
  function groundH(x, z) {
    const zc = Math.min(z, CREST_Z);
    let h = CREST_H * smooth(20, CREST_Z, zc)
      + 2.4 * Math.sin(x / 31 + 0.7) * smooth(30, 120, zc)
      + 1.1 * Math.sin(x / 13 + zc / 40) * smooth(15, 80, zc);
    if (z > CREST_Z) h -= (z - CREST_Z) * 0.12;
    return h;
  }

  function ridgeH(r, x) {
    const s = r.seed;
    let n = 0.35 * Math.sin(x / 2300 + s) + 0.25 * Math.sin(x / 1100 + s * 2.1)
      + 0.12 * Math.sin(x / 530 + s * 3.7) + 0.05 * Math.sin(x / 210 + s * 1.3)
      + 0.02 * Math.sin(x / 83 + s * 5.1) + 0.008 * Math.sin(x / 29 + s * 2.9);
    n += 0.45 * (1 - Math.abs(Math.sin(x / 1700 + s * 0.7)));
    if (r.bumps) n += r.bumps * Math.abs(Math.sin(x / 7 + s)) + r.bumps * 0.6 * Math.abs(Math.sin(x / 3.1 + s * 2));
    return r.base + r.amp * n;
  }
  function snowH(r, x) { return r.snow + 60 * Math.sin(x / 170 + r.seed) + 30 * Math.sin(x / 57 + r.seed * 3); }

  // --- Sujets animés -------------------------------------------------
  const GIRL = { x: -0.7, z: 5.0, height: 1.12, face: 0.97 };
  const SPIN = 2.2; // tours par seconde du moulin à vent

  const TR = { x0: -16, x1: 18, z0: 86, z1: 100, period: 24 };
  function tractorState(t) {
    const P = TR.period;
    const ph = (((t % (2 * P)) + 2 * P) % (2 * P)) / P;
    const fwd = ph < 1;
    const p = fwd ? ph : 2 - ph;
    const x = TR.x0 + (TR.x1 - TR.x0) * p, z = TR.z0 + (TR.z1 - TR.z0) * p;
    const len = Math.hypot(TR.x1 - TR.x0, TR.z1 - TR.z0);
    const v = len / P;
    const dir = fwd ? 1 : -1;
    const ux = (TR.x1 - TR.x0) / len * dir, uz = (TR.z1 - TR.z0) / len * dir;
    const hF = groundH(x + ux * 1.6, z + uz * 1.6), hB = groundH(x - ux * 1.6, z - uz * 1.6);
    return { x, z, y: groundH(x, z), dir, tilt: Math.atan2(hF - hB, 3.2), dist: t * v, speed: v, ux, uz };
  }

  // --- Renard du crépuscule ------------------------------------------
  // La séquence suit la bande son audio/renard.mp3 (12,8 s) : a = secondes de son écoulées.
  //   0–0,5 arrive de la gauche et s'assoit · cris à 0,55 s et 2,2 s · 3,5–7 marche derrière la fillette
  //   7–8,4 pause, puis s'assoit · cris à 8,8 s et 10,9 s · 12,3 se lève et repart vers la droite.
  // FOX.origin = instant (s) correspondant à a = 0 ; null tant que le renard n'est pas en scène (voir ui.js).
  // z = 20 m : doit rester dans la tranche FOX_SLICE de engine.js ([13 ; 22[)
  // lead : le renard entre FOX.lead s avant le début du son (a < 0), pour une arrivée posée et bien visible
  const FOX = { z: 20, end: 14.6, lead: 1.4, origin: null };
  // À 20 m, la fillette (x = −0,7 m à 5 m) se projette vers x ≈ −2,8 m : le renard passe derrière elle
  const FOX_X = { in: -6.6, sit1: -5.0, sit2: 1.0, out: 9.0 };
  // Intensité sonore (0–1) toutes les 50 ms : la bouche s'ouvre exactement sur les cris
  const FOX_ENV = [0,0,0,0,0,0,0,0,0,0,0,0.75,1,1,1,1,0.99,0.9,0.8,0.74,0.67,0.67,0.56,0.47,0.41,0.39,0.19,0.11,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.04,0.58,0.89,0.95,0.81,0.84,0.78,0.78,0.69,0.58,0.62,0.57,0.55,0.49,0.32,0.33,0.2,0.09,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0.58,0.86,0.89,0.86,0.69,0.67,0.58,0.5,0.42,0.43,0.4,0.48,0.26,0.17,0.1,0.05,0,0,0,0.26,0.24,0,0.06,0,0,0,0,0,0,0,0,0,0.25,0.06,0,0,0,0,0,0,0,0,0.51,0.71,0.69,0.71,0.66,0.65,0.64,0.6,0.55,0.51,0.43,0.42,0.37,0.28,0.22,0.23,0.19,0.17,0.14,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0];
  function foxMouth(a) {
    const i = a / 0.05;
    if (i < 0 || i >= FOX_ENV.length - 1) return 0;
    const k = Math.floor(i);
    return FOX_ENV[k] + (FOX_ENV[k + 1] - FOX_ENV[k]) * (i - k);
  }
  function foxX(a) {
    if (a < 0.5) { const u = 1 - (a + FOX.lead) / (0.5 + FOX.lead); return FOX_X.in + (FOX_X.sit1 - FOX_X.in) * (1 - u * u); }
    if (a < 3.5) return FOX_X.sit1;
    if (a < 7) return FOX_X.sit1 + (FOX_X.sit2 - FOX_X.sit1) * smooth(3.5, 7, a);
    if (a < 12.5) return FOX_X.sit2;
    const u = Math.min(1, (a - 12.5) / (FOX.end - 12.5));
    return FOX_X.sit2 + (FOX_X.out - FOX_X.sit2) * u * u;
  }
  // null tant que le renard n'est pas en scène
  function foxState(t) {
    if (FOX.origin == null) return null;
    const a = t - FOX.origin;
    if (a < -FOX.lead || a > FOX.end) return null;
    const x = foxX(a);
    const speed = Math.abs(foxX(a + 0.03) - foxX(a - 0.03)) / 0.06;
    const sit = smooth(0.25, 0.5, a) - smooth(3.3, 3.8, a) + smooth(8.3, 8.7, a) - smooth(12.3, 12.8, a);
    const sniff = Math.sin(Math.PI * clamp((a - 7.1) / 1, 0, 1));
    return { a, x, z: FOX.z + 0.04 * Math.sin(a * 0.7), sit, phase: x * TAU / 0.5, moving: clamp(speed / 0.25, 0, 1), mouth: foxMouth(a), sniff };
  }

  // --- Dessins (coordonnées en mètres, origine au sol, y négatif = haut) ---
  function ellipse(c, x, y, rx, ry) { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); }

  // Normales des surfaces dessinées (voir shading.js) : x à droite, y en haut, z vers l'avant
  const FRONT = [0, 0, -1], DESSUS = [0, 1, 0], COTE_G = [-0.7, 0, -0.7], COTE_D = [0.7, 0, -0.7];
  const DEVANT = [1, 0, 0];                 // calandre du tracteur (il roule vers la droite du dessin)
  const BALCON = [0, 0.707, -0.707];
  const PAN_G = [-0.41, 0.91, 0], PAN_D = [0.41, 0.91, 0];
  const face = (col, n) => SIM.shading.face(col, n || FRONT);
  const voile = a => `rgba(16,30,48,${a.toFixed(3)})`;               // ombre sous une forme
  const translucide = (rgb, a) => css(rgb, a.toFixed(3));

  // Renard de profil, tourné vers la droite. Torse : repère local dont l'origine est la croupe,
  // incliné de 0 (debout) à 0,95 rad (assis sur son arrière-train).
  // Les volumes sont tracés sans rotation du contexte, pour que leur côté éclairé ne tourne pas avec eux.
  function drawFox(c, f) {
    const SH = SIM.shading;
    const OR = '#c9611f', OR_D = '#a64a12', CREAM = '#f0e2c8', BLK = '#2a1b13';
    const sit = f.sit, mv = f.moving * (1 - sit);
    const th = 0.95 * sit, ct = Math.cos(th), sn = Math.sin(th);
    const R = { x: -0.28 + 0.06 * sit, y: -0.40 + 0.30 * sit - 0.012 * mv * Math.sin(2 * f.phase) };
    const T = (lx, ly) => [R.x + lx * ct + ly * sn, R.y - lx * sn + ly * ct];
    const amp = 0.13 * mv, lift = 0.05 * mv;
    const boule = (x, y, rx, ry, col, rot) => {
      c.fillStyle = SH.sphere(c, x, y, Math.max(rx, ry), col);
      c.beginPath(); c.ellipse(x, y, rx, ry, rot || 0, 0, TAU); c.fill();
    };

    c.save();
    c.fillStyle = 'rgba(30,50,10,0.28)'; ellipse(c, -0.05 + 0.1 * sit, 0, 0.34, 0.035); c.fill();
    c.lineCap = 'round'; c.lineJoin = 'round';

    function limb(x0, y0, x1, y1, kx, w, col) {
      const kx_ = (x0 + x1) / 2 + kx, ky = (y0 + y1) / 2;
      c.strokeStyle = face(col); c.lineWidth = w;
      c.beginPath(); c.moveTo(x0, y0); c.lineTo(kx_, ky); c.stroke();
      c.strokeStyle = face(BLK); c.lineWidth = w * 0.8;
      c.beginPath(); c.moveTo(kx_, ky); c.lineTo(x1, y1); c.stroke();
    }
    const S = T(0.48, 0.05), H = T(0.08, 0.04);
    function frontLeg(ph, col) {
      const fx = S[0] + 0.02 * sit + amp * Math.sin(ph), fy = -lift * Math.max(0, Math.cos(ph));
      limb(S[0], S[1], fx, fy, 0, 0.05, col);
    }
    function hindLeg(ph, col) {
      const sx = H[0] - 0.02 + amp * Math.sin(ph), sy = -lift * Math.max(0, Math.cos(ph));
      const fx = sx + (H[0] + 0.19 - sx) * sit, fy = sy * (1 - sit);
      limb(H[0], H[1], fx, fy, -0.06 * (1 - sit), 0.055, col);
    }
    // Pattes du côté éloigné (plus sombres)
    frontLeg(f.phase + Math.PI, OR_D); hindLeg(f.phase, OR_D);

    // Queue : se traîne debout, repose au sol assis ; bout blanc
    const tb = T(-0.02, 0), sway = 0.03 * Math.sin(f.a * 3);
    const te = [R.x - 0.46 - 0.04 * sit, (1 - sit) * (R.y + 0.10 + sway) - sit * 0.03];
    const tc = [R.x - 0.24, R.y + 0.03 + sit * 0.05];
    for (let i = 0; i <= 12; i++) {
      const k = i / 12, u = 1 - k;
      const x = u * u * tb[0] + 2 * u * k * tc[0] + k * k * te[0], y = u * u * tb[1] + 2 * u * k * tc[1] + k * k * te[1];
      const renfle = Math.sin(Math.PI * Math.min(1, k * 0.95 + 0.05));
      boule(x, y, 0.035 + 0.05 * Math.pow(renfle, 0.7), 0.04 + 0.045 * renfle, k > 0.78 ? '#f6efe0' : (k > 0.6 ? OR_D : OR));
    }

    // Torse
    for (const [lx, ly, rx, ry, col] of [[0.29, 0, 0.32, 0.105, OR], [0.27, -0.04, 0.28, 0.06, OR_D], [0.34, 0.06, 0.2, 0.05, CREAM], [0.53, 0.03, 0.08, 0.085, CREAM]]) {
      const [x, y] = T(lx, ly);
      boule(x, y, rx, ry, col, -th);
    }
    // Cuisse (visible surtout assis)
    boule(H[0], H[1], 0.1, 0.085, OR);
    // Pattes du côté proche
    frontLeg(f.phase, OR); hindLeg(f.phase + Math.PI, OR);

    // Cou et tête
    const N = T(0.52, -0.03);
    const na = 0.35 + 0.75 * sit + 0.2 * f.mouth - 0.6 * f.sniff;
    const Hc = [N[0] + Math.cos(na) * 0.17, N[1] - Math.sin(na) * 0.17];
    c.strokeStyle = face(OR); c.lineWidth = 0.12;
    c.beginPath(); c.moveTo(N[0], N[1]); c.lineTo(Hc[0], Hc[1]); c.stroke();
    boule((N[0] + Hc[0]) / 2 + 0.02, (N[1] + Hc[1]) / 2 + 0.035, 0.05, 0.06, CREAM);

    const ha = 0.05 + 0.25 * sit + 0.6 * f.mouth - 0.55 * f.sniff;
    const tete = () => { c.save(); c.translate(Hc[0], Hc[1]); c.rotate(-ha); };
    // Oreilles
    tete();
    for (const [dx, col] of [[-0.02, OR_D], [0.012, OR]]) {
      c.fillStyle = face(BLK);
      c.beginPath(); c.moveTo(-0.055 + dx, -0.05); c.lineTo(-0.085 + dx, -0.17); c.lineTo(0.02 + dx, -0.07); c.closePath(); c.fill();
      c.fillStyle = face(col);
      c.beginPath(); c.moveTo(-0.05 + dx, -0.05); c.lineTo(-0.07 + dx, -0.12); c.lineTo(0.0 + dx, -0.065); c.closePath(); c.fill();
    }
    c.restore();
    boule(Hc[0], Hc[1], 0.088, 0.073, OR, -ha);
    tete();
    c.fillStyle = face(CREAM); ellipse(c, 0.0, 0.042, 0.072, 0.036); c.fill();
    // Museau et mâchoire (la mâchoire suit l'intensité sonore)
    const jaw = f.mouth * 0.5, jx = 0.03, jy = 0.025;
    if (jaw > 0.04) {
      c.fillStyle = face('#5a1a1a');
      c.beginPath(); c.moveTo(jx, jy); c.lineTo(0.19, 0.013);
      c.lineTo(jx + 0.16 * Math.cos(jaw), jy + 0.16 * Math.sin(jaw)); c.closePath(); c.fill();
    }
    c.save(); c.translate(jx, jy); c.rotate(jaw);
    c.fillStyle = face(CREAM);
    c.beginPath(); c.moveTo(0, -0.012); c.lineTo(0.16, -0.005); c.lineTo(0.15, 0.016); c.lineTo(0.0, 0.03); c.closePath(); c.fill();
    c.restore();
    c.fillStyle = face(OR);
    c.beginPath(); c.moveTo(0.03, -0.062); c.lineTo(0.2, -0.012); c.lineTo(0.2, 0.012); c.lineTo(0.03, 0.022); c.closePath(); c.fill();
    c.fillStyle = face(CREAM);
    c.beginPath(); c.moveTo(0.05, 0.008); c.lineTo(0.19, 0.008); c.lineTo(0.19, 0.012); c.lineTo(0.03, 0.022); c.closePath(); c.fill();
    c.fillStyle = face(BLK); ellipse(c, 0.2, -0.004, 0.016, 0.014); c.fill();
    // Œil en amande
    c.beginPath(); c.ellipse(0.045, -0.02, 0.014, 0.008, -0.35, 0, TAU); c.fill();
    c.fillStyle = face('#e8c860'); ellipse(c, 0.047, -0.021, 0.005, 0.004); c.fill();
    c.restore();
    c.restore();
  }

  function drawPinwheel(c, ang) {
    const R = 0.09;
    const cols = [['#e53935', '#a31515'], ['#fdd835', '#e0a800'], ['#1e88e5', '#0b3d91'], ['#43a047', '#1b5e20']];
    c.save();
    c.rotate(ang);
    for (let k = 0; k < 4; k++) {
      c.save();
      c.rotate(k * Math.PI / 2);
      c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -R); c.lineTo(R * 0.74, -R * 0.74); c.closePath();
      c.fillStyle = face(cols[k][0]); c.fill();
      c.beginPath(); c.moveTo(0, 0); c.lineTo(R * 0.74, -R * 0.74);
      c.quadraticCurveTo(R * 0.62, -R * 0.18, R * 0.1, -R * 0.02); c.closePath();
      c.fillStyle = face(cols[k][1]); c.fill();
      c.restore();
    }
    c.beginPath(); c.arc(0, 0, 0.012, 0, TAU); c.fillStyle = face('#fff6d0'); c.fill();
    c.restore();
  }

  const DOUCEUR_FILLETTE = 0.55;        // part de l'ombre débouchée sur la fillette (0 = aucune)

  function drawGirl(c, t) {
    const SH = SIM.shading;
    SH.softness = DOUCEUR_FILLETTE;
    const lean = 0.03 * Math.sin(TAU * 0.31 * t) + 0.012 * Math.sin(TAU * 0.83 * t + 1.3);
    const sway = 0.025 * Math.sin(TAU * 0.31 * t + 0.4);
    const braid = 0.05 * Math.sin(TAU * 0.31 * t - 0.6) + 0.015 * Math.sin(TAU * 1.4 * t);
    const SKIN = '#f2c9a5', HAIR = '#f0cf6e', HAIR_D = '#d4a843';
    const tube = (x0, x1, col) => SH.cylinder(c, x0, x1, col);
    const trait = (x0, y0, x1, y1, w, col) => {
      c.strokeStyle = SH.limb(c, x0, y0, x1, y1, w, col); c.lineWidth = w;
      c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
    };

    c.save();
    c.fillStyle = 'rgba(30,50,10,0.28)'; ellipse(c, 0.03, 0, 0.27, 0.035); c.fill();
    c.translate(sway, 0);
    c.rotate(lean);

    // Chaussures et jambes
    c.fillStyle = face('#3a2416', DESSUS);
    ellipse(c, -0.065, -0.015, 0.05, 0.022); c.fill();
    ellipse(c, 0.065, -0.015, 0.05, 0.022); c.fill();
    for (const x of [-0.085, 0.04]) {
      c.fillStyle = tube(x, x + 0.045, '#f4efe6'); c.fillRect(x, -0.37, 0.045, 0.355);
      c.fillStyle = voile(SH.under()); c.fillRect(x, -0.34, 0.045, 0.05);   // ombre sous la jupe
    }

    // Jupe rouge du dirndl + liseré
    c.beginPath();
    c.moveTo(-0.11, -0.62); c.lineTo(0.11, -0.62);
    c.quadraticCurveTo(0.2, -0.46, 0.215, -0.34);
    c.quadraticCurveTo(0, -0.305, -0.215, -0.34);
    c.quadraticCurveTo(-0.2, -0.46, -0.11, -0.62);
    c.fillStyle = tube(-0.215, 0.215, '#c8283a'); c.fill();
    c.beginPath(); c.moveTo(0.215, -0.34); c.quadraticCurveTo(0, -0.305, -0.215, -0.34);
    c.strokeStyle = tube(-0.215, 0.215, '#f3d36b'); c.lineWidth = 0.014; c.stroke();
    // Tablier
    c.beginPath();
    c.moveTo(-0.07, -0.61); c.lineTo(0.07, -0.61); c.lineTo(0.1, -0.37);
    c.quadraticCurveTo(0, -0.35, -0.1, -0.37); c.closePath();
    c.fillStyle = tube(-0.1, 0.1, '#f6f1e4'); c.fill();
    c.strokeStyle = face('#cfc6b2'); c.lineWidth = 0.006; c.stroke();
    c.strokeStyle = translucide(SH.faceRGB('#466ebe', FRONT), 0.35); c.lineWidth = 0.006;
    for (let i = 1; i < 5; i++) { c.beginPath(); c.moveTo(-0.07 - i * 0.006, -0.61 + i * 0.048); c.lineTo(0.07 + i * 0.006, -0.61 + i * 0.048); c.stroke(); }

    // Corsage vert lacé
    c.fillStyle = tube(-0.1, 0.1, '#2f6b3f');
    c.beginPath(); c.roundRect(-0.1, -0.82, 0.2, 0.22, 0.03); c.fill();
    c.strokeStyle = face('#f0d9a0'); c.lineWidth = 0.007;
    c.beginPath();
    for (let i = 0; i < 4; i++) { const y = -0.79 + i * 0.045; c.moveTo(-0.03, y); c.lineTo(0.03, y + 0.022); c.moveTo(0.03, y); c.lineTo(-0.03, y + 0.022); }
    c.stroke();
    // Nœud du tablier
    c.fillStyle = face('#f6f1e4'); ellipse(c, 0.085, -0.6, 0.03, 0.018); c.fill();

    // Chemisier : col et manches bouffantes
    for (const [x, y, rx, ry] of [[-0.125, -0.785, 0.055, 0.045], [0.125, -0.785, 0.055, 0.045], [0, -0.82, 0.075, 0.028]]) {
      c.fillStyle = SH.sphere(c, x, y, rx, '#ffffff'); ellipse(c, x, y, rx, ry); c.fill();
    }

    // Bras gauche le long du corps
    c.lineCap = 'round';
    trait(-0.15, -0.77, -0.175, -0.57, 0.042, SKIN);
    c.fillStyle = SH.sphere(c, -0.177, -0.555, 0.026, SKIN); c.beginPath(); c.arc(-0.177, -0.555, 0.026, 0, TAU); c.fill();

    // Nattes (derrière la tête)
    for (const sgn of [-1, 1]) {
      const bx = sgn * 0.088, by = -0.95;
      const ex = sgn * 0.115 + braid * (sgn > 0 ? 0.8 : 1), ey = -0.69;
      const cote = sgn < 0 ? COTE_G : COTE_D;
      c.fillStyle = face(HAIR, cote); c.strokeStyle = face(HAIR_D, cote); c.lineWidth = 0.006;
      for (let i = 0; i <= 6; i++) {
        const k = i / 6;
        const x = bx + (ex - bx) * k + Math.sin(k * 3) * 0.008 * sgn;
        const y = by + (ey - by) * k;
        ellipse(c, x, y, 0.024 - k * 0.006, 0.026); c.fill(); c.stroke();
      }
      c.fillStyle = face('#d6203a', cote); ellipse(c, ex, ey + 0.01, 0.022, 0.012); c.fill();
    }

    // Cou (dans l'ombre du menton) et tête
    c.fillStyle = tube(-0.025, 0.025, SKIN);
    c.fillRect(-0.025, -0.87, 0.05, 0.06);
    c.fillStyle = voile(SH.under()); c.fillRect(-0.025, -0.875, 0.05, 0.04);
    c.fillStyle = SH.sphere(c, 0, -0.97, 0.1, SKIN);
    c.beginPath(); c.arc(0, -0.97, 0.1, 0, TAU); c.fill();
    // Cheveux blonds
    c.fillStyle = SH.sphere(c, 0, -0.97, 0.108, HAIR);
    c.beginPath();
    c.arc(0, -0.975, 0.108, Math.PI * 0.98, Math.PI * 2.02);
    c.quadraticCurveTo(0.09, -1.0, 0.05, -1.005);
    c.quadraticCurveTo(0.02, -0.985, 0, -1.0);
    c.quadraticCurveTo(-0.03, -0.985, -0.06, -1.005);
    c.quadraticCurveTo(-0.095, -1.0, -0.106, -0.955);
    c.closePath(); c.fill();
    c.strokeStyle = face(HAIR_D); c.lineWidth = 0.006;
    c.beginPath(); c.moveTo(0, -1.08); c.quadraticCurveTo(-0.04, -1.05, -0.07, -1.0); c.moveTo(0, -1.08); c.quadraticCurveTo(0.04, -1.05, 0.07, -1.0); c.stroke();
    // Petite fleur dans les cheveux
    c.fillStyle = face('#ffffff'); for (let i = 0; i < 5; i++) { const a = i * TAU / 5; ellipse(c, -0.06 + Math.cos(a) * 0.012, -1.05 + Math.sin(a) * 0.012, 0.009, 0.009); c.fill(); }
    c.fillStyle = face('#f5c518'); ellipse(c, -0.06, -1.05, 0.007, 0.007); c.fill();
    // Visage
    c.fillStyle = face('#3b2a1e');
    ellipse(c, -0.035, -0.96, 0.011, 0.014); c.fill();
    ellipse(c, 0.035, -0.96, 0.011, 0.014); c.fill();
    c.fillStyle = face('#ffffff');
    ellipse(c, -0.032, -0.964, 0.004, 0.004); c.fill();
    ellipse(c, 0.038, -0.964, 0.004, 0.004); c.fill();
    c.fillStyle = translucide(SH.faceRGB('#f06e6e', FRONT), 0.45);
    ellipse(c, -0.058, -0.932, 0.018, 0.012); c.fill();
    ellipse(c, 0.058, -0.932, 0.018, 0.012); c.fill();
    c.strokeStyle = face('#9a3b2f'); c.lineWidth = 0.007;
    c.beginPath(); c.arc(0, -0.94, 0.026, 0.2 * Math.PI, 0.8 * Math.PI); c.stroke();

    // Bras droit levé + moulin à vent
    const hx = 0.235, hy = -0.86;
    trait(0.15, -0.78, 0.215, -0.69, 0.042, SKIN);
    trait(0.215, -0.69, hx, hy + 0.02, 0.042, SKIN);
    c.lineCap = 'butt';
    trait(hx + 0.002, hy + 0.06, hx + 0.012, -1.2, 0.011, '#8a6a43');
    c.fillStyle = SH.sphere(c, hx, hy, 0.027, SKIN); c.beginPath(); c.arc(hx, hy, 0.027, 0, TAU); c.fill();
    c.save(); c.translate(hx + 0.012, -1.2);
    drawPinwheel(c, t * SPIN * TAU);
    c.restore();
    c.restore();
    SH.softness = 0;
  }

  // Pneu et jante sont tracés avant la rotation : leur côté éclairé ne tourne pas avec la roue
  function drawWheel(c, cx, cy, r, ang) {
    const SH = SIM.shading;
    const disque = (k, col) => { c.fillStyle = SH.sphere(c, 0, 0, r * k, col); c.beginPath(); c.arc(0, 0, r * k, 0, TAU); c.fill(); };
    c.save(); c.translate(cx, cy);
    disque(1, '#1d1d1d');
    c.save(); c.rotate(ang);
    c.fillStyle = face('#0c0c0c');
    const n = 14;
    for (let i = 0; i < n; i++) {
      c.save(); c.rotate(i * TAU / n);
      c.fillRect(-r * 0.09, -r * 1.06, r * 0.18, r * 0.22);
      c.restore();
    }
    c.restore();
    disque(0.56, '#f2c230'); disque(0.4, '#d9a21c'); disque(0.2, '#c4161c');
    c.rotate(ang);
    c.fillStyle = face('#5a1010');
    for (let i = 0; i < 5; i++) { const a = i * TAU / 5; c.beginPath(); c.arc(Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3, r * 0.045, 0, TAU); c.fill(); }
    c.restore();
  }

  function drawTractor(c, st, t) {
    const SH = SIM.shading;
    const RW = { x: -0.95, r: 0.78 }, FW = { x: 1.2, r: 0.45 };
    const RED = '#c4161c', RED_D = '#8f0f14', RED_L = '#e2483d';
    const tube = (x0, x1, col) => SH.cylinder(c, x0, x1, col);
    c.save();
    c.fillStyle = 'rgba(30,45,10,0.3)'; ellipse(c, 0.1, 0, 2.1, 0.12); c.fill();
    c.scale(st.dir, 1);
    c.rotate(-st.tilt);
    SH.mirror = st.dir;                    // le dessin est retourné : le soleil, lui, ne bouge pas

    // Fumée de l'échappement
    for (let k = 0; k < 5; k++) {
      const p = (t * 0.7 + k / 5) % 1;
      c.fillStyle = translucide(SH.groundRGB('#787878'), 0.32 * (1 - p));
      c.beginPath(); c.arc(1.035 - p * 1.2, -2.25 - p * 1.6, 0.1 + p * 0.38, 0, TAU); c.fill();
    }
    // Châssis
    c.fillStyle = face('#2b2b2b'); c.fillRect(-1.1, -0.85, 2.6, 0.28);
    // Capot
    c.beginPath();
    c.moveTo(-0.35, -0.72); c.lineTo(1.55, -0.72); c.lineTo(1.63, -0.86); c.lineTo(1.61, -1.3);
    c.quadraticCurveTo(1.56, -1.43, 1.4, -1.43); c.lineTo(-0.35, -1.43); c.closePath();
    c.fillStyle = face(RED); c.fill();
    c.fillStyle = face(RED_L, DESSUS); c.fillRect(-0.3, -1.43, 1.75, 0.07);
    c.fillStyle = face('#f4f4f4'); c.fillRect(-0.1, -1.18, 1.5, 0.05);
    c.fillStyle = face('#7d7d7d', DEVANT); c.fillRect(1.52, -1.33, 0.09, 0.55);
    c.strokeStyle = face('#4d4d4d', DEVANT); c.lineWidth = 0.02;
    c.beginPath(); for (let i = 0; i < 5; i++) { c.moveTo(1.52, -1.27 + i * 0.1); c.lineTo(1.61, -1.27 + i * 0.1); } c.stroke();
    c.fillStyle = face('#fff6c0'); c.beginPath(); c.arc(1.48, -1.27, 0.06, 0, TAU); c.fill();
    // Échappement
    c.fillStyle = tube(1.0, 1.07, '#333333'); c.fillRect(1.0, -2.2, 0.07, 0.78);
    c.fillStyle = tube(0.98, 1.09, '#555555'); c.fillRect(0.98, -2.24, 0.11, 0.06);
    // Cabine (arceau + toit)
    c.fillStyle = translucide(SH.faceRGB('#afd7eb', FRONT), 0.45); c.fillRect(-1.48, -2.55, 1.05, 1.15);
    for (const [x, h] of [[-1.56, 1.55], [-0.46, 1.25]]) { c.fillStyle = tube(x, x + 0.09, RED_D); c.fillRect(x, -2.62, 0.09, h); }
    c.fillStyle = face('#f2f2f2', BALCON); c.fillRect(-1.72, -2.76, 1.48, 0.15);
    // Agriculteur au chapeau, sous le toit
    c.fillStyle = tube(-1.12, -0.78, '#3b5998'); c.fillRect(-1.12, -1.95, 0.34, 0.5);
    c.fillStyle = SH.sphere(c, -0.95, -2.08, 0.13, '#f0c49c'); c.beginPath(); c.arc(-0.95, -2.08, 0.13, 0, TAU); c.fill();
    c.fillStyle = face('#5a3d22', DESSUS); ellipse(c, -0.95, -2.18, 0.22, 0.045); c.fill(); c.fillRect(-1.06, -2.33, 0.22, 0.15);
    c.strokeStyle = face('#222222'); c.lineWidth = 0.05; c.beginPath(); c.moveTo(-0.75, -1.75); c.lineTo(-0.5, -1.95); c.stroke();
    c.fillStyle = voile(SH.under()); c.fillRect(-1.47, -2.61, 1.01, 0.18);
    // Garde-boue arrière et son ombre sur le pneu
    c.strokeStyle = face(RED, BALCON); c.lineWidth = 0.17;
    c.beginPath(); c.arc(RW.x, -RW.r, RW.r + 0.12, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
    // Roues
    drawWheel(c, RW.x, -RW.r, RW.r, st.dist / RW.r);
    drawWheel(c, FW.x, -FW.r, FW.r, st.dist / FW.r);
    c.strokeStyle = voile(SH.under()); c.lineWidth = 0.09;
    c.beginPath(); c.arc(RW.x, -RW.r, RW.r - 0.01, Math.PI * 1.1, Math.PI * 1.9); c.stroke();
    SH.mirror = 1;
    c.restore();
  }

  // tons : couleurs de la face et des deux flancs, déjà éclairées et embrumées par le moteur
  function drawFir(c, h, tons) {
    c.fillStyle = SIM.shading.face('#4a3220', FRONT);
    c.fillRect(-h * 0.025, -h * 0.13, h * 0.05, h * 0.13);
    const tiers = 6;
    for (let i = 0; i < tiers; i++) {
      const k = i / tiers;
      const yb = -h * (0.1 + k * 0.78), yt = yb - h * 0.34;
      const w = h * 0.24 * (1 - k * 0.8);
      c.fillStyle = tons.mid;
      c.beginPath();
      c.moveTo(0, Math.max(yt, -h)); c.lineTo(w, yb); c.lineTo(w * 0.5, yb - h * 0.02);
      c.lineTo(0, yb + h * 0.01); c.lineTo(-w * 0.5, yb - h * 0.02); c.lineTo(-w, yb); c.closePath(); c.fill();
      for (const [col, s] of [[tons.left, -1], [tons.right, 1]]) {
        c.fillStyle = col;
        c.beginPath(); c.moveTo(0, Math.max(yt, -h)); c.lineTo(s * w, yb); c.lineTo(s * w * 0.55, yb - h * 0.015); c.closePath(); c.fill();
      }
    }
  }

  function drawChalet(c) {
    const SH = SIM.shading, mur = col => SH.face(col, FRONT);
    c.fillStyle = mur('#ece6da'); c.fillRect(-5, -3, 10, 3);
    c.fillStyle = mur('#7b4a26'); c.fillRect(-5, -6.2, 10, 3.2);
    c.strokeStyle = mur('#5e3519'); c.lineWidth = 0.08;
    c.beginPath(); for (let y = -6; y < -3; y += 0.45) { c.moveTo(-5, y); c.lineTo(5, y); } c.stroke();
    c.fillStyle = mur('#2b2b2b');
    for (const x of [-3.6, -1.1, 1.4, 3.4]) c.fillRect(x, -2.3, 0.9, 1.1);
    c.fillStyle = mur('#3d2412'); c.fillRect(-0.4, -2.4, 1.1, 2.4);
    for (const x of [-3.4, -0.6, 2.2]) {
      c.fillStyle = mur('#2b2b2b'); c.fillRect(x, -5.6, 1.1, 1.3);
      c.fillStyle = mur('#2f6b3f'); c.fillRect(x - 0.45, -5.6, 0.4, 1.3); c.fillRect(x + 1.15, -5.6, 0.4, 1.3);
    }
    // Ombres sous le balcon et sous l'avant-toit
    c.fillStyle = `rgba(16,30,48,${SH.under().toFixed(3)})`;
    c.fillRect(-5, -3.2, 10, 0.45); c.fillRect(-5, -6.2, 10, 0.5);
    c.fillStyle = SH.face('#5e3519', BALCON); c.fillRect(-5.6, -3.7, 11.2, 0.5);
    for (let x = -5.3; x < 5.4; x += 0.45) {
      c.fillStyle = mur((Math.round(x * 10) % 3) ? '#d6203a' : '#ff5a7a');
      c.beginPath(); c.arc(x, -3.8, 0.22, 0, TAU); c.fill();
    }
    // Pignon (face à l'appareil), puis les deux pans du toit séparés au faîte
    c.fillStyle = mur('#7b4a26');
    c.beginPath(); c.moveTo(-5, -6.2); c.lineTo(0, -8.4); c.lineTo(5, -6.2); c.closePath(); c.fill();
    for (const [s, n] of [[-1, PAN_G], [1, PAN_D]]) {
      c.fillStyle = SH.face('#4a2c18', n);
      c.beginPath(); c.moveTo(s * 6.8, -5.9); c.lineTo(0, -8.9); c.lineTo(0, -8.4); c.lineTo(s * 6.6, -5.5); c.closePath(); c.fill();
    }
  }

  function drawCloud(c, r, seed, top, base) {
    const R = rng(seed);
    c.fillStyle = css(base, 0.92);
    ellipse(c, 0, r * 0.12, r * 0.95, r * 0.2); c.fill();
    c.fillStyle = css(top, 0.94);
    for (let i = 0; i < 9; i++) {
      const x = (R() * 2 - 1) * r * 0.7, y = -R() * r * 0.25;
      c.beginPath(); c.arc(x, y, r * (0.16 + R() * 0.18) * (1 - Math.abs(x) / r * 0.6), 0, TAU); c.fill();
    }
  }

  // --- Inventaire de la scène ---------------------------------------
  function buildItems() {
    const items = [];
    items.push({ type: 'sky', z: Infinity });

    // Nuages : rank ∈ [0 ; 1[ — un nuage n'apparaît que si la couverture dépasse son rang
    const RC = rng(9);
    for (let k = 0; k < 22; k++) {
      items.push({ type: 'cloud', z: 1e7, az: -1.6 + (k + RC() * 0.8) * 3.2 / 22, el: 0.12 + RC() * 0.3, w: 0.06 + RC() * 0.1, seed: (RC() * 1e6) | 0, rank: ((k * 7) % 22 + RC() * 0.9) / 22 });
    }

    items.push({ type: 'ridge', z: 11500, base: 2300, amp: 700, seed: 1.7, top: '#8a9fb9', bottom: '#a4b6ca', snow: 2350 });
    items.push({ type: 'ridge', z: 5500, base: 950, amp: 380, seed: 4.2, top: '#5d6f87', bottom: '#4b6a52', snow: 1180 });
    items.push({ type: 'ridge', z: 1600, base: 120, amp: 60, seed: 2.6, top: '#2c4836', bottom: '#33533b', bumps: 0.09 });

    // Bandes de prairie, du sommet du pré jusqu'aux pieds du photographe
    const near = hex('#4c8a2c'), far = hex('#79a24a');
    let z = CREST_Z, i = 0;
    const RS = rng(3);
    while (z > 0.32) {
      const k = Math.log(z / 0.32) / Math.log(CREST_Z / 0.32);
      const base = mix(near, far, k);
      const j = (RS() - 0.5) * 14 + ((i % 2) ? 4 : -4);
      const col = [base[0] + j, base[1] + j * 1.1, base[2] + j * 0.5];
      items.push({ type: 'strip', z, rgb: col });
      z /= 1.055; i++;
    }

    // Herbes hautes au premier plan
    const RG = rng(5);
    for (let k = 0; k < 1400; k++) {
      const zz = 0.4 * Math.pow(20, RG());
      const x = (RG() * 2 - 1) * Math.max(1.2, zz * 1.5);
      items.push({ type: 'grass', x, z: zz, y: groundH(x, zz), h: 0.07 + RG() * 0.13, lean: (RG() - 0.5) * 0.5, col: RG() < 0.5 ? '#3e7a24' : (RG() < 0.5 ? '#6fa83a' : '#2f5f1c') });
    }

    // Fleurs des champs
    const FC = ['#ffffff', '#ffffff', '#ffffff', '#fff3a0', '#ffd23a', '#ffd23a', '#e6463c', '#b07fd8', '#8790e6', '#ff9ac0'];
    const RF = rng(7);
    for (let k = 0; k < 3800; k++) {
      const zz = 0.5 * Math.pow(CREST_Z / 0.5, RF());
      const x = (RF() * 2 - 1) * Math.max(2.5, zz * 1.6);
      if (Math.abs(x - GIRL.x) < 0.25 && Math.abs(zz - GIRL.z) < 0.15) continue;
      const col = FC[(RF() * FC.length) | 0];
      items.push({ type: 'flower', x, z: zz, y: groundH(x, zz), col, daisy: col === '#ffffff', size: 0.018 + RF() * 0.022, stem: 0.04 + RF() * 0.22 });
    }

    // Sapins : lisière sur la crête, bosquet à droite, groupe près du chalet
    const RT = rng(42);
    const firs = [];
    for (let k = 0; k < 120; k++) firs.push([-180 + RT() * 360, 168 + RT() * 60, 10 + RT() * 11]);
    for (let k = 0; k < 9; k++) firs.push([28 + RT() * 32, 112 + RT() * 40, 9 + RT() * 8]);
    for (let k = 0; k < 7; k++) firs.push([-74 + RT() * 24, 135 + RT() * 30, 9 + RT() * 9]);
    for (const [x, zz, h] of firs) {
      const tone = RT();
      items.push({ type: 'fir', x, z: zz, y: groundH(x, zz), h, rgb: mix(mix(hex('#1c4428'), hex('#2a5a34'), tone), mix(hex('#3a7a46'), hex('#4f9454'), tone), 0.3) });
    }
    items.push({ type: 'chalet', x: -42, z: 150, y: groundH(-42, 150) });

    return items;
  }

  SIM.scene = {
    TAU, rng, clamp, smooth, hex, mix, css, haze, setHaze,
    CAM_H, CREST_Z, groundH, ridgeH, snowH,
    GIRL, SPIN, TR, tractorState, FOX, foxState,
    drawGirl, drawFox, drawTractor, drawFir, drawChalet, drawCloud,
    buildItems,
  };
})(window.SIM);
