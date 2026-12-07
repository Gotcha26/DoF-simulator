/* =====================================================================
   Vue 3D temps réel : canevas three.js, flou physique en deux passes,
   puis tonalité AgX. Chargée à la demande par SceneFrame (jamais
   importée directement par les tests : WebGL est absent de jsdom).
   ===================================================================== */
import { useEffect, useLayoutEffect, useMemo, useRef, type JSX } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { EffectComposer, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import type { LookParams, SceneParams } from './params';
import type { DecorId, SubjectId } from '../state/store';
import { DofSmoothEffect, PhysicalDofEffect, type DofParams } from './DofEffect';
import { renderDistance } from './catalog';
import { CameraRig, EYE, World } from './world';

export interface SceneViewProps {
  subject: SubjectId;
  decor: DecorId;
  // Pas de ratio ici : le cadre parent (SceneFrame) l'impose, le canevas suit sa taille
  params: SceneParams;
  look: LookParams; // exposition et teinte du rendu
  subjectDist: number;
  onPickFocus?(distM: number): void;
  onCanvas?(c: HTMLCanvasElement | null): void;
  /** Le navigateur a retiré le contexte WebGL (mémoire GPU, pilote, trop de contextes). */
  onContextLost?(): void;
}

function Dof(props: DofParams) {
  const effect = useMemo(() => new PhysicalDofEffect(192), []);
  const smooth = useMemo(() => new DofSmoothEffect(), []);
  const invalidate = useThree((s) => s.invalidate);
  // à chaque rendu React (paramètres changés) : uniformes mis à jour, nouvelle image demandée
  useLayoutEffect(() => {
    effect.setParams(props);
    smooth.setParams(props);
    invalidate();
  });
  return (
    <>
      <primitive object={effect} dispose={null} />
      <primitive object={smooth} dispose={null} />
    </>
  );
}

/** Transmet le canevas WebGL au parent (loupe), puis null au démontage. */
function CanvasReporter({ onCanvas }: { onCanvas?(c: HTMLCanvasElement | null): void }) {
  const canvas = useThree((s) => s.gl.domElement);
  const ref = useRef(onCanvas);
  ref.current = onCanvas;
  useEffect(() => {
    ref.current?.(canvas);
    return () => ref.current?.(null);
  }, [canvas]);
  return null;
}

/** Écoute la perte du contexte WebGL sur le canevas et la signale au parent. */
function ContextLossReporter({ onContextLost }: { onContextLost?(): void }) {
  const canvas = useThree((s) => s.gl.domElement);
  const ref = useRef(onContextLost);
  ref.current = onContextLost;
  useEffect(() => {
    const surPerte = () => ref.current?.();
    canvas.addEventListener('webglcontextlost', surPerte);
    return () => canvas.removeEventListener('webglcontextlost', surPerte);
  }, [canvas]);
  return null;
}

export default function SceneView(p: SceneViewProps): JSX.Element {
  const { params } = p;
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 2]} // densité plafonnée à 2 × l'écran (1,5 avant) : netteté de la loupe, coût GPU à juger (2026-12-07)
      // En absolu dans le cadre (.scene-frame, position: relative) : la taille mesurée est celle du cadre
      // en aspect-ratio, pas celle d'une rangée de grille partagée (disposition large, selon le navigateur)
      style={{ position: 'absolute', inset: 0 }}
      gl={{ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }}
      camera={{ position: [0, EYE, 0], fov: params.fovDeg, near: 0.08, far: 400 }}
    >
      <CanvasReporter onCanvas={p.onCanvas} />
      <ContextLossReporter onContextLost={p.onContextLost} />
      <CameraRig fovDeg={params.fovDeg} />
      <World
        subject={p.subject}
        decor={p.decor}
        subjectDistance={renderDistance(p.subject, p.subjectDist)}
        onPickFocus={p.onPickFocus}
      />
      <EffectComposer multisampling={4} enableNormalPass={false}>
        <Dof
          invFocus={params.invFocus}
          blurK={params.blurK}
          searchRadius={params.searchRadius}
          exposure={p.look.exposure}
          tint={p.look.tint}
        />
        <ToneMapping mode={ToneMappingMode.AGX} />
      </EffectComposer>
    </Canvas>
  );
}
