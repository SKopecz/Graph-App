import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, TYPES, createTask } from '../js/tasks.js';
import { seeded } from './helpers.js';

// Zahl der Umformungen je Stufe (kleinste, größte)
const EXPECTED = [[0, 0], [1, 1], [1, 1], [2, 2], [3, 4]];

test('jede Stufe hat eine Beschreibung und einen Test', () => assert.equal(LEVELS.length, EXPECTED.length));

for (const type of Object.keys(TYPES).filter((t) => t !== 'linear')) {
  test(`${type}: jede Stufe hat die richtigen Umformungen`, () => {
    const rng = seeded(7);
    EXPECTED.forEach(([lo, hi], level) => {
      const seen = new Set();
      for (let i = 0; i < 60; i++) {
        const { a, b, c, d } = createTask(type, level, { rng }).params;
        const [shift, scale] = [c !== 0 || d !== 0, a !== 1 || b !== 1];
        const n = [a !== 1, b !== 1, c !== 0, d !== 0].filter(Boolean).length;
        const text = `Stufe ${level}: ${JSON.stringify({ a, b, c, d })}`;
        assert.ok(n >= lo && n <= hi, text);
        if (level === 1) assert.ok(shift && !scale, text);
        if (level === 2) assert.ok(scale && !shift, text);
        if (type !== 'trig') assert.ok(Math.abs(a) === 1 || Math.abs(b) === 1, text);
        if (a !== 1) seen.add('außen');
        if (b !== 1) seen.add('innen');
        if (a === -1 || b === -1) seen.add('gespiegelt');
      }
      if (level === 2) assert.equal(seen.size, 3, [...seen].join());
    });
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
