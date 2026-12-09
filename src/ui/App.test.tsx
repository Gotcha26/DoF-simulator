import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { strings } from '../i18n/fr/strings';
import { App } from './App';

// three.js et WebGL sont absents de jsdom : la vue 3D et sa détection sont remplacées
vi.mock('../render/SceneView', () => ({ default: () => null }));
vi.mock('../render/support', () => ({ webglAvailable: () => false }));

// Canevas 2D absent de jsdom (« Not implemented » sur la console) : le volet Vitesse affiche son message
beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

test('affiche le titre', () => {
  render(<App />);
  // textContent exact : le matcher toHaveTextContent normaliserait l'espace insécable
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(strings['app.title']);
});

test('arrivé sur Netteté, le simulateur Programme n’est monté qu’au premier affichage de son onglet, puis gardé', async () => {
  window.history.replaceState(null, '', `${window.location.pathname}#nettete`);
  render(<App />);
  const cadre = () => document.querySelector(`iframe[title="${strings['programme.frame']}"]`);
  expect(cadre()).toBeNull();
  act(() => screen.getByRole('tab', { name: strings['tab.programme'] }).click());
  await waitFor(() => expect(cadre()).not.toBeNull()); // le hash change, puis hashchange arrive
  const monte = cadre();
  act(() => screen.getByRole('tab', { name: strings['tab.vitesse'] }).click());
  await waitFor(() => expect(screen.getByRole('tab', { name: strings['tab.vitesse'] })).toHaveAttribute('aria-selected', 'true'));
  expect(cadre()).toBe(monte);
});

test('sans hash, l’onglet Programme est affiché avec son iframe', () => {
  window.history.replaceState(null, '', window.location.pathname);
  render(<App />);
  expect(screen.getByRole('tab', { name: strings['tab.programme'] })).toHaveAttribute('aria-selected', 'true');
  const panneau = document.getElementById('panel-programme')!;
  expect(panneau).not.toHaveAttribute('hidden');
  expect(within(panneau).getByTitle(strings['programme.frame'])).toBeInTheDocument();
  expect(document.getElementById('panel-nettete')).toHaveAttribute('hidden');
});
