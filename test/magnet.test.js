import test from 'node:test';
import assert from 'node:assert/strict';
import { pullThrough } from '../js/magnet.js';
import { distToLines } from '../js/geometry.js';
import { checkMarks, grade } from '../js/grading.js';
import { custom } from './helpers.js';

const plot = (f, a, b) => Array.from({ length: 81 }, (_, i) => { const x = a + ((b - a) * i) / 80; return [x, f(x)]; });
const pull = (s, m) => pullThrough(s, m, 0.6, 2);

test('Strich geht danach genau durch die nahen Hilfspunkte', () => {
  const marks = [[0, 1], [1, 2], [2, 4]];
  const out = pull(plot((x) => 2 ** x + 0.3, -6, 2.5), marks);
  for (const m of marks) assert.ok(distToLines(m, [out]) < 1e-9);
});

test('weit entfernte Hilfspunkte ändern nichts', () => {
  const s = plot((x) => x / 2, -6, 6);
  assert.equal(pull(s, [[0, 3]]), s);
});

test('weiter weg vom Hilfspunkt bleibt der Strich wie gezeichnet', () => {
  const out = pull(plot(() => 0, -6, 6), [[0, 0.5]]);
  for (const [x, y] of out) if (Math.abs(x) > 2.01) assert.ok(Math.abs(y) < 1e-9);
});

test('keine Knicke rückwärts, auch bei dichten Punkten', () => {
  const out = pull(plot(() => 0, -6, 6), [[0, 0.5], [0.3, -0.5], [1, 0.4], [-0.1, 0.5]]);
  for (let i = 1; i < out.length; i++) assert.ok(out[i][0] >= out[i - 1][0] - 1e-9);
});

test('richtige Hilfspunkte verbessern die Note, falsche verschlechtern sie', () => {
  const t = custom({ f: (x) => 2 ** x, asymptotes: [{ y: 0, sides: [-1] }] });
  const s = plot((x) => 2 ** x + 0.25, -6, 2.5);
  const plain = grade(t, [s]).score;
  assert.ok(grade(t, [pull(s, [[-2, 0.25], [0, 1], [1, 2], [2, 4]])]).score > plain);
  assert.ok(grade(t, [pull(s, [[0, 1.6], [1, 2.8]])]).score < plain);
});

test('Hilfspunkte: getroffen, verfehlt und falsch gesetzt', () => {
  const t = custom({ f: (x) => 2 ** x });
  const s = plot((x) => (x < 1 ? 2 ** x : 2), -6, 5);
  const marks = checkMarks(t, [s], [[0, 1], [2, 4], [3, 2]]);
  assert.deepEqual(marks.map((m) => [m.onGraph, m.ok]), [[true, true], [true, false], [false, false]]);
});
