// Numerische Kurvendiskussion innerhalb des Bildausschnitts.
import { polylineLength } from './geometry.js';

const STEP = 0.01;
const EDGE = 0.3; // Merkmale so nah am Bildrand werden nicht verlangt

/** Zerlegt den Graphen in Streckenzüge, getrennt an Polen und Rändern. */
export function sampleCurve({ f, poles, domain, view }, margin = 0) {
  const lo = Math.max(-view - margin, domain[0]);
  const hi = Math.min(view + margin, domain[1]);
  const breaks = [lo, ...poles.filter((p) => p > lo && p < hi), hi];
  const limit = view + 3;
  const lines = [];
  for (let i = 0; i + 1 < breaks.length; i++) {
    const [a, b] = [breaks[i], breaks[i + 1]];
    const xs = [a, b];
    // Zum Rand hin verfeinern, damit steile Äste vollständig sind
    for (let h = STEP / 2; h > 1e-9; h /= 2) xs.push(a + h, b - h);
    for (let x = a + STEP; x < b - STEP / 2; x += STEP) xs.push(x);
    xs.sort((p, q) => p - q);
    let line = [];
    for (const x of xs) {
      const y = poles.includes(x) ? NaN : f(x);
      if (Number.isFinite(y) && Math.abs(y) <= limit) line.push([x, y]);
      else if (line.length) { lines.push(line); line = []; }
    }
    if (line.length > 1) lines.push(line);
  }
  return lines.filter((l) => l.length > 1);
}

/** Teilstücke eines Streckenzugs, die im Quadrat |x|,|y| ≤ size liegen. */
export function clipLines(lines, size) {
  const out = [];
  for (const line of lines) {
    let cur = [];
    for (const p of line) {
      if (Math.abs(p[0]) <= size && Math.abs(p[1]) <= size) cur.push(p);
      else { if (cur.length > 1) out.push(cur); cur = []; }
    }
    if (cur.length > 1) out.push(cur);
  }
  return out;
}

function bisect(f, a, b) {
  const sa = Math.sign(f(a));
  for (let i = 0; i < 60; i++) {
    const m = (a + b) / 2;
    if (Math.sign(f(m)) === sa) a = m; else b = m;
  }
  return (a + b) / 2;
}

function maximise(f, a, b) {
  for (let i = 0; i < 100; i++) {
    const m1 = a + (b - a) / 3;
    const m2 = b - (b - a) / 3;
    if (f(m1) < f(m2)) a = m1; else b = m2;
  }
  return (a + b) / 2;
}

export function analyse(task) {
  const { f, poles, domain, view } = task;
  const inside = (x, y) => Math.abs(x) <= view - EDGE && Math.abs(y) <= view - EDGE;
  const zeros = [];
  const extrema = [];
  const h = 0.0237; // krumme Schrittweite: Gitterpunkte treffen keine glatten Werte
  for (let x = -view + 0.00123; x < view; x += h) {
    const [a, b, c] = [x, x + h, x + 2 * h];
    if (poles.some((p) => p >= a && p <= c)) {
      // Zwischen a und b kann trotz Pol dahinter eine Nullstelle liegen
      if (poles.some((p) => p >= a && p <= b)) continue;
      if (f(a) * f(b) < 0) zeros.push(bisect(f, a, b));
      continue;
    }
    const [fa, fb, fc] = [f(a), f(b), f(c)];
    if (fa * fb < 0) zeros.push(bisect(f, a, b));
    if (fb > fa && fb >= fc) extrema.push({ x: maximise(f, a, c), kind: 'max' });
    if (fb < fa && fb <= fc) extrema.push({ x: maximise((t) => -f(t), a, c), kind: 'min' });
  }
  for (const e of extrema) {
    // Bei x⁴ ist die Suche ungenau: auf den glatten Wert einrasten, wenn er gleich gut ist
    const round = Math.round(e.x * 2) / 2;
    if (Math.abs(round - e.x) < 1e-2 && Math.abs(f(round) - f(e.x)) < 1e-12) e.x = round;
    e.y = f(e.x);
    if (Math.abs(e.y) < 1e-9) { e.y = 0; zeros.push(e.x); } // Berührstelle
  }
  const start = domain.find((d) => Number.isFinite(d) && !poles.includes(d));
  const startPoint = start === undefined || !inside(start, f(start)) ? null : { x: start, y: f(start) };
  if (startPoint && startPoint.y === 0) zeros.push(start);

  const clean = (x) => (Math.abs(x) < 1e-6 ? 0 : x);
  const y0 = poles.includes(0) ? NaN : f(0);
  const sideSign = (x) => { const y = f(x); return Number.isFinite(y) ? Math.sign(y) : 0; };
  return {
    zeros: zeros.map(clean).filter((x) => inside(x, 0)).sort((a, b) => a - b),
    extrema: extrema.map((e) => ({ ...e, x: clean(e.x) })).filter((e) => inside(e.x, e.y)),
    startPoint,
    // Bei f(0) = 0 steckt der Punkt schon in den Nullstellen
    yIntercept: Number.isFinite(y0) && Math.abs(y0) > 1e-9 && inside(0, y0) ? y0 : null,
    poleSides: poles.map((x) => ({ x, left: sideSign(x - 1e-9), right: sideSign(x + 1e-9) })),
    visibleLength: clipLines(sampleCurve(task), view).reduce((s, l) => s + polylineLength(l), 0),
  };
}
