import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS, type ColExposure, type ExposureSettings } from '../../core/exposure-model';
import { ISOS, SHUTTER_SPEEDS } from '../../core/exposure';
import { I18nProvider } from '../../i18n';
import { NBSP } from '../../i18n/format';
import { ExposureSlidersB } from './ExposureSlidersB';

afterEach(cleanup);

// B à f/1,4 face à A à f/2,8, nuit : priorité à l'ouverture, 1/500 s, ISO comme A (6400)
const b: ColExposure = { delta: 0, verdict: 'ok', iso: 6400, shutter: 1 / 500, rawDelta: 2, gap: 0 };

function monter(over: Partial<ExposureSettings> = {}, video = false) {
  const onPatch = vi.fn();
  render(
    <I18nProvider>
      <ExposureSlidersB settings={{ ...DEFAULT_SETTINGS, ...over }} b={b} video={video} onPatch={onPatch} />
    </I18nProvider>,
  );
  return onPatch;
}

const vitesse = () => screen.getByRole('slider', { name: 'Vitesse' });
const iso = () => screen.getByRole('slider', { name: 'ISO' });

describe('ExposureSlidersB : vitesse et ISO propres à B', () => {
  it('par défaut : premier cran « Auto » (vitesse calculée affichée) et « Comme A » (ISO affiché)', () => {
    monter();
    expect(vitesse()).toHaveValue('0');
    expect(vitesse()).toHaveAttribute('max', String(SHUTTER_SPEEDS.length));
    expect(vitesse()).toHaveAttribute('aria-valuetext', `Auto · 1/500${NBSP}s`);
    expect(iso()).toHaveValue('0');
    expect(iso()).toHaveAttribute('max', String(ISOS.length));
    expect(iso()).toHaveAttribute('aria-valuetext', 'Comme A · 6400');
  });

  it('choisir un cran fixe la vitesse ou l’ISO ; revenir au premier cran remet Auto / Comme A', () => {
    const onPatch = monter();
    fireEvent.change(vitesse(), { target: { value: String(SHUTTER_SPEEDS.indexOf(1 / 125) + 1) } });
    expect(onPatch).toHaveBeenLastCalledWith({ shutterB: 1 / 125 });
    fireEvent.change(iso(), { target: { value: String(ISOS.indexOf(1600) + 1) } });
    expect(onPatch).toHaveBeenLastCalledWith({ isoB: 1600 });
    cleanup();
    const onPatch2 = monter({ shutterB: 1 / 125, isoB: 1600 });
    expect(vitesse()).toHaveValue(String(SHUTTER_SPEEDS.indexOf(1 / 125) + 1));
    expect(iso()).toHaveValue(String(ISOS.indexOf(1600) + 1));
    fireEvent.change(vitesse(), { target: { value: '0' } });
    expect(onPatch2).toHaveBeenLastCalledWith({ shutterB: 'auto' });
    fireEvent.change(iso(), { target: { value: '0' } });
    expect(onPatch2).toHaveBeenLastCalledWith({ isoB: 'asA' });
  });

  it('vidéo : vitesse « Comme A » (règle des 180°), curseur inactif ; ISO « Auto » (il s’adapte)', () => {
    monter({}, true);
    expect(vitesse()).toBeDisabled();
    expect(vitesse()).toHaveAttribute('aria-valuetext', `Comme A · 1/500${NBSP}s`);
    expect(iso()).not.toBeDisabled();
    expect(iso()).toHaveAttribute('aria-valuetext', 'Auto · 6400');
  });
});
