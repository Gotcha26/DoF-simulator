/* =====================================================================
   Cadre de la scène 3D, ce que l'interface utilise : vérifie WebGL,
   charge la vue à la demande (three.js dans un fragment séparé) et
   affiche un message en cas d'absence de WebGL, de chargement ou d'échec.
   ===================================================================== */
import { Component, Suspense, lazy, useCallback, useState, type JSX, type ReactNode } from 'react';
import { useI18n } from '../i18n';
import type { SceneViewProps } from './SceneView';
import * as support from './support';

const SceneView = lazy(() => import('./SceneView'));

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
  // détection une seule fois, au montage
  const [webgl] = useState(() => support.webglAvailable());
  // contexte WebGL retiré par le navigateur : définitif jusqu'au rechargement de la page
  const [lost, setLost] = useState(false);
  const onContextLost = useCallback(() => setLost(true), []);
  let content: ReactNode;
  if (!webgl) content = <Message>{t('render.unavailable')}</Message>;
  else if (lost) content = <Message>{t('render.contextLost')}</Message>;
  else {
    content = (
      <SceneErrorBoundary resetKey={`${view.subject}-${view.decor}`} fallback={<Message>{t('render.assetsError')}</Message>}>
        <Suspense fallback={<Message>{t('render.loading')}</Message>}>
          <SceneView {...view} onContextLost={onContextLost} />
        </Suspense>
      </SceneErrorBoundary>
    );
  }
  return (
    // le ratio est celui du capteur : c'est le cadre qui l'impose, le canevas en suit la taille
    <div className="scene-frame" role="group" aria-label={label} style={{ aspectRatio: String(aspect) }}>
      {content}
    </div>
  );
}
