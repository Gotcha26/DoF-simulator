import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { I18nProvider, LOCALES, useI18n, type I18n } from '../../i18n';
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
  expect(monter()).toHaveAttribute('src', 'tyrol/index.html?lang=fr&units=metric');
});

test('un message de hauteur venant de l’iframe fixe sa hauteur', () => {
  const iframe = monter();
  envoyer({ apg: 'height', value: 1234 }, iframe.contentWindow);
  expect(iframe.style.height).toBe('1234px');
});

// jsdom ne charge pas la page du cadre : son document reste vide, on lui donne html et body
function docDuCadre(iframe: HTMLIFrameElement): Document {
  const doc = iframe.contentDocument!;
  if (!doc.documentElement) {
    const html = doc.createElement('html');
    html.append(doc.createElement('head'), doc.createElement('body'));
    doc.appendChild(html);
  }
  return doc;
}

// Hauteur réelle du contenu du cadre (jsdom ne calcule aucune mise en page)
function contenuHaut(iframe: HTMLIFrameElement, hauteur: number) {
  docDuCadre(iframe).documentElement.getBoundingClientRect = () => ({ height: hauteur }) as DOMRect;
}

test('hauteur mesurée sur le contenu du cadre, pas sur la valeur annoncée (qui ne redescend jamais)', () => {
  const iframe = monter();
  contenuHaut(iframe, 1628);
  envoyer({ apg: 'height', value: 2844 }, iframe.contentWindow);
  expect(iframe.style.height).toBe('1628px');
});

test('loupe du simulateur recadrée sur la partie visible de l’écran', async () => {
  const iframe = monter();
  const doc = docDuCadre(iframe);
  const modal = doc.createElement('div');
  modal.id = 'modal';
  modal.className = 'modal';
  doc.body.appendChild(modal);
  contenuHaut(iframe, 3000);
  envoyer({ apg: 'height', value: 3000 }, iframe.contentWindow);
  // le haut du cadre est 500 px au-dessus de l'écran
  iframe.getBoundingClientRect = () => ({ top: -500 }) as DOMRect;
  act(() => {
    iframe.dispatchEvent(new Event('load'));
  });
  expect(doc.getElementById('shell-fit')).not.toBeNull();
  await act(async () => {
    modal.classList.add('on');
    await Promise.resolve();
  });
  expect(modal.style.top).toBe('500px');
  expect(modal.style.height).toBe(`${window.innerHeight}px`);
  expect(modal.style.getPropertyValue('--shell-vh')).toBe(`${window.innerHeight}px`);
});

test('cadre invisible jusqu’à sa première hauteur (pas de saut de 900 px), puis visible', () => {
  const iframe = monter();
  expect(iframe.style.visibility).toBe('hidden');
  envoyer({ apg: 'height', value: 1234 }, iframe.contentWindow);
  expect(iframe.style.visibility).toBe('visible');
});

test('cadre révélé après un délai si le simulateur n’annonce jamais sa hauteur', () => {
  vi.useFakeTimers();
  try {
    const iframe = monter();
    act(() => {
      iframe.dispatchEvent(new Event('load'));
    });
    expect(iframe.style.visibility).toBe('hidden');
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(iframe.style.visibility).toBe('visible');
  } finally {
    vi.useRealTimers();
  }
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
    'js/engine.js', 'js/light.js', 'js/optics.js', 'js/scene.js', 'js/shading.js', 'js/ui.js', 'js/i18n.js', 'js/analysis.js',
    'audio/declencheur.mp3', 'audio/renard.mp3',
    'fonts/Caveat-latin.woff2', 'fonts/Caveat-latin-ext.woff2',
  ];
  // import.meta.glob (Vite) liste les fichiers sans les charger
  const presents = Object.keys(import.meta.glob('../../../public/tyrol/**/*')).map((k) => k.replace('../../../public/tyrol/', ''));
  for (const f of fichiers) expect(presents, f).toContain(f);
});

// Langue et unités transmises au simulateur : { apg: 'locale', lang, units }
function monterAvecReglages(): { iframe: HTMLIFrameElement; i18n: () => I18n } {
  let courant: I18n | null = null;
  function Espion() {
    courant = useI18n();
    return null;
  }
  render(
    <I18nProvider>
      <Espion />
      <ProgrammeTab />
    </I18nProvider>,
  );
  return { iframe: screen.getByTitle(t('programme.frame')) as HTMLIFrameElement, i18n: () => courant! };
}

test('au chargement, le cadre reçoit la langue et les unités', () => {
  const { iframe } = monterAvecReglages();
  const poste = vi.spyOn(iframe.contentWindow!, 'postMessage');
  act(() => {
    iframe.dispatchEvent(new Event('load'));
  });
  expect(poste).toHaveBeenCalledWith({ apg: 'locale', lang: 'fr', units: 'metric' }, '*');
});

test('changer de langue ou d’unités renvoie le message sans recharger le cadre', () => {
  const { iframe, i18n } = monterAvecReglages();
  const src = iframe.getAttribute('src');
  const poste = vi.spyOn(iframe.contentWindow!, 'postMessage');
  act(() => i18n().setLocale('en'));
  expect(poste).toHaveBeenLastCalledWith({ apg: 'locale', lang: 'en', units: 'metric' }, '*');
  act(() => i18n().setUnits('imperial'));
  expect(poste).toHaveBeenLastCalledWith({ apg: 'locale', lang: 'en', units: 'imperial' }, '*');
  expect(iframe.getAttribute('src')).toBe(src);
  // réglages mémorisés : on rend les défauts aux tests suivants
  act(() => {
    i18n().setLocale('fr');
    i18n().setUnits('metric');
  });
});
