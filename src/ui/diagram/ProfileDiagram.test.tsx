import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { derive, distToSlider, sliderToDist, type Column } from '../../core/nettete';
import { SENSORS } from '../../core/sensors';
import { I18nProvider } from '../../i18n';
import { ProfileDiagram } from './ProfileDiagram';
import { distAt, infX, recoilFor, shiftFor, xOf } from './geometry';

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

  it('mode cadrage : un seul repère, la rangée B est décalée de shiftFor(distFactor) vers la gauche', () => {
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
    // la marge gauche grandit exactement du décalage de B
    const leftMargin = Number(/translate\(([\d.e+-]+) 0\)/.exec(container.querySelector('svg > g')!.getAttribute('transform')!)![1]);
    const scaleW = 1000 - leftMargin - 6;
    const shift = shiftFor(r.distFactor, scaleW);
    expect(shift).toBeGreaterThan(0);
    expect(leftMargin - 60).toBeCloseTo(shift, 9);
    const rowB = Number(/translate\((-?[\d.e+-]+) 0\)/.exec(container.querySelector('g.row-b')!.getAttribute('transform')!)![1]);
    expect(rowB).toBeCloseTo(-shift, 9);
    expect(container.querySelector('line[data-marker="b"]')).toBeNull();
    const mA = container.querySelector('line[data-marker="a"]')!;
    expect(Number(mA.getAttribute('x1'))).toBeCloseTo(xOf(3, scaleW), 6);
    expect(mA.getAttribute('y1')).toBe('4');
    expect(mA.getAttribute('y2')).toBe(String(96 * 2 + 14)); // AXIS_Y
    // Le curseur clavier reste celui d'A
    expect(screen.getByRole('slider')).toHaveAttribute('aria-valuetext', '3 m');
  });

  it('sans distFactor, la rangée B n’est pas décalée', () => {
    const { container } = render(
      <I18nProvider>
        <ProfileDiagram a={col()} b={col()} subjectDist={3} onDist={() => {}} />
      </I18nProvider>,
    );
    expect(container.querySelector('g.row-b')!.getAttribute('transform')).toBe('translate(0 0)');
  });

  it('recul extrême (k = 9) : l’appareil B reste à une abscisse ≥ 0 et à gauche de l’appareil A', () => {
    const { container } = render(
      <I18nProvider>
        <ProfileDiagram a={col()} b={col()} subjectDist={3} distFactor={9} onDist={() => {}} />
      </I18nProvider>,
    );
    const tx = (el: Element | null) => Number(/translate\((-?[\d.e+-]+) 0\)/.exec(el!.getAttribute('transform')!)![1]);
    const leftMargin = tx(container.querySelector('svg > g'));
    const shiftB = tx(container.querySelector('g.row-b'));
    const camX = (row: 'a' | 'b') => Number(container.querySelector(`.row-${row} .camera rect`)!.getAttribute('x'));
    const absA = leftMargin + camX('a');
    const absB = leftMargin + shiftB + camX('b');
    expect(shiftB).toBeLessThan(0);
    // Marge exacte : la marge supplémentaire égale le décalage réel de B, et shiftFor(k, scaleW) le redonne
    const scaleW = 1000 - leftMargin - 6;
    expect(leftMargin - 60).toBeCloseTo(-shiftB, 9);
    expect(shiftFor(9, scaleW)).toBeCloseTo(-shiftB, 9);
    expect(absB).toBeGreaterThanOrEqual(0);
    expect(absB).toBeLessThan(absA);
  });

  // A plein format 50 mm f/2,8, B Micro 4/3 en même cadrage (k = 2) : rend le schéma et renvoie ce qu'il faut lire
  function monterCadrage(dist: number, sensorB = SENSORS.m43, sensorA = SENSORS.ff) {
    const r = derive({
      dist,
      mode: 'cadrage',
      a: { sensor: sensorA, fEq: 50, N: 2.8 },
      b: { sensor: sensorB, fEq: 50, N: 2.8 },
    });
    const { container } = render(
      <I18nProvider>
        <ProfileDiagram a={r.a} b={r.b} subjectDist={dist} distFactor={r.distFactor} onDist={() => {}} />
      </I18nProvider>,
    );
    const tx = (el: Element | null) => Number(/translate\((-?[\d.e+-]+) 0\)/.exec(el!.getAttribute('transform')!)![1]);
    const leftMargin = tx(container.querySelector('svg > g'));
    const scaleW = 1000 - leftMargin - 6;
    const rowB = tx(container.querySelector('g.row-b')); // translation de la rangée B (−shift)
    const rb = container.querySelector('rect.sharp[data-col="b"]')!;
    const hyperB = container.querySelector('.row-b line.hyper')!;
    return {
      r,
      scaleW,
      // abscisses de B dans le repère de l'échelle (translation de la rangée appliquée)
      x1: Number(rb.getAttribute('x')) + rowB,
      x2: Number(rb.getAttribute('x')) + Number(rb.getAttribute('width')) + rowB,
      hyperX: Number(hyperB.getAttribute('x1')) + rowB,
      open: rb.getAttribute('data-open'),
      marker: Number(container.querySelector('line[data-marker="a"]')!.getAttribute('x1')),
      rowB,
      leftMargin,
    };
  }

  it('mode cadrage, B recule : l’hyperfocale de B se lit à hyper − recul sur l’axe d’A (≈ 61 m, pas 31 m)', () => {
    const { r, scaleW, hyperX, rowB } = monterCadrage(1);
    expect(r.distFactor).toBeCloseTo(2, 1);
    expect(rowB).toBeLessThan(0); // l'appareil B garde sa translation symbolique
    const recul = (r.distFactor - 1) * 1;
    expect(r.b.hyper).toBeGreaterThan(50);
    expect(hyperX).toBeCloseTo(xOf(r.b.hyper - recul, scaleW), 6);
    expect(hyperX).toBeGreaterThan(xOf(55, scaleW));
  });

  it('mode cadrage, B recule : la zone de B va de near − recul à far − recul et contient le sujet', () => {
    const { r, scaleW, x1, x2, marker } = monterCadrage(1);
    const recul = (r.distFactor - 1) * 1;
    expect(x1).toBeCloseTo(xOf(r.b.near - recul, scaleW), 6);
    expect(x2).toBeCloseTo(xOf(r.b.far - recul, scaleW), 6);
    expect(marker).toBeGreaterThanOrEqual(x1 - 1e-6);
    expect(marker).toBeLessThanOrEqual(x2 + 1e-6);
  });

  it('mode cadrage à l’infini : recul nul, zone de B ouverte et sujet dedans', () => {
    const { x1, x2, open, marker, scaleW } = monterCadrage(Infinity);
    expect(open).toBe('true');
    expect(x2).toBeCloseTo(infX(scaleW), 6);
    expect(marker).toBeGreaterThanOrEqual(x1 - 1e-6);
    expect(marker).toBeLessThanOrEqual(x2 + 1e-6);
  });

  it('k < 1 (A Micro 4/3, B plein format) : B avance, rangée décalée vers la droite, sans marge en plus', () => {
    const k1 = monterCadrage(1, SENSORS.ff, SENSORS.ff);
    cleanup();
    const { r, scaleW, x1, x2, rowB, leftMargin } = monterCadrage(1, SENSORS.ff, SENSORS.m43);
    expect(r.distFactor).toBeCloseTo(0.5, 1);
    expect(shiftFor(r.distFactor, scaleW)).toBeLessThan(0);
    expect(rowB).toBeGreaterThan(0);
    expect(leftMargin).toBeCloseTo(k1.leftMargin, 9);
    const recul = recoilFor(r.distFactor, 1);
    expect(recul).toBeCloseTo(-0.5, 1);
    expect(x1).toBeCloseTo(xOf(r.b.near - recul, scaleW), 6);
    expect(x2).toBeCloseTo(xOf(r.b.far - recul, scaleW), 6);
  });

  it('k = 1 : rangée B identique à A, aucun décalage', () => {
    const { r, scaleW, x1, x2, hyperX, rowB } = monterCadrage(1, SENSORS.ff);
    expect(r.distFactor).toBeCloseTo(1, 6);
    expect(rowB).toBeCloseTo(0, 9);
    expect(x1).toBeCloseTo(xOf(r.b.near, scaleW), 6);
    expect(x2).toBeCloseTo(xOf(r.b.far, scaleW), 6);
    expect(hyperX).toBeCloseTo(xOf(r.b.hyper, scaleW), 6);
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
