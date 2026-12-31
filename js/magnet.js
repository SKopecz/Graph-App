// Zieht einen gezeichneten Strich weich durch nahe gelegene Hilfspunkte.
import { dist, resample } from './geometry.js';

const smooth = (t) => t * t * (3 - 2 * t);

/**
 * @param stroke Liste von [x, y]
 * @param marks Hilfspunkte [x, y]
 * @param capture höchster Abstand, aus dem ein Punkt den Strich anzieht
 * @param reach Strecke, auf der die Verschiebung zu beiden Seiten ausläuft
 */
export function pullThrough(stroke, marks, capture, reach) {
  const spacing = reach / 40;
  const pts = resample(stroke, spacing);
  pts.push(stroke[stroke.length - 1]);

  const candidates = [];
  for (const m of marks) {
    let at = 0;
    pts.forEach((p, i) => { if (dist(p, m) < dist(pts[at], m)) at = i; });
    const gap = dist(pts[at], m);
    if (gap <= capture) candidates.push({ at, gap, dx: m[0] - pts[at][0], dy: m[1] - pts[at][1] });
  }
  // Nähere Punkte zuerst; zu dicht beieinander würde sich der Strich verknoten
  const anchors = [];
  for (const c of candidates.sort((a, b) => a.gap - b.gap)) {
    const fits = anchors.every((a) => Math.abs(a.at - c.at) * spacing
      > 1.5 * Math.hypot(a.dx - c.dx, a.dy - c.dy));
    if (fits) anchors.push(c);
  }
  if (!anchors.length) return stroke;
  anchors.sort((a, b) => a.at - b.at);

  const fade = (steps) => smooth(Math.max(0, 1 - (steps * spacing) / reach));
  return pts.map(([x, y], i) => {
    const next = anchors.find((a) => a.at >= i);
    const prev = anchors.findLast((a) => a.at <= i);
    let [wPrev, wNext] = [prev ? fade(i - prev.at) : 0, next ? fade(next.at - i) : 0];
    if (prev && next && prev === next) wNext = 0;
    else if (prev && next && (next.at - prev.at) * spacing < 2 * reach) {
      // Dicht aufeinanderfolgende Punkte: direkt von einem zum anderen überblenden
      wNext = smooth((i - prev.at) / (next.at - prev.at));
      wPrev = 1 - wNext;
    }
    return [
      x + wPrev * (prev?.dx ?? 0) + wNext * (next?.dx ?? 0),
      y + wPrev * (prev?.dy ?? 0) + wNext * (next?.dy ?? 0),
    ];
  });
}
