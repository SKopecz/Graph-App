// Math.sqrt statt Math.hypot: in der Bewertung um ein Vielfaches schneller
const length = (dx, dy) => Math.sqrt(dx * dx + dy * dy);
export const dist = (a, b) => length(a[0] - b[0], a[1] - b[1]);

export const polylineLength = (l) => l.reduce((s, p, i) => (i ? s + dist(l[i - 1], p) : 0), 0);

/** Punkte im festen Abstand entlang des Streckenzugs. */
export function resample(line, spacing) {
  const out = [line[0]];
  let rest = spacing;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const d = dist(a, b);
    let t = rest;
    for (; t <= d; t += spacing) {
      out.push([a[0] + ((b[0] - a[0]) * t) / d, a[1] + ((b[1] - a[1]) * t) / d]);
    }
    rest = t - d;
  }
  return out;
}

/** Lässt Zwischenpunkte weg, die näher als `gap` am letzten behaltenen liegen. */
export function thin(line, gap) {
  const out = [line[0]];
  for (const p of line) if (dist(p, out[out.length - 1]) >= gap) out.push(p);
  const last = line[line.length - 1];
  if (out[out.length - 1] !== last) out.push(last);
  return out;
}

function distToSegment(p, a, b) {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2)) : 0;
  return length(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}

export function distToLines(p, lines) {
  let best = Infinity;
  for (const l of lines) {
    if (l.length === 1) best = Math.min(best, dist(p, l[0]));
    for (let i = 1; i < l.length; i++) best = Math.min(best, distToSegment(p, l[i - 1], l[i]));
  }
  return best;
}
