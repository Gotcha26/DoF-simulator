/* =====================================================================
   Lumière du jour d'un décor 3D : ciel, lumière d'ambiance tirée de ce
   ciel, soleil au même endroit que dans l'image, et ombres portées.
   ===================================================================== */
import { useEffect, useLayoutEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useHDR } from '../loaders';
import { clampRadiance, createSkyDome, directionAt, shadowMapSize, skyRotation, sunDirection } from './light';

// Lumière maximale d'un pixel du ciel dans l'ambiance : au-delà, c'est le soleil, que la lumière directe
// (la seule à porter des ombres) donne déjà.
const SKY_MAX = 6;
const ENV_W = 512;

interface SkyAnalysis {
  sun: THREE.Vector3;
  env: Uint16Array; // ambiance réduite à ENV_W × ENV_W / 2, sans soleil, sol compris
}

/** Lit le soleil dans le panorama et en tire l'ambiance ; le bas de l'image devient le sol du décor. */
function analyse(texture: THREE.DataTexture, ground: THREE.Color, tint: THREE.Color): SkyAnalysis {
  const { data, width, height } = texture.image as { data: Uint16Array; width: number; height: number };
  const full = new Float32Array(data.length);
  for (let p = 0; p < data.length; p++) full[p] = THREE.DataUtils.fromHalfFloat(data[p]);
  const sun = sunDirection(full, width, height);
  clampRadiance(full, SKY_MAX);
  const k = width / ENV_W, h = ENV_W / 2;
  const env = new Uint16Array(ENV_W * h * 4);
  const soil = ground.toArray(), gain = [...tint.toArray(), 1];
  for (let j = 0; j < h; j++) {
    const below = THREE.MathUtils.smoothstep(j, h / 2 - 1, h / 2 + 6);
    for (let i = 0; i < ENV_W; i++) {
      for (let c = 0; c < 4; c++) {
        let sum = 0;
        for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) sum += full[4 * ((j * k + y) * width + i * k + x) + c];
        const sky = (gain[c] * sum) / (k * k);
        env[4 * (j * ENV_W + i) + c] = THREE.DataUtils.toHalfFloat(c < 3 ? sky + (soil[c] - sky) * below : 1);
      }
    }
  }
  return { sun, env };
}

export interface DaylightProps {
  sky: string;
  sunAzimuthDeg: number; // 0 = derrière l'appareil, 90 = droite de l'image, 180 = en face
  sunElevationDeg?: number; // hauteur de la lumière directe, si elle doit différer de celle du panorama
  sunColor: string;
  sunIntensity: number;
  skyIntensity: number; // ambiance
  skyTint?: string; // teinte de l'ambiance (blanc : celle du panorama)
  domeIntensity?: number; // ciel visible
  ground: string; // couleur moyenne du sol, renvoyée par en dessous
  cameraAt: number; // position de l'appareil le long de l'allée : le ciel le suit
  bounds: THREE.Box3; // volume couvert par les ombres
}

export function Daylight(p: DaylightProps) {
  const texture = useHDR(p.sky);
  const scene = useThree((s) => s.scene);
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);

  const { dome, env, light } = useMemo(() => {
    const { sun, env: data } = analyse(texture, new THREE.Color(p.ground), new THREE.Color(p.skyTint ?? '#ffffff'));
    const rotation = skyRotation(sun, p.sunAzimuthDeg);

    const dome = createSkyDome(texture);
    dome.rotation.y = rotation;
    dome.material.color.setScalar(p.domeIntensity ?? 1);

    const env = new THREE.DataTexture(data, ENV_W, ENV_W / 2, THREE.RGBAFormat, THREE.HalfFloatType);
    env.mapping = THREE.EquirectangularReflectionMapping;
    env.minFilter = env.magFilter = THREE.LinearFilter;
    env.flipY = true;
    env.needsUpdate = true;

    const elevation = p.sunElevationDeg === undefined ? Math.asin(sun.y) : THREE.MathUtils.degToRad(p.sunElevationDeg);
    const dir = directionAt(p.sunAzimuthDeg, elevation);
    const light = new THREE.DirectionalLight(p.sunColor, p.sunIntensity);
    const center = p.bounds.getCenter(new THREE.Vector3());
    const reach = p.bounds.getSize(new THREE.Vector3()).length() / 2;
    light.target.position.copy(center);
    light.position.copy(center).addScaledVector(dir, reach + 1);
    // Cadre d'ombre au plus juste ; son grand axe suit l'allée (z), comme le grand côté de la carte
    const along = new THREE.Vector3(0, 0, 1).addScaledVector(dir, -dir.z).normalize();
    const across = new THREE.Vector3().crossVectors(dir, along);
    const camera = light.shadow.camera;
    camera.up.copy(across);
    camera.left = camera.bottom = Infinity;
    camera.right = camera.top = -Infinity;
    for (let i = 0; i < 8; i++) {
      const corner = new THREE.Vector3(
        i & 1 ? p.bounds.max.x : p.bounds.min.x,
        i & 2 ? p.bounds.max.y : p.bounds.min.y,
        i & 4 ? p.bounds.max.z : p.bounds.min.z,
      ).sub(center);
      camera.left = Math.min(camera.left, corner.dot(along));
      camera.right = Math.max(camera.right, corner.dot(along));
      camera.bottom = Math.min(camera.bottom, corner.dot(across));
      camera.top = Math.max(camera.top, corner.dot(across));
    }
    camera.near = 0.1;
    camera.far = 2 * reach + 2;
    light.castShadow = true;
    light.shadow.mapSize.set(...shadowMapSize(gl.capabilities.maxTextureSize));
    light.shadow.bias = -0.0002;
    light.shadow.normalBias = 0.04;
    light.shadow.radius = 3;
    return { dome, env, light };
  }, [texture, gl, p.sunAzimuthDeg, p.sunElevationDeg, p.sunColor, p.sunIntensity, p.skyTint, p.domeIntensity, p.ground, p.bounds]);

  // Créés ici et passés en <primitive> : libérés ici (le panorama, lui, appartient à useHDR)
  useEffect(
    () => () => {
      dome.geometry.dispose();
      dome.material.dispose();
      env.dispose();
      light.dispose();
    },
    [dome, env, light],
  );

  useEffect(() => {
    scene.environment = env;
    scene.environmentRotation.set(0, dome.rotation.y, 0);
    scene.environmentIntensity = p.skyIntensity;
    invalidate();
    return () => {
      scene.environment = null;
      scene.environmentIntensity = 1;
    };
  }, [scene, env, dome, p.skyIntensity, invalidate]);

  useLayoutEffect(() => {
    dome.position.z = p.cameraAt;
    invalidate();
  }, [dome, p.cameraAt, invalidate]);

  return (
    <>
      <primitive object={dome} />
      <primitive object={light} />
      <primitive object={light.target} />
    </>
  );
}
