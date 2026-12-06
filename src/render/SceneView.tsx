/* =====================================================================
   Vue 3D temps réel : canevas three.js, flou physique en deux passes,
   puis tonalité AgX. Chargée à la demande par SceneFrame (jamais
   importée directement par les tests : WebGL est absent de jsdom).
   ===================================================================== */
import { useEffect, useLayoutEffect, useMemo, useRef, type JSX } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { EffectComposer, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import type { SceneParams } from './params';
import type { DecorId, SubjectId } from '../state/store';
import { DofSmoothEffect, PhysicalDofEffect, type DofParams } from './DofEffect';
import { CameraRig, EYE, World } from './world';

export interface SceneViewProps {
  subject: SubjectId;
  decor: DecorId;
  aspect: number; // largeur / hauteur ; le cadre parent l'impose, le canevas le suit
  params: SceneParams;
  subjectDist: number;
  onPickFocus?(distM: number): void;
  onCanvas?(c: HTMLCanvasElement | null): void;
}

const EXPOSURE = 1.2; // exposition fixe, valeur retenue au prototype
const MAX_SUBJECT_DIST = 40; // au-delà, le sujet reste rendu à 40 m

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

export default function SceneView(p: SceneViewProps): JSX.Element {
  const { params } = p;
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 1.5]}
      gl={{ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }}
      camera={{ position: [0, EYE, 0], fov: params.fovDeg, near: 0.08, far: 400 }}
    >
      <CanvasReporter onCanvas={p.onCanvas} />
      <CameraRig fovDeg={params.fovDeg} />
      <World
        subject={p.subject}
        decor={p.decor}
        subjectDistance={Math.min(p.subjectDist, MAX_SUBJECT_DIST)}
        onPickFocus={p.onPickFocus}
      />
      <EffectComposer multisampling={4} enableNormalPass={false}>
        <Dof
          invFocus={params.invFocus}
          blurK={params.blurK}
          searchRadius={params.searchRadius}
          exposure={EXPOSURE}
        />
        <ToneMapping mode={ToneMappingMode.AGX} />
      </EffectComposer>
    </Canvas>
  );
}
