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
const ok: ColExposure = { iso: 100, shutter: 1 / 125, gap: 0 };

const monte = (col: Column, subjectDist: number) =>
  render(
    <I18nProvider>
      <Viewfinder id="a" col={col} exposure={ok} subjectDist={subjectDist} />
    </I18nProvider>,
  );

describe('Viewfinder', () => {
  it("la vitesse continue de A s'affiche au cran le plus proche, l'ISO au plus proche", () => {
    const { container } = render(
      <I18nProvider>
        <Viewfinder id="a" col={colonne(2)} exposure={{ ...ok, shutter: 1 / 261, iso: 700 }} subjectDist={2} />
      </I18nProvider>,
    );
    const bar = container.querySelector('.nt-vf-bar')!.textContent!;
    expect(bar).toContain('1/250');
    expect(bar).toContain(`ISO${NBSP}800`);
  });

  it('est un groupe étiqueté, non interactif', () => {
    monte(colonne(2), 2);
    const g = screen.getByRole('group', { name: 'Viseur de A' });
    expect(g).toHaveClass('nt-vf');
  });

  it('le bandeau affiche ouverture, vitesse, ISO et l’indicateur d’exposition (curseur au centre à 0 IL)', () => {
    const { container } = monte(colonne(2), 2);
    const bar = container.querySelector('.nt-vf-bar')!;
    expect(bar.textContent).toContain('f/1,8');
    expect(bar.textContent).toContain(`50${NBSP}mm`);
    expect(bar.textContent).toContain(`1/125${NBSP}s`);
    expect(bar.textContent).toContain(`ISO${NBSP}100`);
    const indicateur = screen.getByRole('img', { name: `Indicateur d’exposition : 0${NBSP}IL` });
    expect(indicateur.querySelectorAll('.nt-vf-tick')).toHaveLength(7);
    expect(indicateur.querySelector('.nt-vf-needle')!.getAttribute('data-ev')).toBe('0');
    // comme chez jherr : valeur écrite seulement au-delà de 0,15 IL
    expect(container.querySelector('.nt-vf-ev')).toBeNull();
  });

  const viseur = (exposure: ColExposure) =>
    render(
      <I18nProvider>
        <Viewfinder id="b" col={colonne(2)} exposure={{ ...exposure, iso: 1600 }} subjectDist={2} />
      </I18nProvider>,
    );

  it('B : le curseur montre la lumière reçue en plus ou en moins qu’A (gap) ; valeur écrite', () => {
    // B reçoit 2 IL de plus qu'A : écart affiché +2
    const { container } = viseur({ ...ok, gap: 2 });
    const indicateur = screen.getByRole('img', { name: `Indicateur d’exposition : +2${NBSP}IL` });
    expect(indicateur.querySelector('.nt-vf-needle')!.getAttribute('data-ev')).toBe('2');
    expect(container.querySelector('.nt-vf-ev')!.textContent).toBe(`+2${NBSP}IL`);
  });

  it('au-delà de ±3 IL, le curseur bute et passe en alerte', () => {
    viseur({ ...ok, gap: 4.5 });
    const indicateur = screen.getByRole('img', { name: `Indicateur d’exposition : +4,5${NBSP}IL` });
    const curseur = indicateur.querySelector('.nt-vf-needle')!;
    expect(curseur.getAttribute('data-ev')).toBe('3');
    expect(curseur).toHaveClass('is-out');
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

  it('une colonne à l’infini et un sujet à 40 m se rendent sans erreur', () => {
    const { container } = monte(colonne(Infinity), 40);
    expect(container.querySelector('.nt-vf-af')).not.toBeNull();
  });
});
