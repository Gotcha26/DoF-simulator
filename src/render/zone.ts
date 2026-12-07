/** Limites de la zone nette d'une scène, le long de l'axe de visée (mètres). */
export interface ZoneLimits {
  near: number;
  far: number; // Infinity admis (mise au point à l'hyperfocale ou au-delà)
}
