/* =====================================================================
   Pictogrammes des boutons de l'écran Netteté. Décoratifs (le libellé
   reste le nom du bouton) et tracés en currentColor : ils suivent le thème.
   ===================================================================== */
import type { JSX, ReactNode } from 'react';

function Icon({ children }: { children: ReactNode }): JSX.Element {
  return (
    <svg
      className="nt-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

/** Viseur : les quatre coins d'un cadre et le collimateur central. */
export const ViewfinderIcon = (): JSX.Element => (
  <Icon>
    <path d="M3 8V5h4M17 5h4v3M21 16v3h-4M7 19H3v-3" />
    <circle cx="12" cy="12" r="2.5" />
  </Icon>
);

/** Zone nette : un sujet entre les deux limites de netteté. */
export const ZoneIcon = (): JSX.Element => (
  <Icon>
    <path d="M5 4v16M19 4v16" strokeDasharray="3 3.3" />
    <circle cx="12" cy="12" r="3.5" fill="currentColor" />
  </Icon>
);

/** Intervertir : deux flèches de sens opposés. */
export const SwapIcon = (): JSX.Element => (
  <Icon>
    <path d="M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4" />
  </Icon>
);
