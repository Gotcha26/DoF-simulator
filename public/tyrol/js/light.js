'use strict';
/* =====================================================================
   Lumière naturelle : position du soleil, ciel, nuages
   Lieu : Tyrol (47,3° N, 11,4° E), vers le 21 juin, heure d'été (UTC+2).
   Le photographe regarde vers le nord (azimut 0°) : à l'aube et au
   crépuscule le soleil, au nord-est / nord-ouest, est presque en face
   (contre-jour) ; le reste de la journée il passe sur les côtés puis
   derrière lui (lumière latérale, puis frontale à midi plein sud).
   ===================================================================== */
(function (SIM) {
  const S = SIM.scene;
  const RAD = Math.PI / 180;
  const LAT = 47.27 * RAD, DECL = 23.44 * RAD;
  const HEADING = 0;           // azimut de l'axe de visée « Ensemble »
  const SOLAR_OFFSET = 1.27;      // heure légale − heure solaire (été, longitude 11,4° E)

  function table(tab, x) {
    if (x <= tab[0][0]) return tab[0][1];
    for (let i = 1; i < tab.length; i++) {
      if (x <= tab[i][0]) {
        const [x0, y0] = tab[i - 1], [x1, y1] = tab[i], k = (x - x0) / (x1 - x0);
        return typeof y0 === 'number' ? y0 + (y1 - y0) * k : S.mix(y0, y1, k);
      }
    }
    return tab[tab.length - 1][1];
  }
  const colTable = tab => tab.map(([x, h]) => [x, S.hex(h)]);

  // Exposition par ciel clair (IL à 100 ISO) selon la hauteur du soleil en degrés
  const EV_TAB = [[-12, 2], [-8, 4.5], [-6, 6], [-4, 7.5], [-2, 9], [0, 10.5], [3, 12], [6, 13], [10, 13.7], [20, 14.5], [35, 15], [90, 15.3]];
  // Température de couleur de la lumière (K)
  const K_TAB = [[-12, 10000], [-6, 9500], [-3, 8000], [-1, 4500], [0, 3300], [3, 3500], [8, 4300], [15, 5000], [30, 5500], [90, 5600]];
  const ZEN = colTable([[-12, '#060b1c'], [-6, '#14234a'], [-3, '#25396d'], [0, '#3b5a92'], [4, '#4573b0'], [12, '#3d7cc4'], [90, '#2f6fc0']]);
  const HOR = colTable([[-12, '#0d1328'], [-6, '#3a3456'], [-3, '#b07a7c'], [0, '#f2a35e'], [3, '#f6c387'], [8, '#ebe3cf'], [15, '#dbe9f4'], [90, '#d8e8f5']]);
  const GLOW = colTable([[-6, '#5a3d5c'], [-2, '#e0784a'], [1, '#ffb36b'], [6, '#ffd9a0'], [20, '#fff3dc'], [90, '#ffffff']]);
  const CLOUD_TOP = colTable([[-10, '#1d2236'], [-5, '#55506e'], [-2, '#d99aa2'], [1, '#ffcfa0'], [6, '#ffe6c8'], [15, '#ffffff'], [90, '#ffffff']]);
  const CLOUD_BASE = colTable([[-10, '#141a2c'], [-5, '#3d3a58'], [-2, '#8f6577'], [1, '#d88a6a'], [6, '#e9c2a4'], [15, '#d7e0ea'], [90, '#d7e0ea']]);
  const SNOW = colTable([[-8, '#5b6488'], [-4, '#8c93b8'], [-1, '#e0a7b8'], [1, '#ffb59a'], [5, '#ffd9c2'], [12, '#f4f7fb'], [90, '#f4f7fb']]);
  // --- Éclairement du premier plan (voir shading.js) ----------------
  // Lumière perdue par le sol par rapport au plein soleil (IL)
  const GROUND_EV_TAB = [[-12, -3.5], [-6, -2.5], [-3, -1.8], [0, -1], [6, -0.5], [20, -0.3], [45, 0], [90, 0]];
  // Soleil direct sur une face tournée vers lui, la lumière du ciel valant 1 (version adoucie en plein jour)
  const DIRECT_TAB = [[-0.5, 0], [2, 1.5], [5, 3], [10, 3], [20, 2.5], [40, 2], [90, 2]];
  const SUN_K_TAB = [[0, 2500], [5, 3800], [10, 4500], [20, 5200], [40, 5500], [90, 5600]];
  const SKY_K = 10000;
  const ZENITH_EV = 0.4;      // lumière ajoutée au premier plan quand le soleil est haut (IL)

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
    return [r, g, b].map(v => Math.pow(S.clamp(v, 1, 255) / 255, 2.2));
  }

  // Les teintes sont relatives à la température K de l'ensemble, déjà traitée par la balance des blancs
  function illumination(elD, K, direct, ov, vy) {
    const D = table(DIRECT_TAB, elD) * direct;
    const ref = kelvinRGB(K), rel = T => kelvinRGB(T).map((v, i) => v / ref[i]);
    return {
      // La seconde partie est le surcroît de lumière du soleil haut (il disparaît avec les nuages)
      groundEv: (Math.min(table(GROUND_EV_TAB, elD), -0.2 * ov) || 0) + ZENITH_EV * S.smooth(20, 50, elD) * direct,
      D, Eh: 1 + D * Math.max(0, vy),
      sunTint: rel(table(SUN_K_TAB, elD)),
      skyTint: rel(SKY_K + (K - SKY_K) * ov),
      desat: 0.25 * (1 - S.smooth(-3, 6, elD)),
    };
  }

  const OVC_ZEN = S.hex('#a3abb5'), OVC_HOR = S.hex('#c9ced3'), NIGHT = S.hex('#090d18');

  function sunPosition(hour) {
    const H = (hour - SOLAR_OFFSET - 12) * 15 * RAD;
    const el = Math.asin(Math.sin(LAT) * Math.sin(DECL) + Math.cos(LAT) * Math.cos(DECL) * Math.cos(H));
    const az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(LAT) - Math.tan(DECL) * Math.cos(LAT)) + Math.PI;
    return { el, az };
  }

  const PRESETS = {
    matin: { label: 'Matin', hour: 7.5, cover: 0.25 },
    midi: { label: 'Plein soleil', hour: 13.25, cover: 0.15 },
    couvert: { label: 'Couvert', hour: 13.25, cover: 0.92 },
    dore: { label: 'Fin de journée', hour: 20.4, cover: 0.2 },
    crepuscule: { label: 'Crépuscule', hour: 21.55, cover: 0.2 },
  };

  const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
  const compass = azDeg => COMPASS[Math.round((((azDeg % 360) + 360) % 360) / 45) % 8];

  let cacheKey = '', cache = null;
  function compute(st) {
    const key = st.hour + '|' + st.cover;
    if (key === cacheKey) return cache;
    const { el, az } = sunPosition(st.hour);
    const elD = el / RAD, c = st.cover;
    let rel = az - HEADING * RAD;
    rel = Math.atan2(Math.sin(rel), Math.cos(rel));
    const vec = { x: Math.sin(rel) * Math.cos(el), y: Math.sin(el), z: Math.cos(rel) * Math.cos(el) };
    const cp = Math.pow(c, 1.2);
    const ev = table(EV_TAB, elD) - cp * 2.3 * (elD > 0 ? 1 : 0.6);
    const Kc = table(K_TAB, elD);
    const K = Kc + (6500 - Kc) * cp * (elD > -2 ? 0.85 : 0.3);
    const sunUp = S.smooth(-0.5, 4, elD);
    const ov = S.smooth(0.45, 0.95, c);                 // ciel « bouché »
    const direct = sunUp * (1 - Math.pow(c, 1.4)) * (1 - ov * 0.6);
    const golden = S.smooth(-1, 2, elD) * (1 - S.smooth(6, 14, elD));
    const night = S.smooth(-8, 2, elD);                 // 0 la nuit, 1 le jour
    const ovZen = S.mix(NIGHT, OVC_ZEN, night), ovHor = S.mix(NIGHT, OVC_HOR, night);
    const zen = S.mix(table(ZEN, elD), ovZen, ov * 0.9);
    const hor = S.mix(table(HOR, elD), ovHor, ov * 0.9);
    const grey = S.mix(S.hex('#b5bcc4'), NIGHT, 1 - night), greyB = S.mix(S.hex('#8e97a1'), NIGHT, 1 - night);
    const illum = illumination(elD, K, direct, ov, vec.y);
    cache = {
      hour: st.hour, cover: c, el: elD, az: az / RAD, rel, vec, ev, K,
      sunUp, direct, golden, ov, night,
      sat: 1 + 0.18 * golden - 0.28 * ov,
      zen, hor, glow: table(GLOW, elD),
      cloudTop: S.mix(table(CLOUD_TOP, elD), grey, ov * 0.8),
      cloudBase: S.mix(table(CLOUD_BASE, elD), greyB, ov * 0.8),
      snow: S.mix(table(SNOW, elD), S.mix(S.hex('#e8edf2'), NIGHT, (1 - night) * 0.7), ov * 0.7),
      haze: S.mix(S.mix(S.hex('#b8cbe0'), hor, 0.55), NIGHT, (1 - night) * 0.6),
      illum,
      // Ombre portée : ce qu'il reste de lumière quand le soleil est masqué. Le pré est fait de brins dressés,
      // qui prennent le soleil rasant bien plus qu'un sol plat (d'où le second terme).
      shadowAlpha: 1 - Math.pow(1 / (1 + illum.D * Math.max(vec.y, 0.5 * Math.cos(el))), 1 / 2.2),
      cloudShadowAlpha: 0.3 * sunUp * (1 - ov) * S.smooth(0.08, 0.3, c),
      Lf: Math.min(20, 1 / Math.tan(Math.max(el, 0.01))),   // longueur d'ombre par mètre de hauteur
      sunDir: compass(az / RAD),
    };
    cacheKey = key;
    return cache;
  }

  const fmtHour = h => { const m = Math.round(h * 60); return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`; };

  SIM.light = { compute, kelvinRGB, PRESETS, HEADING, compass, fmtHour, sunPosition };
})(window.SIM);
