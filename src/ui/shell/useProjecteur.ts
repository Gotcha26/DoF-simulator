import { useCallback, useLayoutEffect, useState } from 'react';

const CLE_PROJECTEUR = 'dof-projecteur';

// Choix mémorisé ; faux s'il n'y en a pas ou si localStorage est indisponible
function choixMemorise(): boolean {
  try {
    return localStorage.getItem(CLE_PROJECTEUR) === 'on';
  } catch {
    return false;
  }
}

// Mode « vidéoprojecteur » : <html data-projecteur="on"> plafonne #root à 1 280 px (shell.css).
// Un script en ligne d'index.html pose déjà l'attribut avant le premier rendu (pas de flash) ;
// le choix de l'utilisateur est persisté, inactif tant qu'il n'a rien choisi.
export function useProjecteur(): [boolean, () => void] {
  const [actif, setActif] = useState<boolean>(choixMemorise);

  // Avant la peinture : aucune image avec l'ancien plafond
  useLayoutEffect(() => {
    if (actif) document.documentElement.dataset.projecteur = 'on';
    else delete document.documentElement.dataset.projecteur;
  }, [actif]);

  // L'écriture dans localStorage se fait ici, pas dans la fonction de mise à jour (qui doit rester pure)
  const toggle = useCallback(() => {
    try {
      localStorage.setItem(CLE_PROJECTEUR, actif ? 'off' : 'on');
    } catch {
      // persistance facultative
    }
    setActif(!actif);
  }, [actif]);

  return [actif, toggle];
}
