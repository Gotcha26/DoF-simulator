import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { derive, distToSlider, sliderToDist, type Column } from '../../core/nettete';
import { SENSORS } from '../../core/sensors';
import { I18nProvider } from '../../i18n';
import { ProfileDiagram } from './ProfileDiagram';
import { distAt, infX, xOf } from './geometry';

const col = (over: Partial<Column> = {}): Column =>
  ({ dist: 3, hyper: 12, near: 2.4, far: 4.1, fov: { h: 40, v: 27, d: 47 }, ...over }) as Column;

function monter(dist: number, onDist = vi.fn(), a = col(), b = col({ far: Infinity, hyper: 6 })) {
  render(
    <I18nProvider>
      <ProfileDiagram a={a} b={b} subjectDist={dist} onDist={onDist} />
    </I18nProvider>,
  );
  return onDist;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('ProfileDiagram', () => {
  it('le sujet est un curseur avec la distance formatée', () => {
    monter(3);
    const s = screen.getByRole('slider');
    expect(s).toHaveAttribute('aria-valuetext', '3 m');
    expect(s).toHaveAttribute('aria-valuenow', String(distToSlider(3)));
    expect(s).toHaveAccessibleName('Sujet');
  });

  it('flèche droite : cran suivant ; flèche gauche : cran précédent ; Début / Fin', async () => {
    const onDist = monter(3);
    const user = userEvent.setup();
    screen.getByRole('slider').focus();
    await user.keyboard('{ArrowRight}');
    expect(onDist).toHaveBeenLastCalledWith(sliderToDist(distToSlider(3) + 1));
    await user.keyboard('{ArrowLeft}');
    expect(onDist).toHaveBeenLastCalledWith(sliderToDist(distToSlider(3) - 1));
    await user.keyboard('{Home}');
    expect(onDist).toHaveBeenLastCalledWith(sliderToDist(0));
    await user.keyboard('{End}');
    expect(onDist).toHaveBeenLastCalledWith(Infinity);
  });

  it('les zones nettes A et B sont deux rectangles distincts', () => {
    const { container } = render(
      <I18nProvider>
        <ProfileDiagram a={col()} b={col()} subjectDist={3} onDist={() => {}} />
      </I18nProvider>,
    );
    const a = container.querySelectorAll('rect[data-col="a"]');
    const b = container.querySelectorAll('rect[data-col="b"]');
    expect(a).toHaveLength(1);
    expect(b).toHaveLength(1);
    expect(a[0]).not.toBe(b[0]);
  });

  it('mode cadrage : le repère de B est à distance × distFactor, dans la zone nette de B', () => {
    // Plein format → APS-C : B recule de cropB / cropA ≈ 1,53 (facteur calculé par derive)
    const r = derive({
      dist: 3,
      mode: 'cadrage',
      a: { sensor: SENSORS.ff, fEq: 50, N: 1.8 },
      b: { sensor: SENSORS.apsc, fEq: 50, N: 1.8 },
    });
    expect(r.distFactor).toBeGreaterThan(1.4);
    const { container } = render(
      <I18nProvider>
        <ProfileDiagram a={r.a} b={r.b} subjectDist={3} distFactor={r.distFactor} onDist={() => {}} />
      </I18nProvider>,
    );
    // jsdom sans ResizeObserver : largeur de repli 1000, échelle = 1000 − 60 − 6
    const scaleW = 934;
    const mA = container.querySelector('line[data-marker="a"]')!;
    const mB = container.querySelector('line[data-marker="b"]')!;
    expect(Number(mA.getAttribute('x1'))).toBeCloseTo(xOf(3, scaleW), 6);
    const xB = Number(mB.getAttribute('x1'));
    expect(xB).toBeCloseTo(xOf(3 * r.distFactor, scaleW), 6);
    const zone = container.querySelector('rect[data-col="b"]')!;
    const x1 = Number(zone.getAttribute('x')), w = Number(zone.getAttribute('width'));
    expect(xB).toBeGreaterThan(x1);
    expect(xB).toBeLessThan(x1 + w);
    // Le curseur clavier reste celui d'A
    expect(screen.getByRole('slider')).toHaveAttribute('aria-valuetext', '3 m');
  });

  it('sans distFactor, les deux repères sont alignés', () => {
    const { container } = render(
      <I18nProvider>
        <ProfileDiagram a={col()} b={col()} subjectDist={3} onDist={() => {}} />
      </I18nProvider>,
    );
    const xs = ['a', 'b'].map((k) => container.querySelector(`line[data-marker="${k}"]`)!.getAttribute('x1'));
    expect(xs[0]).toBe(xs[1]);
  });

  it('seul le bouton principal du pointeur déplace le sujet', () => {
    const onDist = monter(3);
    const svg = document.querySelector('svg.profile-diagram') as SVGSVGElement;
    svg.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1000, height: 300, right: 1000, bottom: 300, x: 0, y: 0, toJSON() {} }) as DOMRect;
    fireEvent.pointerDown(svg, { button: 2, isPrimary: true, clientX: 500 });
    fireEvent.pointerDown(svg, { button: 0, isPrimary: false, clientX: 500 });
    expect(onDist).not.toHaveBeenCalled();
    fireEvent.pointerDown(svg, { button: 0, isPrimary: true, clientX: 500 });
    expect(onDist).toHaveBeenCalledTimes(1);
  });

  it('glisser : appui, déplacement, relâchement ; pas de déplacement sans appui préalable', () => {
    const onDist = monter(3);
    const svg = document.querySelector('svg.profile-diagram') as SVGSVGElement;
    // Rectangle de 1000 px = largeur de repli du viewBox : un pixel client = une unité ; échelle = 934
    svg.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1000, height: 300, right: 1000, bottom: 300, x: 0, y: 0, toJSON() {} }) as DOMRect;
    const scaleW = 934;
    // Survol sans appui : rien
    fireEvent.pointerMove(svg, { isPrimary: true, clientX: 400 });
    expect(onDist).not.toHaveBeenCalled();
    fireEvent.pointerDown(svg, { button: 0, isPrimary: true, clientX: 300 });
    expect(onDist).toHaveBeenLastCalledWith(distAt(300 - 60, scaleW));
    fireEvent.pointerMove(svg, { isPrimary: true, clientX: 700 });
    expect(onDist).toHaveBeenLastCalledWith(distAt(700 - 60, scaleW));
    // Même distance qu'au dernier envoi : rien de plus (pas de rafale d'actions identiques)
    fireEvent.pointerMove(svg, { isPrimary: true, clientX: 700 });
    expect(onDist).toHaveBeenCalledTimes(2);
    fireEvent.pointerUp(svg, { isPrimary: true, clientX: 700 });
    fireEvent.pointerMove(svg, { isPrimary: true, clientX: 800 });
    expect(onDist).toHaveBeenCalledTimes(2);
  });

  it('zone ∞ hachurée, étiquette « ∞ » ; sujet à l’infini sur le bord de la zone', () => {
    monter(Infinity);
    const zone = document.querySelector('rect.inf-zone')!;
    const scaleW = 934;
    expect(Number(zone.getAttribute('x'))).toBeCloseTo(infX(scaleW), 6);
    expect(zone.getAttribute('fill')).toMatch(/^url\(#inf-hatch-[\w-]+\)$/);
    expect(document.querySelector('.inf-label')).toHaveTextContent('∞');
    const mA = document.querySelector('line[data-marker="a"]')!;
    expect(Number(mA.getAttribute('x1'))).toBeCloseTo(infX(scaleW), 6);
  });

  it('appareil titré ; cône d’un 24 mm nettement plus ouvert que celui d’un 200 mm', () => {
    const grand = col({ fov: { h: 74, v: 53, d: 84 } }); // 24 mm plein format
    const tele = col({ fov: { h: 10, v: 6.9, d: 12 } }); // 200 mm plein format
    monter(3, vi.fn(), grand, tele);
    expect(screen.getAllByRole('img', { name: 'Appareil' })).toHaveLength(2);
    const demi = (row: 'a' | 'b') => {
      const d = document.querySelector(`.row-${row} .cone`)!.getAttribute('d')!;
      const ys = [...d.matchAll(/L [\d.]+ ([\d.]+)/g)].map((m) => Number(m[1]));
      return (ys[1] - ys[0]) / 2;
    };
    expect(demi('a')).toBeGreaterThan(5 * demi('b'));
    expect(demi('b')).toBeGreaterThan(2);
  });

  it('le repère suit la largeur mesurée ; graduations allégées sous 480 px', () => {
    let notify: ((w: number) => void) | null = null;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: ResizeObserverCallback) {
          notify = (w) => cb([{ contentRect: { width: w } } as ResizeObserverEntry], this as unknown as ResizeObserver);
        }
        observe() {}
        disconnect() {}
      },
    );
    const { container } = render(
      <I18nProvider>
        <ProfileDiagram a={col()} b={col()} subjectDist={3} onDist={() => {}} />
      </I18nProvider>,
    );
    const svg = container.querySelector('svg')!;
    const labels = () => Array.from(container.querySelectorAll('.axis text')).map((n) => n.textContent);
    act(() => notify!(900));
    expect(svg.getAttribute('viewBox')).toMatch(/^0 0 900 /);
    expect(labels()).toContain('3 m');
    act(() => notify!(370));
    expect(svg.getAttribute('viewBox')).toMatch(/^0 0 370 /);
    expect(labels()).not.toContain('3 m');
    expect(labels()).toContain('1 m');
    expect(labels()).toContain('∞');
  });

  it('se rend sans erreur avec une distance infinie', () => {
    monter(Infinity);
    expect(screen.getByRole('slider')).toHaveAttribute('aria-valuetext', '∞');
    expect(document.body.innerHTML).not.toContain('NaN');
  });
});
