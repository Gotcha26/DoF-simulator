import { useState } from 'react';
import { DEFAULT_LENS_ZOOM, LENS_ZOOMS, type LensZoom } from '../../render/lens';

const CLE_ZOOM = 'dof-loupe-zoom';
const CLE_ZONE = 'dof-loupe-zone';

// localStorage peut être absent ou lever une exception : la persistance est facultative
function lire(cle: string): string | null {
  try {
    return localStorage.getItem(cle);
  } catch {
    return null;
  }
}

function ecrire(cle: string, valeur: string): void {
  try {
    localStorage.setItem(cle, valeur);
  } catch {
    // persistance facultative
  }
}

export interface LoupeChoix {
  zoom: LensZoom;
  showZone: boolean;
  setZoom(z: LensZoom): void;
  setShowZone(v: boolean): void;
}

/** Grossissement de la loupe et marquage de la zone nette dans celle-ci, mémorisés. */
export function useLoupeSettings(): LoupeChoix {
  const [zoom, setZoomState] = useState<LensZoom>(
    () => LENS_ZOOMS.find((z) => String(z) === lire(CLE_ZOOM)) ?? DEFAULT_LENS_ZOOM,
  );
  const [showZone, setShowZoneState] = useState(() => lire(CLE_ZONE) !== 'off');

  return {
    zoom,
    showZone,
    setZoom(z) {
      setZoomState(z);
      ecrire(CLE_ZOOM, String(z));
    },
    setShowZone(v) {
      setShowZoneState(v);
      ecrire(CLE_ZONE, v ? 'on' : 'off');
    },
  };
}
