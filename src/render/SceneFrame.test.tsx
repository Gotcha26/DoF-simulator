import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { I18nProvider, LOCALES } from '../i18n';
import { DEFAULT_LOOK, lookParams, type SceneParams } from './params';
import type { DecorId } from '../state/store';
import { SceneFrame } from './SceneFrame';
import * as support from './support';

// La vraie vue charge three.js et WebGL, absents de jsdom : on la remplace.
// `mode` choisit son comportement : rendu normal, échec, chargement sans fin,
// ou perte du contexte WebGL signalée par le rappel `onContextLost`.
const sim = vi.hoisted(() => ({ mode: 'ok' as 'ok' | 'throw' | 'pending' | 'lost', lastProps: null as unknown }));

vi.mock('./SceneView', async () => {
  const { useEffect } = await import('react');
  return {
    default: function SceneViewSimulee(p: { onContextLost?(): void }) {
      sim.lastProps = p;
      useEffect(() => {
        if (sim.mode === 'lost') p.onContextLost?.();
      });
      if (sim.mode === 'throw') throw new Error('ressource introuvable');
      if (sim.mode === 'pending') throw new Promise<never>(() => {});
      return <div data-testid="scene-view" />;
    },
  };
});

const fr = LOCALES.find((l) => l.id === 'fr')!;

const params: SceneParams = { fovDeg: 27, invFocus: 0.5, blurK: 0.01, searchRadius: 0.02, capped: false };
const props = {
  subject: 'buste' as const,
  decor: 'galerie' as DecorId,
  aspect: 1.5,
  params,
  subjectDist: 2,
  look: DEFAULT_LOOK,
  label: 'Scène A',
};

function cadre(extra: Partial<typeof props> = {}) {
  return (
    <I18nProvider>
      <SceneFrame {...props} {...extra} />
    </I18nProvider>
  );
}

function rendre() {
  return render(cadre());
}

beforeEach(() => {
  sim.mode = 'ok';
  vi.spyOn(support, 'webglAvailable').mockReturnValue(true);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

test('WebGL indisponible : message, pas de scène', () => {
  vi.spyOn(support, 'webglAvailable').mockReturnValue(false);
  rendre();
  expect(screen.getByRole('status')).toHaveTextContent(fr.strings['render.unavailable']);
  expect(screen.queryByTestId('scene-view')).not.toBeInTheDocument();
});

test("échec de chargement des ressources : message d'erreur", async () => {
  sim.mode = 'throw';
  // React signale l'erreur interceptée sur la console : on la fait taire
  vi.spyOn(console, 'error').mockImplementation(() => {});
  rendre();
  // le message de chargement précède l'échec : on attend le second
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(fr.strings['render.assetsError']));
  expect(screen.queryByTestId('scene-view')).not.toBeInTheDocument();
});

test('pendant le chargement : render.loading', () => {
  sim.mode = 'pending';
  rendre();
  expect(screen.getByRole('status')).toHaveTextContent(fr.strings['render.loading']);
});

test('le cadre respecte le ratio demandé, sans le transmettre à la vue', async () => {
  rendre();
  expect(await screen.findByTestId('scene-view')).toBeInTheDocument();
  expect(screen.getByLabelText('Scène A')).toHaveStyle({ aspectRatio: '1.5' });
  expect(sim.lastProps).not.toHaveProperty('aspect');
});

test('le look est relayé à la vue', async () => {
  const look = lookParams(-2, [1.2, 1, 0.8]);
  render(cadre({ look }));
  expect(await screen.findByTestId('scene-view')).toBeInTheDocument();
  expect(sim.lastProps).toHaveProperty('look', look);
});

test("après un échec, changer de décor relance la scène", async () => {
  sim.mode = 'throw';
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const { rerender } = rendre();
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(fr.strings['render.assetsError']));
  sim.mode = 'ok';
  rerender(cadre({ decor: 'parc' }));
  expect(await screen.findByTestId('scene-view')).toBeInTheDocument();
  expect(screen.queryByText(fr.strings['render.assetsError'])).not.toBeInTheDocument();
});

test('perte du contexte WebGL : message render.contextLost', async () => {
  sim.mode = 'lost';
  rendre();
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(fr.strings['render.contextLost']));
  expect(screen.queryByTestId('scene-view')).not.toBeInTheDocument();
});
