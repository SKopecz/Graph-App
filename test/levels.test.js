import test from 'node:test';
import assert from 'node:assert/strict';
import { TYPES, createTask } from '../js/tasks.js';
import { seeded } from './helpers.js';

// Zahl der Umformungen je Stufe (kleinste, größte)
const EXPECTED = { 0: [0, 0], 1: [1, 1], 2: [1, 1], 3: [1, 1], 4: [2, 2], 5: [3, 4] };

for (const type of Object.keys(TYPES).filter((t) => t !== 'linear')) {
  test(`${type}: jede Stufe hat die richtigen Umformungen`, () => {
    const rng = seeded(7);
    for (const [level, [lo, hi]] of Object.entries(EXPECTED)) {
      for (let i = 0; i < 40; i++) {
        const { a, b, c, d } = createTask(type, Number(level), { rng }).params;
        const outer = Math.abs(a) !== 1;
        const inner = Math.abs(b) !== 1;
        const mirror = a < 0 || b < 0;
        const n = [outer, inner, mirror, c !== 0, d !== 0].filter(Boolean).length;
        const text = `Stufe ${level}: ${JSON.stringify({ a, b, c, d })}`;
        assert.ok(n >= lo && n <= hi, text);
        if (level === '1') assert.ok(!outer && !inner, text);
        if (level === '2') assert.ok(outer && a > 0, text);
        if (level === '3') assert.ok(inner && b > 0, text);
      }
    }
  });
}

test('Stufe 0 wiederholt notfalls dieselbe Funktion', () => {
  const t = createTask('logarithm', 0);
  assert.equal(createTask('logarithm', 0, { avoid: t.math }).math, t.math);
});

test('x⁴ hat den Tiefpunkt exakt bei 0', () => {
  const rng = seeded(3);
  for (let i = 0; i < 20; i++) {
    const t = createTask('polynomial', 0, { rng });
    if (t.extrema.length) assert.equal(t.extrema[0].x, 0);
  }
});
