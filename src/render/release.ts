/* =====================================================================
   Libération des ressources d'un sujet ou d'un décor quitté.
   Les deux canevas (A et B) partagent le cache des chargeurs, donc les
   mêmes objets three.js : un fichier n'est libéré que lorsque plus aucun
   canevas ne l'utilise. La libération est reportée et annulée si le
   fichier est repris entre-temps (double montage du mode strict de React,
   retour rapide sur le même sujet).
   ===================================================================== */
import { useEffect } from 'react';
import type * as THREE from 'three';

/**
 * Délai avant libération d'un fichier que plus aucun canevas n'utilise, en millisecondes. Couvre la
 * bascule de A vers B en disposition étroite : A est démonté avant que B ait mesuré son cadre et créé
 * son moteur de rendu (lent sur un portable à deux cartes graphiques) ; trop court, le sujet serait
 * libéré puis rechargé.
 */
export const RELEASE_DELAY_MS = 3000;

interface Entry {
  count: number;
  release: () => void;
  timer?: ReturnType<typeof setTimeout>;
}

const entries = new Map<string, Entry>();

/**
 * Compte une utilisation de `key`. Renvoie la fonction qui la rend (sans effet au second appel).
 * Quand plus personne ne l'utilise, `release` (la dernière fournie pour cette clé) est appelée
 * après RELEASE_DELAY_MS, sauf si la clé est reprise d'ici là.
 */
export function retain(key: string, release: () => void): () => void {
  let entry = entries.get(key);
  if (!entry) {
    entry = { count: 0, release };
    entries.set(key, entry);
  }
  entry.release = release;
  if (entry.timer !== undefined) {
    clearTimeout(entry.timer);
    entry.timer = undefined;
  }
  entry.count++;
  stopWatch(key); // affiché : la libération suit désormais le chemin normal
  const held = entry;
  let rendu = false;
  return () => {
    if (rendu) return;
    rendu = true;
    held.count--;
    if (held.count > 0) return;
    held.timer = setTimeout(() => {
      if (entries.get(key) !== held || held.count > 0) return;
      entries.delete(key);
      // déjà redemandé par la scène en cours de chargement : gardé, la surveillance prend le relais
      const request = requests.get(key);
      if (request && wanted(request)) return watch(key, request);
      requests.delete(key);
      held.release();
    }, RELEASE_DELAY_MS);
  };
}

/** Intervalle de surveillance d'un fichier demandé mais pas encore affiché, en millisecondes. */
export const WATCH_POLL_MS = 2000;
/** Au-delà, un fichier toujours pas chargé (erreur, réseau) n'est plus surveillé. */
export const WATCH_LIMIT_MS = 120000;

/** Dernière demande d'un fichier par une scène. */
interface Request {
  version: number; // version de la scène qui l'a demandé
  isLoaded: () => boolean;
  release: () => void;
  urls: string[];
}

const requests = new Map<string, Request>();
const watches = new Map<string, ReturnType<typeof setTimeout>>();
const failed = new Set<string>(); // adresses dont le chargement a échoué

function stopWatch(key: string) {
  const timer = watches.get(key);
  if (timer === undefined) return;
  clearTimeout(timer);
  watches.delete(key);
}

let scene = '';
let sceneVersion = 0;

/** Vrai si la scène choisie est celle qui a demandé ce fichier en dernier. */
const wanted = (request: Request): boolean => scene !== '' && request.version === sceneVersion;

/**
 * Déclare la scène choisie (sujet et décor ; vide : aucune à l'écran). Tant qu'elle ne change pas, ses
 * fichiers déjà chargés attendent les autres sans être libérés, aussi lent que soit le réseau. À son
 * changement, les fichiers en échec sont retirés du cache : y revenir les redemande.
 */
export function markScene(key: string): void {
  if (key === scene) return;
  scene = key;
  sceneVersion++;
  for (const [k, request] of [...requests]) {
    if (!request.urls.some((u) => failed.has(u))) continue;
    stopWatch(k);
    requests.delete(k);
    request.urls.forEach((u) => failed.delete(u));
    request.release();
  }
}

/**
 * Surveille un fichier demandé (appelé au rendu, avant le chargeur qui suspend). Un sujet abandonné
 * pendant son chargement n'est jamais monté, donc jamais retenu : sans surveillance, son fichier
 * resterait dans le cache, images décodées comprises, jusqu'au rechargement de la page. Il est
 * libéré quand il est vu chargé et toujours pas affiché à deux relevés consécutifs (un sujet chargé
 * et encore voulu s'affiche entre-temps), et jamais tant que la scène qui l'a demandé reste choisie
 * (markScene). Sans effet si le fichier est déjà affiché. `urls` : ses adresses, pour reconnaître un échec.
 */
export function watchRequest(key: string, isLoaded: () => boolean, release: () => void, urls: string[] = []): void {
  const request: Request = { version: sceneVersion, isLoaded, release, urls };
  requests.set(key, request);
  if (watches.has(key) || (entries.get(key)?.count ?? 0) > 0) return;
  watch(key, request);
}

function watch(key: string, first: Request): void {
  const debut = Date.now();
  let vuCharge = false;
  const relever = () => {
    const request = requests.get(key) ?? first; // la plus récente
    const entry = entries.get(key);
    // retenu, ou libération normale déjà programmée : elle s'en charge
    if (entry && (entry.count > 0 || entry.timer !== undefined)) return void watches.delete(key);
    if (wanted(request)) {
      vuCharge = false;
    } else if (request.isLoaded()) {
      if (vuCharge) {
        watches.delete(key);
        requests.delete(key);
        request.release();
        return;
      }
      vuCharge = true;
    } else {
      vuCharge = false;
      if (Date.now() - debut >= WATCH_LIMIT_MS) return void watches.delete(key);
    }
    watches.set(key, setTimeout(relever, WATCH_POLL_MS));
  };
  watches.set(key, setTimeout(relever, WATCH_POLL_MS));
}

type Load = (url: string, onLoad: (value: unknown) => void, onProgress?: unknown, onError?: (e: unknown) => void) => unknown;

const tracked = new WeakSet<object>();
const loaded = new Map<string, unknown>();

/**
 * Note chaque fichier chargé par `loader`, sous son adresse (à passer en extension des chargeurs :
 * useLoader et useGLTF les appliquent à leur instance avant chaque chargement). Sert à libérer un
 * fichier chargé que personne n'a affiché, et dont le cache ne donne pas accès à l'objet.
 */
export function trackLoads(loader: object): void {
  if (tracked.has(loader)) return;
  tracked.add(loader);
  const cible = loader as { load: Load };
  const load = cible.load.bind(loader);
  cible.load = (url, onLoad, onProgress, onError) =>
    load(
      url,
      (value: unknown) => {
        loaded.set(url, value);
        onLoad(value);
      },
      onProgress,
      (e: unknown) => {
        failed.add(url);
        onError?.(e);
      },
    );
}

/** Objet chargé sous cette adresse par un chargeur suivi, s'il n'a pas été oublié depuis. */
export function loadedValue<T>(url: string): T | undefined {
  return loaded.get(url) as T | undefined;
}

/** Oublie l'objet chargé sous cette adresse (à la libération). */
export function forgetLoaded(url: string): void {
  loaded.delete(url);
}

/**
 * Libère les ressources du fichier `key` quand plus aucun canevas ne l'utilise :
 * A et B partagent le cache des chargeurs, donc les mêmes objets three.js. La fonction retenue est
 * celle fournie avec `key` : quand un composant change de fichier sans être démonté (décor), l'ancien
 * est libéré avec sa propre fonction, pas avec celle du nouveau. Pour une même clé, les ressources
 * viennent du même cache : la fonction du premier rendu suffit.
 */
export function useReleaseOnLeave(key: string, release: () => void): void {
  // `release` volontairement absente des dépendances : une nouvelle fonction à chaque rendu
  // libérerait et reprendrait le fichier à chaque rendu (et le décor, avec la fonction du nouveau).
  useEffect(() => retain(key, release), [key]);
}

/** Libère des textures sur la carte graphique, et leur image décodée quand elle peut l'être (ImageBitmap). */
export function disposeTextures(textures: THREE.Texture[]): void {
  for (const texture of textures) {
    texture.dispose();
    const image = texture.image as { close?: () => void } | null | undefined;
    if (typeof image?.close === 'function') image.close();
  }
}

/** Libère géométries, matériaux et textures d'un graphe three.js, chacun une seule fois. */
export function disposeObject3D(root: THREE.Object3D): void {
  disposeRoots([root]);
}

/**
 * Libère un fichier glTF chargé : toutes ses scènes (un fichier peut en contenir plusieurs ; seule
 * `scene` est affichée), chaque ressource une seule fois même si elle est partagée entre scènes.
 */
export function disposeGLTF(gltf: { scene: THREE.Object3D; scenes?: THREE.Object3D[] }): void {
  disposeRoots(gltf.scenes?.length ? gltf.scenes : [gltf.scene]);
}

function disposeRoots(roots: THREE.Object3D[]): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  for (const root of roots) root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.geometry) geometries.add(mesh.geometry);
    if (!mesh.material) return;
    for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      materials.add(material);
      for (const value of Object.values(material)) {
        if ((value as THREE.Texture | null)?.isTexture) textures.add(value as THREE.Texture);
      }
    }
  });
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) material.dispose();
  disposeTextures([...textures]);
}
