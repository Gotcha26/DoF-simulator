import { useCallback, useEffect, useState } from 'react';

export type Theme = 'light' | 'dark';

const CLE_THEME = 'dof-theme';

function themeInitial(): Theme {
  try {
    const v = localStorage.getItem(CLE_THEME);
    if (v === 'light' || v === 'dark') return v;
  } catch {
    // localStorage indisponible : on retombe sur la préférence système
  }
  const prefereSombre =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  return prefereSombre ? 'dark' : 'light';
}

// Thème appliqué sur <html data-theme> ; le choix de l'utilisateur est persisté
export function useTheme(): [Theme, () => void] {
  const [theme, setTheme] = useState<Theme>(themeInitial);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const toggle = useCallback(() => {
    setTheme((courant) => {
      const suivant: Theme = courant === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem(CLE_THEME, suivant);
      } catch {
        // persistance facultative
      }
      return suivant;
    });
  }, []);

  return [theme, toggle];
}
