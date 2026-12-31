// Bewertung einer Skizze. Striche sind Listen von [x, y] in Koordinateneinheiten.
import { sampleCurve, clipLines } from './analysis.js';
import { distToLines, resample, thin } from './geometry.js';
import { compareSlope, findBreaks, stopsEarly } from './strokes.js';

// Toleranzen in Kästchen (1 Einheit = 1 Kästchen)
const GOOD = 0.1; // Verlauf: bis hier volle Punktzahl
const BAD = 0.6; // Verlauf: ab hier keine Punkte
const POINT_GOOD = 0.1; // Nullstellen, Extrema usw.: bis hier volle Punktzahl
const POINT_BAD = 0.5; // ... ab hier keine Punkte
const POINT_TOL = 0.3; // ... bis hier gilt der Punkt als getroffen
const COLUMN = 0.05;
const SLOPE_COST = 0.4; // Abzug bei völlig falscher Steigung, sonst anteilig
const BREAK_COST = 0.1; // Abzug je Lücke oder Sprung, höchstens dreimal

const ramp = (d, good, bad) => Math.max(0, Math.min(1, (bad - d) / (bad - good)));
const pointScore = (d) => ramp(d, GOOD, BAD);
/** Bewertet einen markanten Punkt nach seinem Abstand zur Skizze. */
const rate = (d) => ({ ok: d <= POINT_TOL, points: ramp(d, POINT_GOOD, POINT_BAD) });
/**
 * Mittlere Punktzahl entlang der Linien. Flache Stücke zählen stärker als steile,
 * sonst würden fast senkrechte Äste an Polen die Note bestimmen.
 */
function lineScore(lines, others) {
  let sum = 0;
  let total = 0;
  for (const l of lines) {
    const pts = resample(l, 0.1);
    for (let i = 1; i < pts.length; i++) {
      const w = 0.025 + Math.abs(pts[i][0] - pts[i - 1][0]);
      sum += w * pointScore(distToLines(pts[i], others));
      total += w;
    }
  }
  return total ? sum / total : 0;
}
const mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);

/** y-Werte der Skizze je senkrechter Spalte. */
function buildColumns(strokes) {
  const cols = new Map();
  for (const s of strokes) {
    for (let i = 1; i < s.length; i++) {
      const [a, b] = s[i - 1][0] <= s[i][0] ? [s[i - 1], s[i]] : [s[i], s[i - 1]];
      for (let k = Math.ceil(a[0] / COLUMN); k * COLUMN < b[0]; k++) {
        const y = a[1] + ((b[1] - a[1]) * (k * COLUMN - a[0])) / (b[0] - a[0]);
        const c = cols.get(k);
        if (!c) cols.set(k, { x: k * COLUMN, min: y, max: y });
        else { c.min = Math.min(c.min, y); c.max = Math.max(c.max, y); }
      }
    }
  }
  return [...cols.values()].sort((p, q) => p.x - q.x);
}

/** Anteil der Breite mit mehreren y-Werten; Zittern an steilen Stellen zählt nicht. */
function ambiguousShare(cols) {
  if (!cols.length) return 1; // nur senkrechte Striche
  let total = 0;
  let run = 0;
  for (const c of [...cols, { min: 0, max: 0 }]) {
    if (c.max - c.min > 0.8) run++;
    else { if (run * COLUMN > 0.4) total += run; run = 0; }
  }
  return total / cols.length;
}

/** Abstand des gezeichneten Extremums vom richtigen; Infinity, wenn keines da ist. */
function extremumDistance(cols, { x, y, kind }) {
  const near = cols.filter((c) => Math.abs(c.x - x) <= 0.8);
  if (near.length < 8) return Infinity;
  const value = (c) => (kind === 'max' ? c.max : -c.min);
  let best = 0;
  near.forEach((c, i) => { if (value(c) > value(near[best])) best = i; });
  const top = value(near[best]);
  const turns = top > value(near[0]) && top > value(near[near.length - 1]);
  // Flache Bögen: die x-Lage ist mit dem Finger kaum genauer als 0,3 zu treffen
  const dx = Math.max(0, Math.abs(near[best].x - x) - 0.3);
  return turns ? Math.hypot(dx, top - (kind === 'max' ? y : -y)) : Infinity;
}

/** Stellen, an denen die Skizze deutlich die Seite der x-Achse wechselt. */
function crossings(stroke) {
  const found = [];
  let side = 0;
  let candidate = null;
  for (let i = 0; i < stroke.length; i++) {
    const [x, y] = stroke[i];
    if (i && candidate === null && y * stroke[i - 1][1] <= 0) {
      const [x0, y0] = stroke[i - 1];
      candidate = y === y0 ? x : x0 + ((x - x0) * y0) / (y0 - y);
    }
    if (Math.abs(y) < 0.2) continue;
    if (side && Math.sign(y) !== side && candidate !== null) found.push(candidate);
    side = Math.sign(y);
    candidate = null;
  }
  return found;
}

function poleRespected(strokes, { x, left, right }) {
  const reaches = (sign, inSide) => sign === 0
    || strokes.some((s) => s.some((p) => inSide(p[0]) && p[1] * sign >= 3));
  const crosses = strokes.some((s) => s.some((p) => p[0] < x - 0.4) && s.some((p) => p[0] > x + 0.4));
  // Auf einer Seite ohne Definitionsbereich darf nichts gezeichnet sein
  const outside = strokes.some((s) => s.some((p) => (left === 0 && p[0] < x - 0.4) || (right === 0 && p[0] > x + 0.4)));
  return !crosses && !outside
    && reaches(left, (px) => px > x - 1.3 && px < x + 0.3)
    && reaches(right, (px) => px < x + 1.3 && px > x - 0.3);
}

function approaches(cols, task, side) {
  const outer = cols.filter((c) => c.x * side >= task.view - 2);
  return outer.length >= 1 / COLUMN
    && mean(outer.map((c) => Math.abs((c.min + c.max) / 2 - task.f(c.x)))) <= 0.25;
}

/**
 * @returns {{score:number, shape:number, slope:number, slopeIssue:object|null,
 *   breaks:{kind:string, x:number, y:number}[], stopsEarly:boolean, ambiguous:boolean,
 *   groups:{key:string, items:{ok:boolean, points?:number, x?:number, y?:number}[]}[]}}
 */
export function grade(task, rawStrokes) {
  const strokes = rawStrokes.filter((s) => s.length > 1);
  if (!strokes.length) {
    return { score: 0, shape: 0, slope: 0, slopeIssue: null, breaks: [], stopsEarly: false, ambiguous: false, groups: [] };
  }

  // Form: Skizze nahe am Graphen UND Graph von der Skizze abgedeckt
  const fine = sampleCurve(task, 1.5);
  const curve = fine.map((l) => thin(l, 0.04));
  const drawn = strokes.map((s) => thin(s, 0.04));
  const target = clipLines(fine, task.view - 0.5);
  const coverage = lineScore(target, drawn);
  const precision = lineScore(drawn, curve);
  const cols = buildColumns(strokes);
  const multi = ambiguousShare(cols);
  const ambiguous = multi > 0.08;
  const f1 = coverage + precision > 0 ? (2 * coverage * precision) / (coverage + precision) : 0;
  const shape = f1 * (ambiguous ? 1 - multi : 1);

  const slope = compareSlope(drawn, curve);
  const breaks = findBreaks(drawn, clipLines(fine, task.view), task.view);

  const hits = (x, y) => rate(distToLines([x, y], drawn));
  const groups = [];
  const add = (key, items) => { if (items.length) groups.push({ key, items }); };

  const wrongZeros = strokes.flatMap(crossings)
    // Nahe einer echten Nullstelle ist es nur ungenau, nicht zu viel
    .filter((x) => distToLines([x, 0], curve) > 0.5 && !task.zeros.some((z) => Math.abs(z - x) < 0.8)
      && !task.poles.some((p) => Math.abs(p - x) < 0.6));
  add('zeros', [
    ...task.zeros.map((x) => ({ x, y: 0, ...hits(x, 0) })),
    ...wrongZeros.map((x) => ({ x, y: 0, ok: false, extra: true })),
  ]);
  add('extrema', task.extrema.map((e) => ({ ...e, ...rate(extremumDistance(cols, e)) })));
  if (task.yIntercept !== null) {
    add('yIntercept', [{ x: 0, y: task.yIntercept, ...hits(0, task.yIntercept) }]);
  }
  if (task.startPoint) {
    const { x, y } = task.startPoint;
    const dir = Number.isFinite(task.domain[0]) ? 1 : -1;
    const beyond = strokes.some((s) => s.some((p) => (p[0] - x) * dir < -0.5));
    add('startPoint', [{ x, y, ...(beyond ? { ok: false } : hits(x, y)) }]);
  }
  add('poles', task.poleSides.map((p) => ({ x: p.x, ok: poleRespected(strokes, p) })));
  add('asymptotes', task.asymptotes.map((a) => ({
    y: a.y, ok: a.sides.every((s) => approaches(cols, task, s)),
  })));

  const features = mean(groups.map((g) => mean(g.items.map((i) => i.points ?? (i.ok ? 1 : 0)))));
  // Zufallstreffer bei völlig falscher Form sollen kaum Punkte bringen
  const trust = Math.min(1, shape / 0.6);
  const base = groups.length ? 0.6 * shape + 0.4 * features * trust : shape;
  const total = base * (1 - SLOPE_COST * (1 - slope.score)) * (1 - BREAK_COST * Math.min(3, breaks.length));
  return {
    score: Math.round(100 * total),
    shape: Math.round(100 * shape),
    slope: Math.round(100 * slope.score),
    slopeIssue: slope.issue,
    breaks,
    stopsEarly: stopsEarly(drawn, target, task.view),
    ambiguous,
    groups,
  };
}

/**
 * Prüft die selbst gesetzten Hilfspunkte (ohne Einfluss auf die Note).
 * Getroffen ist ein Punkt, wenn er auf dem Graphen liegt und die Skizze hindurchgeht.
 */
export function checkMarks(task, strokes, marks) {
  const curve = sampleCurve(task, 1);
  return marks.map(([x, y]) => {
    const onGraph = distToLines([x, y], curve) <= 0.15;
    return { x, y, onGraph, ok: onGraph && distToLines([x, y], strokes) <= POINT_TOL };
  });
}
