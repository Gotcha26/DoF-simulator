/* =====================================================================
   Étiquettes de cas d'usage — calcul pur : colonne dérivée → étiquette
   ou null quand aucune n'est franche. Table évaluée dans l'ordre ; les
   textes affichés vivent dans i18n/. Aucun accès au DOM.
   ===================================================================== */
import type { Column } from './nettete';

export type UseCase = 'portrait' | 'paysage' | 'rue' | 'macro' | 'sport';

export function useCaseOf(col: Column): UseCase | null {
  const { fEq, N, dist, hyper } = col;
  if (dist < 0.5) return 'macro';
  if (fEq >= 200) return 'sport';
  if (fEq >= 70 && fEq <= 135 && N <= 2.8 && dist >= 1 && dist <= 5) return 'portrait';
  if (fEq <= 35 && N >= 8 && dist >= Math.min(5, hyper)) return 'paysage';
  if (fEq >= 28 && fEq <= 50 && N >= 4 && N <= 8 && dist >= 2 && dist <= 10) return 'rue';
  return null;
}
