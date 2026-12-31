// Zeichenfläche: Koordinatensystem, Eingabe per Finger/Stift/Maus, Lösung.
import { sampleCurve } from './analysis.js';

const PAD = 0.4; // Rand um den Bildausschnitt in Einheiten

export function createBoard(canvas, onChange) {
  const ctx = canvas.getContext('2d');
  let task = null;
  let strokes = [];
  let current = null;
  let pointer = null;
  let result = null;
  let size = 0;

  const scale = () => size / (2 * (task.view + PAD));
  const px = (x) => size / 2 + x * scale();
  const py = (y) => size / 2 - y * scale();

  function toPoint(e) {
    const r = canvas.getBoundingClientRect();
    const left = r.left + canvas.clientLeft;
    const top = r.top + canvas.clientTop;
    return [(e.clientX - left - size / 2) / scale(), (size / 2 - (e.clientY - top)) / scale()];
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

  function piLabel(k) {
    const n = Math.abs(k);
    const text = n % 2 ? `${n === 1 ? '' : n}π/2` : `${n === 2 ? '' : n / 2}π`;
    return (k < 0 ? '−' : '') + text;
  }

  function drawAxes(css) {
    const v = task.view;
    const end = v + PAD;
    const stepX = task.piAxis ? Math.PI / 2 : 1;
    const nx = Math.round(v / stepX);
    ctx.font = `${Math.max(10, size / 36)}px system-ui, sans-serif`;
    for (let i = -nx; i <= nx; i++) path([[i * stepX, -end], [i * stepX, end]], css('--grid'), 1);
    for (let i = -Math.floor(v); i <= v; i++) path([[-end, i], [end, i]], css('--grid'), 1);
    path([[-end, 0], [end, 0]], css('--axis'), 1.5);
    path([[0, -end], [0, end]], css('--axis'), 1.5);
    const a = 0.16;
    path([[end - 2 * a, a], [end - 0.03, 0], [end - 2 * a, -a]], css('--axis'), 1.5);
    path([[-a, end - 2 * a], [0, end - 0.03], [a, end - 2 * a]], css('--axis'), 1.5);
    ctx.fillStyle = css('--muted');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let i = -nx; i <= nx; i++) {
      if (i && i !== nx) ctx.fillText(task.piAxis ? piLabel(i) : String(i).replace('-', '−'), px(i * stepX), py(0) + 5);
    }
    ctx.fillText('x', px(end - 0.2), py(0) + 5);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let i = -Math.floor(v); i < Math.floor(v); i++) if (i) ctx.fillText(String(i).replace('-', '−'), px(0) - 6, py(i));
    ctx.fillText('y', px(0) - 8, py(end - 0.2));
  }

  function drawSolution(css) {
    const v = task.view + PAD;
    for (const p of task.poles) path([[p, -v], [p, v]], css('--curve'), 1.2, [6, 6]);
    for (const a of task.asymptotes) path([[-v, a.y], [v, a.y]], css('--curve'), 1.2, [6, 6]);
    for (const l of sampleCurve(task, PAD)) path(l, css('--curve'), 2.5);
    for (const items of [...result.groups.map((g) => g.items), result.breaks]) {
      for (const it of items) {
        if (it.x === undefined || it.y === undefined) continue;
        const color = css(it.ok ? '--ok' : '--bad');
        const [cx, cy] = [px(it.x), py(it.y)];
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        ctx.beginPath();
        if (it.ok) { ctx.arc(cx, cy, 5, 0, 7); ctx.fill(); }
        else { ctx.moveTo(cx - 5, cy - 5); ctx.lineTo(cx + 5, cy + 5); ctx.moveTo(cx + 5, cy - 5); ctx.lineTo(cx - 5, cy + 5); ctx.stroke(); }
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
    if (result) drawSolution(css);
  }

  canvas.addEventListener('pointerdown', (e) => {
    // Nur ein Finger zeichnet; Handballen und weitere Finger werden ignoriert
    if (result || pointer !== null || e.button !== 0) return;
    e.preventDefault();
    pointer = e.pointerId;
    canvas.setPointerCapture(pointer);
    current = [toPoint(e)];
    draw();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pointer) return;
    const events = e.getCoalescedEvents?.() ?? [];
    current.push(...(events.length ? events : [e]).map(toPoint));
    draw();
  });
  const finish = (e) => {
    if (e.pointerId !== pointer) return;
    if (current.length > 1) strokes.push(current);
    current = null;
    pointer = null;
    draw();
    onChange();
  };
  canvas.addEventListener('pointerup', finish);
  canvas.addEventListener('pointercancel', finish);

  new ResizeObserver(draw).observe(canvas);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', draw);

  const reset = () => { strokes = []; current = null; pointer = null; result = null; draw(); onChange(); };
  return {
    get strokes() { return strokes; },
    setTask(t) { task = t; reset(); },
    clear: reset,
    undo() { strokes.pop(); draw(); onChange(); },
    showResult(r) { current = null; pointer = null; result = r; draw(); },
  };
}
