/* =====================================================================
   Vue 3D temps réel : canevas three.js, flou physique en deux passes,
   puis tonalité AgX. Chargée à la demande par SceneFrame (jamais
   importée directement par les tests : WebGL est absent de jsdom).
   ===================================================================== */
import { useEffect, useLayoutEffect, useMemo, useRef, type JSX, type RefObject } from 'react';
import { Canvas, useFrame, useThree, type RootState } from '@react-three/fiber';
import { EffectComposer, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { Vector2 } from 'three';
import type { LookParams, SceneParams } from './params';
import type { DecorId, SubjectId } from '../state/store';
import type { LensChannel } from './lens-channel';
import type { ZoneLimits } from './zone';
import { DofSmoothEffect, PhysicalDofEffect, type DofParams } from './DofEffect';
import { renderDistance } from './catalog';
import { CameraRig, EYE, World } from './world';
import { cameraZ } from './rig';
import { LensRenderer } from './LensRenderer';
import { SharpZoneEffect } from './SharpZoneEffect';

/** Taille rendue du cadre, en px CSS, mesurée par SceneFrame. */
export interface FrameSize {
  w: number;
  h: number;
}

export interface SceneViewProps {
  subject: SubjectId;
  decor: DecorId;
  // Pas de ratio ici : le cadre parent (SceneFrame) l'impose et transmet sa taille mesurée ; le canevas la suit
  params: SceneParams;
  /** Taille du cadre en px ; null avant la première mesure ou sans ResizeObserver (repli : 100 % du cadre). */
  size?: FrameSize | null;
  look: LookParams; // exposition et teinte du rendu
  subjectDist: number;
  onPickFocus?(distM: number): void;
  /** Canal de la loupe : le rendu de loupe (monté dans la scène) s'y enregistre. */
  lens?: LensChannel;
  /** Limites de la zone nette à marquer en vert fluo ; null ou absent : marquage coupé. */
  zone?: ZoneLimits | null;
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

/**
 * Marquage de la zone nette, monté après la tonalité seulement quand il est actif. Le compositeur
 * reconstruit ses passes quand cet effet apparaît ou disparaît ; on demande alors une image, sans
 * quoi (rendu à la demande) l'écran garderait l'ancienne jusqu'au prochain réglage.
 */
function SharpZone({ zone }: { zone: ZoneLimits }) {
  const effect = useMemo(() => new SharpZoneEffect(), []);
  const invalidate = useThree((s) => s.invalidate);
  useLayoutEffect(() => {
    effect.setZone(zone);
    invalidate();
  });
  // au démontage (marquage coupé) : nouvelle image sans l'effet, puis libération de l'effet
  // (la passe générée par le compositeur ne libère pas ses effets)
  useEffect(
    () => () => {
      invalidate();
      effect.dispose();
    },
    [effect, invalidate],
  );
  return <primitive object={effect} dispose={null} />;
}

/**
 * Impose au moteur la taille mesurée par le cadre. La mesure automatique de react-three-fiber donnait
 * la même taille aux deux canevas de la disposition large (celle de A à B dans Firefox, celle de B à A
 * dans Chromium) ; on corrige après chaque rendu, seulement si la taille du moteur diverge.
 */
function SizeSync({ size }: { size: FrameSize | null | undefined }) {
  const setSize = useThree((s) => s.setSize);
  const get = useThree((s) => s.get);
  const mesure = useMemo(() => new Vector2(), []);
  useLayoutEffect(() => {
    if (!size) return;
    const s = get().size;
    if (Math.abs(s.width - size.w) > 0.5 || Math.abs(s.height - size.h) > 0.5) setSize(size.w, size.h);
  });
  // Le compositeur d'effets (@react-three/postprocessing 3.x) mesure le rendu dans un Vector2 partagé
  // entre toutes ses instances : à sa création, il peut redimensionner ce canevas à la taille de l'autre
  // scène, sans passer par l'état (qui reste juste). On remet le canevas à la taille du cadre avant son
  // passage (priorité 0, la sienne est 1) ; il réajuste alors ses tampons sur la bonne taille.
  useFrame(({ gl }) => {
    if (!size) return;
    gl.getSize(mesure);
    if (Math.abs(mesure.x - size.w) > 0.5 || Math.abs(mesure.y - size.h) > 0.5) gl.setSize(size.w, size.h, true);
  });
  return null;
}

/**
 * Redemande une image dès que le tampon de dessin change de taille. Redimensionner un canevas l'efface ;
 * en rendu à la demande, si cela arrive hors d'une image (compositeur d'effets créé après le retour d'un
 * chargement, mesure du cadre), l'image restait noire jusqu'au réglage suivant. Les attributs width et
 * height du canevas sont la taille réelle du tampon, quelle que soit la source du changement.
 */
function RedrawOnResize() {
  const canvas = useThree((s) => s.gl.domElement);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const observer = new MutationObserver(() => invalidate());
    observer.observe(canvas, { attributes: true, attributeFilter: ['width', 'height'] });
    return () => observer.disconnect();
  }, [canvas, invalidate]);
  return null;
}

/**
 * Redemande une image quand la scène redevient dessinable après un chargement. Pendant qu'un nouveau
 * sujet ou décor se charge, react-three-fiber masque tous les objets de la scène (visible = false) ; il
 * les rend visibles à la fin sans demander d'image, et les images dessinées entre-temps l'ont été scène
 * masquée : en rendu à la demande, l'écran restait noir jusqu'au réglage suivant. À chaque changement de
 * sujet ou de décor, on surveille les objets de premier niveau à chaque rafraîchissement d'écran, sans rien
 * dessiner, et l'on demande deux images dès qu'ils sont tous visibles (au plus tard après 15 s).
 */
function useRedrawAfterLoad(store: RefObject<RootState | null>, key: string) {
  useEffect(() => {
    const debut = performance.now();
    let vuMasque = false;
    let id = requestAnimationFrame(function guetter() {
      const st = store.current;
      const ecoule = performance.now() - debut;
      const visibles = !!st && st.scene.children.every((c) => c.visible);
      if (st && !visibles) vuMasque = true;
      // sujet déjà en mémoire : rien n'est masqué, on redessine après un court délai par précaution
      if (st && ((visibles && (vuMasque || ecoule > 300)) || ecoule > 15000)) {
        st.invalidate();
        id = requestAnimationFrame(() => st.invalidate());
        return;
      }
      id = requestAnimationFrame(guetter);
    });
    return () => cancelAnimationFrame(id);
  }, [store, key]);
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
  // distance de rendu : l'appareil se place à cette distance devant le sujet, fixe dans le monde
  const distance = renderDistance(p.subject, p.subjectDist);
  const store = useRef<RootState | null>(null);
  useRedrawAfterLoad(store, `${p.subject}|${p.decor}`);
  return (
    <Canvas
      onCreated={(state) => {
        store.current = state;
      }}
      frameloop="demand"
      shadows="percentage" // portées par le soleil des décors 3D ; aucune lumière n'en porte dans les autres
      dpr={[1, 2]} // densité plafonnée à 2 × l'écran (1,5 avant) : netteté de la loupe, coût GPU à juger (2026-12-07)
      // En absolu dans le cadre (.scene-frame, position: relative), à la taille mesurée par le cadre, en pixels :
      // react-three-fiber observe ce conteneur, et un changement de style est toujours notifié, alors qu'un
      // changement venu de la rangée partagée de la disposition large ne l'était pas dans Firefox.
      style={{ position: 'absolute', top: 0, left: 0, width: p.size ? p.size.w : '100%', height: p.size ? p.size.h : '100%' }}
      gl={{ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }}
      // position initiale seulement (lue à la création du canevas) ; CameraRig la tient à jour ensuite
      camera={{ position: [0, EYE, cameraZ(distance)], fov: params.fovDeg, near: 0.08, far: 400 }}
    >
      <SizeSync size={p.size} />
      <RedrawOnResize />
      <ContextLossReporter onContextLost={p.onContextLost} />
      <CameraRig fovDeg={params.fovDeg} distance={distance} />
      <World subject={p.subject} decor={p.decor} distance={distance} onPickFocus={p.onPickFocus} />
      <EffectComposer multisampling={4} enableNormalPass={false}>
        <Dof
          invFocus={params.invFocus}
          blurK={params.blurK}
          searchRadius={params.searchRadius}
          exposure={p.look.exposure}
          tint={p.look.tint}
        />
        <ToneMapping mode={ToneMappingMode.AGX} />
        {/* après la tonalité : le marquage ne modifie ni le flou ni l'exposition */}
        {p.zone ? <SharpZone zone={p.zone} /> : null}
      </EffectComposer>
      <LensRenderer
        channel={p.lens}
        zone={p.zone}
        dof={{
          invFocus: params.invFocus,
          blurK: params.blurK,
          searchRadius: params.searchRadius,
          exposure: p.look.exposure,
          tint: p.look.tint,
        }}
      />
    </Canvas>
  );
}
