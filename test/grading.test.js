import test from 'node:test';
import assert from 'node:assert/strict';
import { grade } from '../js/grading.js';
import { custom, near, perfect } from './helpers.js';

test('Kurvendiskussion von (x-1)^2-4', () => {
  const t = custom({ f: (x) => (x - 1) ** 2 - 4 });
  assert.equal(t.zeros.length, 2);
  near(t.zeros[0], -1); near(t.zeros[1], 3);
  assert.equal(t.extrema.length, 1);
  near(t.extrema[0].x, 1); near(t.extrema[0].y, -4);
  assert.equal(t.extrema[0].kind, 'min');
  near(t.yIntercept, -3);
});

test('doppelte Nullstelle wird genau einmal gefunden', () => {
  const t = custom({ f: (x) => (x - 2) ** 2 });
  assert.equal(t.zeros.length, 1);
  near(t.zeros[0], 2);
});

test('durchgezogener Pol wird bemängelt', () => {
  const t = custom({ f: (x) => 1 / x, poles: [0], asymptotes: [{ y: 0, sides: [-1, 1] }] });
  const joined = [perfect(t).flat()];
  assert.equal(grade(t, perfect(t)).groups.find((g) => g.key === 'poles').items[0].ok, true);
  assert.equal(grade(t, joined).groups.find((g) => g.key === 'poles').items[0].ok, false);
});

test('Kreis ist kein Funktionsgraph', () => {
  const t = custom({ f: (x) => x });
  const circle = Array.from({ length: 101 }, (_, i) => [3 * Math.cos(i / 16), 3 * Math.sin(i / 16)]);
  assert.equal(grade(t, [circle]).ambiguous, true);
});

test('Vollkritzeln und ein kurzer Strich lohnen sich nicht', () => {
  const t = custom({ f: (x) => x / 2 });
  const scribble = [];
  for (let i = 0; i <= 60; i++) scribble.push([-6 + i / 5, i % 2 ? 6 : -6]);
  assert.ok(grade(t, [scribble]).score < 60);
  assert.ok(grade(t, [[[0, 0], [0.5, 0.25]]]).score < 60);
  assert.equal(grade(t, []).score, 0);
});

test('zusätzliche Nullstelle wird gemeldet', () => {
  const t = custom({ f: (x) => x * x + 1 });
  const g = grade(t, [[[-2, 5], [0, -2], [2, 5]]]).groups.find((x) => x.key === 'zeros');
  assert.equal(g.items.filter((i) => i.extra).length, 2);
});
