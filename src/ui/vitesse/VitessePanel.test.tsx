import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { FOCALS, SHUTTERS, derive } from '../../core/vitesse';
import { I18nProvider, LOCALES } from '../../i18n';
import { makeFormat } from '../../i18n/format';
import { TW, VW, loopParams, topPoint } from './draw';
import { VitessePanel } from './VitessePanel';

const fr = LOCALES.find((l) => l.id === 'fr')!;
const t = (k: keyof typeof fr.strings): string => fr.strings[k];
const s = fr.sentences(makeFormat(fr.tag, 'metric'));
const NB = ' ';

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
type FakeCtx = ReturnType<typeof fakeContext>;

// Un contexte par canevas, comme un vrai navigateur (getContext renvoie toujours le même objet)
let contexts: WeakMap<HTMLCanvasElement, FakeCtx>;
let raf: ReturnType<typeof vi.fn>;
let caf: ReturnType<typeof vi.fn>;

beforeEach(() => {
  contexts = new WeakMap();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
    if (!contexts.has(this)) contexts.set(this, fakeContext(this));
    return contexts.get(this) as unknown as CanvasRenderingContext2D;
  } as unknown as typeof HTMLCanvasElement.prototype.getContext);
  // L'animation ne tourne jamais pendant les tests : rendu déterministe
  raf = vi.fn(() => 1);
  caf = vi.fn();
  vi.stubGlobal('requestAnimationFrame', raf);
  vi.stubGlobal('cancelAnimationFrame', caf);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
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

const viewCanvas = (): HTMLCanvasElement => screen.getByRole('img', { name: t('vitesse.view') }) as HTMLCanvasElement;
const blackout = (c: HTMLElement): HTMLElement => c.querySelector('.vitesse-blackout') as HTMLElement;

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
    expect(cells[cells.length - 1].textContent).toBe(s.vitesseVerdict(m.verdict));
  });
});

// Textes identiques à l'ex-vitesseCells et au tableau de js/vitesse.js de l'original
test('cellules du tableau à 50 mm, 1/500 s (cran nominal), 50 km/h : textes de l’original', () => {
  monter();
  const rows = within(screen.getByRole('table')).getAllByRole('row').slice(1);
  const textes = rows.map((r) => Array.from(r.querySelectorAll('th, td'), (c) => c.textContent));
  expect(textes).toEqual([
    [`5${NB}m`, `2,7${NB}cm`, '0,31°', `0,27${NB}mm · 0,75${NB}%`, `0,26${NB}s`, 'légèrement filée'],
    [`15${NB}m`, `2,7${NB}cm`, '0,1°', `0,09${NB}mm · 0,25${NB}%`, `0,78${NB}s`, 'légèrement filée'],
    [`50${NB}m`, `2,7${NB}cm`, '0,031°', `0,027${NB}mm · 0,075${NB}%`, `2,6${NB}s`, 'nette'],
  ]);
});

test('vue de dessus : étiquettes « distance » et « angle · parcours » de l’original', () => {
  monter();
  const top = screen.getByRole('img', { name: t('vitesse.top.label') }) as HTMLCanvasElement;
  const textes = contexts.get(top)!.fillText.mock.calls.map((c) => c[0]);
  expect(textes.slice(-6)).toEqual([`5${NB}m`, `0,31° · 2,7${NB}cm`, `15${NB}m`, `0,1° · 2,7${NB}cm`, `50${NB}m`, `0,031° · 2,7${NB}cm`]);
});

test('la phrase affichée est s.vitesseRead(derive(état))', () => {
  monter();
  const attendu = s.vitesseRead(derive(initial));
  const p = screen.getAllByText((_, el) => el?.tagName === 'P' && el.textContent === attendu);
  expect(p).toHaveLength(1);
});

test('les deux canevas sont des images nommées', () => {
  monter();
  const view = viewCanvas();
  const top = screen.getByRole('img', { name: t('vitesse.top.label') });
  expect(view.tagName).toBe('CANVAS');
  expect(top.tagName).toBe('CANVAS');
});

test("getContext('2d') renvoie null : message render.unavailable, tableau et phrase intacts", () => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  const { container } = monter();
  expect(screen.getByRole('status').textContent).toBe(t('render.unavailable'));
  expect(container.querySelector('canvas')).toBeNull();
  expect(screen.queryByRole('button', { name: t('vitesse.shoot') })).toBeNull();
  expect(screen.getAllByRole('slider')).toHaveLength(3);
  expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(4);
  const attendu = s.vitesseRead(derive(initial));
  expect(screen.getAllByText((_, el) => el?.tagName === 'P' && el.textContent === attendu)).toHaveLength(1);
});

test("vrai canevas sans contexte 2D (la vue de dessus seule) : détecté sur les canevas affichés, pas sur une sonde", () => {
  // Les canevas créés par document.createElement (sonde, hors écran) ont un contexte ; le vrai canevas de la vue de dessus, non
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
    if (this.isConnected && this.width === TW) return null;
    if (!contexts.has(this)) contexts.set(this, fakeContext(this));
    return contexts.get(this) as unknown as CanvasRenderingContext2D;
  } as unknown as typeof HTMLCanvasElement.prototype.getContext);
  const { container } = monter();
  expect(screen.getByRole('status').textContent).toBe(t('render.unavailable'));
  expect(container.querySelector('canvas')).toBeNull();
  expect(screen.getAllByRole('slider')).toHaveLength(3);
  expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(4);
  expect(raf).not.toHaveBeenCalled(); // pas d'animation sur un viseur retiré
});

test("l'animation démarre au montage et s'arrête au démontage (sans IntersectionObserver)", () => {
  expect(typeof IntersectionObserver).toBe('undefined'); // jsdom : repli sur la vérification par image
  const { unmount } = monter();
  expect(raf).toHaveBeenCalled();
  unmount();
  expect(caf).toHaveBeenCalled();
});

// IntersectionObserver factice : le test pilote lui-même les entrées (visible / masqué)
function mockIntersectionObserver() {
  const obs: { cb: IntersectionObserverCallback; targets: Element[]; disconnect: ReturnType<typeof vi.fn> }[] = [];
  class FakeIO {
    cb: IntersectionObserverCallback;
    disconnect = vi.fn();
    constructor(cb: IntersectionObserverCallback) {
      this.cb = cb;
      obs.push({ cb, targets: [], disconnect: this.disconnect });
    }
    observe(el: Element) { obs[obs.length - 1].targets.push(el); }
    unobserve() {}
    takeRecords() { return []; }
  }
  vi.stubGlobal('IntersectionObserver', FakeIO);
  const emit = (visible: boolean, cible: Element = viewCanvas()) => {
    const o = obs[obs.length - 1];
    const w = visible ? 600 : 0;
    act(() => {
      o.cb([{
        isIntersecting: visible,
        target: cible,
        boundingClientRect: { width: w, height: w } as DOMRectReadOnly,
      } as IntersectionObserverEntry], {} as IntersectionObserver);
    });
  };
  return { obs, emit };
}

test('IntersectionObserver : boucle lancée quand le viseur est visible, annulée quand il est masqué', () => {
  const io = mockIntersectionObserver();
  const { unmount } = monter();
  expect(io.obs.at(-1)!.targets).toEqual([viewCanvas(), topCanvas()]);
  expect(raf).not.toHaveBeenCalled(); // en attente de la visibilité
  io.emit(true);
  expect(raf).toHaveBeenCalledTimes(1);
  io.emit(false);
  expect(caf).toHaveBeenCalled();
  io.emit(true);
  expect(raf).toHaveBeenCalledTimes(2);
  unmount();
  expect(io.obs.at(-1)!.disconnect).toHaveBeenCalled();
});

// --- Déclencheur (minuteries et horloge factices) ---
// À 50 mm, 1/500 s, 50 km/h, les motos s'alignent toutes les 4 s : à t = 1,5 s, prochain alignement à t = 4 s.
function fakeClock() {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance'] });
  vi.advanceTimersByTime(1500);
}
const shootButton = (): HTMLButtonElement => screen.getByRole('button') as HTMLButtonElement;

test('Déclencher : compte à rebours, noir de 120 ms, puis image figée (pose moyennée)', () => {
  fakeClock();
  const { container } = monter();
  const view = contexts.get(viewCanvas())!;
  expect(view.drawImage).not.toHaveBeenCalled(); // animation : images simples, sans moyenne

  fireEvent.click(shootButton());
  expect(shootButton().textContent).toBe(s.vitesseShootIn(3));
  expect(shootButton().disabled).toBe(true);
  act(() => { vi.advanceTimersByTime(1000); });
  expect(shootButton().textContent).toBe(s.vitesseShootIn(2)); // rafraîchi toutes les 250 ms
  expect(blackout(container).hidden).toBe(true);

  act(() => { vi.advanceTimersByTime(1500); }); // t = 4 s : alignement
  expect(blackout(container).hidden).toBe(false);
  expect(shootButton().textContent).toBe(t('vitesse.shoot'));
  expect(view.drawImage).not.toHaveBeenCalled();

  act(() => { vi.advanceTimersByTime(119); });
  expect(blackout(container).hidden).toBe(false);
  act(() => { vi.advanceTimersByTime(1); }); // 120 ms de noir
  expect(blackout(container).hidden).toBe(true);
  expect(view.drawImage).toHaveBeenCalledTimes(1); // renderView(tAl, der.t) : moyenne recopiée dans le viseur
  expect(shootButton().disabled).toBe(false);
});

test('Déclencher : un changement de curseur annule la prise de vue', () => {
  fakeClock();
  const { container } = monter();
  const view = contexts.get(viewCanvas())!;
  fireEvent.click(shootButton());
  expect(shootButton().textContent).toBe(s.vitesseShootIn(3));

  fireEvent.change(screen.getByRole('slider', { name: t('vitesse.speed') }), { target: { value: '60' } });
  expect(shootButton().textContent).toBe(t('vitesse.shoot'));
  expect(shootButton().disabled).toBe(false);
  act(() => { vi.advanceTimersByTime(10_000); });
  expect(blackout(container).hidden).toBe(true);
  expect(view.drawImage).not.toHaveBeenCalled(); // aucune image figée
});

test('Déclencher : un changement pendant le noir annule aussi', () => {
  fakeClock();
  const { container } = monter();
  const view = contexts.get(viewCanvas())!;
  fireEvent.click(shootButton());
  act(() => { vi.advanceTimersByTime(2500); });
  expect(blackout(container).hidden).toBe(false);
  fireEvent.change(screen.getByRole('slider', { name: t('vitesse.focal') }), { target: { value: '0' } });
  expect(blackout(container).hidden).toBe(true);
  act(() => { vi.advanceTimersByTime(1000); });
  expect(view.drawImage).not.toHaveBeenCalled();
});

test('volet masqué pendant le compte à rebours : prise de vue annulée', () => {
  fakeClock();
  const io = mockIntersectionObserver();
  const { container } = monter();
  const view = contexts.get(viewCanvas())!;
  io.emit(true);
  fireEvent.click(shootButton());
  expect(shootButton().textContent).toBe(s.vitesseShootIn(3));
  io.emit(false); // onglet Netteté : taille nulle
  expect(shootButton().textContent).toBe(t('vitesse.shoot'));
  act(() => { vi.advanceTimersByTime(10_000); });
  expect(blackout(container).hidden).toBe(true);
  expect(view.drawImage).not.toHaveBeenCalled();
});

test('volet masqué avant que l’IntersectionObserver ne le signale : annulé au tic suivant (checkVisibility)', () => {
  fakeClock();
  let visible = true;
  // jsdom n'a pas checkVisibility : on le fournit pour simuler l'onglet Netteté (ancêtre display: none)
  Object.defineProperty(HTMLElement.prototype, 'checkVisibility', { configurable: true, value: () => visible });
  try {
    const { container } = monter();
    const view = contexts.get(viewCanvas())!;
    fireEvent.click(shootButton());
    act(() => { vi.advanceTimersByTime(250); });
    expect(shootButton().textContent).toBe(s.vitesseShootIn(3));
    visible = false;
    act(() => { vi.advanceTimersByTime(250); });
    expect(shootButton().textContent).toBe(t('vitesse.shoot'));
    act(() => { vi.advanceTimersByTime(10_000); });
    expect(blackout(container).hidden).toBe(true);
    expect(view.drawImage).not.toHaveBeenCalled();
  } finally {
    delete (HTMLElement.prototype as { checkVisibility?: unknown }).checkVisibility;
  }
});

// --- Vue de dessus synchronisée avec le viseur ---
const topCanvas = (): HTMLCanvasElement => screen.getByRole('img', { name: t('vitesse.top.label') }) as HTMLCanvasElement;
const points = (): number => contexts.get(topCanvas())!.arc.mock.calls.length;
/** Les trois derniers points dessinés sur la vue de dessus */
const derniers = (): number[][] => contexts.get(topCanvas())!.arc.mock.calls.slice(-3).map((c) => c.slice(0, 2) as number[]);
const attendus = (tSec: number, vKmh = initial.vKmh): number[][] => {
  const der = derive({ ...initial, vKmh }), lp = loopParams(der, vKmh);
  return der.motos.map((_, i) => { const p = topPoint(der, lp, i, tSec); return [p.x, p.y]; });
};
/** Une image de la boucle d'animation, à l'instant ms */
const image = (ms: number): void => act(() => { (raf.mock.calls.at(-1)![0] as FrameRequestCallback)(ms); });
const figer = (): void => {
  fireEvent.click(shootButton());
  act(() => { vi.advanceTimersByTime(2500); }); // alignement à t = 4 s
  act(() => { vi.advanceTimersByTime(120); });
};

test('la vue de dessus avance avec la boucle', () => {
  const io = mockIntersectionObserver(); // jsdom : canevas de largeur nulle, le repli ne dessine pas
  monter();
  io.emit(true);
  image(1000);
  expect(derniers()).toEqual(attendus(1));
});

test("Déclencher fige la vue de dessus à l'instant de la photo", () => {
  fakeClock();
  const io = mockIntersectionObserver();
  monter();
  io.emit(true);
  figer();
  expect(derniers()).toEqual(attendus(4));
  const avant = points();
  image(5000);
  expect(points()).toBe(avant);
});

test('changement de thème pendant l’image figée : mêmes positions', async () => {
  fakeClock();
  monter();
  figer();
  const avant = points();
  try {
    await act(async () => { document.documentElement.setAttribute('data-theme', 'dark'); });
    expect(points()).toBe(avant + 3);
    expect(derniers()).toEqual(attendus(4));
  } finally {
    document.documentElement.removeAttribute('data-theme');
  }
});

test('changement de réglage pendant l’image figée : positions des nouveaux réglages', () => {
  fakeClock();
  monter();
  figer();
  fireEvent.change(screen.getByRole('slider', { name: t('vitesse.speed') }), { target: { value: '60' } });
  expect(derniers()).toEqual(attendus(4, 60));
});

test('viseur hors écran, vue de dessus visible : la boucle continue', () => {
  const io = mockIntersectionObserver();
  monter();
  io.emit(true);
  io.emit(true, topCanvas());
  io.emit(false);
  expect(caf).not.toHaveBeenCalled();
  io.emit(false, topCanvas());
  expect(caf).toHaveBeenCalled();
});

test('pendant le noir, la vue de dessus reste à l’instant de la photo', () => {
  fakeClock();
  const io = mockIntersectionObserver();
  monter();
  io.emit(true);
  fireEvent.click(shootButton());
  act(() => { vi.advanceTimersByTime(2500); }); // t = 4 s : noir
  image(4100);
  expect(derniers()).toEqual(attendus(4));
});

test('volet masqué pendant le noir : l’animation reprend au retour', () => {
  fakeClock();
  const io = mockIntersectionObserver();
  monter();
  io.emit(true);
  fireEvent.click(shootButton());
  act(() => { vi.advanceTimersByTime(2500); });
  io.emit(false);
  io.emit(true);
  image(5000);
  expect(derniers()).toEqual(attendus(5));
});
