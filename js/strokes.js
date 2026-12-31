// Prüft, wie gezeichnet wurde: Zusammenhang der Striche und Steigung.
import { distToLines, polylineLength, resample, dist } from './geometry.js';

const JOIN = 0.35; // so weit dürfen angesetzte Striche auseinanderliegen
const MIN_STROKE = 0.3; // kürzere Striche sind versehentliche Tupfer
const EDGE = 0.5; // Zone am Bildrand, in der Striche enden dürfen

const xRange = (s) => {
  let [lo, hi] = [Infinity, -Infinity];
  for (const [x] of s) { lo = Math.min(lo, x); hi = Math.max(hi, x); }
  return [lo, hi];
};

/** Ordnet jeden Strich dem Ast des Graphen zu, mit dem er sich in x am meisten deckt. */
function assign(strokes, pieces) {
  const ranges = pieces.map(xRange);
  const groups = pieces.map(() => []);
  for (const s of strokes) {
    if (polylineLength(s) < MIN_STROKE) continue;
    const [lo, hi] = xRange(s);
    // Überlappung; negativ = Abstand zum Ast
    const overlap = ranges.map(([a, b]) => Math.min(b, hi) - Math.max(a, lo));
    groups[overlap.indexOf(Math.max(...overlap))].push(s);
  }
  return groups;
}

/**
 * Lücken und Sprünge innerhalb eines Astes, der durchgehend sein müsste.
 * Neu ansetzen ist erlaubt, wenn beide Strichenden am jeweils anderen Strich liegen.
 */
export function findBreaks(strokes, pieces, view) {
  if (!pieces.length) return [];
  const breaks = [];
  for (const group of assign(strokes, pieces)) {
    const parts = group
      .map((s) => ({ s: s[0][0] <= s[s.length - 1][0] ? s : [...s].reverse(), range: xRange(s) }))
      .sort((a, b) => a.range[0] - b.range[0]);
    const seen = [];
    let last = null; // Strich, der bisher am weitesten nach rechts reicht
    for (const part of parts) {
      if (last && part.range[1] > last.range[1]) {
        const end = last.s[last.s.length - 1];
        const start = part.s[0];
        const joined = distToLines(start, seen) <= JOIN && distToLines(end, [part.s]) <= JOIN;
        // Beide Enden oben (oder unten) am Rand: der Graph wurde aus dem Bild gezeichnet
        const offscreen = Math.min(Math.abs(end[1]), Math.abs(start[1])) >= view - EDGE
          && end[1] * start[1] > 0;
        if (!joined && !offscreen) {
          breaks.push({
            kind: part.range[0] - last.range[1] > JOIN ? 'gap' : 'jump',
            x: (end[0] + start[0]) / 2,
            y: (end[1] + start[1]) / 2,
            ok: false,
          });
        }
      }
      seen.push(part.s);
      if (!last || part.range[1] > last.range[1]) last = part;
    }
  }
  return breaks;
}

/** Hört die Skizze auf, obwohl der Graph noch bis zum Bildrand weitergeht? */
export function stopsEarly(strokes, pieces, view) {
  // pieces sind auf view − EDGE beschnitten; Randpunkte im Bildinneren zählen nicht
  const atEdge = ([x, y]) => Math.max(Math.abs(x), Math.abs(y)) > view - EDGE - 0.2;
  return pieces.some((p) => [p[0], p[p.length - 1]]
    .some((end) => atEdge(end) && distToLines(end, strokes) > 0.8));
}

const CHORD = 10; // Sehnenlänge in Abtastschritten zu 0,1: glättet Zittern

/** Richtungswinkel (−90° bis 90°) entlang der Linien. */
function directions(lines) {
  return lines.map((l) => {
    const pts = resample(l, 0.1);
    const out = [];
    for (let i = 0; i + CHORD < pts.length; i++) {
      const [a, b] = [pts[i], pts[i + CHORD]];
      let angle = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
      if (angle > 90) angle -= 180;
      if (angle <= -90) angle += 180;
      out.push({ p: pts[i + CHORD / 2], angle });
    }
    return out;
  });
}

const angleDiff = (a, b) => { const d = Math.abs(a - b); return Math.min(d, 180 - d); };

function describeSlope(drawn, wanted) {
  if (drawn * wanted < 0 && Math.min(Math.abs(drawn), Math.abs(wanted)) > 8) {
    return wanted > 0 ? 'falls' : 'rises';
  }
  return Math.abs(drawn) < Math.abs(wanted) ? 'flat' : 'steep';
}

/**
 * Vergleicht die Steigung der Skizze mit der des Graphen.
 * @returns {{score:number, issue:null|{kind:string, from:number, to:number}}}
 *   score von 0 bis 1; issue ist der längste Abschnitt mit deutlich falscher Steigung
 */
export function compareSlope(strokes, curve) {
  const target = directions(curve).flat();
  let sum = 0;
  let count = 0;
  let longest = [];
  for (const stroke of directions(strokes)) {
    let run = [];
    for (const { p, angle } of stroke) {
      const ds = target.map((t) => dist(p, t.p));
      const nearest = Math.min(...ds);
      let best = { diff: 90, angle: 0 };
      // Kleine Verschiebungen nicht doppelt bestrafen: Umgebung mit ansehen
      target.forEach((t, i) => {
        const diff = angleDiff(angle, t.angle);
        if (ds[i] <= nearest + 0.2 && diff < best.diff) best = { diff, angle: t.angle };
      });
      count++;
      if (nearest <= 1) sum += Math.max(0, Math.min(1, (25 - best.diff) / 20)); // 5° bis 25°
      const kind = best.diff > 10 && nearest <= 1 ? describeSlope(angle, best.angle) : null;
      if (run.length && run[0].kind !== kind) run = [];
      if (kind) run.push({ kind, x: p[0] });
      if (run.length > longest.length) longest = run;
    }
  }
  const xs = [longest[0]?.x, longest[longest.length - 1]?.x].sort((a, b) => a - b);
  return {
    score: count ? sum / count : 0,
    issue: longest.length >= 10 ? { kind: longest[0].kind, from: xs[0], to: xs[1] } : null,
  };
}
