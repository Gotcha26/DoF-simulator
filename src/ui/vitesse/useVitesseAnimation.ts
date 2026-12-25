/* =====================================================================
   Volet Vitesse — animation : boucle requestAnimationFrame commune au
   viseur et à la vue de dessus, pause quand aucun des deux n'est visible,
   image figée d'une pose.
   La boucle lit les dernières données dans une référence (pas de
   fermeture périmée). L'image du viseur vient du rendu 3D
   (render/speed-scene.ts), chargé au premier affichage du volet ; le
   dessin 2D de draw.ts le remplace pendant le chargement, et sans 3D.
   ===================================================================== */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import type { VitesseDerived } from '../../core/vitesse';
import type { SpeedRenderer } from '../../render/speed-scene';
import { webglAvailable } from '../../render/support';
import { VH, VW, renderView, type LoopParams, type ViewContexts } from './draw';

// Repli sans IntersectionObserver (jsdom, navigateurs anciens) : volet masqué, nouvel essai toutes les 500 ms
const PAUSE_MS = 500;

/** Largeur du canevas du viseur en 3D : celle affichée, en pixels d'écran, dans ces bornes (multiple de 3 : format 3:2) */
const VIEW_PX = { min: VW, max: 1620 };

/** Rendu 3D du viseur : 'loading' (dessin 2D en attendant), 'ready', ou 'off' (dessin 2D) */
export type SceneState = 'loading' | 'ready' | 'off';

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
  held: boolean; // noir de viseur : arrêté, pose pas encore dessinée
  ctx: ViewContexts | null;
  renderer: SpeedRenderer | null; // rendu 3D, une fois chargé
}

/** Image du viseur : rendu 3D s'il est prêt, sinon dessin 2D */
function paintView(L: Live, tSec: number, expose: number): void {
  if (!L.ctx) return;
  const { canvas } = L.ctx.view;
  if (!L.renderer) { renderView(L.ctx, L.der, L.lp, tSec, expose); return; }
  const shown = canvas.clientWidth * (window.devicePixelRatio || 1);
  if (shown > 0) {
    const w = Math.round(Math.min(VIEW_PX.max, Math.max(VIEW_PX.min, shown)) / 3) * 3;
    if (canvas.width !== w) { canvas.width = w; canvas.height = w * 2 / 3; }
  }
  L.renderer.render(L.ctx.view, L.der, L.lp, tSec, expose);
}

export function useVitesseAnimation({ enabled, viewRef, topRef, der, lp, onFrame, onHidden }: Options): { scene: SceneState; animation: VitesseAnimation } {
  const live = useRef<Live>({ der, lp, onHidden, onFrame, frozen: null, held: false, ctx: null, renderer: null });
  const [scene, setScene] = useState<SceneState>('off');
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
      paintView(L, tSec, 0);
      L.onFrame(tSec);
    };

    // Rendu 3D : module et ressources chargés au premier affichage du volet, pas avant
    let alive = true, requested = false;
    const repaint = () => {
      if (L.frozen !== null && !L.held) paintView(L, L.frozen, L.der.t);
    };
    const drop = () => { // contexte 3D perdu : retour au dessin 2D
      L.renderer = null;
      canvas.width = VW;
      canvas.height = VH;
      if (!alive) return;
      setScene('off');
      repaint();
    };
    const loadScene = () => {
      if (requested) return;
      requested = true;
      if (!webglAvailable()) return;
      setScene('loading');
      import('../../render/speed-scene')
        .then((m) => m.createSpeedRenderer(drop))
        .then((r) => {
          if (!alive) { r.dispose(); return; }
          L.renderer = r;
          setScene('ready');
          repaint();
        })
        .catch((e: unknown) => {
          console.error('Viseur 3D indisponible, dessin 2D conservé :', e);
          if (alive) setScene('off');
        });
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
      if (!observed) loadScene();
      if (L.frozen === null) draw(now / 1000);
      raf = requestAnimationFrame(frame);
    };
    const start = () => {
      if (running) return;
      running = true;
      if (canvas.getBoundingClientRect().width > 0) loadScene();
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
      alive = false;
      L.renderer?.dispose();
      L.renderer = null;
      L.ctx = null;
    };
  }, [enabled, viewRef, topRef]);

  const animation = useMemo<VitesseAnimation>(() => ({
    alignT: () => live.current.lp.alignT,
    shown: () => {
      // checkVisibility : faux sous un ancêtre display: none (volet masqué) ; absent de jsdom → visible
      const c = viewRef.current;
      return !c || typeof c.checkVisibility !== 'function' || c.checkVisibility();
    },
    hold: (tSec) => {
      const L = live.current;
      L.frozen = tSec;
      L.held = true;
      L.onFrame(tSec);
    },
    freeze: (tSec) => {
      const L = live.current;
      L.frozen = tSec;
      L.held = false;
      if (L.ctx) {
        paintView(L, tSec, L.der.t);
        L.onFrame(tSec);
      }
    },
    unfreeze: () => { live.current.frozen = null; live.current.held = false; },
  }), [viewRef]);
  return { scene, animation };
}
