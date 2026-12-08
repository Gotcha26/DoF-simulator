import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { I18nProvider, LOCALES } from '../../i18n';
import { ProgrammeTab } from './ProgrammeTab';

const fr = LOCALES.find((l) => l.id === 'fr')!;
const t = (k: keyof typeof fr.strings): string => fr.strings[k];

afterEach(cleanup);

function monter(): HTMLIFrameElement {
  render(
    <I18nProvider>
      <ProgrammeTab />
    </I18nProvider>,
  );
  return screen.getByTitle(t('programme.frame')) as HTMLIFrameElement;
}

const envoyer = (data: unknown, source: MessageEventSource | null) =>
  act(() => {
    window.dispatchEvent(new MessageEvent('message', { data, source }));
  });

test('iframe titrée, pointant sur la copie du simulateur', () => {
  expect(monter()).toHaveAttribute('src', 'tyrol/index.html');
});

test('un message de hauteur venant de l’iframe fixe sa hauteur', () => {
  const iframe = monter();
  envoyer({ apg: 'height', value: 1234 }, iframe.contentWindow);
  expect(iframe.style.height).toBe('1234px');
});

test('message d’une autre source ignoré', () => {
  const iframe = monter();
  const avant = iframe.style.height;
  envoyer({ apg: 'height', value: 1234 }, window);
  expect(iframe.style.height).toBe(avant);
});

test('message mal formé ignoré', () => {
  const iframe = monter();
  const avant = iframe.style.height;
  for (const data of [{ apg: 'height' }, { apg: 'height', value: 'abc' }, { apg: 'height', value: -5 }, null]) {
    envoyer(data, iframe.contentWindow);
    expect(iframe.style.height).toBe(avant);
  }
});

test('copie du Pré au Tyrol présente', () => {
  const fichiers = [
    'index.html', 'simulateur.css', 'README.md',
    'js/engine.js', 'js/light.js', 'js/optics.js', 'js/scene.js', 'js/ui.js',
    'audio/declencheur.mp3', 'audio/renard.mp3',
    'fonts/Caveat-latin.woff2', 'fonts/Caveat-latin-ext.woff2',
  ];
  // import.meta.glob (Vite) liste les fichiers sans les charger
  const presents = Object.keys(import.meta.glob('../../../public/tyrol/**/*')).map((k) => k.replace('../../../public/tyrol/', ''));
  for (const f of fichiers) expect(presents, f).toContain(f);
});
