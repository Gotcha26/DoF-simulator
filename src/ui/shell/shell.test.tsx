import { act, cleanup, render, renderHook, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import pageHtml from '../../../index.html?raw';
import { I18nProvider } from '../../i18n';
import { useState } from 'react';
import { CREDITS } from '../../render/catalog';
import { Credits } from './Credits';
import { Header, type Tab } from './Header';
import { useApgHeight } from './useApgHeight';
import { useHashTab } from './useHashTab';
import { useProjecteur } from './useProjecteur';
import { useTheme } from './useTheme';

const TABS: Tab[] = ['programme', 'nettete', 'vitesse'];

beforeEach(() => {
  window.history.replaceState(null, '', '#');
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  delete document.documentElement.dataset.projecteur;
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test("hash #vitesse ouvre l'onglet Vitesse", () => {
  window.history.replaceState(null, '', '#vitesse');
  const { result } = renderHook(() => useHashTab(TABS));
  expect(result.current[0]).toBe('vitesse');
});

test("useHashTab : un tableau d'onglets recréé à chaque rendu ne réinscrit pas l'écouteur", () => {
  const ajout = vi.spyOn(window, 'addEventListener');
  const { rerender } = renderHook(() => useHashTab(['nettete', 'vitesse']));
  rerender();
  rerender();
  expect(ajout.mock.calls.filter(([type]) => type === 'hashchange')).toHaveLength(1);
});

test('hash inconnu ou vide : premier onglet, hash corrigé par replaceState', () => {
  window.history.replaceState(null, '', '#inconnu');
  const { result, unmount } = renderHook(() => useHashTab(TABS));
  expect(result.current[0]).toBe('programme');
  expect(window.location.hash).toBe('#programme');
  unmount();

  window.history.replaceState(null, '', window.location.pathname);
  const vide = renderHook(() => useHashTab(TABS));
  expect(vide.result.current[0]).toBe('programme');
  expect(window.location.hash).toBe('#programme');
});

test('lien ancien #nettete : ouvre toujours Netteté', () => {
  window.history.replaceState(null, '', '#nettete');
  const { result } = renderHook(() => useHashTab(TABS));
  expect(result.current[0]).toBe('nettete');
});

test("hashchange change d'onglet", () => {
  const { result } = renderHook(() => useHashTab(TABS));
  expect(result.current[0]).toBe('programme');
  act(() => {
    window.history.replaceState(null, '', '#vitesse');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
  expect(result.current[0]).toBe('vitesse');
});

test('la hauteur est envoyée au parent', () => {
  class FauxObserver {
    constructor(private cb: () => void) {}
    observe() {
      this.cb();
    }
    disconnect() {}
  }
  vi.stubGlobal('ResizeObserver', FauxObserver);
  const postMessage = vi.spyOn(window.parent, 'postMessage').mockImplementation(() => {});
  renderHook(() => useApgHeight());
  expect(postMessage).toHaveBeenCalledWith({ apg: 'height', value: expect.any(Number) }, '*');
});

test('thème : défaut = prefers-color-scheme, bascule persistée (dof-theme)', async () => {
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('dark'), media: q }));
  const { result } = renderHook(() => useTheme());
  expect(result.current[0]).toBe('dark');
  expect(document.documentElement.dataset.theme).toBe('dark');

  act(() => result.current[1]());
  expect(result.current[0]).toBe('light');
  expect(document.documentElement.dataset.theme).toBe('light');
  expect(localStorage.getItem('dof-theme')).toBe('light');
});

// matchMedia factice dont on peut changer la réponse et prévenir les écouteurs « change »
function systemeFactice(sombre: boolean) {
  const ecouteurs = new Set<(e: { matches: boolean }) => void>();
  const mq = {
    get matches() {
      return sombre;
    },
    media: '(prefers-color-scheme: dark)',
    addEventListener: (_: string, f: (e: { matches: boolean }) => void) => ecouteurs.add(f),
    removeEventListener: (_: string, f: (e: { matches: boolean }) => void) => ecouteurs.delete(f),
  };
  vi.stubGlobal('matchMedia', () => mq);
  return (v: boolean) => {
    sombre = v;
    ecouteurs.forEach((f) => f({ matches: v }));
  };
}

test('thème : suit le système tant qu’aucun choix n’est mémorisé', () => {
  const basculer = systemeFactice(false);
  const { result } = renderHook(() => useTheme());
  expect(result.current[0]).toBe('light');
  act(() => basculer(true));
  expect(result.current[0]).toBe('dark');
  expect(document.documentElement.dataset.theme).toBe('dark');
  act(() => basculer(false));
  expect(result.current[0]).toBe('light');
});

test('thème : un choix mémorisé l’emporte sur les changements du système', () => {
  const basculer = systemeFactice(false);
  const { result } = renderHook(() => useTheme());
  act(() => result.current[1]()); // choix explicite : sombre
  expect(localStorage.getItem('dof-theme')).toBe('dark');
  act(() => basculer(false));
  act(() => basculer(true));
  act(() => basculer(false));
  expect(result.current[0]).toBe('dark');
});

test('onglets : flèches, Début et Fin changent l’onglet actif ; focus itinérant', async () => {
  const user = userEvent.setup();
  function Banc() {
    const [actif, setActif] = useState<Tab>('programme');
    return (
      <Header
        tabs={TABS}
        active={actif}
        onTab={setActif}
        theme="light"
        onToggleTheme={() => {}}
        projecteur={false}
        onToggleProjecteur={() => {}}
      />
    );
  }
  render(
    <I18nProvider>
      <Banc />
    </I18nProvider>,
  );
  const [programme, nettete, vitesse] = screen.getAllByRole('tab');
  expect(programme).toHaveAttribute('tabindex', '0');
  expect(nettete).toHaveAttribute('tabindex', '-1');
  programme.focus();
  await user.keyboard('{ArrowRight}');
  expect(nettete).toHaveAttribute('aria-selected', 'true');
  expect(nettete).toHaveFocus();
  expect(nettete).toHaveAttribute('tabindex', '0');
  expect(programme).toHaveAttribute('tabindex', '-1');
  await user.keyboard('{End}');
  expect(vitesse).toHaveAttribute('aria-selected', 'true');
  expect(vitesse).toHaveFocus();
  await user.keyboard('{ArrowRight}'); // boucle
  expect(programme).toHaveAttribute('aria-selected', 'true');
  expect(programme).toHaveFocus();
  await user.keyboard('{ArrowLeft}'); // boucle
  expect(vitesse).toHaveFocus();
  await user.keyboard('{Home}');
  expect(programme).toHaveAttribute('aria-selected', 'true');
  expect(programme).toHaveFocus();
});

test('sélecteur de langue présent avec deux options', async () => {
  const user = userEvent.setup();
  render(
    <I18nProvider>
      <Header
        tabs={TABS}
        active="nettete"
        onTab={() => {}}
        theme="light"
        onToggleTheme={() => {}}
        projecteur={false}
        onToggleProjecteur={() => {}}
      />
    </I18nProvider>,
  );
  const select = screen.getByLabelText('Langue');
  expect(select.tagName).toBe('SELECT');
  expect(within(select).getAllByRole('option')).toHaveLength(2);
  expect(screen.getAllByRole('tab')).toHaveLength(3);
  // l'en-tête reste fonctionnel : les unités se basculent
  await user.click(screen.getByRole('button', { name: 'Impérial' }));
  expect(screen.getByRole('button', { name: 'Impérial' })).toHaveAttribute('aria-pressed', 'true');
});

test('vidéoprojecteur : inactif par défaut ; la bascule pose et retire data-projecteur et mémorise on / off', () => {
  const { result } = renderHook(() => useProjecteur());
  expect(result.current[0]).toBe(false);
  expect(document.documentElement.dataset.projecteur).toBeUndefined();

  act(() => result.current[1]());
  expect(result.current[0]).toBe(true);
  expect(document.documentElement.dataset.projecteur).toBe('on');
  expect(localStorage.getItem('dof-projecteur')).toBe('on');

  act(() => result.current[1]());
  expect(result.current[0]).toBe(false);
  expect(document.documentElement.dataset.projecteur).toBeUndefined();
  expect(localStorage.getItem('dof-projecteur')).toBe('off');
});

test('vidéoprojecteur : un choix « on » mémorisé est actif dès le premier rendu', () => {
  localStorage.setItem('dof-projecteur', 'on');
  const { result } = renderHook(() => useProjecteur());
  expect(result.current[0]).toBe(true);
  expect(document.documentElement.dataset.projecteur).toBe('on');
});

test('vidéoprojecteur : localStorage inaccessible → inactif, et la bascule ne lève pas', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('stockage refusé');
  });
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('stockage refusé');
  });
  const { result } = renderHook(() => useProjecteur());
  expect(result.current[0]).toBe(false);
  act(() => result.current[1]());
  expect(result.current[0]).toBe(true);
  expect(document.documentElement.dataset.projecteur).toBe('on');
});

test("en-tête : le bouton vidéoprojecteur reflète l'état (aria-pressed) et appelle la bascule", async () => {
  const user = userEvent.setup();
  const basculer = vi.fn();
  const { rerender } = render(
    <I18nProvider>
      <Header
        tabs={TABS}
        active="nettete"
        onTab={() => {}}
        theme="light"
        onToggleTheme={() => {}}
        projecteur={false}
        onToggleProjecteur={basculer}
      />
    </I18nProvider>,
  );
  // Le nom accessible est le libellé visible (commande vocale) ; l'explication est dans l'infobulle
  const bouton = screen.getByRole('button', { name: 'Vidéoprojecteur' });
  expect(bouton.getAttribute('title')).toMatch(/1\s280\s?px/);
  expect(bouton).toHaveAttribute('aria-pressed', 'false');
  await user.click(bouton);
  expect(basculer).toHaveBeenCalledTimes(1);
  rerender(
    <I18nProvider>
      <Header
        tabs={TABS}
        active="nettete"
        onTab={() => {}}
        theme="light"
        onToggleTheme={() => {}}
        projecteur
        onToggleProjecteur={basculer}
      />
    </I18nProvider>,
  );
  expect(screen.getByRole('button', { name: 'Vidéoprojecteur' })).toHaveAttribute('aria-pressed', 'true');
});

// Le script en ligne d'index.html pose l'attribut avant le premier rendu : on l'extrait et on l'exécute tel quel
function scriptEnLigne(): string {
  const m = pageHtml.match(/<script>([\s\S]*?)<\/script>/);
  if (!m) throw new Error('script en ligne introuvable dans index.html');
  return m[1];
}

test('index.html : « on » mémorisé → data-projecteur posé avant React ; absent ou « off » → rien', () => {
  const script = scriptEnLigne();
  localStorage.setItem('dof-projecteur', 'on');
  new Function(script)();
  expect(document.documentElement.getAttribute('data-projecteur')).toBe('on');

  document.documentElement.removeAttribute('data-projecteur');
  localStorage.setItem('dof-projecteur', 'off');
  new Function(script)();
  expect(document.documentElement.hasAttribute('data-projecteur')).toBe(false);

  localStorage.clear();
  new Function(script)();
  expect(document.documentElement.hasAttribute('data-projecteur')).toBe(false);
});

test('index.html : localStorage inaccessible → ni exception ni attribut', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('stockage refusé');
  });
  expect(() => new Function(scriptEnLigne())()).not.toThrow();
  expect(document.documentElement.hasAttribute('data-projecteur')).toBe(false);
});

test('crédits : la licence CC BY 3.0 renvoie à son texte', () => {
  render(
    <I18nProvider>
      <Credits tab="nettete" />
    </I18nProvider>,
  );
  const lien = screen.getByRole('link', { name: 'CC BY 3.0' });
  expect(lien).toHaveAttribute('href', 'https://creativecommons.org/licenses/by/3.0/');
  expect(lien.closest('li')).toHaveTextContent(/Lee Perry-Smith.*\(CC BY 3\.0\)/);
});

test('crédits en anglais : base de matériel traduite, aucune prose française', () => {
  localStorage.setItem('dof-locale', 'en');
  render(
    <I18nProvider>
      <Credits tab="nettete" />
    </I18nProvider>,
  );
  const liste = screen.getByRole('list');
  expect(liste).toHaveTextContent('Camera and lens database');
  expect(liste).toHaveTextContent('(src/data/gear.ts)');
  expect(liste).toHaveTextContent('via the three.js repository');
  expect(liste).not.toHaveTextContent('via le dépôt');
  expect(liste).not.toHaveTextContent('Base de boîtiers');
});

test('crédits en français : prose française', () => {
  render(
    <I18nProvider>
      <Credits tab="nettete" />
    </I18nProvider>,
  );
  const liste = screen.getByRole('list');
  expect(liste).toHaveTextContent("Base de boîtiers et d'objectifs (src/data/gear.ts)");
  expect(liste).toHaveTextContent('Lee Perry-Smith (triplegangers.com), via le dépôt three.js');
});

test('crédits : police Caveat et sons Pixabay, licences liées', () => {
  render(
    <I18nProvider>
      <Credits tab="programme" />
    </I18nProvider>,
  );
  for (const nom of ['Caveat', 'Camera shutter', 'Red fox screeching']) {
    expect(screen.getByRole('link', { name: nom })).toBeInTheDocument();
  }
  const ofl = screen.getByRole('link', { name: 'SIL OFL 1.1' });
  expect(ofl).toHaveAttribute('rel', expect.stringContaining('license'));
  const pixabay = screen.getAllByRole('link', { name: 'Pixabay' });
  expect(pixabay).toHaveLength(2);
  for (const l of pixabay) expect(l).toHaveAttribute('rel', expect.stringContaining('license'));
  expect(screen.getByRole('link', { name: 'Red fox screeching' }).closest('li')).toHaveTextContent('extrait');
});

test('crédits en anglais : intro et note du renard traduites', () => {
  localStorage.setItem('dof-locale', 'en');
  render(
    <I18nProvider>
      <Credits tab="programme" />
    </I18nProvider>,
  );
  expect(screen.getByText(/sounds, fonts and data used in this simulator/)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Red fox screeching' }).closest('li')).toHaveTextContent('excerpt');
});

test('crédits : chaque onglet ne cite que ses propres ressources', () => {
  const noms = (tab: string): string[] => {
    const { unmount } = render(
      <I18nProvider>
        <Credits tab={tab} />
      </I18nProvider>,
    );
    const liste = screen.getAllByRole('listitem').map((li) => li.querySelector('a')!.textContent!);
    unmount();
    return liste;
  };
  expect(noms('programme')).toEqual(['Caveat', 'Camera shutter', 'Red fox screeching']);
  expect(noms('vitesse').slice(0, 2)).toEqual(['Cafe Racer', 'Biker']);
  expect(noms('nettete')).toHaveLength(CREDITS.length - 3 - noms('vitesse').length);
  expect(noms('nettete')).not.toContain('Caveat');
});

test('crédits : sur l’onglet Vitesse, moto (CC BY 4.0) et pilote (CC BY-NC 4.0) avec auteur, modification et licence', () => {
  render(
    <I18nProvider>
      <Credits tab="vitesse" />
    </I18nProvider>,
  );
  const ligne = (nom: string) => screen.getByRole('link', { name: nom }).closest('li')!;
  expect(ligne('Cafe Racer')).toHaveTextContent('Cafe Racer par Milin Andrei (milinam2002), roues séparées, textures converties en JPEG (CC BY 4.0)');
  expect(ligne('Biker')).toHaveTextContent('Biker par Idris.Abass, avatar Ready Player Me probable, pas d’usage commercial ; mis en selle et ganté, textures converties en JPEG (CC BY-NC 4.0)');
  expect(screen.getByRole('link', { name: 'CC BY 4.0' })).toHaveAttribute('href', 'https://creativecommons.org/licenses/by/4.0/');
  expect(screen.getByRole('link', { name: 'CC BY-NC 4.0' })).toHaveAttribute('href', 'https://creativecommons.org/licenses/by-nc/4.0/');
  expect(screen.getByRole('contentinfo')).toHaveTextContent('Réalisé par Julien Moreau');
});

test.each(['programme', 'nettete', 'vitesse'])('crédits : liens de l’auteur sur l’onglet %s', (tab) => {
  render(
    <I18nProvider>
      <Credits tab={tab} />
    </I18nProvider>,
  );
  const github = screen.getByRole('link', { name: 'Gotcha26' });
  expect(github).toHaveAttribute('href', 'https://github.com/Gotcha26');
  expect(github.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  expect(screen.getByRole('link', { name: 'julien-moreau.fr' })).toHaveAttribute('href', 'https://julien-moreau.fr');
  expect(screen.getByRole('link', { name: 'julien-moreau.fr' }).querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
});

test.each([['fr', 'Ressources additionnelles'], ['en', 'Additional resources']])('crédits (%s) : la liste est titrée « %s »', (langue, titre) => {
  localStorage.setItem('dof-locale', langue);
  render(
    <I18nProvider>
      <Credits tab="nettete" />
    </I18nProvider>,
  );
  expect(screen.getByRole('heading')).toHaveTextContent(titre);
});
