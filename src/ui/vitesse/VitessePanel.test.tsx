import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { FOCALS, SHUTTERS, derive } from '../../core/vitesse';
import { I18nProvider, LOCALES } from '../../i18n';
import { makeFormat } from '../../i18n/format';
import { VitessePanel } from './VitessePanel';

const fr = LOCALES.find((l) => l.id === 'fr')!;
const t = (k: keyof typeof fr.strings): string => fr.strings[k];
const s = fr.sentences(makeFormat(fr.tag, 'metric'));

// Contexte 2D factice : jsdom n'a pas de canevas (getContext renvoie null et écrit « Not implemented »)
function fakeContext(canvas: HTMLCanvasElement) {
  return {
    canvas,
    fillStyle: '',
    strokeStyle: '',
    globalAlpha: 1,
    font: '',
    textAlign: 'left',
    fillRect: vi.fn(),
    clearRect: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    setLineDash: vi.fn(),
    fillText: vi.fn(),
    drawImage: vi.fn(),
  };
}

let raf: ReturnType<typeof vi.fn>;
let caf: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
    return fakeContext(this) as unknown as CanvasRenderingContext2D;
  } as unknown as typeof HTMLCanvasElement.prototype.getContext);
  // L'animation ne tourne jamais pendant les tests : rendu déterministe
  raf = vi.fn(() => 1);
  caf = vi.fn();
  vi.stubGlobal('requestAnimationFrame', raf);
  vi.stubGlobal('cancelAnimationFrame', caf);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const monter = () =>
  render(
    <I18nProvider>
      <VitessePanel />
    </I18nProvider>,
  );

const initial = { f: 50, t: SHUTTERS.find((x) => x.label === '1/500')!.t, vKmh: 50 };

test('trois curseurs : focale, temps de pose, vitesse de 10 à 130 km/h par 5 ; état initial 50 mm, 1/500, 50 km/h', () => {
  monter();
  const focal = screen.getByRole('slider', { name: t('vitesse.focal') }) as HTMLInputElement;
  const shutter = screen.getByRole('slider', { name: t('vitesse.shutter') }) as HTMLInputElement;
  const speed = screen.getByRole('slider', { name: t('vitesse.speed') }) as HTMLInputElement;
  expect(screen.getAllByRole('slider')).toHaveLength(3);

  expect(FOCALS[Number(focal.value)]).toBe(50);
  expect(focal.min).toBe('0');
  expect(focal.max).toBe(String(FOCALS.length - 1));

  expect(SHUTTERS[Number(shutter.value)].label).toBe('1/500');
  expect(shutter.max).toBe(String(SHUTTERS.length - 1));
  expect(shutter.getAttribute('aria-valuetext')).toBe(s.shutterLabel(initial.t));

  expect(speed.value).toBe('50');
  expect([speed.min, speed.max, speed.step]).toEqual(['10', '130', '5']);
});

test('le tableau a une ligne par moto, verdict en toutes lettres', () => {
  monter();
  const der = derive(initial);
  const rows = within(screen.getByRole('table')).getAllByRole('row');
  expect(rows).toHaveLength(1 + der.motos.length); // en-tête + une ligne par moto
  der.motos.forEach((m, i) => {
    const cells = rows[i + 1].querySelectorAll('th, td');
    expect(cells[0].textContent).toBe(s.vitesseCells(m).dist);
    expect(cells[cells.length - 1].textContent).toBe(s.verdict(m.verdict));
  });
});

test('la phrase affichée est s.vitesseRead(derive(état))', () => {
  monter();
  const attendu = s.vitesseRead(derive(initial));
  const p = screen.getAllByText((_, el) => el?.tagName === 'P' && el.textContent === attendu);
  expect(p).toHaveLength(1);
});

test("getContext('2d') renvoie null : message render.unavailable, tableau et phrase intacts", () => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  const { container } = monter();
  expect(screen.getByRole('status').textContent).toBe(t('render.unavailable'));
  expect(container.querySelector('canvas')).toBeNull();
  expect(screen.getAllByRole('slider')).toHaveLength(3);
  expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(4);
  const attendu = s.vitesseRead(derive(initial));
  expect(screen.getAllByText((_, el) => el?.tagName === 'P' && el.textContent === attendu)).toHaveLength(1);
});

test("l'animation démarre au montage et s'arrête au démontage", () => {
  const { unmount } = monter();
  expect(raf).toHaveBeenCalled();
  unmount();
  expect(caf).toHaveBeenCalled();
});
