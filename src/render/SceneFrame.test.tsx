import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { I18nProvider, LOCALES } from '../i18n';
import type { SceneParams } from './params';
import { SceneFrame } from './SceneFrame';
import * as support from './support';

// La vraie vue charge three.js et WebGL, absents de jsdom : on la remplace.
// `mode` choisit son comportement : rendu normal, échec, ou chargement sans fin.
const sim = vi.hoisted(() => ({ mode: 'ok' as 'ok' | 'throw' | 'pending' }));

vi.mock('./SceneView', () => ({
  default: function SceneViewSimulee() {
    if (sim.mode === 'throw') throw new Error('ressource introuvable');
    if (sim.mode === 'pending') throw new Promise<never>(() => {});
    return <div data-testid="scene-view" />;
  },
}));

const fr = LOCALES.find((l) => l.id === 'fr')!;

const params: SceneParams = { fovDeg: 27, invFocus: 0.5, blurK: 0.01, searchRadius: 0.02, capped: false };
const props = {
  subject: 'buste' as const,
  decor: 'place' as const,
  aspect: 1.5,
  params,
  subjectDist: 2,
  label: 'Scène A',
};

function rendre() {
  return render(
    <I18nProvider>
      <SceneFrame {...props} />
    </I18nProvider>,
  );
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

test('le cadre respecte le ratio demandé', async () => {
  rendre();
  expect(await screen.findByTestId('scene-view')).toBeInTheDocument();
  expect(screen.getByLabelText('Scène A')).toHaveStyle({ aspectRatio: '1.5' });
});
