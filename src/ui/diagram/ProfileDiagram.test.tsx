import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { distToSlider, sliderToDist, type Column } from '../../core/nettete';
import { I18nProvider } from '../../i18n';
import { ProfileDiagram } from './ProfileDiagram';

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

afterEach(cleanup);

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

  it('se rend sans erreur avec une distance infinie', () => {
    monter(Infinity);
    expect(screen.getByRole('slider')).toHaveAttribute('aria-valuetext', '∞');
    expect(document.body.innerHTML).not.toContain('NaN');
  });
});
