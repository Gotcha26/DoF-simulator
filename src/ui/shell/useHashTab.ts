import { useCallback, useEffect, useState } from 'react';

// Onglet actif porté par le hash (`#programme`, `#nettete`, `#vitesse`), comme le contrat iframe APG
export function useHashTab(tabs: string[]): [string, (t: string) => void] {
  // Clé stable : un tableau recréé à chaque rendu (non mémoïsé) ne réinscrit pas l'écouteur
  const tabsKey = tabs.join('|');

  // Lit le hash ; s'il est inconnu ou vide, retombe sur le premier onglet et corrige l'URL
  const lire = useCallback((): string => {
    const liste = tabsKey.split('|');
    const h = window.location.hash.slice(1);
    if (liste.includes(h)) return h;
    window.history.replaceState(null, '', '#' + liste[0]);
    return liste[0];
  }, [tabsKey]);

  const [active, setActiveState] = useState<string>(lire);

  useEffect(() => {
    const surHashchange = () => setActiveState(lire());
    window.addEventListener('hashchange', surHashchange);
    return () => window.removeEventListener('hashchange', surHashchange);
  }, [lire]);

  // Écrire le hash déclenche `hashchange`, qui met l'état à jour
  const setActive = useCallback((t: string) => {
    window.location.hash = t;
  }, []);

  return [active, setActive];
}
