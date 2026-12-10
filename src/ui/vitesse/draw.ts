/* =====================================================================
   Volet Vitesse — dessin sur canevas 2D : viseur (trois motos), pose
   simulée (moyenne d'images), vue de dessus de l'angle balayé.
   Port de simulateur-nettete/js/vitesse.js : dessin inchangé (couleurs,
   tailles, échelles). Fonctions pures : elles reçoivent le contexte et
   les données, sans accès au DOM ni état global.
   ===================================================================== */
import { MOTO_LEN, ROADS, SENSOR, type VitesseDerived } from '../../core/vitesse';

// Taille interne des canevas (le CSS les met à l'échelle)
export const VW = 960, VH = 640;
export const TW = 480, TH = 300;
export const CAM_H = 1.2; // m : hauteur de l'appareil
export const ALIGN_PERIOD = 4; // s : les trois motos sont alignées au centre toutes les 4 s

type Ctx = CanvasRenderingContext2D;

/** Paramètres de la boucle d'animation (ex-computeLoop) */
export interface LoopParams {
  speed: number; // m/s
  loopLen: number; // m : longueur du tour commun
  alignT: number; // s : période d'alignement
  offsets: number[]; // m : décalage latéral de chaque moto à l'alignement
}

// Les motos roulent à la vitesse réelle v (m/s) à l'écran. Tour commun L = v·ALIGN_PERIOD·n, assez long pour
// couvrir le champ à 50 m ; toutes les motos sont alignées (aux décalages près) toutes les ALIGN_PERIOD·n s.
export function loopParams(der: VitesseDerived, vKmh: number): LoopParams {
  const speed = vKmh / 3.6;
  const field50 = 2 * 50 * Math.tan(der.fov.h / 2 * Math.PI / 180);
  const turns = Math.max(1, Math.ceil((field50 + 2 * MOTO_LEN) / (speed * ALIGN_PERIOD)));
  return { speed, loopLen: speed * ALIGN_PERIOD * turns, alignT: ALIGN_PERIOD * turns, offsets: der.offsets };
}

/** Position latérale (m) de la moto de la route i à l'instant tSec */
export function motoX(lp: LoopParams, i: number, tSec: number): number {
  const m = (lp.speed * tSec + lp.loopLen / 2 + lp.offsets[i]) % lp.loopLen;
  return (m < 0 ? m + lp.loopLen : m) - lp.loopLen / 2;
}

/** Projection → pixels dans le viseur (plein format) */
export function proj(f: number, x: number, y: number, z: number): { u: number; v: number; k: number } {
  const F = f * VW / SENSOR.w, k = F / z;
  return { u: VW / 2 + x * k, v: VH / 2 - (y - CAM_H) * k, k };
}

/** Routes dont la moto est plus large que le viseur : MOTO_LEN · F / d > VW, avec F = f · VW / 36 */
export function overflowRoads(f: number): number[] {
  const F = f * VW / SENSOR.w;
  return ROADS.filter((d) => MOTO_LEN * F / d > VW);
}

export function drawBackdrop(ctx: Ctx, f: number): void {
  ctx.fillStyle = '#cfe3f7'; ctx.fillRect(0, 0, VW, VH);
  const hz = proj(f, 0, CAM_H, 1e6).v;
  ctx.fillStyle = '#b7c7d8'; ctx.beginPath(); ctx.moveTo(0, hz);
  for (let i = 0; i <= 10; i++) ctx.lineTo(VW * i / 10, hz - VH * (0.05 + 0.1 * Math.abs(Math.sin(i * 1.3))));
  ctx.lineTo(VW, hz); ctx.closePath(); ctx.fill(); // collines
  ctx.fillStyle = '#9ccc65'; ctx.fillRect(0, hz, VW, VH - hz);
  for (const d of ROADS) { // trois routes
    const y1 = proj(f, 0, 0, d - 0.8).v, y2 = proj(f, 0, 0, d + 0.8).v;
    ctx.fillStyle = '#6b7280'; ctx.fillRect(0, Math.min(y1, y2), VW, Math.max(2, Math.abs(y1 - y2)));
  }
}

export function drawMoto(ctx: Ctx, f: number, x: number, d: number): void {
  const p = proj(f, x, 0, d), k = p.k, L = MOTO_LEN * k, H = 1.3 * k;
  if (p.u < -L || p.u > VW + L) return;
  ctx.fillStyle = '#c2410c'; ctx.fillRect(p.u - L / 2, p.v - H * 0.55, L, H * 0.3); // carénage
  ctx.fillStyle = '#1f2937';
  ctx.beginPath(); ctx.arc(p.u - L * 0.35, p.v - H * 0.2, H * 0.2, 0, Math.PI * 2); ctx.fill(); // roues
  ctx.beginPath(); ctx.arc(p.u + L * 0.35, p.v - H * 0.2, H * 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(p.u - L * 0.1, p.v - H * 0.9, L * 0.2, H * 0.35); // buste du pilote
  ctx.beginPath(); ctx.arc(p.u, p.v - H * 0.9 - H * 0.12, H * 0.12, 0, Math.PI * 2); ctx.fill(); // tête
}

/** Image complète (fond + trois motos opaques) à l'instant tSec */
export function drawFrame(ctx: Ctx, der: VitesseDerived, lp: LoopParams, tSec: number): void {
  drawBackdrop(ctx, der.f);
  for (let i = ROADS.length - 1; i >= 0; i--) // de la plus lointaine à la plus proche
    drawMoto(ctx, der.f, motoX(lp, i, tSec), ROADS[i]);
}

/** Nombre d'images moyennées pour une pose : 1 sans pose, sinon de 3 à 60 selon la traînée la plus longue (px) */
export function exposureSamples(der: VitesseDerived, expose: number): number {
  const maxPx = der.motos.reduce((m, mo) => Math.max(m, mo.blurMm / SENSOR.h * VH), 0); // mm → px du viseur
  return expose > 0 ? Math.min(60, Math.max(3, Math.ceil(maxPx / 2))) : 1;
}

/** Contextes du viseur et des deux canevas hors écran (accumulation, image intermédiaire) */
export interface ViewContexts {
  view: Ctx;
  acc: Ctx;
  tmp: Ctx;
}

/** Image à l'instant tSec ; si expose > 0, moyenne courante de K images réparties sur la pose (centrée sur tSec) */
export function renderView(c: ViewContexts, der: VitesseDerived, lp: LoopParams, tSec: number, expose: number): void {
  const K = exposureSamples(der, expose);
  if (K === 1) { drawFrame(c.view, der, lp, tSec); return; }
  for (let k = 0; k < K; k++) {
    drawFrame(c.tmp, der, lp, tSec + expose * (k / (K - 1) - 0.5));
    c.acc.globalAlpha = 1 / (k + 1); c.acc.drawImage(c.tmp.canvas, 0, 0);
  }
  c.acc.globalAlpha = 1;
  c.view.drawImage(c.acc.canvas, 0, 0);
}

/** Couleurs de la vue de dessus (variables CSS du thème, lues par le composant) */
export interface TopColors {
  ink: string; // photographe, étiquettes de droite (ex --encre)
  accent: string; // cône du champ (ex --accent2)
  muted: string; // routes et distances (ex --gris)
  blur: string; // secteur balayé (ex --flou)
  mark: string; // trait du parcours (ex --accent3)
}

/** Étiquettes déjà formatées, une par moto : distance (à gauche), angle · parcours (à droite) */
export interface TopLabels {
  dist: string[];
  right: string[];
}

// Géométrie de la vue de dessus : appareil en (cx, cy), même échelle en largeur et en profondeur
const TOP_CX = TW / 2, TOP_CY = TH - 20;
const TOP_SCALE = 5; // px par mètre : la route à 50 m tient dans la hauteur
const topY = (d: number): number => TOP_CY - d * TOP_SCALE;

/** Centre de la moto de la route i dans la vue de dessus, à l'instant tSec */
export function topPoint(der: VitesseDerived, lp: LoopParams, i: number, tSec: number): { x: number; y: number } {
  const d = der.motos[i].d;
  return { x: TOP_CX + motoX(lp, i, tSec) * TOP_SCALE, y: topY(d) };
}

export function drawTop(tc: Ctx, der: VitesseDerived, lp: LoopParams, tSec: number, colors: TopColors, labels: TopLabels): void {
  tc.clearRect(0, 0, TW, TH);
  const cx = TOP_CX, cy = TOP_CY;
  tc.fillStyle = colors.ink; tc.fillRect(cx - 10, cy - 8, 20, 14); // photographe
  tc.font = '12px "Segoe UI", Arial'; tc.textAlign = 'left';
  // cône du champ
  const half = der.fov.h / 2 * Math.PI / 180;
  tc.strokeStyle = colors.accent; tc.setLineDash([4, 4]); tc.beginPath();
  tc.moveTo(cx, cy); tc.lineTo(cx - Math.tan(half) * (cy - 10), 10); tc.moveTo(cx, cy); tc.lineTo(cx + Math.tan(half) * (cy - 10), 10); tc.stroke(); tc.setLineDash([]);
  // routes : tracées sur la longueur de la boucle, les motos entrent par un bout et sortent par l'autre
  const road = Math.min(lp.loopLen / 2 * TOP_SCALE, cx - 20);
  der.motos.forEach((m) => {
    const yy = topY(m.d);
    tc.strokeStyle = colors.muted; tc.beginPath(); tc.moveTo(cx - road, yy); tc.lineTo(cx + road, yy); tc.stroke();
  });
  der.motos.forEach((m, i) => {
    const { x, y } = topPoint(der, lp, i, tSec);
    const px = m.travelM * TOP_SCALE; // parcours pendant la pose
    tc.fillStyle = colors.blur; tc.globalAlpha = 0.5; tc.beginPath(); tc.moveTo(cx, cy); tc.lineTo(x - px / 2, y); tc.lineTo(x + px / 2, y); tc.closePath(); tc.fill(); tc.globalAlpha = 1;
    tc.fillStyle = colors.mark; tc.fillRect(x - Math.max(3, px / 2), y - 3, Math.max(6, px), 6);
    tc.beginPath(); tc.arc(x, y, 5, 0, Math.PI * 2); tc.fill(); // la moto : son centre
    tc.strokeStyle = colors.ink; tc.lineWidth = 1.5; tc.stroke(); tc.lineWidth = 1; // cerné : même couleur que la marque
  });
  der.motos.forEach((m, i) => { // étiquettes par-dessus
    const yy = topY(m.d);
    tc.fillStyle = colors.muted; tc.fillText(labels.dist[i], 24, yy - 4);
    tc.fillStyle = colors.ink; tc.textAlign = 'right'; tc.fillText(labels.right[i], TW - 24, yy - 4); tc.textAlign = 'left';
  });
}
