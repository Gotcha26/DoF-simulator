/* =====================================================================
   Chargement des ressources 3D (glTF, textures, panoramas HDR) avec leur
   libération : surveillance pendant le chargement, comptage des canevas
   qui les affichent, retrait du cache une fois quittées (release.ts).
   ===================================================================== */
import { useLoader } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { disposeGLTF, disposeTextures, forgetLoaded, loadedValue, trackLoads, useReleaseOnLeave, watchRequest } from './release';

type LoadedGLTF = { scene: THREE.Object3D; scenes?: THREE.Object3D[] };

/** Libère un fichier glTF (toutes ses scènes ; objet en main ou noté au chargement) et le retire du cache. */
function releaseGLTF(url: string, gltf = loadedValue<LoadedGLTF>(url)) {
  if (gltf) disposeGLTF(gltf);
  forgetLoaded(url);
  useGLTF.clear(url);
}

// Clés de libération préfixées par le chargeur : un même chemin lu par deux chargeurs donnerait deux
// entrées de cache distinctes, à libérer chacune avec sa propre fonction.
const gltfKey = (url: string) => `gltf:${url}`;
const textureKey = (urls: string[]) => `texture:${urls.join('|')}`;
const hdrKey = (url: string) => `hdr:${url}`;

/** Libère des textures chargées par `Loader` (en main ou notées au chargement) et les retire du cache. */
function releaseTextures(Loader: typeof THREE.TextureLoader | typeof HDRLoader, urls: string[], textures?: THREE.Texture[]) {
  disposeTextures(textures ?? urls.flatMap((u) => loadedValue<THREE.Texture>(u) ?? []));
  urls.forEach(forgetLoaded);
  useLoader.clear(Loader, urls); // même entrée qu'au chargement : [Loader, ...urls]
}

const isLoaded = (urls: string[]) => () => urls.every((u) => loadedValue(u) !== undefined);

const watchGLTF = (url: string) => watchRequest(gltfKey(url), isLoaded([url]), () => releaseGLTF(url), [url]);
const watchTextures = (urls: string[]) =>
  watchRequest(textureKey(urls), isLoaded(urls), () => releaseTextures(THREE.TextureLoader, urls), urls);
const watchHDR = (url: string) => watchRequest(hdrKey(url), isLoaded([url]), () => releaseTextures(HDRLoader, [url]), [url]);

/**
 * Demande d'un coup tous les fichiers d'un décor, à appeler avant ses autres chargements : chacun de ceux-ci
 * suspend le composant, et les fichiers arriveraient sinon l'un après l'autre. Mêmes entrées de cache.
 */
export function requestAll(files: { gltf?: string[]; textures: string[][]; hdr: string }): void {
  for (const url of files.gltf ?? []) {
    watchGLTF(url);
    useGLTF.preload(url, true, true, trackLoads);
  }
  for (const urls of files.textures) {
    watchTextures(urls);
    useLoader.preload(THREE.TextureLoader, urls, trackLoads);
  }
  watchHDR(files.hdr);
  useLoader.preload(HDRLoader, files.hdr, trackLoads);
}

/**
 * Charge un fichier glTF ; quitter le sujet ou le décor qui l'affiche libère tout : géométries, matériaux, textures
 * et images décodées, et le fichier est retiré du cache (y revenir le recharge). Un sujet abandonné
 * pendant son chargement, jamais affiché, est libéré par la surveillance (watchRequest).
 */
export function useReleasedGLTF(url: string) {
  watchGLTF(url);
  const gltf = useGLTF(url, true, true, trackLoads);
  useReleaseOnLeave(gltfKey(url), () => releaseGLTF(url, gltf));
  return gltf;
}

/** Charge des textures ; même règle de libération, et même entrée de cache (le tableau) qu'au chargement. */
export function useTextures(urls: string[]): THREE.Texture[] {
  const key = textureKey(urls);
  watchTextures(urls);
  const textures = useLoader(THREE.TextureLoader, urls, trackLoads);
  useReleaseOnLeave(key, () => releaseTextures(THREE.TextureLoader, urls, textures));
  return textures;
}

/**
 * Charge un panorama HDR. Texture partagée par les deux canevas (cache de useLoader). Libérée, et
 * retirée du cache, quand aucun des deux n'affiche plus ce décor ; la libérer dès qu'un seul le quittait
 * la faisait renvoyer au GPU par l'autre, sans plus jamais la libérer.
 * Un décor abandonné pendant son chargement est libéré par la surveillance (watchRequest).
 */
export function useHDR(url: string): THREE.DataTexture {
  watchHDR(url);
  const texture = useLoader(HDRLoader, url, trackLoads);
  useReleaseOnLeave(hdrKey(url), () => releaseTextures(HDRLoader, [url], [texture]));
  return texture;
}
