/* =====================================================================
   Onglet Vitesse — instants à rendre pour une pose : calcul pur.
   Le flou de filé est la moyenne d'images réparties sur le temps de pose.
   Les images où la moto est hors champ ne sont pas rendues, mais comptent
   dans la moyenne : sur une pose longue, la moto n'est qu'un voile.
   ===================================================================== */

export interface SampleRequest {
  /** Position latérale (m) du milieu de la moto à l'instant t */
  x(t: number): number;
  speed: number; // m/s
  tSec: number; // milieu de la pose
  expose: number; // s, 0 : image instantanée
  pxPerM: number; // échelle de l'image à la distance de la moto
  half: number; // m : au-delà de cette distance à l'axe, la moto est hors champ
  max: number; // nombre maximal d'images rendues
}

export interface Samples {
  times: number[]; // instants à rendre (moto dans le champ)
  weight: number; // poids de chacun dans la moyenne
}

/** Écart visé entre deux images successives de la moto (px) : au-delà, le filé se décompose en fantômes */
export const STEP_PX = 1.25;

export function exposureTimes({ x, speed, tSec, expose, pxPerM, half, max }: SampleRequest): Samples {
  const visible = (t: number): boolean => Math.abs(x(t)) <= half;
  if (expose <= 0) return { times: visible(tSec) ? [tSec] : [], weight: 1 };
  const travel = speed * expose;
  // part de la pose que la moto passe au plus dans le champ : le plafond porte sur les images rendues
  const share = Math.min(1, 2 * half / travel);
  const n = Math.max(3, Math.ceil(Math.min(travel * pxPerM / STEP_PX, max / share)));
  const times: number[] = [];
  for (let k = 0; k < n; k++) {
    const t = tSec + expose * ((k + 0.5) / n - 0.5);
    if (visible(t)) times.push(t);
  }
  return { times, weight: 1 / n };
}
