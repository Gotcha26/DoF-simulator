import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GradSlider } from './GradSlider';

const steps = [
  { value: 1, label: 'un', major: true },
  { value: 2, label: 'deux' },
  { value: 3, label: 'trois', major: true },
  { value: 4, label: 'quatre' },
  { value: 5, label: 'cinq', major: true },
];

afterEach(cleanup);

describe('GradSlider', () => {
  it('rend un input[type=range] de 0 à steps.length − 1, nommé par son libellé', () => {
    render(<GradSlider label="Distance" steps={steps} index={1} onIndex={() => {}} />);
    const input = screen.getByRole('slider', { name: 'Distance' });
    expect(input).toHaveAttribute('type', 'range');
    expect(input).toHaveAttribute('min', '0');
    expect(input).toHaveAttribute('max', '4');
    expect(input).toHaveValue('1');
    expect(input).toHaveAttribute('aria-valuetext', 'deux');
  });

  it('affiche le libellé du cran courant', () => {
    const { container } = render(<GradSlider label="Distance" steps={steps} index={3} onIndex={() => {}} />);
    expect(container.querySelector('output')).toHaveTextContent('quatre');
  });

  it('une graduation par cran major', () => {
    const { container } = render(<GradSlider label="Distance" steps={steps} index={0} onIndex={() => {}} />);
    const ticks = container.querySelectorAll('.nt-grad-tick');
    expect(ticks).toHaveLength(3);
    expect([...ticks].map((t) => t.textContent)).toEqual(['un', 'trois', 'cinq']);
  });

  it('déplacer le curseur appelle onIndex avec le cran', () => {
    const onIndex = vi.fn();
    render(<GradSlider label="Distance" steps={steps} index={0} onIndex={onIndex} />);
    fireEvent.change(screen.getByRole('slider'), { target: { value: '2' } });
    expect(onIndex).toHaveBeenCalledWith(2);
  });

  it('disabled : le curseur est désactivé', () => {
    render(<GradSlider label="Distance" steps={steps} index={0} onIndex={() => {}} disabled />);
    expect(screen.getByRole('slider')).toBeDisabled();
  });

  it('current : remplace le libellé du cran dans la sortie et dans aria-valuetext', () => {
    const { container } = render(
      <GradSlider label="Distance" steps={steps} index={1} onIndex={() => {}} current="deux et demi" />,
    );
    expect(container.querySelector('output')).toHaveTextContent('deux et demi');
    expect(screen.getByRole('slider')).toHaveAttribute('aria-valuetext', 'deux et demi');
  });

  it('graduations : libellé `tick` prioritaire ; premier et dernier crans alignés sur les bords', () => {
    const avecTick = steps.map((s, k) => (k === 2 ? { ...s, tick: '3' } : s));
    const { container } = render(<GradSlider label="Distance" steps={avecTick} index={0} onIndex={() => {}} />);
    const ticks = [...container.querySelectorAll('.nt-grad-tick')];
    expect(ticks.map((t) => t.textContent)).toEqual(['un', '3', 'cinq']);
    expect(ticks.map((t) => t.className)).toEqual(['nt-grad-tick is-first', 'nt-grad-tick', 'nt-grad-tick is-last']);
  });
});
