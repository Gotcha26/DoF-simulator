import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { ColExposure } from '../../core/exposure-model';
import { derive, type Column } from '../../core/nettete';
import { SENSORS } from '../../core/sensors';
import { I18nProvider } from '../../i18n';
import { NBSP } from '../../i18n/format';
import { Viewfinder } from './Viewfinder';

afterEach(cleanup);

const colonne = (dist: number): Column => {
  const s = { sensor: SENSORS.ff, fEq: 50, N: 1.8 };
  return derive({ a: s, b: s, dist, mode: 'libre' }).a;
};
const ok: ColExposure = { delta: 0, verdict: 'ok', iso: 100, shutter: 1 / 125, correction: 0, rawDelta: 0 };

const monte = (col: Column, subjectDist: number, fps: number | null = null) =>
  render(
    <I18nProvider>
      <Viewfinder id="a" col={col} shutter={1 / 125} iso={100} exposure={ok} subjectDist={subjectDist} fps={fps} />
    </I18nProvider>,
  );

describe('Viewfinder', () => {
  it("un ISO manuel de 50 s'affiche tel quel, sans plancher à 100", () => {
    const { container } = render(
      <I18nProvider>
        <Viewfinder id="a" col={colonne(2)} shutter={1 / 125} iso={50} exposure={ok} subjectDist={2} fps={null} />
      </I18nProvider>,
    );
    expect(container.querySelector('.nt-vf-bar')!.textContent).toContain(`ISO${NBSP}50`);
  });

  it('est un groupe étiqueté, non interactif', () => {
    monte(colonne(2), 2);
    const g = screen.getByRole('group', { name: 'Viseur de A' });
    expect(g).toHaveClass('nt-vf');
  });

  it('le bandeau affiche ouverture, vitesse, ISO et écart d’exposition', () => {
    const { container } = monte(colonne(2), 2);
    const bar = container.querySelector('.nt-vf-bar')!;
    expect(bar.textContent).toContain('f/1,8');
    expect(bar.textContent).toContain(`50${NBSP}mm`);
    expect(bar.textContent).toContain(`1/125${NBSP}s`);
    expect(bar.textContent).toContain(`ISO${NBSP}100`);
    expect(bar.textContent).toContain(`0${NBSP}IL`);
  });

  it('repère net quand le sujet est dans la zone nette, flou sinon', () => {
    const col = colonne(2);
    const { container, unmount } = monte(col, 2);
    expect(container.querySelector('.nt-vf-af')).toHaveClass('is-sharp');
    expect(screen.getByText('net')).toBeInTheDocument();
    unmount();
    const { container: c2 } = monte(col, col.far * 2);
    expect(c2.querySelector('.nt-vf-af')).toHaveClass('is-unsharp');
    expect(screen.getByText('flou')).toBeInTheDocument();
  });

  it('affiche les images par seconde en vidéo seulement', () => {
    const { unmount } = monte(colonne(2), 2, 25);
    expect(screen.getByText('25 i/s')).toBeInTheDocument();
    unmount();
    monte(colonne(2), 2, null);
    expect(screen.queryByText(/i\/s/)).toBeNull();
  });

  it('une colonne à l’infini et un sujet à 40 m se rendent sans erreur', () => {
    const { container } = monte(colonne(Infinity), 40);
    expect(container.querySelector('.nt-vf-af')).not.toBeNull();
  });
});
