/* =====================================================================
   Géométries de la galerie : colonne, arche, voûte, façade. En mètres,
   coordonnées de texture comprises (metricUV).
   ===================================================================== */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { COLUMN_X, FACADE_HALF_WIDTH, FIRST_Z } from './layout';
import { metricUV } from './surfaces';

export const COLUMN_H = 3.2;
const COLUMN_R = 0.22;
const WALL_TOP = 4.9; // haut des arcades
const SPRING = 4.6; // naissance de la voûte
export const END_Z = -77;
const AISLE_X = -3.4; // mur plein, derrière la rangée gauche
const STONE = 1.5; // côté du motif de la pierre appareillée

/** Assemble des géométries, indexées ou non. */
function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const flat = parts.map((g) => (g.index ? g.toNonIndexed() : g));
  const merged = mergeGeometries(flat)!;
  parts.forEach((g) => g.dispose());
  flat.forEach((g) => g.dispose());
  return merged;
}

/** Boîte donnée par ses bornes. */
function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  return new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
}

/** Demi-ellipse (de droite à gauche), pour les arcs et les voûtes. */
function arc(cx: number, cy: number, rx: number, ry: number, n = 28): THREE.Vector2[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * Math.PI;
    return new THREE.Vector2(cx + rx * Math.cos(a), cy + ry * Math.sin(a));
  });
}

/** Bandeau en demi-ellipse, d'épaisseur `t` vers l'extérieur, extrudé sur `depth`. */
function band(cx: number, cy: number, rx: number, ry: number, t: number, depth: number, n = 28): THREE.BufferGeometry {
  const shape = new THREE.Shape([...arc(cx, cy, rx, ry, n), ...arc(cx, cy, rx + t, ry + t, n).reverse()]);
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
}

/** Colonne toscane : plinthe, tore, fût galbé, astragale et chapiteau. Base en y = 0. */
export function columnGeometry(): THREE.BufferGeometry {
  const profile: [number, number][] = [[0, 0.12]];
  const torus = (y: number, r: number, h: number): void => {
    for (let i = 0; i <= 8; i++) {
      const a = -Math.PI / 2 + (i / 8) * Math.PI;
      profile.push([r - h / 2 + (h / 2) * Math.cos(a), y + h / 2 + (h / 2) * Math.sin(a)]);
    }
  };
  torus(0.12, 0.275, 0.09);
  profile.push([0.245, 0.215], [0.245, 0.235], [0.225, 0.27]);
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    profile.push([COLUMN_R * (1 - 0.16 * t ** 1.8), 0.29 + 2.5 * t]); // fût : galbe léger
  }
  torus(2.8, 0.212, 0.04);
  profile.push([0.186, 2.845], [0.186, 2.95], [0.2, 2.96]);
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * (Math.PI / 2);
    profile.push([0.2 + 0.062 * Math.sin(a), 3.07 - 0.1 * Math.cos(a)]); // échine
  }
  profile.push([0, 3.09]);
  const shaft = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 40);
  const uv = shaft.getAttribute('uv'), pos = shaft.getAttribute('position');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.4, pos.getY(i));
  return merge([
    metricUV(box(-0.28, 0.28, 0, 0.12, -0.28, 0.28), 1),
    shaft,
    metricUV(box(-0.28, 0.28, 3.09, COLUMN_H, -0.28, 0.28), 1),
  ]);
}

/** Arche entre deux colonnes d'un même côté : de z = 0 à z = −span, posée à la hauteur des chapiteaux. */
export function archGeometry(span: number): THREE.BufferGeometry {
  const half = span / 2, rx = half - 0.27, ry = 1.3, T = 0.42;
  const wall = new THREE.Shape([
    new THREE.Vector2(0, COLUMN_H),
    ...arc(half, COLUMN_H, rx, ry).reverse(),
    new THREE.Vector2(span, COLUMN_H),
    new THREE.Vector2(span, WALL_TOP),
    new THREE.Vector2(0, WALL_TOP),
  ]);
  const g = merge([
    new THREE.ExtrudeGeometry(wall, { depth: T, bevelEnabled: false }).translate(0, 0, -T / 2),
    band(half, COLUMN_H, rx, ry, 0.15, T + 0.07).translate(0, 0, -T / 2 - 0.035), // archivolte
  ]);
  return metricUV(g.rotateY(Math.PI / 2), STONE);
}

/** Voûte en berceau, ses arcs doubleaux au droit des colonnes, corniches, bas-côté gauche et mur du fond. */
export function shellGeometry(columnZ: number[]): THREE.BufferGeometry {
  const inner = COLUMN_X - 0.21, len = FIRST_Z - END_Z;
  const parts = [
    band(0, SPRING, inner, 0.95, 0.2, len, 32).translate(0, 0, END_Z),
    ...columnZ.map((z) => band(0, SPRING, inner - 0.13, 0.82, 0.14, 0.44, 32).translate(0, 0, z - 0.22)),
    // corniches à la naissance de la voûte, et au dehors
    ...[-1, 1].flatMap((s) => [
      box(...order(s * inner, s * (inner - 0.1)), SPRING - 0.07, SPRING, END_Z, FIRST_Z),
      box(...order(s * inner, s * (inner - 0.05)), SPRING - 0.13, SPRING - 0.07, END_Z, FIRST_Z),
    ]),
    box(COLUMN_X + 0.2, COLUMN_X + 0.55, WALL_TOP - 0.05, WALL_TOP + 0.1, END_Z, FIRST_Z),
    // bas-côté : plafond, mur et pilastres
    box(AISLE_X, -COLUMN_X, WALL_TOP, WALL_TOP + 0.15, END_Z, FIRST_Z),
    box(AISLE_X - 0.3, AISLE_X, 0, WALL_TOP + 0.15, END_Z, FIRST_Z),
    ...columnZ.map((z) => box(AISLE_X, AISLE_X + 0.1, 0, WALL_TOP, z - 0.25, z + 0.25)),
    box(AISLE_X, AISLE_X + 0.06, 0, 0.35, END_Z, FIRST_Z),
  ];
  // mur du fond, percé d'une porte en plein cintre
  const back = new THREE.Shape([
    [AISLE_X - 0.3, 0], [COLUMN_X + 0.2, 0], [COLUMN_X + 0.2, 6], [AISLE_X - 0.3, 6],
  ].map(([x, y]) => new THREE.Vector2(x, y)));
  back.holes.push(new THREE.Path([new THREE.Vector2(-1.25, 0), new THREE.Vector2(1.25, 0), ...arc(0, 2.7, 1.25, 1.25)]));
  parts.push(new THREE.ExtrudeGeometry(back, { depth: 0.4, bevelEnabled: false }).translate(0, 0, END_Z - 0.4));
  return metricUV(merge(parts), STONE);
}

const order = (a: number, b: number): [number, number] => [Math.min(a, b), Math.max(a, b)];

/** Arcades aveugles des ailes : première, pas, demi-largeur, naissance de l'arc, retrait du fond. */
export const BLIND = { first: 5.4, step: 4.6, r: 1.35, spring: 3.1, sill: 0.62, depth: 0.38 };

/** Façade sur le parvis : grande arche au milieu, arcades aveugles sur les ailes, soubassement et corniche. */
export function facadeGeometry(): THREE.BufferGeometry {
  const W = FACADE_HALF_WIDTH, H = 6.6, T = 0.5, Z = FIRST_Z + 0.05;
  const shape = new THREE.Shape([[-W, 0], [W, 0], [W, H], [-W, H]].map(([x, y]) => new THREE.Vector2(x, y)));
  const door = 1.95;
  shape.holes.push(new THREE.Path([new THREE.Vector2(-door, 0), new THREE.Vector2(door, 0), ...arc(0, 3.9, door, 1.35)]));
  const parts: THREE.BufferGeometry[] = [];
  const front = (g: THREE.BufferGeometry): void => void parts.push(g.translate(0, 0, Z));
  front(band(0, 3.9, door, 1.35, 0.24, 0.08));
  for (let x = BLIND.first; x < W - 2; x += BLIND.step) {
    for (const s of [-1, 1]) {
      const { r, spring, sill } = BLIND, c = s * x;
      shape.holes.push(new THREE.Path([new THREE.Vector2(c - r, sill), new THREE.Vector2(c + r, sill), ...arc(c, spring, r, r)]));
      front(band(c, spring, r, r, 0.18, 0.06));
      front(box(c - s * 2.3 - 0.22, c - s * 2.3 + 0.22, 0.5, H - 0.55, 0, 0.1)); // pilastre
    }
  }
  parts.push(new THREE.ExtrudeGeometry(shape, { depth: T, bevelEnabled: false }).translate(0, 0, Z - T));
  for (const s of [-1, 1]) {
    const [x0, x1] = order(s * (door + 0.02), s * W);
    parts.push(box(x0, x1, 0, H, Z - T - 0.2, Z - BLIND.depth)); // fond des arcades aveugles
    parts.push(box(x0, x1, 0, 0.5, Z, Z + 0.12), box(x0, x1, 0.5, 0.56, Z, Z + 0.07)); // soubassement
  }
  parts.push(
    box(-W, W, H - 0.55, H - 0.45, Z, Z + 0.14),
    box(-W, W, H - 0.12, H + 0.06, Z - T, Z + 0.3),
    box(-W, W, H - 0.24, H - 0.12, Z - T, Z + 0.18),
  );
  return metricUV(merge(parts), STONE);
}

/** Rectangle de sol en y = `y`, motif de côté `tile` mètres. */
export function groundGeometry(x0: number, x1: number, zNear: number, zFar: number, tile: number, y = 0): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(x1 - x0, zNear - zFar).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, (zNear + zFar) / 2);
  return metricUV(g, tile);
}
