/* =====================================================================
   Composition des décors 3D : positions des repères, étendue du sol.
   Données pures, en mètres. Le sujet (z = −1), sur son piédestal, est le
   premier plan : tout repère est derrière lui, à partir de z = −3, par
   paires, de part et d'autre de l'axe de visée.
   ===================================================================== */
export interface Landmark {
  x: number;
  z: number;
  radius: number; // encombrement au sol, en mètres
  kind: 'colonne' | 'arbre' | 'banc' | 'lampadaire';
}

export const FIRST_Z = -3;
export const STEP = 4; // d'une paire à la suivante
const PAIRS = 19; // la dernière à z = −75

/** Une paire tous les STEP mètres, `at(i)` décrivant la paire i. */
const pairs = (at: (i: number) => Omit<Landmark, 'z'>): Landmark[] =>
  Array.from({ length: PAIRS }, (_, i) => at(i)).flatMap((m, i) =>
    [-1, 1].map((side) => ({ ...m, x: side * m.x, z: FIRST_Z - STEP * i })),
  );

export const COLUMN_X = 1.8;
export const GALERIE: Landmark[] = pairs(() => ({ x: COLUMN_X, radius: 0.22, kind: 'colonne' }));

const PARC_ORDER: Omit<Landmark, 'z'>[] = [
  { x: 1.9, radius: 0.2, kind: 'lampadaire' },
  { x: 3.4, radius: 0.25, kind: 'arbre' },
  { x: 2.3, radius: 0.6, kind: 'banc' },
  { x: 3.4, radius: 0.25, kind: 'arbre' },
];
export const PARC: Landmark[] = pairs((i) => PARC_ORDER[i % PARC_ORDER.length]);

/** Sol : de derrière l'appareil au plus loin (40 m de recul) jusqu'au-delà des derniers repères. */
export const GROUND = { halfWidth: 180, zNear: 45, zFar: -110 };

/** Demi-largeur de la façade de la galerie : au-delà du champ des caméras 360 du catalogue à 40 m du sujet. */
export const FACADE_HALF_WIDTH = 120;

/** Rayon du ciel, centré sur l'appareil : au-delà du sol le plus lointain, en deçà de la portée de rendu (400 m). */
export const SKY_RADIUS = 300;
