import { render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { App } from './App';

// three.js et WebGL sont absents de jsdom : la vue 3D et sa détection sont remplacées
vi.mock('../render/SceneView', () => ({ default: () => null }));
vi.mock('../render/support', () => ({ webglAvailable: () => false }));

test('affiche le titre', () => {
  render(<App />);
  expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
});
