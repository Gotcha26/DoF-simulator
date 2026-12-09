/**
 * Seuils de disposition, en px CSS, mesurés sur la largeur du CONTENU de #root (et non sur celle de la fenêtre).
 * Ce sont les anciens seuils de fenêtre (800, 1 400, 600, 1 000) moins 32 px de marge intérieure de #root
 * et environ 15,3 px de barre de défilement classique (mesuré : #root contient 752,667 px dans une fenêtre
 * de 800 px), arrondis vers le bas : la disposition d'une fenêtre donnée ne change donc pas.
 * Seuls ceux que le JS lit sont ici ; mêmes valeurs que les `@container` de nettete.css : à tenir ensemble.
 * Vitesse n'a que des règles CSS : `@container (max-width: 552px)` et `(min-width: 952px)` dans vitesse.css.
 */
export const BREAKPOINTS = {
  /** Netteté : en dessous, disposition étroite (une scène à la fois) ; au-dessus, « bureau » (@container min-width). */
  narrow: 752,
  /** Netteté : à partir de là, disposition large (colonnes A | B). */
  wide: 1352,
} as const;
