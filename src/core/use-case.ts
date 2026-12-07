/* =====================================================================
   Étiquettes de cas d'usage — calcul pur : colonne dérivée → étiquette
   ou null quand aucune n'est franche. Table évaluée dans l'ordre ; les
   textes affichés vivent dans i18n/. Aucun accès au DOM.

   L'étiquette décrit le rendu de profondeur de champ : elle s'appuie sur la
   focale ET l'ouverture équivalentes (fEq, NEq), pas sur l'ouverture réelle.
   Deux colonnes équivalentes reçoivent donc la même étiquette.
     macro    : dist < 0,5 m
     sport    : fEq >= 200
     portrait : fEq 70-135, NEq <= 2,8, dist 1-5 m
     paysage  : fEq <= 35, NEq >= 8, dist >= min(5 m, hyperfocale)
     rue      : fEq 28-50, NEq 4-8, dist 2-10 m
   ===================================================================== */
import type { Column } from './nettete';

export type UseCase = 'portrait' | 'paysage' | 'rue' | 'macro' | 'sport';

export function useCaseOf(col: Column): UseCase | null {
  const { fEq, NEq, dist, hyper } = col;
  if (dist < 0.5) return 'macro';
  if (fEq >= 200) return 'sport';
  if (fEq >= 70 && fEq <= 135 && NEq <= 2.8 && dist >= 1 && dist <= 5) return 'portrait';
  if (fEq <= 35 && NEq >= 8 && dist >= Math.min(5, hyper)) return 'paysage';
  if (fEq >= 28 && fEq <= 50 && NEq >= 4 && NEq <= 8 && dist >= 2 && dist <= 10) return 'rue';
  return null;
}
