/* =====================================================================
   Volet Vitesse — animation : boucle requestAnimationFrame commune au
   viseur et à la vue de dessus, pause quand aucun des deux n'est visible,
   image figée d'une pose.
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
  /** Noir de viseur : la vue de dessus, qui reste visible, s'arrête à l'instant de la photo */
  hold(tSec: number): void;
  /** Dessine la pose (moyenne d'images sur le temps de pose) centrée sur tSec et fige le viseur */
  freeze(tSec: number): void;
  /** Rend la main à l'animation */
  unfreeze(): void;
}

interface Options {
  /** Faux tant que la disponibilité du contexte 2D n'est pas établie (ou s'il manque) */
  enabled: boolean;
  viewRef: RefObject<HTMLCanvasElement | null>;
  /** Canevas de la vue de dessus : sa visibilité suffit à faire tourner la boucle */
  topRef: RefObject<HTMLCanvasElement | null>;
  der: VitesseDerived;
  lp: LoopParams;
  /** Appelé après chaque image du viseur, avec son instant */
  onFrame(tSec: number): void;
  /** Appelé quand le volet est masqué (onglet Netteté) : le déclencheur annule sa prise de vue */
  onHidden(): void;
}

interface Live {
  der: VitesseDerived;
  lp: LoopParams;
  onHidden(): void;
  onFrame(tSec: number): void;
  frozen: number | null; // instant de la pose figée, ou null si l'animation tourne
  ctx: ViewContexts | null;
}

export function useVitesseAnimation({ enabled, viewRef, topRef, der, lp, onFrame, onHidden }: Options): VitesseAnimation {
  const live = useRef<Live>({ der, lp, onHidden, onFrame, frozen: null, ctx: null });
  useLayoutEffect(() => {
    live.current.der = der;
    live.current.lp = lp;
    live.current.onHidden = onHidden;
    live.current.onFrame = onFrame;
  }, [der, lp, onHidden, onFrame]);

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
    const draw = (tSec: number) => {
      renderView(ctx, L.der, L.lp, tSec, 0);
      L.onFrame(tSec);
    };
    draw(performance.now() / 1000);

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
      if (L.frozen === null) draw(now / 1000);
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
      const visible = new Set<Element>();
      io = new IntersectionObserver((entries) => {
        let hidden = false;
        for (const e of entries) {
          if (e.isIntersecting) visible.add(e.target);
          else visible.delete(e.target);
          // Taille nulle = volet masqué (et non simplement défilé hors de l'écran) : comme l'original au changement d'onglet
          hidden ||= e.boundingClientRect.width === 0;
        }
        if (visible.size > 0) {
          start();
        } else {
          stop();
          if (hidden) L.onHidden();
        }
      });
      io.observe(canvas);
      if (topRef.current) io.observe(topRef.current);
    } else {
      start();
    }

    return () => {
      stop();
      io?.disconnect();
      L.ctx = null;
    };
  }, [enabled, viewRef, topRef]);

  return useMemo<VitesseAnimation>(() => ({
    alignT: () => live.current.lp.alignT,
    shown: () => {
      // checkVisibility : faux sous un ancêtre display: none (volet masqué) ; absent de jsdom → visible
      const c = viewRef.current;
      return !c || typeof c.checkVisibility !== 'function' || c.checkVisibility();
    },
    hold: (tSec) => {
      const L = live.current;
      L.frozen = tSec;
      L.onFrame(tSec);
    },
    freeze: (tSec) => {
      const L = live.current;
      L.frozen = tSec;
      if (L.ctx) {
        renderView(L.ctx, L.der, L.lp, tSec, L.der.t);
        L.onFrame(tSec);
      }
    },
    unfreeze: () => { live.current.frozen = null; },
  }), [viewRef]);
}
