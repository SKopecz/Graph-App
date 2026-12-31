import test from 'node:test';
import assert from 'node:assert/strict';
import { grade } from '../js/grading.js';
import { custom } from './helpers.js';

const plot = (f, a, b) => Array.from({ length: 61 }, (_, i) => { const x = a + ((b - a) * i) / 60; return [x, f(x)]; });
const half = (x) => x / 2;
const line = custom({ f: half });

test('Neu ansetzen ohne Lücke kostet nichts, auch rückwärts gezeichnet', () => {
  const r = grade(line, [plot(half, 1.8, 6), plot(half, 2, -6)]);
  assert.deepEqual(r.breaks, []);
  assert.ok(r.score >= 97, `${r.score}`);
});

test('Lücke wird mit Ort gemeldet und kostet Punkte', () => {
  const r = grade(line, [plot(half, -6, 1), plot(half, 2, 6)]);
  assert.equal(r.breaks.length, 1);
  assert.equal(r.breaks[0].kind, 'gap');
  assert.ok(Math.abs(r.breaks[0].x - 1.5) < 0.01);
  assert.ok(r.score <= 90, `${r.score}`);
});

test('Sprung wird gemeldet', () => {
  const r = grade(line, [plot(half, -6, 1), plot((x) => half(x) + 0.8, 1, 6)]);
  assert.deepEqual(r.breaks.map((b) => b.kind), ['jump']);
});

test('Unterbrechung am Pol ist richtig, innerhalb eines Astes nicht', () => {
  const f = (x) => 1 / x;
  const t = custom({ f, poles: [0], asymptotes: [{ y: 0, sides: [-1, 1] }] });
  const left = plot(f, -6, -0.17);
  assert.deepEqual(grade(t, [left, plot(f, 0.17, 6)]).breaks, []);
  assert.equal(grade(t, [left, plot(f, 0.17, 2), plot(f, 3, 6)]).breaks.length, 1);
});

test('versehentlicher Tupfer gilt nicht als Sprung', () => {
  assert.deepEqual(grade(line, [plot(half, -6, 6), [[6.2, -3], [6.25, -3]]]).breaks, []);
});

test('zu kurze Skizze bekommt einen Hinweis', () => {
  assert.equal(grade(line, [plot(half, -3, 3)]).stopsEarly, true);
  assert.equal(grade(line, [plot(half, -6, 6)]).stopsEarly, false);
});

test('falsche Steigung wird benannt', () => {
  const flat = grade(line, [plot((x) => x / 8, -6, 6)]);
  assert.equal(flat.slopeIssue.kind, 'flat');
  const t = custom({ f: (x) => x / 5 });
  assert.equal(grade(t, [plot((x) => -x / 5, -3, 3)]).slopeIssue.kind, 'falls');
});
