import { afterEach, expect, test, vi } from 'vitest';
import { webglAvailable } from './support';

afterEach(() => {
  vi.restoreAllMocks();
});

test('vrai quand le canevas fournit un contexte WebGL2', () => {
  const spy = vi
    .spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockReturnValue({} as unknown as RenderingContext);
  expect(webglAvailable()).toBe(true);
  expect(spy).toHaveBeenCalledWith('webgl2');
});

test('faux quand getContext renvoie null', () => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  expect(webglAvailable()).toBe(false);
});

test('faux quand getContext lève une exception', () => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => {
    throw new Error('pas de GPU');
  });
  expect(webglAvailable()).toBe(false);
});
