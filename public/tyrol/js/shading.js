'use strict';
/* =====================================================================
   Éclairage du premier plan : sol et volumes
   La lumière vient du soleil ; le ciel n'est que sa lumière diffusée, qui
   remplit les ombres. L'appareil expose la scène correctement : seuls
   changent la répartition de la lumière et sa couleur.
   Référence d'un volume : le pré à plat ; mais quand le soleil est dans le
   dos du photographe (midi), c'est la face au soleil, qui garde la couleur
   peinte : la scène baigne dans la lumière, seuls les côtés à l'ombre foncent.
   Couleurs : celles des dessins (plein soleil) ; calculs en lumière linéaire.
   Repère des normales : x à droite, y en haut, z vers l'avant.
   ===================================================================== */
(function (SIM) {
  const S = SIM.scene;
  const INTENSITY = 1;      // 1 = fidèle à une photo ; au-delà : effet accentué
  const RAD = Math.PI / 180;

  let L = null, ref = null;               // lumière courante et référence des volumes
  const cache = new Map();

  const lum = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  const normalise = c => { const n = lum(c); return [c[0] / n, c[1] / n, c[2] / n]; };
  const melange = (k) => { const { sunTint: a, skyTint: b } = L.illum; return S.mix(b, a, k); };

  function setLight(light) {
    if (light === L) return;
    L = light;
    const { D, Eh } = L.illum;
    // p : de 0 (référence = le pré) à 1 (référence = la face au soleil, devant l'appareil)
    const dos = D * Math.max(0, -L.vec.z), faceAvant = 0.5 + 0.1 * Eh + dos;
    const p = S.smooth(0, 0.35, -L.vec.z) * S.smooth(0, 1, D);
    const partSol = D * Math.max(0, L.vec.y) / Eh, partFace = dos / faceAvant;
    ref = { p, E: Eh + (faceAvant - Eh) * p, teinte: melange(partSol + (partFace - partSol) * p) };
    cache.clear();
  }

  // Applique un gain et une teinte (linéaires) à une couleur, puis la désaturation du soir
  function eclaire(color, gain, teinte) {
    const src = typeof color === 'string' ? S.hex(color) : color;
    const c = [0, 1, 2].map(i => Math.pow(src[i] / 255, 2.2) * gain * Math.pow(teinte[i], INTENSITY));
    const y = lum(c), d = Math.min(1, L.illum.desat * INTENSITY);
    const out = c.map(v => 255 * Math.pow(v + (y - v) * d, 1 / 2.2));
    // Hautes lumières : on réduit les trois canaux ensemble pour garder la teinte
    const max = Math.max(out[0], out[1], out[2]);
    return max > 255 ? out.map(v => v * 255 / max) : out;
  }

  const gainSol = () => Math.pow(2, L.illum.groundEv * INTENSITY);

  // Sol : teinte neutre, la couleur de la lumière est déjà traitée par la balance des blancs
  const groundRGB = color => eclaire(color, gainSol(), [1, 1, 1]);

  function faceRGB(color, n) {
    const { D, Eh } = L.illum, v = L.vec;
    const nx = n[0] * api.mirror;
    const ciel = (0.5 + 0.5 * n[1]) + 0.2 * Eh * (0.5 - 0.5 * n[1]);   // ciel + lumière renvoyée par le pré
    const soleil = D * Math.max(0, nx * v.x + n[1] * v.y + n[2] * v.z);
    const teinte = melange(soleil / (ciel + soleil));
    let rel = (ciel + soleil) / ref.E;
    // Adoucissement demandé pour un sujet (la fillette) : l'ombre est débouchée, comme avec un réflecteur
    if (rel < 1) rel += (1 - rel) * api.softness * S.smooth(0, 1.5, D);
    // Quand la face au soleil sert de référence, les dessus des objets ne doivent pas brûler
    if (rel > 1) rel += (Math.min(rel, 1.12) - rel) * S.smooth(0, 0.4, ref.p);
    const t = ref.teinte;
    return eclaire(color, gainSol() * Math.pow(rel, INTENSITY), normalise([teinte[0] / t[0], teinte[1] / t[1], teinte[2] / t[2]]));
  }

  function enCache(key, calcul) {
    let v = cache.get(key);
    if (v === undefined) { v = S.css(calcul()); cache.set(key, v); }
    return v;
  }
  const ground = color => enCache('s|' + color, () => groundRGB(color));
  const face = (color, n) => enCache(`f|${color}|${n}|${api.mirror}|${api.softness}`, () => faceRGB(color, n));

  // Cylindre vertical entre x0 et x1
  function cylinder(c, x0, x1, color) {
    const g = c.createLinearGradient(x0, 0, x1, 0);
    for (const u of [0, 0.2, 0.5, 0.8, 1]) {
      const t = (2 * u - 1) * 80 * RAD;
      g.addColorStop(u, face(color, [Math.sin(t), 0, -Math.cos(t)]));
    }
    return g;
  }

  // Trait épais (bras, bâton) : cylindre d'axe quelconque, dégradé perpendiculaire au segment
  function limb(c, x0, y0, x1, y1, largeur, color) {
    const long = Math.hypot(x1 - x0, y1 - y0);
    let px = -(y1 - y0) / long, py = (x1 - x0) / long;     // perpendiculaire (repère du canevas)
    if (px < 0) { px = -px; py = -py; }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, d = largeur / 2;
    const g = c.createLinearGradient(cx - px * d, cy - py * d, cx + px * d, cy + py * d);
    for (const u of [0, 0.2, 0.5, 0.8, 1]) {
      const t = (2 * u - 1) * 80 * RAD;
      g.addColorStop(u, face(color, [px * Math.sin(t), -py * Math.sin(t), -Math.cos(t)]));
    }
    return g;
  }

  // Sphère : dégradé orienté vers le soleil, ou vers le ciel quand il n'y a plus de soleil direct
  function sphere(c, cx, cy, r, color) {
    const d = L.illum.D / (1 + L.illum.D), v = L.vec;
    let ax = api.mirror * d * v.x, ay = d * Math.max(0, v.y) + (1 - d);
    const n = Math.hypot(ax, ay);
    ax /= n; ay /= n;
    const g = c.createLinearGradient(cx - ax * r, cy + ay * r, cx + ax * r, cy - ay * r);
    for (const deg of [-75, -35, 0, 35, 75]) {
      const t = deg * RAD;
      g.addColorStop((Math.sin(t) + 1) / 2, face(color, [ax * Math.sin(t), ay * Math.sin(t), -Math.cos(t)]));
    }
    return g;
  }

  // Opacité des ombres sous les formes (menton, jupe, avant-toit, garde-boue)
  const under = () => L.shadowAlpha * S.smooth(0.3, 0.9, L.vec.y);

  const api = { INTENSITY, mirror: 1, softness: 0, setLight, groundRGB, ground, faceRGB, face, cylinder, limb, sphere, under };
  SIM.shading = api;
})(window.SIM);
