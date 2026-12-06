/* =====================================================================
   Cadre de la scène 3D, ce que l'interface utilise : vérifie WebGL,
   charge la vue à la demande (three.js dans un fragment séparé) et
   affiche un message en cas d'absence de WebGL, de chargement ou d'échec.
   ===================================================================== */
import { Component, Suspense, lazy, useState, type JSX, type ReactNode } from 'react';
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

/** Périmètre d'erreur : une ressource introuvable ou un shader rejeté n'emporte pas l'interface. */
class SceneErrorBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export function SceneFrame({ label, ...view }: SceneViewProps & { label: string }): JSX.Element {
  const { t } = useI18n();
  // détection une seule fois, au montage
  const [webgl] = useState(() => support.webglAvailable());
  return (
    <div className="scene-frame" role="group" aria-label={label} style={{ aspectRatio: String(view.aspect) }}>
      {webgl ? (
        <SceneErrorBoundary fallback={<Message>{t('render.assetsError')}</Message>}>
          <Suspense fallback={<Message>{t('render.loading')}</Message>}>
            <SceneView {...view} />
          </Suspense>
        </SceneErrorBoundary>
      ) : (
        <Message>{t('render.unavailable')}</Message>
      )}
    </div>
  );
}
