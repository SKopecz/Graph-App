import { TYPES, LEVELS, createTask } from './tasks.js';
import { checkMarks, grade } from './grading.js';
import { createBoard } from './board.js';

const $ = (id) => document.getElementById(id);
const KEY = 'graph-app';
const VERSION = 10;

// --- Einstellungen und Statistik (nur lokal auf dem Gerät) ------------------
const ALL = Object.keys(TYPES);
const state = { types: ALL, level: '0', count: 0, sum: 0 };
try {
  const { type, ...saved } = JSON.parse(localStorage.getItem(KEY)) ?? {};
  if (type) saved.types = [type]; // Format mit nur einem Typ; „mixed“ wird unten zu allen
  Object.assign(state, saved);
} catch { /* Standardwerte */ }
state.types = ALL.filter((t) => state.types?.includes?.(t));
if (!state.types.length) state.types = ALL;
if (!LEVELS[state.level]) state.level = '0';
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* privat */ } };

let updated = false; // neue Version ist geladen und wartet auf den Neustart
let task = null;
let counted = false; // je Aufgabe zählt nur der erste Versuch

const board = createBoard($('canvas'), () => {
  const empty = board.strokes.length === 0;
  $('undo').disabled = !board.canUndo;
  $('clear').disabled = empty && !board.marks.length;
  $('check').disabled = empty;
}, (zoom, max) => {
  $('zoomOut').disabled = $('zoomAll').disabled = zoom <= 1;
  $('zoomIn').disabled = zoom >= max;
});

function showStats() {
  $('stats').textContent = state.count
    ? `${state.count} ${state.count === 1 ? 'Aufgabe' : 'Aufgaben'} bearbeitet, im Schnitt ${Math.round(state.sum / state.count)} %`
    : '';
}

function setMode(done) {
  $('drawButtons').hidden = $('help').hidden = done;
  $('resultButtons').hidden = !done;
  $('result').hidden = !done;
}

function newTask() {
  let types = state.types.length ? state.types : ALL;
  // Stufe 0 hat je Typ kaum Auswahl: nicht zweimal hintereinander derselbe
  if (state.level === '0' && types.length > 1) types = types.filter((t) => t !== task?.type);
  const type = types[Math.floor(Math.random() * types.length)];
  task = createTask(type, Number(state.level), { avoid: task?.math });
  counted = false;
  $('term').innerHTML = `<math display="block"><mi>f</mi><mo>(</mo><mi>x</mi><mo>)</mo><mo>=</mo>${task.math}</math>`;
  setMode(false);
  board.setTask(task);
}

// --- Rückmeldung ------------------------------------------------------------
function fmt(v) {
  const r = Math.round(v * 100) / 100;
  return (Math.abs(r - v) > 1e-6 ? '≈ ' : '') + String(Math.abs(r) === 0 ? 0 : r).replace('.', ',').replace('-', '−');
}
/** x-Werte; bei Sinus und Kosinus möglichst als Vielfaches von π. */
function fmtX(v) {
  if (task.piAxis && v !== 0) {
    for (const d of [1, 2, 3, 4, 6, 12]) {
      const n = Math.round((v / Math.PI) * d);
      if (n && Math.abs((n * Math.PI) / d - v) < 1e-5) {
        const a = Math.abs(n);
        return `${n < 0 ? '−' : ''}${a === 1 ? '' : a}π${d === 1 ? '' : `/${d}`}`;
      }
    }
  }
  return fmt(v);
}
const eq = (name, v) => { const s = (name === 'x' ? fmtX : fmt)(v); return s.startsWith('≈') ? `${name} ${s}` : `${name} = ${s}`; };
const point = (i) => `(${fmtX(i.x)} | ${fmt(i.y)})`.replaceAll(' ', '\u00a0');

const LABELS = {
  zeros: ['Nullstellen', (i) => eq('x', i.x)],
  extrema: ['Extrempunkte', (i) => `${i.kind === 'max' ? 'Hochpunkt' : 'Tiefpunkt'} ${point(i)}`],
  yIntercept: ['Schnittpunkt mit der y-Achse', point],
  startPoint: ['Randpunkt des Graphen', point],
  poles: ['Senkrechte Asymptote', (i) => eq('x', i.x)],
  asymptotes: ['Waagerechte Asymptote', (i) => eq('y', i.y)],
};

function describe({ key, items }) {
  const [title, text] = LABELS[key];
  const real = items.filter((i) => !i.extra);
  const missed = real.filter((i) => !i.ok);
  const extra = items.filter((i) => i.extra);
  const parts = [];
  if (real.length && !missed.length) parts.push(`getroffen: ${real.map(text).join(', ')}`);
  if (missed.length) {
    const hit = real.length - missed.length;
    parts.push(`${real.length > 1 ? `${hit} von ${real.length} getroffen, ` : ''}nicht getroffen: ${missed.map(text).join(', ')}`);
  }
  if (extra.length) parts.push(`zu viel gezeichnet bei ${extra.map((i) => `x ≈ ${fmt(i.x).replace('≈ ', '')}`).join(', ')}`);
  return { ok: items.every((i) => i.ok), text: `${title} – ${parts.join('; ')}` };
}

const SLOPE_TEXT = {
  flat: 'zu flach', steep: 'zu steil', falls: 'fällt, statt zu steigen', rises: 'steigt, statt zu fallen',
};
const rough = (v) => fmt(Math.round(v * 10) / 10);

function describeSlope({ slope, slopeIssue: i }) {
  const where = i ? `; von x ≈ ${rough(i.from)} bis ${rough(i.to)} ${SLOPE_TEXT[i.kind]}` : '';
  return { ok: slope >= 75 && !i, text: `Steigung – ${slope} % passend${where}` };
}

function describeBreaks(breaks) {
  const text = breaks.length
    ? breaks.map((b) => `${b.kind === 'gap' ? 'Lücke' : 'Sprung'} bei x ≈ ${rough(b.x)}`).join(', ')
    : 'keine Lücken oder Sprünge';
  return { ok: !breaks.length, text: `Zusammenhang – ${text}` };
}

function describeMarks(marks) {
  const list = (items) => items.map(point).join(', ');
  const hit = marks.filter((m) => m.ok);
  const missed = marks.filter((m) => m.onGraph && !m.ok);
  const wrong = marks.filter((m) => !m.onGraph);
  const parts = [`${hit.length} von ${marks.length} getroffen`];
  if (missed.length) parts.push(`Skizze geht vorbei an ${list(missed)}`);
  if (wrong.length) parts.push(`nicht auf dem Graphen: ${list(wrong)}`);
  return { ok: hit.length === marks.length, text: `Hilfspunkte (ohne Wertung) – ${parts.join('; ')}` };
}

function verdict(score) {
  if (score >= 90) return 'Ausgezeichnet!';
  if (score >= 75) return 'Gut gemacht!';
  if (score >= 50) return 'Schon nah dran.';
  return 'Vergleiche deine Skizze mit der Lösung.';
}

function check() {
  const r = { ...grade(task, board.strokes), marks: checkMarks(task, board.strokes, board.marks) };
  const list = [
    { ok: r.shape >= 75, text: `Verlauf – ${r.shape} % Übereinstimmung` },
    describeSlope(r),
    describeBreaks(r.breaks),
    ...(r.ambiguous ? [{ ok: false, text: 'Kein Funktionsgraph – zu manchen x-Werten gibt es mehrere y-Werte' }] : []),
    ...r.groups.map(describe),
    ...(r.marks.length ? [describeMarks(r.marks)] : []),
    ...(r.stopsEarly ? [{ hint: true, text: 'Tipp – Zeichne den Graphen bis zum Bildrand weiter' }] : []),
  ];
  const ul = document.createElement('ul');
  for (const { ok, hint, text } of list) {
    const li = document.createElement('li');
    li.className = hint ? 'hint' : ok ? 'ok' : 'bad';
    li.textContent = text;
    ul.append(li);
  }
  $('result').innerHTML = '<p class="score"></p><p class="legend"><b class="s">Blau</b>: deine Skizze, <b class="c">Orange</b>: Lösung, <b class="o">●</b> getroffen, <b class="x">✗</b> nicht getroffen</p>';
  $('result').firstChild.textContent = `${r.score} % – ${verdict(r.score)}`;
  $('result').append(ul);
  if (!counted) {
    counted = true;
    state.count++;
    state.sum += r.score;
    save();
    showStats();
  }
  setMode(true);
  $('undo').disabled = $('clear').disabled = true;
  board.showResult(r);
}

// --- Start ------------------------------------------------------------------
const typeBoxes = Object.entries(TYPES).map(([value, name]) => {
  const label = document.createElement('label');
  const box = Object.assign(document.createElement('input'), { type: 'checkbox', value });
  label.append(box, name);
  $('typesPanel').append(label);
  return box;
});

function showTypes() {
  const n = state.types.length;
  for (const box of typeBoxes) box.checked = state.types.includes(box.value);
  $('typesAll').checked = n === ALL.length;
  $('typesAll').indeterminate = n > 0 && n < ALL.length;
  $('typesSummary').textContent = n === ALL.length ? 'Alle'
    : n === 0 ? 'Bitte auswählen'
      : n === 1 ? TYPES[state.types[0]] : `${n} von ${ALL.length} ausgewählt`;
}
$('typesPanel').addEventListener('change', (e) => {
  state.types = e.target === $('typesAll')
    ? (e.target.checked ? ALL : [])
    : typeBoxes.filter((b) => b.checked).map((b) => b.value);
  save();
  showTypes();
});
$('types').addEventListener('toggle', () => {
  if ($('types').open) return;
  // Ohne Auswahl gibt es keine Aufgaben, also wieder alle
  if (!state.types.length) { state.types = ALL; save(); showTypes(); }
  // Eine angefangene Skizze bleibt, solange ihr Typ noch ausgewählt ist
  if (!state.types.includes(task.type) && $('result').hidden) newTask();
});
document.addEventListener('pointerdown', (e) => {
  if (!$('types').contains(e.target)) $('types').open = false;
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && $('types').open) { $('types').open = false; $('types').firstElementChild.focus(); }
});
showTypes();
$('level').append(...LEVELS.map((name, i) => new Option(name, i)));
$('level').value = state.level;
$('level').addEventListener('change', (e) => { state.level = e.target.value; save(); newTask(); });
$('zoomIn').addEventListener('click', () => board.zoomBy(2));
$('zoomOut').addEventListener('click', () => board.zoomBy(0.5));
$('zoomAll').addEventListener('click', () => board.showAll());
$('undo').addEventListener('click', () => board.undo());
$('clear').addEventListener('click', () => board.clear());
$('skip').addEventListener('click', newTask);
$('next').addEventListener('click', () => (updated ? location.reload() : newTask()));
$('check').addEventListener('click', check);
$('retry').addEventListener('click', () => { setMode(false); board.restart(); board.showAll(); });
showStats();
newTask();

$('version').textContent = `Version ${VERSION}`;
if ('serviceWorker' in navigator) {
  const hadWorker = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadWorker) return; // allererster Besuch, nichts zu aktualisieren
    // Nur neu laden, wenn keine Skizze verloren geht; sonst bei der nächsten Aufgabe
    if (!board.canUndo && $('result').hidden) location.reload();
    else updated = true;
  });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
    // Auch nachsehen, wenn die App aus dem Hintergrund zurückkommt
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch(() => {});
}
