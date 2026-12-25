import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { StrictMode } from 'react';
import { renderHook } from '@testing-library/react';
import * as THREE from 'three';
import {
  RELEASE_DELAY_MS,
  WATCH_LIMIT_MS,
  WATCH_POLL_MS,
  disposeGLTF,
  disposeObject3D,
  forgetLoaded,
  loadedValue,
  markScene,
  retain,
  trackLoads,
  useReleaseOnLeave,
  watchRequest,
} from './release';

describe('libération des ressources quittées', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  test('libère seulement quand le dernier canevas lâche, après le délai', () => {
    const r = vi.fn();
    const a = retain('k1', r);
    const b = retain('k1', r);
    a();
    vi.advanceTimersByTime(RELEASE_DELAY_MS);
    expect(r).not.toHaveBeenCalled();
    b();
    vi.advanceTimersByTime(RELEASE_DELAY_MS - 1);
    expect(r).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(r).toHaveBeenCalledTimes(1);
  });

  test('annule la libération si le fichier est repris avant le délai (double montage, retour rapide)', () => {
    const r = vi.fn();
    retain('k2', r)();
    vi.advanceTimersByTime(RELEASE_DELAY_MS / 2);
    retain('k2', r);
    vi.advanceTimersByTime(5000);
    expect(r).not.toHaveBeenCalled();
  });

  test('rendre deux fois la même utilisation ne décompte qu’une fois', () => {
    const r = vi.fn();
    const a = retain('k3', r);
    retain('k3', r);
    a();
    a();
    vi.advanceTimersByTime(5000);
    expect(r).not.toHaveBeenCalled();
  });

  test('les clés sont indépendantes', () => {
    const rx = vi.fn();
    const ry = vi.fn();
    const x = retain('x', rx);
    retain('y', ry);
    x();
    vi.advanceTimersByTime(RELEASE_DELAY_MS);
    expect(rx).toHaveBeenCalledTimes(1);
    expect(ry).not.toHaveBeenCalled();
  });

  test('après libération, une nouvelle utilisation repart de zéro', () => {
    const r = vi.fn();
    retain('k4', r)();
    vi.advanceTimersByTime(RELEASE_DELAY_MS);
    const a = retain('k4', r);
    a();
    vi.advanceTimersByTime(RELEASE_DELAY_MS);
    expect(r).toHaveBeenCalledTimes(2);
  });
});

describe('chargement abandonné avant d’être affiché', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  test('abandonné en cours de chargement : libéré une fois chargé, s’il n’est toujours pas affiché', () => {
    let charge = false;
    const r = vi.fn();
    watchRequest('w1', () => charge, r);
    vi.advanceTimersByTime(WATCH_POLL_MS * 3);
    expect(r).not.toHaveBeenCalled();
    charge = true;
    vi.advanceTimersByTime(WATCH_POLL_MS);
    expect(r).not.toHaveBeenCalled(); // vu chargé une fois : peut-être en train de s'afficher
    vi.advanceTimersByTime(WATCH_POLL_MS);
    expect(r).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(WATCH_POLL_MS * 5);
    expect(r).toHaveBeenCalledTimes(1);
  });

  test('affiché (retenu) : la surveillance s’arrête, la libération suit le chemin normal', () => {
    const r = vi.fn();
    watchRequest('w2', () => true, r);
    retain('w2', vi.fn());
    vi.advanceTimersByTime(WATCH_POLL_MS * 10);
    expect(r).not.toHaveBeenCalled();
  });

  test('déjà affiché : demander à nouveau ne surveille rien', () => {
    const r = vi.fn();
    retain('w3', vi.fn());
    watchRequest('w3', () => true, r);
    vi.advanceTimersByTime(WATCH_POLL_MS * 10);
    expect(r).not.toHaveBeenCalled();
  });

  test('jamais chargé (erreur) : la surveillance abandonne après WATCH_LIMIT_MS', () => {
    const r = vi.fn();
    watchRequest('w4', () => false, r);
    vi.advanceTimersByTime(WATCH_LIMIT_MS + WATCH_POLL_MS);
    expect(r).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  describe('chargement lent d\'une scène', () => {
    afterEach(() => markScene(''));

    test('un fichier chargé qui attend le reste de la scène choisie n\'est pas libéré', () => {
      const r = vi.fn();
      markScene('buste|parc');
      watchRequest('s1', () => true, r);
      vi.advanceTimersByTime(WATCH_POLL_MS * 20);
      expect(r).not.toHaveBeenCalled();
    });

    test('scène quittée avant d\'être affichée : ses fichiers sont libérés', () => {
      const r = vi.fn();
      markScene('buste|parc');
      watchRequest('s2', () => true, r);
      vi.advanceTimersByTime(WATCH_POLL_MS * 3);
      markScene('buste|galerie');
      vi.advanceTimersByTime(WATCH_POLL_MS * 2);
      expect(r).toHaveBeenCalledOnce();
    });

    test('fichier redemandé par la nouvelle scène : gardé', () => {
      const r = vi.fn();
      markScene('buste|parc');
      watchRequest('s3', () => true, r);
      markScene('tete|parc');
      watchRequest('s3', () => true, r);
      vi.advanceTimersByTime(WATCH_POLL_MS * 10);
      expect(r).not.toHaveBeenCalled();
    });

    test('fichier commun à l\'ancien décor et au nouveau, encore en chargement : gardé, puis libéré s\'il est abandonné', () => {
      const r = vi.fn();
      markScene('buste|galerie');
      const rendre = retain('s5', r);
      markScene('buste|parc');
      watchRequest('s5', () => true, r); // demandé par le parc avant que la galerie ne le rende
      rendre();
      vi.advanceTimersByTime(RELEASE_DELAY_MS + WATCH_POLL_MS * 10);
      expect(r).not.toHaveBeenCalled();
      markScene('');
      vi.advanceTimersByTime(WATCH_POLL_MS * 2);
      expect(r).toHaveBeenCalledOnce();
    });

    test('échec de chargement : oublié au changement de scène, le fichier pourra être redemandé', () => {
      const loader = { load: (_u: string, _l: unknown, _p: unknown, onError: (e: unknown) => void) => onError(new Error('réseau')) };
      trackLoads(loader);
      const surErreur = vi.fn();
      loader.load('panne.webp', vi.fn(), undefined, surErreur);
      expect(surErreur).toHaveBeenCalledOnce();
      const r = vi.fn();
      markScene('buste|parc');
      watchRequest('s4', () => false, r, ['ok.webp', 'panne.webp']);
      vi.advanceTimersByTime(WATCH_LIMIT_MS * 2);
      expect(r).not.toHaveBeenCalled();
      markScene('buste|galerie');
      expect(r).toHaveBeenCalledOnce();
    });
  });

  test('trackLoads enregistre la valeur chargée sous son adresse, une seule fois par chargeur', () => {
    const loader = {
      load(url: string, onLoad: (v: unknown) => void) {
        onLoad(`objet:${url}`);
      },
    };
    trackLoads(loader);
    trackLoads(loader);
    const recu = vi.fn();
    loader.load('a.glb', recu);
    expect(recu).toHaveBeenCalledWith('objet:a.glb');
    expect(loadedValue('a.glb')).toBe('objet:a.glb');
    forgetLoaded('a.glb');
    expect(loadedValue('a.glb')).toBeUndefined();
  });
});

describe('crochet useReleaseOnLeave', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  test('mode strict (double montage) : rien n’est libéré tant que le composant est monté', () => {
    const r = vi.fn();
    const { unmount } = renderHook(() => useReleaseOnLeave('strict.glb', r), { wrapper: StrictMode });
    vi.advanceTimersByTime(RELEASE_DELAY_MS * 3);
    expect(r).not.toHaveBeenCalled();
    unmount();
    vi.advanceTimersByTime(RELEASE_DELAY_MS);
    expect(r).toHaveBeenCalledTimes(1);
  });

  test('changer de fichier sans démonter (décor) libère l’ancien avec sa propre fonction', () => {
    const libererPlace = vi.fn();
    const libererJour = vi.fn();
    const { rerender, unmount } = renderHook(({ k, r }) => useReleaseOnLeave(k, r), {
      initialProps: { k: 'place.hdr', r: libererPlace },
    });
    rerender({ k: 'jour.hdr', r: libererJour });
    vi.advanceTimersByTime(RELEASE_DELAY_MS);
    expect(libererPlace).toHaveBeenCalledTimes(1);
    expect(libererJour).not.toHaveBeenCalled();
    unmount();
    vi.advanceTimersByTime(RELEASE_DELAY_MS);
    expect(libererJour).toHaveBeenCalledTimes(1);
  });
});

describe('libération d’un graphe three.js', () => {
  test('libère géométries, matériaux, textures et images décodées, une seule fois chacun', () => {
    const geometry = new THREE.BufferGeometry();
    const map = new THREE.Texture();
    const normalMap = new THREE.Texture();
    const close = vi.fn();
    map.image = { close };
    const material = new THREE.MeshStandardMaterial({ map, normalMap });
    const root = new THREE.Group().add(new THREE.Mesh(geometry, material), new THREE.Mesh(geometry, material));

    const compte = (o: THREE.EventDispatcher<{ dispose: object }>) => {
      const spy = vi.fn();
      o.addEventListener('dispose', spy);
      return spy;
    };
    const g = compte(geometry);
    const m = compte(material);
    const t1 = compte(map);
    const t2 = compte(normalMap);

    disposeObject3D(root);

    expect(g).toHaveBeenCalledTimes(1);
    expect(m).toHaveBeenCalledTimes(1);
    expect(t1).toHaveBeenCalledTimes(1);
    expect(t2).toHaveBeenCalledTimes(1);
    expect(close).toHaveBeenCalledTimes(1);
  });

  test('disposeGLTF libère toutes les scènes du fichier, pas seulement celle par défaut', () => {
    const principale = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial());
    const texture = new THREE.Texture();
    const autre = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ map: texture }));
    const spy = vi.fn();
    texture.addEventListener('dispose', spy);
    const sceneA = new THREE.Group().add(principale);
    disposeGLTF({ scene: sceneA, scenes: [sceneA, new THREE.Group().add(autre)] });
    expect(spy).toHaveBeenCalledTimes(1);
  });

  test('libère aussi les matériaux multiples d’un même objet', () => {
    const m1 = new THREE.MeshBasicMaterial();
    const m2 = new THREE.MeshBasicMaterial();
    const spy = vi.fn();
    m2.addEventListener('dispose', spy);
    disposeObject3D(new THREE.Mesh(new THREE.BufferGeometry(), [m1, m2]));
    expect(spy).toHaveBeenCalledTimes(1);
  });
});
