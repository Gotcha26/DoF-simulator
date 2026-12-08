/* =====================================================================
   Écriture des IL au cran de 1/3, commune aux langues : « +1/3 », « −2 »,
   « −1 1/3 » (espaces insécables), « 0 ». Hors cran (alignement exact
   sur A, par exemple), renvoie null : la langue écrit alors des décimales.
   ===================================================================== */
import { NBSP } from './format';

export function thirdsText(il: number): string | null {
  const n = Math.round(il * 3);
  if (Math.abs(il * 3 - n) > 1e-6) return null;
  if (n === 0) return '0';
  const whole = Math.trunc(Math.abs(n) / 3);
  const rest = Math.abs(n) % 3;
  const body = whole === 0 ? `${rest}/3` : rest === 0 ? `${whole}` : `${whole}${NBSP}${rest}/3`;
  return `${n > 0 ? '+' : '−'}${body}`;
}
