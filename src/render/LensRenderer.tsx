/* =====================================================================
   Rendu de la loupe : second rendu de la scène, dans le même contexte
   WebGL, d'une fenêtre de l'image virtuelle agrandie centrée sous le pointeur
   (camera.setViewOffset), avec le même flou physique et la même tonalité
   AgX que l'image principale, puis accentué (net raffermi, flou renforcé) et copié
   dans le canevas 2D du médaillon.
   Chaîne propre, passes appelées à la main : rendu de la scène (couleur +
   profondeur) → flou → lissage + tonalité → cible octets sRGB → accentuation
   (→ marquage de la zone nette, s'il est actif), chacune vers sa cible. Le canevas
   principal n'est jamais redimensionné (ni renderer.setSize, ni
   EffectComposer.setSize), ni redessiné par la loupe : un mouvement de
   souris ne rend que la loupe (une fois par image d'écran) ; une image
   principale (réglage modifié) la rend aussi, juste après.
   ===================================================================== */
import { useEffect, useLayoutEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { EffectPass, ToneMappingEffect, ToneMappingMode } from 'postprocessing';
import {
  DepthTexture,
  HalfFloatType,
  PerspectiveCamera,
  SRGBColorSpace,
  UnsignedByteType,
  WebGLRenderTarget,
  type Camera,
  type Scene,
  type WebGLRenderer,
} from 'three';
import { DofSmoothEffect, PhysicalDofEffect, type DofParams } from './DofEffect';
import { accentSettings, LensAccentEffect, type AccentSettings } from './LensAccentEffect';
import { LENS_SIZE, lensDofParams, lensGeometry, lensSamples, visibleRect, type LensGeometry } from './lens';
import type { LensChannel } from './lens-channel';
import { SharpZoneEffect } from './SharpZoneEffect';
import type { ZoneLimits } from './zone';

// Bord calculé autour du médaillon (px), en plus du rayon de l'accentuation : lissage et liseré lisent
// les voisins immédiats
const APRON = 2;

/** Ressources GPU de la loupe, créées une fois au montage. */
interface LensChain {
  camera: PerspectiveCamera;
  scene: WebGLRenderTarget; // couleur + profondeur de la scène (demi-flottants, MSAA comme l'image principale)
  blurred: WebGLRenderTarget; // sortie du flou (demi-flottants)
  output: WebGLRenderTarget; // sortie de la tonalité, octets sRGB comme l'image affichée
  accented: WebGLRenderTarget; // sortie de l'accentuation (octets sRGB)
  accentPass: EffectPass;
  accent: LensAccentEffect;
  marked: WebGLRenderTarget; // sortie du marquage de la zone nette (octets sRGB), lue s'il est actif
  dofPass: EffectPass;
  finalPass: EffectPass;
  zonePass: EffectPass; // rendue seulement si le marquage est actif
  dof: PhysicalDofEffect;
  smooth: DofSmoothEffect;
  zone: SharpZoneEffect;
  pixels: Uint8Array; // lecture du carré central
  image: ImageData | null;
  size: number; // côté actuel des cibles
  samples: number; // échantillons de flou compilés dans dofPass
  near: number; // near/far déjà copiés dans les passes
  far: number;
}

function createChain(gl: WebGLRenderer, samples: number): LensChain {
  const camera = new PerspectiveCamera();
  const scene = new WebGLRenderTarget(1, 1, {
    type: HalfFloatType,
    samples: 4,
    depthTexture: new DepthTexture(1, 1),
  });
  scene.texture.generateMipmaps = false;
  const blurred = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false });
  blurred.texture.generateMipmaps = false;
  const output = new WebGLRenderTarget(1, 1, { type: UnsignedByteType, depthBuffer: false });
  output.texture.colorSpace = SRGBColorSpace;
  output.texture.generateMipmaps = false;
  const accented = new WebGLRenderTarget(1, 1, { type: UnsignedByteType, depthBuffer: false });
  accented.texture.colorSpace = SRGBColorSpace;
  accented.texture.generateMipmaps = false;
  const marked = new WebGLRenderTarget(1, 1, { type: UnsignedByteType, depthBuffer: false });
  marked.texture.colorSpace = SRGBColorSpace;
  marked.texture.generateMipmaps = false;

  const dof = new PhysicalDofEffect(samples);
  const smooth = new DofSmoothEffect();
  const zone = new SharpZoneEffect();
  const accent = new LensAccentEffect();
  // Mêmes regroupements que @react-three/postprocessing : un effet de convolution par passe
  // (le marquage en est une : il ne peut pas partager la passe du lissage)
  const dofPass = new EffectPass(camera, dof);
  const finalPass = new EffectPass(camera, smooth, new ToneMappingEffect({ mode: ToneMappingMode.AGX }));
  const zonePass = new EffectPass(camera, zone);
  const accentPass = new EffectPass(camera, accent);
  const alpha = gl.getContext().getContextAttributes()?.alpha ?? true;
  for (const pass of [dofPass, finalPass, accentPass, zonePass]) {
    pass.initialize(gl, alpha, HalfFloatType);
    pass.setDepthTexture(scene.depthTexture!);
  }
  return {
    camera, scene, blurred, output, accented, marked, dofPass, finalPass, accentPass, zonePass, dof, smooth, accent, zone,
    pixels: new Uint8Array(0), image: null, size: 0, samples, near: NaN, far: NaN,
  };
}

function disposeChain(c: LensChain) {
  c.dofPass.dispose(); // libère aussi ses effets
  c.finalPass.dispose();
  c.accentPass.dispose();
  c.zonePass.dispose();
  c.scene.depthTexture?.dispose();
  c.scene.dispose();
  c.blurred.dispose();
  c.output.dispose();
  c.accented.dispose();
  c.marked.dispose();
}

/** Le nombre d'échantillons est figé à la compilation : on refait la passe de flou quand il change. */
function setSamples(c: LensChain, gl: WebGLRenderer, samples: number) {
  if (c.samples === samples) return;
  c.dofPass.dispose();
  c.dof = new PhysicalDofEffect(samples);
  c.dofPass = new EffectPass(c.camera, c.dof);
  c.dofPass.initialize(gl, gl.getContext().getContextAttributes()?.alpha ?? true, HalfFloatType);
  c.dofPass.setDepthTexture(c.scene.depthTexture!);
  c.samples = samples;
  c.size = 0; // retaille la nouvelle passe
  c.near = NaN; // et lui redonne la caméra
}

/** Retaille cibles et passes au côté de la fenêtre rendue (jamais le canevas principal). */
function resizeChain(c: LensChain, g: LensGeometry) {
  const n = g.targetPx;
  if (c.size !== n) {
    c.scene.setSize(n, n);
    c.blurred.setSize(n, n);
    c.output.setSize(n, n);
    c.accented.setSize(n, n);
    c.marked.setSize(n, n);
    c.accentPass.setSize(n, n);
    c.dofPass.setSize(n, n);
    c.finalPass.setSize(n, n);
    c.zonePass.setSize(n, n);
    c.size = n;
  }
  if (c.pixels.length !== g.lensPx * g.lensPx * 4) {
    c.pixels = new Uint8Array(g.lensPx * g.lensPx * 4);
    c.image = new ImageData(g.lensPx, g.lensPx);
  }
}

export function LensRenderer({
  channel,
  dof,
  zone,
}: {
  channel?: LensChannel;
  dof: DofParams;
  /** Limites de la zone nette à marquer ; null ou absent : marquage coupé, passe non rendue. */
  zone?: ZoneLimits | null;
}): null {
  const gl = useThree((s) => s.gl);
  const get = useThree((s) => s.get);
  const chain = useRef<LensChain | null>(null);
  const raf = useRef(0); // rendu de loupe seule en attente (0 = aucun)
  const dofRef = useRef(dof);
  dofRef.current = dof;
  const zoneRef = useRef(zone);
  zoneRef.current = zone;

  useEffect(() => {
    const c = createChain(gl, lensSamples(channel?.zoom ?? 3));
    chain.current = c;
    return () => {
      chain.current = null;
      disposeChain(c);
    };
  }, [gl, channel]);

  // Enregistrement dans le canal : le médaillon ne s'affiche que si un rendu est disponible.
  // Effet de mise en page : il est aussi détruit quand un chargement (Suspense) masque la scène,
  // ce qui cache le médaillon au lieu de le laisser figé sur l'ancienne image.
  useLayoutEffect(() => {
    if (!channel) return;
    // Un mouvement de souris ne redessine que la loupe, jamais l'image principale (inchangée) :
    // un seul rendu par image d'écran, quel que soit le nombre de mouvements
    const invalidate = () => {
      if (raf.current) return;
      raf.current = requestAnimationFrame(() => {
        raf.current = 0;
        const c = chain.current;
        if (!c) return;
        const { scene, camera } = get();
        drawLens(c, channel, gl, scene, camera, dofRef.current, zoneRef.current ?? null);
      });
    };
    channel.invalidate = invalidate;
    return () => {
      cancelAnimationFrame(raf.current);
      raf.current = 0;
      if (channel.invalidate === invalidate) channel.invalidate = null;
      channel.pointer = null;
      channel.hide?.();
      // sinon le médaillon garderait sa dernière image jusqu'au prochain affichage
      const t = channel.target;
      t?.getContext('2d')?.clearRect(0, 0, t.width, t.height);
    };
  }, [channel, gl, get]);

  // Priorité 2 : après le compositeur principal (priorité 1) ; image causée par un réglage
  useFrame(({ scene, camera }) => {
    const c = chain.current;
    if (!c || !channel) return;
    // cette image redessine déjà la loupe : le rendu en attente devient inutile
    if (raf.current) {
      cancelAnimationFrame(raf.current);
      raf.current = 0;
    }
    drawLens(c, channel, gl, scene, camera, dofRef.current, zoneRef.current ?? null);
  }, 2);

  return null;
}

/** Rend la loupe et la copie dans le médaillon. Ne touche jamais au canevas principal. */
function drawLens(
  c: LensChain,
  channel: LensChannel,
  gl: WebGLRenderer,
  scene: Scene,
  camera: Camera,
  dof: DofParams,
  zone: ZoneLimits | null,
) {
  const pointer = channel.pointer;
  const target = channel.target;
  if (!pointer || !target) return; // loupe cachée : aucun rendu
  const ctx = target.getContext('2d');
  if (!ctx) return;

  const r = gl.domElement.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) return;
  // Densité du rendu principal (plafonnée à 2 par le Canvas) : l'image virtuelle fait 3 × le rendu
  const raw = lensGeometry({ w: r.width, h: r.height }, pointer, gl.getPixelRatio(), channel.zoom);
  // Densité fractionnaire : côté impair possible, d'où un demi-pixel de décalage ; on arrondit
  const g: LensGeometry = { ...raw, offsetX: Math.round(raw.offsetX), offsetY: Math.round(raw.offsetY) };
  setSamples(c, gl, lensSamples(channel.zoom));
  resizeChain(c, g);
  const radii = accentSettings(channel.zoom, g.lensPx / LENS_SIZE);
  const apron = Math.min(g.margin, Math.ceil(Math.max(radii.sharpen, radii.soften)) + APRON);
  // Flou, lissage, accentuation et marquage limités au médaillon : la marge ne sert qu'à la scène, dont le flou
  // va lire les pixels. Leur coût ne dépend donc pas du grossissement.
  for (const t of [c.blurred, c.output, c.accented, c.marked]) {
    t.scissorTest = true;
    t.scissor.set(g.margin - apron, g.margin - apron, g.lensPx + 2 * apron, g.lensPx + 2 * apron);
  }

  // État du moteur rendu tel quel : cible (le canevas, en général) et effacement automatique
  const prevTarget = gl.getRenderTarget();
  const prevAutoClear = gl.autoClear;
  try {
    const result = renderLens(c, g, scene, camera, dof, channel.showZone ? zone : null, gl, channel.limits, radii);
    gl.readRenderTargetPixels(result, g.margin, g.margin, g.lensPx, g.lensPx, c.pixels);
  } finally {
    gl.autoClear = prevAutoClear;
    gl.setRenderTarget(prevTarget); // remet aussi la fenêtre d'affichage (viewport) de cette cible
  }

  // Copie retournée verticalement (WebGL lit de bas en haut)
  const img = c.image!;
  const row = g.lensPx * 4;
  for (let y = 0; y < g.lensPx; y++) {
    img.data.set(c.pixels.subarray((g.lensPx - 1 - y) * row, (g.lensPx - y) * row), y * row);
  }
  if (target.width !== g.lensPx || target.height !== g.lensPx) {
    target.width = g.lensPx;
    target.height = g.lensPx;
  }
  // Hors de l'image virtuelle : noir
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, g.lensPx, g.lensPx);
  const v = visibleRect(g);
  if (v) {
    const x0 = Math.round(v.x);
    const y0 = Math.round(v.y);
    const w = Math.round(v.x + v.w) - x0;
    const h = Math.round(v.y + v.h) - y0;
    if (w > 0 && h > 0) ctx.putImageData(img, 0, 0, x0, y0, w, h);
  }
}

function renderLens(
  c: LensChain,
  g: LensGeometry,
  scene: Scene,
  main: Camera,
  dof: DofParams,
  zone: ZoneLimits | null,
  gl: WebGLRenderer,
  limits: ZoneLimits | null,
  radii: AccentSettings,
): WebGLRenderTarget {
  // Copie de la caméra principale (position, orientation, champ, near/far, aspect), puis fenêtre
  const cam = c.camera;
  cam.copy(main as PerspectiveCamera, false);
  cam.setViewOffset(g.fullW, g.fullH, g.offsetX, g.offsetY, g.targetPx, g.targetPx);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  // Les passes gardent une référence aux matrices de projection de cam (mises à jour sur place) ;
  // near/far sont copiés par valeur : on ne les recopie que s'ils changent (la copie force needsUpdate)
  if (cam.near !== c.near || cam.far !== c.far) {
    c.dofPass.mainCamera = cam;
    c.finalPass.mainCamera = cam;
    c.accentPass.mainCamera = cam;
    c.zonePass.mainCamera = cam;
    c.near = cam.near;
    c.far = cam.far;
  }

  const p = lensDofParams(dof, g);
  c.dof.setParams(p);
  c.smooth.setParams(p);

  gl.setRenderTarget(c.scene);
  gl.clear(true, true, false);
  gl.render(scene, cam);
  c.dofPass.render(gl, c.scene, c.blurred, 0, false);
  c.finalPass.render(gl, c.blurred, c.output, 0, false);
  let image = c.output;
  if (limits) {
    c.accent.setParams(dof.invFocus, limits, radii);
    c.accentPass.render(gl, c.output, c.accented, 0, false);
    image = c.accented;
  }
  if (!zone) return image;
  // Marquage après la tonalité, comme dans l'image principale ; même profondeur, même taille
  c.zone.setZone(zone);
  c.zonePass.render(gl, image, c.marked, 0, false);
  return c.marked;
}
