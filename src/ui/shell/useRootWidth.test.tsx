import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { useRootWidth } from './useRootWidth';

// ResizeObserver factice : garde ses instances pour leur faire notifier une largeur à la demande
class FauxObserver {
  static instances: FauxObserver[] = [];
  disconnect = vi.fn();
  constructor(private cb: (entries: { contentRect: { width: number } }[]) => void) {
    FauxObserver.instances.push(this);
  }
  observe() {}
  notifier(width: number) {
    this.cb([{ contentRect: { width } }]);
  }
}

function poserRacine(): HTMLElement {
  const racine = document.createElement('div');
  racine.id = 'root';
  document.body.appendChild(racine);
  return racine;
}

beforeEach(() => {
  FauxObserver.instances = [];
});

afterEach(() => {
  cleanup();
  document.getElementById('root')?.remove();
  vi.unstubAllGlobals();
});

test('renvoie la largeur du contenu de #root, et la suit quand elle change (bascule du mode en cours de visite)', () => {
  poserRacine();
  vi.stubGlobal('ResizeObserver', FauxObserver);
  const { result } = renderHook(() => useRootWidth());
  act(() => FauxObserver.instances[0].notifier(1248));
  expect(result.current).toBe(1248);
  act(() => FauxObserver.instances[0].notifier(1760));
  expect(result.current).toBe(1760);
});

test('mesure #root avant toute notification : largeur intérieure moins le padding', () => {
  const racine = poserRacine();
  racine.getBoundingClientRect = () => ({ width: 1280 }) as DOMRect;
  racine.style.paddingLeft = '16px';
  racine.style.paddingRight = '16px';
  vi.stubGlobal('ResizeObserver', FauxObserver);
  const { result } = renderHook(() => useRootWidth());
  expect(result.current).toBe(1248);
});

test('la largeur est connue dès le premier rendu (pas de rendu intermédiaire dans la mauvaise disposition)', () => {
  const racine = poserRacine();
  racine.getBoundingClientRect = () => ({ width: 1280 }) as DOMRect;
  racine.style.paddingLeft = '16px';
  racine.style.paddingRight = '16px';
  vi.stubGlobal('ResizeObserver', FauxObserver);
  const vus: (number | null)[] = [];
  renderHook(() => {
    const largeur = useRootWidth();
    vus.push(largeur);
    return largeur;
  });
  expect(vus[0]).toBe(1248);
});

test('la mesure initiale garde les fractions de pixel, comme celles de ResizeObserver (pas d\'arrondi)', () => {
  const racine = poserRacine();
  racine.getBoundingClientRect = () => ({ width: 783.6 }) as DOMRect;
  racine.style.paddingLeft = '16px';
  racine.style.paddingRight = '16px';
  vi.stubGlobal('ResizeObserver', FauxObserver);
  const { result } = renderHook(() => useRootWidth());
  expect(result.current).toBeCloseTo(751.6, 5);
});

test('sans #root : null, sans exception', () => {
  vi.stubGlobal('ResizeObserver', FauxObserver);
  const { result } = renderHook(() => useRootWidth());
  expect(result.current).toBeNull();
  expect(FauxObserver.instances).toHaveLength(0);
});

test('sans ResizeObserver : null, sans exception', () => {
  poserRacine();
  vi.stubGlobal('ResizeObserver', undefined);
  const { result } = renderHook(() => useRootWidth());
  expect(result.current).toBeNull();
});

test("l'observateur est déconnecté au démontage", () => {
  poserRacine();
  vi.stubGlobal('ResizeObserver', FauxObserver);
  const { unmount } = renderHook(() => useRootWidth());
  unmount();
  expect(FauxObserver.instances[0].disconnect).toHaveBeenCalledTimes(1);
});
