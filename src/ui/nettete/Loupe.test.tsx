import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { I18nProvider } from '../../i18n';
import { createLensChannel, type LensChannel } from '../../render/lens-channel';
import { Loupe } from './Loupe';

function monter(channel: LensChannel) {
  const r = render(
    <I18nProvider>
      <Loupe channel={channel} zoom={5}>
        <canvas data-testid="scene" />
      </Loupe>
    </I18nProvider>,
  );
  const scene = r.getByTestId('scene');
  // jsdom ne fait aucune mise en page : le canevas de la scène occupe 300 × 200 à l'origine
  scene.getBoundingClientRect = () =>
    ({ left: 0, top: 0, width: 300, height: 200, right: 300, bottom: 200, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
  const hote = r.container.querySelector('.nt-loupe-host') as HTMLElement;
  hote.getBoundingClientRect = scene.getBoundingClientRect;
  const figure = r.container.querySelector('figure.nt-loupe') as HTMLElement;
  return { ...r, hote, figure };
}

function bouger(el: Element, x: number, y: number, pointerType: string) {
  const e = new MouseEvent('pointermove', { bubbles: true, clientX: x, clientY: y });
  Object.defineProperty(e, 'pointerType', { value: pointerType });
  fireEvent(el, e);
}

function canalPret(): LensChannel {
  const c = createLensChannel();
  c.invalidate = vi.fn();
  return c;
}

describe('Loupe', () => {
  afterEach(cleanup);

  it('souris dans l’image : pointeur transmis et image demandée', () => {
    const channel = canalPret();
    const { hote, figure } = monter(channel);
    bouger(hote, 120, 80, 'mouse');
    expect(channel.pointer).toEqual({ x: 120, y: 80 });
    expect(channel.invalidate).toHaveBeenCalled();
    expect(figure.hasAttribute('hidden')).toBe(false);
    expect(channel.target).toBe(figure.querySelector('canvas'));
  });

  it('légende : grossissement choisi', () => {
    const { figure } = monter(canalPret());
    expect(figure.querySelector('figcaption')?.textContent).toBe('loupe ×\u00a05');
  });

  it('sortie de l’hôte : pointeur effacé, médaillon caché', () => {
    const channel = canalPret();
    const { hote, figure } = monter(channel);
    bouger(hote, 120, 80, 'mouse');
    fireEvent.pointerLeave(hote);
    expect(channel.pointer).toBeNull();
    expect(figure.hasAttribute('hidden')).toBe(true);
  });

  it('hors image : médaillon caché', () => {
    const channel = canalPret();
    const { hote, figure } = monter(channel);
    bouger(hote, 350, 80, 'mouse');
    expect(channel.pointer).toBeNull();
    expect(figure.hasAttribute('hidden')).toBe(true);
  });

  it('au doigt : jamais de médaillon', () => {
    const channel = canalPret();
    const { hote, figure } = monter(channel);
    bouger(hote, 120, 80, 'touch');
    expect(channel.pointer).toBeNull();
    expect(figure.hasAttribute('hidden')).toBe(true);
    expect(channel.invalidate).not.toHaveBeenCalled();
  });

  it('rendu disparu (chargement d’un sujet, souris immobile) : médaillon caché', () => {
    const channel = canalPret();
    const { hote, figure } = monter(channel);
    bouger(hote, 120, 80, 'mouse');
    expect(figure.hasAttribute('hidden')).toBe(false);
    act(() => channel.hide?.());
    expect(figure.hasAttribute('hidden')).toBe(true);
    expect(channel.pointer).toBeNull();
  });

  it('démontage : hide retiré du canal', () => {
    const channel = canalPret();
    const { unmount } = monter(channel);
    expect(channel.hide).toBeTypeOf('function');
    unmount();
    expect(channel.hide).toBeNull();
  });

  it('sans rendu enregistré, pas de médaillon', () => {
    const channel = createLensChannel();
    const { hote, figure } = monter(channel);
    bouger(hote, 120, 80, 'mouse');
    expect(figure.hasAttribute('hidden')).toBe(true);
    expect(channel.pointer).toBeNull();
  });
});
