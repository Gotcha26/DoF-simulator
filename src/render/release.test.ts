import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import * as THREE from 'three';
import { RELEASE_DELAY_MS, disposeObject3D, retain, useReleaseOnLeave } from './release';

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

describe('crochet useReleaseOnLeave', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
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

  test('libère aussi les matériaux multiples d’un même objet', () => {
    const m1 = new THREE.MeshBasicMaterial();
    const m2 = new THREE.MeshBasicMaterial();
    const spy = vi.fn();
    m2.addEventListener('dispose', spy);
    disposeObject3D(new THREE.Mesh(new THREE.BufferGeometry(), [m1, m2]));
    expect(spy).toHaveBeenCalledTimes(1);
  });
});
