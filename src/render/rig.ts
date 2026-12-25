/* =====================================================================
   Placement de l'appareil dans le monde. Données pures, sans three.js.
   Le sujet est posé à un endroit fixe de l'allée ; c'est l'appareil qui
   se place à la distance réglée, sur l'axe (x = 0), regard vers −z.
   Ainsi l'éclairage (soleil, ombres) et l'arrière-plan du sujet ne
   dépendent plus de la distance : A et B le voient sous la même lumière.
   ===================================================================== */

/** Position fixe du sujet (point de netteté), en mètres : celle qu'il occupait à 1 m de l'appareil. */
export const SUBJECT_Z = -1;

/** Position de l'appareil le long de l'allée pour une distance de rendu donnée, en mètres. */
export function cameraZ(renderDistance: number): number {
  return SUBJECT_Z + renderDistance;
}
