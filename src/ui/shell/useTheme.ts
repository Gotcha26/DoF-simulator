import { useCallback, useEffect, useLayoutEffect, useState } from 'react';

export type Theme = 'light' | 'dark';

const CLE_THEME = 'dof-theme';
const REQUETE_SOMBRE = '(prefers-color-scheme: dark)';

// Choix explicite mémorisé ; null s'il n'y en a pas (ou si localStorage est indisponible)
function choixMemorise(): Theme | null {
  try {
    const v = localStorage.getItem(CLE_THEME);
    if (v === 'light' || v === 'dark') return v;
  } catch {
    // localStorage indisponible : on retombe sur la préférence système
  }
  return null;
}

function themeSysteme(): Theme {
  const prefereSombre = typeof window.matchMedia === 'function' && window.matchMedia(REQUETE_SOMBRE).matches;
  return prefereSombre ? 'dark' : 'light';
}

// Thème appliqué sur <html data-theme> ; le choix de l'utilisateur est persisté.
// Un script en ligne d'index.html pose déjà data-theme avant le premier rendu (pas de flash) ;
// tant qu'aucun choix n'est mémorisé, le thème suit celui du système, même en cours de visite.
export function useTheme(): [Theme, () => void] {
  const [theme, setTheme] = useState<Theme>(() => choixMemorise() ?? themeSysteme());

  // Avant la peinture : aucune image avec l'ancien thème
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(REQUETE_SOMBRE);
    if (typeof mq.addEventListener !== 'function') return;
    const suivre = (e: MediaQueryListEvent) => {
      if (choixMemorise() === null) setTheme(e.matches ? 'dark' : 'light');
    };
    mq.addEventListener('change', suivre);
    return () => mq.removeEventListener('change', suivre);
  }, []);

  // L'écriture dans localStorage se fait ici, pas dans la fonction de mise à jour (qui doit rester pure)
  const toggle = useCallback(() => {
    const suivant: Theme = theme === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem(CLE_THEME, suivant);
    } catch {
      // persistance facultative
    }
    setTheme(suivant);
  }, [theme]);

  return [theme, toggle];
}
