import { expect, test } from 'vitest';
import { zoneUniforms } from './zone';

test('zoneUniforms : limites finies transmises telles quelles', () => {
  expect(zoneUniforms({ near: 0.497, far: 0.503 })).toEqual({ zNear: 0.497, zFar: 0.503 });
});
test('zoneUniforms : lointaine infinie → 1e9', () => {
  expect(zoneUniforms({ near: 12, far: Infinity })).toEqual({ zNear: 12, zFar: 1e9 });
});
