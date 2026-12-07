import { afterEach, expect, test, vi } from 'vitest';
import { webglAvailable } from './support';

afterEach(() => {
  vi.restoreAllMocks();
});

test('vrai quand le canevas fournit un contexte WebGL2, et le contexte de sonde est libéré', () => {
  const loseContext = vi.fn();
  const gl = { getExtension: vi.fn((name: string) => (name === 'WEBGL_lose_context' ? { loseContext } : null)) };
  const spy = vi
    .spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockReturnValue(gl as unknown as RenderingContext);
  expect(webglAvailable()).toBe(true);
  expect(spy).toHaveBeenCalledWith('webgl2');
  expect(loseContext).toHaveBeenCalledTimes(1);
});

test("vrai même sans l'extension WEBGL_lose_context", () => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    getExtension: () => null,
  } as unknown as RenderingContext);
  expect(webglAvailable()).toBe(true);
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
