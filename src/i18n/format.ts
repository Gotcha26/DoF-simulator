// Formatage des nombres : port typé de simulateur-nettete/js/common.js,
// avec la langue (`tag`) et le système d'unités en paramètres.

export type Units = 'metric' | 'imperial';
export const NBSP = ' ';

export interface Format {
  /** Système d'unités de ce formateur (les phrases en dérivent leurs propres unités). */
  readonly units: Units;
  fmt(x: number, sig?: number): string;
  fmtDist(m: number): string;
  /** Étiquette de graduation : fmtDist en métrique, deux chiffres significatifs au plus en impérial. */
  fmtTick(m: number): string;
  fmtAperture(N: number): string;
  fmtShutter(t: number): string;
  fmtPct(x: number, sig?: number): string;
}

const M_PAR_PIED = 0.3048;

// Ouvertures par tiers de stop, avec les valeurs de convention
// (2^(k/6) arrondi : 1,26 → f/1,2 ; 22,6 → f/22 ; 28,5 → f/29)
const STOP_LABELS = [
  1, 1.1, 1.2, 1.4, 1.6, 1.8, 2, 2.2, 2.5, 2.8, 3.2, 3.5, 4, 4.5, 5, 5.6, 6.3, 7.1, 8, 9, 10, 11,
  13, 14, 16, 18, 20, 22, 25, 29, 32, 36, 40, 45, 51, 57, 64,
];

export function makeFormat(tag: string, units: Units): Format {
  // Nombre à `sig` chiffres significatifs, décimale selon la langue, sans zéros inutiles
  function fmt(x: number, sig = 3): string {
    if (!Number.isFinite(x)) return '∞';
    if (x === 0) return '0';
    const mag = Math.floor(Math.log10(Math.abs(x)));
    const dec = Math.max(0, sig - 1 - mag);
    // Au-delà de `sig` chiffres entiers, arrondir aussi à gauche de la virgule (8025 → 8030)
    const step = mag >= sig ? Math.pow(10, mag - sig + 1) : 0;
    const r = step ? Math.sign(x) * Math.round(Math.abs(x) / step) * step : Number(x.toFixed(dec));
    return r.toLocaleString(tag, { minimumFractionDigits: 0, maximumFractionDigits: dec, useGrouping: false });
  }

  function fmtDistMetric(m: number): string {
    if (m < 0.5) return `${fmt(m * 100, 2)}${NBSP}cm`; // sous 50 cm, on parle en centimètres
    if (m >= 100) return `${Math.round(m)}${NBSP}m`;
    if (m >= 10) return `${fmt(m, 2)}${NBSP}m`;
    return `${fmt(m, 3)}${NBSP}m`;
  }

  function fmtDistImperial(m: number): string {
    const ft = m / M_PAR_PIED;
    if (ft < 1) return `${fmt(ft * 12, 2)}${NBSP}in`; // sous 1 ft, on parle en pouces
    if (ft >= 100) return `${Math.round(ft)}${NBSP}ft`;
    if (ft >= 10) return `${fmt(ft, 2)}${NBSP}ft`;
    return `${fmt(ft, 3)}${NBSP}ft`;
  }

  function fmtDist(m: number): string {
    if (!Number.isFinite(m)) return '∞';
    return units === 'imperial' ? fmtDistImperial(m) : fmtDistMetric(m);
  }

  // Graduations : en impérial, les conversions de valeurs rondes donnent trois chiffres (1,64 ft) ; deux suffisent
  function fmtTick(m: number): string {
    if (!Number.isFinite(m) || units === 'metric') return fmtDist(m);
    const ft = m / M_PAR_PIED;
    if (ft < 1) return `${fmt(ft * 12, 2)}${NBSP}in`;
    return `${fmt(ft, 2)}${NBSP}ft`;
  }

  function fmtAperture(N: number): string {
    // Une ouverture qui tombe sur un cran (à 1 % près) s'affiche sous sa valeur de convention
    const k = Math.round(6 * Math.log2(N));
    let v = N < 10 ? Math.round(N * 10) / 10 : Math.round(N);
    if (k >= 0 && k < STOP_LABELS.length && Math.abs(N / Math.pow(2, k / 6) - 1) < 0.01) v = STOP_LABELS[k];
    return `f/${v.toLocaleString(tag, { maximumFractionDigits: 1, useGrouping: false })}`;
  }

  function fmtShutter(t: number): string {
    if (t < 1) return `1/${Math.round(1 / t)}${NBSP}s`;
    return `${fmt(t, 2)}${NBSP}s`;
  }

  function fmtPct(x: number, sig = 2): string {
    return `${fmt(x * 100, sig)}${NBSP}%`;
  }

  return { units, fmt, fmtDist, fmtTick, fmtAperture, fmtShutter, fmtPct };
}
