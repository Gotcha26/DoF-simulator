import { useCallback, useEffect, useState } from 'react';

// Onglet actif porté par le hash (`#nettete`, `#vitesse`), comme le contrat iframe APG
export function useHashTab(tabs: string[]): [string, (t: string) => void] {
  // Lit le hash ; s'il est inconnu ou vide, retombe sur le premier onglet et corrige l'URL
  const lire = useCallback((): string => {
    const h = window.location.hash.slice(1);
    if (tabs.includes(h)) return h;
    window.history.replaceState(null, '', '#' + tabs[0]);
    return tabs[0];
  }, [tabs]);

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
