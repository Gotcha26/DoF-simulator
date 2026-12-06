import { act, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { I18nProvider } from '../../i18n';
import { Header } from './Header';
import { useApgHeight } from './useApgHeight';
import { useHashTab } from './useHashTab';
import { useTheme } from './useTheme';

const TABS = ['nettete', 'vitesse'];

beforeEach(() => {
  window.history.replaceState(null, '', '#');
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

afterEach(() => {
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
  expect(result.current[0]).toBe('nettete');
  expect(window.location.hash).toBe('#nettete');
  unmount();

  window.history.replaceState(null, '', window.location.pathname);
  const vide = renderHook(() => useHashTab(TABS));
  expect(vide.result.current[0]).toBe('nettete');
  expect(window.location.hash).toBe('#nettete');
});

test("hashchange change d'onglet", () => {
  const { result } = renderHook(() => useHashTab(TABS));
  expect(result.current[0]).toBe('nettete');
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

test("sélecteur de langue absent tant qu'il n'y a qu'une langue", async () => {
  const user = userEvent.setup();
  render(
    <I18nProvider>
      <Header tabs={TABS} active="nettete" onTab={() => {}} theme="light" onToggleTheme={() => {}} />
    </I18nProvider>,
  );
  expect(screen.queryByLabelText('Langue')).not.toBeInTheDocument();
  expect(screen.getAllByRole('tab')).toHaveLength(2);
  // l'en-tête reste fonctionnel : les unités se basculent
  await user.click(screen.getByRole('button', { name: 'Impérial' }));
  expect(screen.getByRole('button', { name: 'Impérial' })).toHaveAttribute('aria-pressed', 'true');
});
