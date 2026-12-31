import test from 'node:test';
import assert from 'node:assert/strict';
import { createTask, LEVELS } from '../js/tasks.js';
import { grade } from '../js/grading.js';
import { analyse, sampleCurve, clipLines } from '../js/analysis.js';

// Reproduzierbarer Zufall (mulberry32)
export function seeded(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}
export const perfect = (task) => clipLines(sampleCurve(task), task.view);
export const custom = (o) => {
  const t = { poles: [], asymptotes: [], domain: [-Infinity, Infinity], view: 6, ...o };
  return Object.assign(t, analyse(t));
};
export const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-5, `${a} ≉ ${b}`);

/** Prüft einen Funktionstyp; je Typ eine Testdatei, damit sie parallel laufen. */
export function testType(type) {
  for (const level of LEVELS.keys()) {
    test(`${type} Stufe ${level}: exakte, zittrige und falsche Skizze`, () => {
      const rng = seeded(level * 100 + type.length);
      for (let i = 0; i < (level === 0 ? 5 : 25); i++) {
        const task = createTask(type, level, { rng });
        assert.doesNotMatch(task.math, /NaN|undefined|Infinity|\d,\d/);
        const exact = grade(task, perfect(task));
        assert.ok(exact.score >= 97, `exakt ${exact.score}: ${task.math} ${JSON.stringify(exact.groups)}`);
        assert.deepEqual(exact.breaks, [], task.math);
        assert.equal(exact.stopsEarly, false, task.math);
        assert.equal(exact.slopeIssue, null, task.math);
        const p = rng() * 6;
        const shaky = perfect(task).map((l) => l.map(([x, y]) => [x + 0.1 * Math.sin(3 * y + p), y + 0.12 * Math.sin(2 * x + p)]));
        const s = grade(task, shaky);
        assert.ok(s.score >= 70, `zittrig ${s.score}: ${task.math} ${JSON.stringify(s.groups)}`);
        const wrong = perfect(task).map((l) => l.map(([x, y]) => [x, y > 0 ? y - 5 : y + 5]));
        const w = grade(task, wrong);
        assert.ok(w.score < 60, `falsch ${w.score}: ${task.math}`);
      }
    });
  }
}

