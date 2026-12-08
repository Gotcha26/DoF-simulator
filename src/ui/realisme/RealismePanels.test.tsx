import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { videoShutters } from '../../core/exposure';
import { DEFAULT_SETTINGS, deriveExposure, type ExposureSettings } from '../../core/exposure-model';
import { I18nProvider } from '../../i18n';
import { NBSP } from '../../i18n/format';
import { RealismePanels } from './RealismePanels';

afterEach(cleanup);

const DECOR_EV = 13;
const DECOR_K = 5600;

function monter(over: Partial<ExposureSettings> = {}, derivedOver: Record<string, unknown> = {}) {
  const settings: ExposureSettings = { ...DEFAULT_SETTINGS, ...over };
  const derived = {
    ...deriveExposure({ settings, decorEv: DECOR_EV, decorKelvin: DECOR_K, NA: 2.8, NB: 5.6 }),
    ...derivedOver,
  };
  const onPatch = vi.fn();
  const onExposeCorrectly = vi.fn();
  render(
    <I18nProvider>
      <RealismePanels
        settings={settings}
        derived={derived}
        decorEv={DECOR_EV}
        decorKelvin={DECOR_K}
        onPatch={onPatch}
        onExposeCorrectly={onExposeCorrectly}
      />
    </I18nProvider>,
  );
  return { onPatch, onExposeCorrectly };
}

describe('RealismePanels', () => {
  it('rend trois <details> fermés', () => {
    monter();
    const details = document.querySelectorAll('details');
    expect(details).toHaveLength(3);
    details.forEach((d) => expect(d.hasAttribute('open')).toBe(false));
  });

  it('le curseur EV porte la valeur du décor quand sceneEv est null', () => {
    monter();
    const ev = screen.getByLabelText('Luminosité de la scène (IL)') as HTMLInputElement;
    expect(Number(ev.value)).toBe(DECOR_EV);
    const k = screen.getByLabelText('Température de couleur de la scène (K)') as HTMLInputElement;
    expect(Number(k.value)).toBe(DECOR_K);
  });

  it('changer la vitesse appelle onPatch({ shutter: 1/500 })', async () => {
    const { onPatch } = monter();
    await userEvent.selectOptions(screen.getByLabelText('Temps de pose'), String(1 / 500));
    expect(onPatch).toHaveBeenCalledWith({ shutter: 1 / 500 });
  });

  it('choisir auto appelle onPatch({ shutter: "auto" })', async () => {
    const { onPatch } = monter({ shutter: 1 / 500 });
    await userEvent.selectOptions(screen.getByLabelText('Temps de pose'), 'auto');
    expect(onPatch).toHaveBeenCalledWith({ shutter: 'auto' });
  });

  it('choisir un ISO appelle onPatch({ iso })', async () => {
    const { onPatch } = monter();
    await userEvent.selectOptions(screen.getByLabelText('Sensibilité ISO'), '800');
    expect(onPatch).toHaveBeenCalledWith({ iso: 800 });
  });

  it('correction de B : « Alignée sur A » par défaut, 31 crans de −5 à +5 IL', () => {
    monter();
    const liste = screen.getByLabelText('Correction de B') as HTMLSelectElement;
    expect(liste.value).toBe('align');
    expect(liste.selectedOptions[0].textContent).toBe('Alignée sur A');
    expect(liste.options).toHaveLength(32);
    expect(liste.options[1].textContent).toBe(`+5${NBSP}IL`);
    expect(liste.options[31].textContent).toBe(`−5${NBSP}IL`);
  });

  it('correction de B : choisir 0 IL puis −1 1/3 IL appelle onPatch({ compB })', async () => {
    const { onPatch } = monter();
    const liste = screen.getByLabelText('Correction de B');
    // valeurs en tiers d'IL (le libellé contient des espaces insécables)
    await userEvent.selectOptions(liste, '0');
    expect(onPatch).toHaveBeenCalledWith({ compB: 0 });
    await userEvent.selectOptions(liste, '-4');
    expect(onPatch).toHaveBeenLastCalledWith({ compB: -4 / 3 });
  });

  it('correction de B manuelle : le cran est sélectionné', () => {
    monter({ compB: -2 / 3 });
    expect((screen.getByLabelText('Correction de B') as HTMLSelectElement).selectedOptions[0].textContent).toBe(
      `−2/3${NBSP}IL`,
    );
  });

  it('« Exposer correctement » appelle onExposeCorrectly', async () => {
    const { onExposeCorrectly } = monter();
    await userEvent.click(screen.getByRole('button', { name: 'Exposer correctement' }));
    expect(onExposeCorrectly).toHaveBeenCalledTimes(1);
  });

  it('en vidéo PAL 25, la vitesse ne propose que videoShutters(PAL, 25) et auto', () => {
    monter({ mode: 'video', system: 'PAL', fps: 25 });
    const select = screen.getByLabelText('Temps de pose') as HTMLSelectElement;
    const valeurs = Array.from(select.options).map((o) => o.value);
    expect(valeurs).toEqual(['auto', ...videoShutters('PAL', 25).map(String)]);
  });

  it('en vidéo, affiche la règle des 180° et l’avertissement de scintillement', () => {
    monter({ mode: 'video', system: 'PAL', fps: 25 }, { flickerSafe: false });
    expect(screen.getByText(/Règle des 180°/)).toBeTruthy();
    expect(screen.getByText(/Règle des 180°/).textContent).toBe(`Règle des 180°${NBSP}: 1/50${NBSP}s`);
    expect(screen.getByText('Risque de scintillement sous éclairage artificiel.')).toBeTruthy();
  });

  it('ndSuggestion "ND8" affiche « ND8 »', () => {
    monter({}, { ndSuggestion: 'ND8' });
    expect(screen.getByText('ND conseillé : ND8')).toBeTruthy();
  });

  it('« Valeurs du décor » appelle onPatch({ sceneEv: null, kelvin: null })', async () => {
    const { onPatch } = monter({ sceneEv: 9, kelvin: 3200 });
    await userEvent.click(screen.getByRole('button', { name: 'Valeurs du décor' }));
    expect(onPatch).toHaveBeenCalledWith({ sceneEv: null, kelvin: null });
  });

  it('saisir 6500 dans le champ Kelvin envoie 6500 une seule fois, sans valeur intermédiaire', async () => {
    const { onPatch } = monter({ wb: 'kelvin' });
    const champ = screen.getByLabelText('Température (K)') as HTMLInputElement;
    await userEvent.clear(champ);
    await userEvent.type(champ, '6500');
    await userEvent.tab();
    expect(onPatch).toHaveBeenCalledTimes(1);
    expect(onPatch).toHaveBeenCalledWith({ wbK: 6500 });
  });

  it('un Kelvin hors bornes est ramené à la borne au blur', async () => {
    const { onPatch } = monter({ wb: 'kelvin' });
    const champ = screen.getByLabelText('Température (K)') as HTMLInputElement;
    await userEvent.clear(champ);
    await userEvent.type(champ, '20000');
    await userEvent.tab();
    expect(onPatch).toHaveBeenLastCalledWith({ wbK: 10000 });
    expect(champ.value).toBe('10000');
  });

  it('bascule photo / vidéo et filtres', async () => {
    const { onPatch } = monter();
    await userEvent.click(screen.getByRole('button', { name: 'Vidéo' }));
    expect(onPatch).toHaveBeenCalledWith({ mode: 'video' });
    await userEvent.selectOptions(screen.getByLabelText('Filtre ND'), 'ND8');
    expect(onPatch).toHaveBeenCalledWith({ nd: 'ND8' });
    await userEvent.click(screen.getByLabelText('Polarisant'));
    expect(onPatch).toHaveBeenCalledWith({ cpl: true });
    await userEvent.click(screen.getByLabelText('UV'));
    expect(onPatch).toHaveBeenCalledWith({ uv: true });
  });
});
