import { expect, test } from 'vitest';
import { STEP_PX, exposureTimes } from './speed-samples';

const base = { speed: 10, tSec: 4, pxPerM: 100, half: 5, max: 160, x: (t: number) => 10 * (t - 4) };

test('sans pose : une seule image, à l’instant demandé', () => {
  expect(exposureTimes({ ...base, expose: 0 })).toEqual({ times: [4], weight: 1 });
});

test('moto hors champ : rien à rendre', () => {
  expect(exposureTimes({ ...base, expose: 0, tSec: 6 }).times).toEqual([]);
});

test('pose courte : images centrées sur l’instant, d’un bout à l’autre du parcours, poids total 1', () => {
  const { times, weight } = exposureTimes({ ...base, expose: 0.1 }); // 1 m = 100 px
  expect(times.length).toBe(Math.ceil(100 / STEP_PX));
  expect(times.length * weight).toBeCloseTo(1);
  expect((times[0] + times.at(-1)!) / 2).toBeCloseTo(4);
  expect(times.at(-1)! - times[0]).toBeCloseTo(0.1 * (1 - weight));
});

test('pose très courte : au moins trois images', () => {
  expect(exposureTimes({ ...base, expose: 1 / 4000 }).times).toHaveLength(3);
});

test('pose longue : le plafond porte sur les images rendues, le poids sur toute la pose', () => {
  const { times, weight } = exposureTimes({ ...base, expose: 4 }); // 40 m parcourus, 10 m dans le champ
  expect(times.length).toBeLessThanOrEqual(161);
  expect(times.length).toBeGreaterThan(150);
  expect(times.length * weight).toBeCloseTo(0.25, 1); // un quart du temps dans le champ
});
