import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { clampToGear, minAperture, resolveSel, type ColState } from '../../core/gear';
import { AP_STOPS, derive } from '../../core/nettete';
import { CAMERAS, lensesForCamera } from '../../data/gear';
import { I18nProvider } from '../../i18n';
import { ColumnControls, firstStopIndex } from './ColumnControls';

afterEach(cleanup);

// Zoom à ouverture glissante f/4-7,1 : à 39 mm, sa plus grande ouverture vaut f/4,2, qui n'est pas un cran
const cam = CAMERAS.find((c) => c.id === 'pana-s5ii')!;
const zoom = lensesForCamera(cam).find((l) => l.name === 'Lumix S 28-200mm F4-7.1 Macro O.I.S.')!;
const etat: ColState = clampToGear({
  cameraId: cam.id,
  lensId: zoom.id,
  sensorId: 'ff',
  custom: { w: 36, h: 24 },
  fEq: 39,
  N: 4.2,
});

describe('ColumnControls : premier cran d’ouverture', () => {
  it('firstStopIndex arrondit vers le haut, aux valeurs de convention près', () => {
    expect(AP_STOPS[firstStopIndex(1)]).toBe(1);
    expect(firstStopIndex(1.8)).toBe(5); // 2^(5/6) = 1,78 : le cran « f/1,8 »
    expect(firstStopIndex(4)).toBe(12);
    expect(firstStopIndex(4.2)).toBe(13); // f/4,5 et non f/4
  });

  it('objectif ouvrant à f/4,2 : le curseur commence à f/4,5', () => {
    expect(minAperture(etat, 39)).toBeCloseTo(4.2, 9);
    const sel = resolveSel(etat);
    const col = derive({ dist: 3, mode: 'libre', a: sel, b: sel }).a;
    const onPatch = vi.fn();
    render(
      <I18nProvider>
        <ColumnControls id="a" state={etat} col={col} follows={false} onPatch={onPatch} onHyperfocal={() => {}} />
      </I18nProvider>,
    );
    const ouverture = screen.getByRole('slider', { name: 'Ouverture' });
    // Réglage courant affiché exactement, curseur sur le premier cran
    expect(ouverture).toHaveAttribute('aria-valuetext', 'f/4,2');
    expect(ouverture).toHaveValue('0');
    // Le cran 1 est f/5 (2^(14/6)) : le cran 0 est donc f/4,5 (2^(13/6) = 4,49 ≥ 4,2)
    fireEvent.change(ouverture, { target: { value: '1' } });
    expect(onPatch).toHaveBeenLastCalledWith({ N: Math.pow(2, 14 / 6) });
    expect(Math.pow(2, 13 / 6)).toBeGreaterThanOrEqual(4.2);
  });
});
