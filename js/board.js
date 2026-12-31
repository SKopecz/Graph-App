// Zeichenfläche: Koordinatensystem, Eingabe per Finger/Stift/Maus, Lösung.
import { sampleCurve } from './analysis.js';
import { polylineLength } from './geometry.js';
import { pullThrough } from './magnet.js';

const PAD = 0.4; // Rand um den Bildausschnitt in Einheiten
const MAX_ZOOM = 8;
// Alles in Bildschirmpixeln, damit es sich in jeder Zoomstufe gleich anfühlt
const TAP = 10; // kürzere Bewegungen gelten als Tippen
const REMOVE = 16; // Tippen so nah an einem Hilfspunkt entfernt ihn
const CAPTURE = 18; // aus diesem Abstand zieht ein Hilfspunkt den Strich an
const REACH = 60; // so weit wirkt das entlang des Strichs
const SNAP = 0.25; // Einrasten auf Gitterlinien, als Anteil der Gitterweite
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const label = (v) => String(Math.round(v * 100) / 100).replace('.', ',').replace('-', '−');

export function createBoard(canvas, onChange, onZoom) {
  const ctx = canvas.getContext('2d');
  let task = null;
  let strokes = [];
  let marks = []; // Hilfspunkte
  let history = []; // frühere Stände von Strichen und Hilfspunkten
  let labelled = null; // zuletzt gesetzter Hilfspunkt, mit Koordinaten beschriftet
  let current = null;
  let pointer = null;
  let result = null;
  let size = 0;

  // Bildausschnitt: Vergrößerung und Mittelpunkt in Koordinateneinheiten
  let zoom = 1;
  let [cx, cy] = [0, 0];
  const half = () => (task.view + PAD) / zoom; // halbe sichtbare Breite
  const scale = () => size / (2 * half());
  const px = (x) => size / 2 + (x - cx) * scale();
  const py = (y) => size / 2 - (y - cy) * scale();

  function toPoint(e) {
    const r = canvas.getBoundingClientRect();
    const left = r.left + canvas.clientLeft;
    const top = r.top + canvas.clientTop;
    return [cx + (e.clientX - left - size / 2) / scale(), cy + (size / 2 - (e.clientY - top)) / scale()];
  }

  function setView(z, x, y) {
    zoom = clamp(z, 1, MAX_ZOOM);
    const free = task.view + PAD - half(); // nicht über den Rand hinausschieben
    cx = clamp(x, -free, free);
    cy = clamp(y, -free, free);
    draw();
    onZoom(zoom, MAX_ZOOM);
  }

  /** Setzt die Vergrößerung so, dass der Punkt `world` unter dem Zeiger `e` liegt. */
  function zoomAt(z, e, world) {
    zoom = clamp(z, 1, MAX_ZOOM);
    const now = toPoint(e);
    setView(zoom, cx + world[0] - now[0], cy + world[1] - now[1]);
  }

  function path(line, color, width, dash = []) {
    ctx.beginPath();
    line.forEach(([x, y], i) => (i ? ctx.lineTo(px(x), py(y)) : ctx.moveTo(px(x), py(y))));
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.setLineDash([]);
  }

  /** Beschriftung für k·π/d. */
  function piLabel(k, d) {
    let n = Math.abs(k);
    while (n % 2 === 0 && d > 1) { n /= 2; d /= 2; }
    return `${k < 0 ? '−' : ''}${n === 1 ? '' : n}π${d > 1 ? `/${d}` : ''}`;
  }

  /** Gitterweiten in der aktuellen Zoomstufe. */
  function grid() {
    const step = zoom < 1.8 ? 1 : zoom < 6 ? 0.5 : 0.2;
    const piParts = zoom < 2 ? 2 : 4;
    return { step, piParts, stepX: task.piAxis ? Math.PI / piParts : step };
  }

  function drawAxes(css) {
    const h = half();
    const [left, right, bottom, top] = [cx - h, cx + h, cy - h, cy + h];
    const { step, piParts, stepX } = grid();
    // Dezimalzahlen brauchen Platz: notfalls nur jede zweite Linie beschriften
    const every = step < 1 && step * scale() < 36 ? 2 : 1;
    const everyX = task.piAxis ? 1 : every;
    const line = (x1, y1, x2, y2, color, width) => path([[x1, y1], [x2, y2]], color, width);
    const ticks = (lo, hi, st) => {
      const out = [];
      for (let i = Math.ceil(lo / st); i * st <= hi; i++) out.push(i);
      return out;
    };
    for (const i of ticks(left, right, stepX)) line(i * stepX, bottom, i * stepX, top, css('--grid'), 1);
    for (const i of ticks(bottom, top, step)) line(left, i * step, right, i * step, css('--grid'), 1);

    const unit = 1 / scale(); // ein Pixel in Koordinateneinheiten
    const a = 5 * unit;
    const showX = bottom <= 0 && top >= 0; // x-Achse im Bild?
    const showY = left <= 0 && right >= 0;
    if (showX) {
      line(left, 0, right, 0, css('--axis'), 1.5);
      path([[right - 2 * a, a], [right - unit, 0], [right - 2 * a, -a]], css('--axis'), 1.5);
    }
    if (showY) {
      line(0, bottom, 0, top, css('--axis'), 1.5);
      path([[-a, top - 2 * a], [0, top - unit], [a, top - 2 * a]], css('--axis'), 1.5);
    }

    const font = Math.max(10, size / 36);
    ctx.font = `${font}px system-ui, sans-serif`;
    ctx.fillStyle = css('--muted');
    // Liegt eine Achse außerhalb, stehen die Zahlen am Bildrand
    const labelY = clamp(py(0) + 5, 4, size - font - 4);
    const labelX = clamp(px(0) - 6, 3 * font, size - 4);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (const i of ticks(left, right, stepX)) {
      const at = px(i * stepX);
      if (!i || i % everyX || at < font || at > size - 1.8 * font) continue;
      ctx.fillText(task.piAxis ? piLabel(i, piParts) : label(i * step), at, labelY);
    }
    if (showX) ctx.fillText('x', size - 6, labelY);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (const i of ticks(bottom, top, step)) {
      const at = py(i * step);
      if (!i || i % every || at < 1.8 * font || at > size - font / 2) continue;
      ctx.fillText(label(i * step), labelX, at);
    }
    if (showY) ctx.fillText('y', labelX - 2, 8);
  }

  function drawMarks(css) {
    for (const m of marks) {
      ctx.beginPath();
      ctx.arc(px(m[0]), py(m[1]), 5.5, 0, 7);
      ctx.fillStyle = css('--panel');
      ctx.fill();
      ctx.strokeStyle = css('--mark');
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    if (!labelled || result) return;
    const [x, y] = labelled;
    const quarters = x / (Math.PI / 4);
    const nx = task.piAxis && x && Math.abs(quarters - Math.round(quarters)) < 1e-6
      ? piLabel(Math.round(quarters), 4) : label(x);
    const text = `(${nx} | ${label(y)})`;
    ctx.font = '600 14px system-ui, sans-serif';
    const w = ctx.measureText(text).width / 2 + 5;
    const tx = clamp(px(x), w, size - w);
    // Über dem Finger, am oberen Rand darunter
    const ty = py(y) > 50 ? py(y) - 26 : py(y) + 26;
    ctx.fillStyle = css('--panel');
    ctx.fillRect(tx - w, ty - 11, 2 * w, 22);
    ctx.fillStyle = css('--mark');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, tx, ty);
  }

  function drawSolution(css) {
    const v = task.view + PAD;
    for (const p of task.poles) path([[p, -v], [p, v]], css('--curve'), 1.2, [6, 6]);
    for (const a of task.asymptotes) path([[-v, a.y], [v, a.y]], css('--curve'), 1.2, [6, 6]);
    for (const l of sampleCurve(task, PAD)) path(l, css('--curve'), 2.5);
    for (const items of [result.marks, ...result.groups.map((g) => g.items), result.breaks]) {
      for (const it of items) {
        if (it.x === undefined || it.y === undefined) continue;
        const color = css(it.ok ? '--ok' : '--bad');
        const [mx, my] = [px(it.x), py(it.y)];
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        ctx.beginPath();
        if (it.ok) { ctx.arc(mx, my, 5, 0, 7); ctx.fill(); }
        else { ctx.moveTo(mx - 5, my - 5); ctx.lineTo(mx + 5, my + 5); ctx.moveTo(mx + 5, my - 5); ctx.lineTo(mx - 5, my + 5); ctx.stroke(); }
      }
    }
  }

  function draw() {
    if (!task || !canvas.clientWidth) return;
    size = canvas.clientWidth;
    const dpr = window.devicePixelRatio || 1;
    const real = Math.round(size * dpr);
    if (canvas.width !== real || canvas.height !== real) canvas.width = canvas.height = real;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    const style = getComputedStyle(document.documentElement);
    const css = (n) => style.getPropertyValue(n).trim();
    drawAxes(css);
    for (const s of current ? [...strokes, current] : strokes) path(s, css('--sketch'), 3.5);
    drawMarks(css);
    if (result) drawSolution(css);
  }

  // --- Eingabe: ein Finger zeichnet, zwei Finger zoomen und verschieben ------
  const fingers = new Map(); // alle aufliegenden Zeiger: id → {clientX, clientY}
  let pinch = null;
  let pan = null;
  let waitForLift = false; // nach dem Zoomen erst alle Finger abheben

  const pinchState = () => {
    const [a, b] = [...fingers.values()];
    return {
      mid: { clientX: (a.clientX + b.clientX) / 2, clientY: (a.clientY + b.clientY) / 2 },
      gap: Math.max(10, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)),
    };
  };

  function remember() {
    history.push({ strokes: [...strokes], marks: [...marks] });
    labelled = null;
  }

  function tap([x, y]) {
    const { step, stepX } = grid();
    const snap = (v, s) => { const g = Math.round(v / s) * s; return Math.abs(v - g) <= SNAP * s ? g : v; };
    const near = marks.find((m) => Math.hypot(m[0] - x, m[1] - y) * scale() <= REMOVE);
    remember();
    if (near) marks = marks.filter((m) => m !== near);
    else {
      labelled = [snap(x, stepX), snap(y, step)];
      marks = [...marks, labelled];
    }
  }

  function endStroke({ cancelled = false } = {}) {
    const start = current?.[0];
    const moved = start && Math.max(...current.map((p) => Math.hypot(p[0] - start[0], p[1] - start[1]))) * scale();
    if (start && moved < TAP) {
      if (!cancelled) tap(start);
    } else if (start) {
      remember();
      strokes = [...strokes, pullThrough(current, marks, CAPTURE / scale(), REACH / scale())];
    }
    current = null;
    pointer = null;
    draw();
    onChange();
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY });
    if (fingers.size === 2 && !waitForLift) {
      // Ist schon ein richtiger Strich im Gang, war es der Handballen
      if (current && polylineLength(current) * scale() > 24) return;
      current = null;
      pointer = null;
      pan = null;
      waitForLift = true;
      const { mid, gap } = pinchState();
      pinch = { gap, zoom, world: toPoint(mid) };
      draw();
    } else if (fingers.size === 1) {
      if (result) pan = toPoint(e); // nach dem Prüfen verschiebt ein Finger das Bild
      else {
        pointer = e.pointerId;
        current = [toPoint(e)];
        draw();
      }
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!fingers.has(e.pointerId)) return;
    fingers.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY });
    if (pinch) {
      const { mid, gap } = pinchState();
      zoomAt((pinch.zoom * gap) / pinch.gap, mid, pinch.world);
    } else if (pan) {
      zoomAt(zoom, e, pan);
    } else if (e.pointerId === pointer) {
      const events = e.getCoalescedEvents?.() ?? [];
      for (const p of (events.length ? events : [e]).map(toPoint)) {
        current.push(p);
        // Vergrößert: außerhalb des Ausschnitts nicht blind weiterzeichnen
        if (zoom > 1 && Math.max(Math.abs(p[0] - cx), Math.abs(p[1] - cy)) > half()) {
          endStroke();
          return;
        }
      }
      draw();
    }
  });
  const lift = (e) => {
    fingers.delete(e.pointerId);
    pinch = null;
    pan = null;
    if (!fingers.size) waitForLift = false;
    if (e.pointerId === pointer) endStroke({ cancelled: e.type === 'pointercancel' });
  };
  canvas.addEventListener('pointerup', lift);
  canvas.addEventListener('pointercancel', lift);
  // Strg + Mausrad bzw. Zoomgeste auf dem Touchpad
  canvas.addEventListener('wheel', (e) => {
    if (!e.ctrlKey || current) return;
    e.preventDefault();
    zoomAt(zoom * Math.exp(-e.deltaY / 200), e, toPoint(e));
  }, { passive: false });

  new ResizeObserver(draw).observe(canvas);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', draw);

  const reset = () => { strokes = []; marks = []; history = []; labelled = null; current = null; pointer = null; result = null; draw(); onChange(); };
  return {
    get strokes() { return strokes; },
    setTask(t) { task = t; reset(); setView(1, 0, 0); },
    zoomBy(factor) { setView(zoom * factor, cx, cy); },
    showAll() { setView(1, 0, 0); },
    get marks() { return marks; },
    get canUndo() { return history.length > 0; },
    restart: reset,
    /** Löscht zuerst die Striche; sind keine da, die Hilfspunkte. */
    clear() {
      remember();
      if (strokes.length) strokes = []; else marks = [];
      draw();
      onChange();
    },
    undo() {
      ({ strokes, marks } = history.pop());
      labelled = null;
      draw();
      onChange();
    },
    showResult(r) { current = null; pointer = null; result = r; setView(1, 0, 0); },
  };
}
