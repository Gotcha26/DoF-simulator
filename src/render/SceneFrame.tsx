/* =====================================================================
   Cadre de la scène 3D, ce que l'interface utilise : vérifie WebGL,
   charge la vue à la demande (three.js dans un fragment séparé) et
   affiche un message en cas d'absence de WebGL, de chargement ou d'échec.
   ===================================================================== */
import { Component, Suspense, lazy, useCallback, useLayoutEffect, useRef, useState, type JSX, type ReactNode, type RefObject } from 'react';
import { useI18n } from '../i18n';
import type { FrameSize, SceneViewProps } from './SceneView';
import { markScene } from './release';
import * as support from './support';

const SceneView = lazy(() => import('./SceneView'));

/**
 * Taille rendue du cadre, suivie par ResizeObserver ; null sans ResizeObserver (jsdom) ou avant la première mesure.
 * Le cadre mesure lui-même sa taille et l'impose en pixels à la vue 3D : la mesure automatique de react-three-fiber
 * se faisait parfois avant que la rangée partagée de la disposition large ne soit posée (Firefox), sans notification
 * ensuite, et le canevas de B gardait la hauteur de A.
 */
function useFrameSize(ref: RefObject<HTMLDivElement | null>): FrameSize | null {
  const [size, setSize] = useState<FrameSize | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0]?.contentRect;
      if (r && r.width > 0 && r.height > 0) setSize({ w: r.width, h: r.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return size;
}

let frames = 0; // cadres à l'écran

/** Signale la scène choisie au suivi des chargements, hors du périmètre de Suspense : elle vaut aussi pendant l'attente. */
function useSceneMark(key: string): void {
  markScene(key);
  const latest = useRef(key);
  latest.current = key;
  useLayoutEffect(() => {
    frames++;
    markScene(latest.current);
    return () => {
      if (--frames === 0) markScene('');
    };
  }, []);
}

function Message({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="scene-message">
      {children}
    </p>
  );
}

interface BoundaryProps {
  fallback: ReactNode;
  children: ReactNode;
  /** Quand cette clé change, un échec précédent est oublié et la scène est retentée. */
  resetKey: string;
}

interface BoundaryState {
  failed: boolean;
  resetKey: string;
}

/**
 * Périmètre d'erreur : une ressource introuvable ou un shader rejeté n'emporte pas l'interface.
 * Changer de sujet ou de décor (resetKey) relance la scène. Pas de `key` sur le périmètre :
 * il remonterait le canevas (nouveau contexte WebGL) à chaque changement de décor.
 */
class SceneErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { failed: false, resetKey: this.props.resetKey };

  static getDerivedStateFromError(): Partial<BoundaryState> {
    return { failed: true };
  }

  static getDerivedStateFromProps(props: BoundaryProps, state: BoundaryState): Partial<BoundaryState> | null {
    return props.resetKey !== state.resetKey ? { failed: false, resetKey: props.resetKey } : null;
  }

  /**
   * Un sujet quitté avant l'échec de son chargement fait remonter son erreur après le changement : elle
   * tomberait sur le sujet suivant. Une première erreur par clé déclenche donc une seconde tentative ;
   * si le sujet courant est réellement en échec, l'erreur revient aussitôt et le message reste affiché.
   */
  private retriedKey: string | null = null;

  componentDidCatch(): void {
    if (this.retriedKey === this.props.resetKey) return;
    this.retriedKey = this.props.resetKey;
    this.setState({ failed: false });
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export function SceneFrame({
  label,
  aspect,
  ...view
}: SceneViewProps & { label: string; aspect: number }): JSX.Element {
  const { t } = useI18n();
  useSceneMark(`${view.subject}|${view.decor}`);
  // détection une seule fois, au montage
  const [webgl] = useState(() => support.webglAvailable());
  // contexte WebGL retiré par le navigateur : définitif jusqu'au rechargement de la page
  const [lost, setLost] = useState(false);
  const onContextLost = useCallback(() => setLost(true), []);
  const frameRef = useRef<HTMLDivElement>(null);
  const size = useFrameSize(frameRef);
  let content: ReactNode;
  if (!webgl) content = <Message>{t('render.unavailable')}</Message>;
  else if (lost) content = <Message>{t('render.contextLost')}</Message>;
  else {
    content = (
      <SceneErrorBoundary resetKey={`${view.subject}-${view.decor}`} fallback={<Message>{t('render.assetsError')}</Message>}>
        <Suspense fallback={<Message>{t('render.loading')}</Message>}>
          <SceneView {...view} size={size} onContextLost={onContextLost} />
        </Suspense>
      </SceneErrorBoundary>
    );
  }
  return (
    // le ratio est celui du capteur : c'est le cadre qui l'impose, le canevas en suit la taille
    <div ref={frameRef} className="scene-frame" role="group" aria-label={label} style={{ aspectRatio: String(aspect) }}>
      {content}
    </div>
  );
}
