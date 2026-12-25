import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import * as THREE from 'three';
import { useLoader } from '@react-three/fiber';
import { useTextures } from './loaders';
import { RELEASE_DELAY_MS } from './release';

// WebGL et les fichiers sont absents de jsdom : seul le chargeur est remplacé
const textures = vi.hoisted(() => new Map<string, unknown>());
vi.mock('@react-three/fiber', () => ({
  useLoader: Object.assign((_loader: unknown, urls: string[]) => urls.map((u) => textures.get(u)), { clear: vi.fn() }),
}));
vi.mock('@react-three/drei', () => ({ useGLTF: Object.assign(vi.fn(), { clear: vi.fn() }) }));

let disposeA: ReturnType<typeof vi.fn>;
let disposeB: ReturnType<typeof vi.fn>;
beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(useLoader.clear).mockClear();
  [disposeA, disposeB] = ['a.webp', 'b.webp'].map((url) => {
    const texture = new THREE.Texture();
    const spy = vi.fn();
    texture.addEventListener('dispose', spy);
    textures.set(url, texture);
    return spy;
  });
});
afterEach(() => {
  vi.useRealTimers();
});

test('useTextures : libérées et retirées du cache une fois quittées', () => {
  const { unmount } = renderHook(() => useTextures(['a.webp', 'b.webp']));
  unmount();
  vi.advanceTimersByTime(RELEASE_DELAY_MS);
  expect(disposeA).toHaveBeenCalledOnce();
  expect(disposeB).toHaveBeenCalledOnce();
  expect(useLoader.clear).toHaveBeenCalledWith(THREE.TextureLoader, ['a.webp', 'b.webp']);
});

test('useTextures : gardées tant que le second canevas les affiche', () => {
  const a = renderHook(() => useTextures(['a.webp']));
  const b = renderHook(() => useTextures(['a.webp']));
  a.unmount();
  vi.advanceTimersByTime(RELEASE_DELAY_MS);
  expect(disposeA).not.toHaveBeenCalled();
  b.unmount();
  vi.advanceTimersByTime(RELEASE_DELAY_MS);
  expect(disposeA).toHaveBeenCalledOnce();
});
