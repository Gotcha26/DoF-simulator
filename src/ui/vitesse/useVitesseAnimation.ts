/* =====================================================================
   Volet Vitesse — animation du viseur : boucle requestAnimationFrame,
   pause quand le viseur n'est pas visible, image figée d'une pose.
   La boucle lit les dernières données dans une référence (pas de
   fermeture périmée) ; le dessin lui-même est dans draw.ts.
   ===================================================================== */
import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react';
import type { VitesseDerived } from '../../core/vitesse';
import { VH, VW, renderView, type LoopParams, type ViewContexts } from './draw';

// Repli sans IntersectionObserver (jsdom, navigateurs anciens) : volet masqué, nouvel essai toutes les 500 ms
const PAUSE_MS = 500;

/** Commandes de l'animation, stables d'un rendu à l'autre (utilisées par le déclencheur) */
export interface VitesseAnimation {
  /** Période d'alignement des trois motos (s), pour les réglages courants */
  alignT(): number;
  /** Le viseur est-il affiché (volet non masqué) ? Vérification immédiate, sans attendre l'IntersectionObserver */
  shown(): boolean;
  /** Dessine la pose (moyenne d'images sur le temps de pose) centrée sur tSec et fige le viseur */
  freeze(tSec: number): void;
  /** Rend la main à l'animation */
  unfreeze(): void;
}

interface Options {
  /** Faux tant que la disponibilité du contexte 2D n'est pas établie (ou s'il manque) */
  enabled: boolean;
  viewRef: RefObject<HTMLCanvasElement | null>;
  der: VitesseDerived;
  lp: LoopParams;
  /** Appelé quand le volet est masqué (onglet Netteté) : le déclencheur annule sa prise de vue */
  onHidden(): void;
}

interface Live {
  der: VitesseDerived;
  lp: LoopParams;
  onHidden(): void;
  frozen: number | null; // instant de la pose figée, ou null si l'animation tourne
  ctx: ViewContexts | null;
}

export function useVitesseAnimation({ enabled, viewRef, der, lp, onHidden }: Options): VitesseAnimation {
  const live = useRef<Live>({ der, lp, onHidden, frozen: null, ctx: null });
  useLayoutEffect(() => {
    live.current.der = der;
    live.current.lp = lp;
    live.current.onHidden = onHidden;
  }, [der, lp, onHidden]);

  // Animation : démarrée quand le viseur est visible, suspendue sinon, arrêtée au démontage
  useEffect(() => {
    if (!enabled) return;
    const canvas = viewRef.current;
    const view = canvas?.getContext('2d');
    const accCanvas = document.createElement('canvas'), tmpCanvas = document.createElement('canvas');
    accCanvas.width = tmpCanvas.width = VW;
    accCanvas.height = tmpCanvas.height = VH;
    const acc = accCanvas.getContext('2d'), tmp = tmpCanvas.getContext('2d');
    if (!canvas || !view || !acc || !tmp) return;
    const L = live.current;
    const ctx: ViewContexts = { view, acc, tmp };
    L.ctx = ctx;
    // Première image tout de suite, même si la boucle attend la visibilité
    renderView(ctx, L.der, L.lp, performance.now() / 1000, 0);

    const observed = typeof IntersectionObserver === 'function';
    let raf = 0, retry = 0, running = false;
    const frame = (now: number) => {
      if (!running) return;
      // Repli : volet masqué (taille nulle) → pas de dessin, prise de vue annulée, nouvel essai plus tard
      if (!observed && canvas.getBoundingClientRect().width === 0) {
        L.onHidden();
        retry = window.setTimeout(() => { raf = requestAnimationFrame(frame); }, PAUSE_MS);
        return;
      }
      if (L.frozen === null) renderView(ctx, L.der, L.lp, now / 1000, 0);
      raf = requestAnimationFrame(frame);
    };
    const start = () => {
      if (running) return;
      running = true;
      raf = requestAnimationFrame(frame);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
      clearTimeout(retry);
    };

    let io: IntersectionObserver | null = null;
    if (observed) {
      io = new IntersectionObserver((entries) => {
        const e = entries[entries.length - 1];
        if (e.isIntersecting) {
          start();
        } else {
          stop();
          // Taille nulle = volet masqué (et non simplement défilé hors de l'écran) : comme l'original au changement d'onglet
          if (e.boundingClientRect.width === 0) L.onHidden();
        }
      });
      io.observe(canvas);
    } else {
      start();
    }

    return () => {
      stop();
      io?.disconnect();
      L.ctx = null;
    };
  }, [enabled, viewRef]);

  return useMemo<VitesseAnimation>(() => ({
    alignT: () => live.current.lp.alignT,
    shown: () => {
      // checkVisibility : faux sous un ancêtre display: none (volet masqué) ; absent de jsdom → visible
      const c = viewRef.current;
      return !c || typeof c.checkVisibility !== 'function' || c.checkVisibility();
    },
    freeze: (tSec) => {
      const L = live.current;
      L.frozen = tSec;
      if (L.ctx) renderView(L.ctx, L.der, L.lp, tSec, L.der.t);
    },
    unfreeze: () => { live.current.frozen = null; },
  }), [viewRef]);
}
