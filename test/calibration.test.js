// Echte Fingerskizzen (aus Screenshots nachgezeichnet, Pixel), die mit den ersten
// Toleranzen 96, 99 und 100 % bekamen und damit zu gut bewertet wurden.
import test from 'node:test';
import assert from 'node:assert/strict';
import { grade } from '../js/grading.js';
import { custom } from './helpers.js';

const UNIT = 67.3;
const px = (ox, oy, ...strokes) => strokes.map((s) => s.map(([x, y]) => [(x - ox) / UNIT, (oy - y) / UNIT]));

const line = px(461, 932,
  [[400, 1280], [410, 1252], [433, 1217], [447, 1185], [462, 1160], [480, 1132], [497, 1103], [509, 1087]],
  [[472, 1122], [488, 1083], [508, 1032], [530, 990], [550, 957], [565, 930], [580, 908], [600, 865], [612, 857]],
  [[613, 898], [622, 858], [635, 828], [662, 795], [680, 765], [693, 737], [713, 697], [724, 660], [740, 615], [749, 598]]);
const parabola = px(461, 699,
  [[283, 1078], [288, 1035], [301, 975], [306, 930], [313, 885], [325, 832], [348, 775], [366, 715], [385, 655], [405, 622]],
  [[345, 768], [370, 700], [392, 612], [420, 548], [440, 524], [462, 515], [484, 515], [510, 538], [525, 570], [532, 584]],
  [[415, 562], [440, 535], [485, 522], [538, 555], [566, 620], [585, 675], [600, 730], [615, 765]],
  [[590, 700], [617, 762], [625, 830], [636, 880], [641, 940], [665, 1010], [675, 1050], [678, 1082]]);
const root = px(461, 740,
  [[478, 750], [487, 772], [507, 798], [530, 803], [565, 826], [596, 841], [630, 857], [662, 868], [698, 880], [730, 884], [800, 882], [860, 880], [876, 884]]);

const cases = [
  ['Gerade 2x-3', { f: (x) => 2 * x - 3 }, line],
  ['Parabel -x^2+3', { f: (x) => 3 - x * x }, parabola],
  ['Wurzel -√x', { f: (x) => (x >= 0 ? -Math.sqrt(x) : NaN), domain: [0, Infinity] }, root],
];
for (const [name, fn, strokes] of cases) {
  test(`Fingerskizze ${name} liegt im mittleren Bereich`, (t) => {
    const r = grade(custom(fn), strokes);
    t.diagnostic(`${name}: ${r.score} %, Verlauf ${r.shape} %, Steigung ${r.slope} % ${JSON.stringify([r.slopeIssue, r.breaks, r.stopsEarly])}`);
    assert.ok(r.score >= 50 && r.score <= 80, `${r.score} %`);
  });
}
