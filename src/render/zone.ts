/** Limites de la zone nette d'une scène, le long de l'axe de visée (mètres). */
export interface ZoneLimits {
  near: number;
  far: number; // Infinity admis (mise au point à l'hyperfocale ou au-delà)
}

/** Uniformes du shader de marquage : une limite lointaine infinie (ou non finie) devient 1e9 m. */
export function zoneUniforms(z: ZoneLimits): { zNear: number; zFar: number } {
  return { zNear: z.near, zFar: Number.isFinite(z.far) ? z.far : 1e9 };
}
