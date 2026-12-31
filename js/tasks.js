// Aufgabengenerator: erzeugt Funktionen samt Term (MathML), Polen, Asymptoten
// und Definitionsbereich.
import { analyse } from './analysis.js';

export const TYPES = {
  linear: 'Lineare Funktionen',
  quadratic: 'Quadratische Funktionen',
  polynomial: 'Ganzrationale Funktionen',
  rational: 'Gebrochenrationale Funktionen',
  exponential: 'Exponentialfunktionen',
  logarithm: 'Logarithmusfunktionen',
  trig: 'Sinus und Kosinus',
  rootabs: 'Wurzel und Betrag',
};

/**
 * Leitidee: Der Graph lässt sich direkt aus dem Term zeichnen, ohne Kurvendiskussion.
 * Stufen: Jede Aufgabe ist a · g(b(x − d)) + c mit einer Grundfunktion g.
 * Die Stufe legt fest, welche Umformungen vorkommen.
 */
export const LEVELS = [
  '0 – Grundfunktion',
  '1 – verschoben',
  '2 – skaliert / gespiegelt',
  '3 – zwei Schritte',
  '4 – mehrere Schritte',
];

// --- MathML-Bausteine -------------------------------------------------------
const X = '<mi>x</mi>';
const E = '<mi>e</mi>';
const op = (s) => `<mo>${s}</mo>`;
const row = (...s) => `<mrow>${s.join('')}</mrow>`;
const paren = (s) => row(op('('), s, op(')'));
const pow = (b, e) => `<msup>${row(b)}${row(e)}</msup>`;
const over = (n, d) => `<mfrac>${row(n)}${row(d)}</mfrac>`;

/** Betrag einer Zahl; einfache Brüche als Bruch, dazu π und π/2. */
function num(v) {
  const a = Math.abs(v);
  if (a === Math.PI) return '<mi>π</mi>';
  if (a === Math.PI / 2) return over('<mi>π</mi>', '<mn>2</mn>');
  for (const d of [1, 2, 3, 4]) {
    const n = Math.round(a * d);
    if (Math.abs(a * d - n) < 1e-9) {
      return d === 1 ? `<mn>${n}</mn>` : over(`<mn>${n}</mn>`, `<mn>${d}</mn>`);
    }
  }
  return `<mn>${String(a).replace('.', ',')}</mn>`;
}
const neg = (v) => (v < 0 ? '<mo form="prefix">−</mo>' : '');
/** Führender Koeffizient; 1 wird weggelassen. */
const coef = (a) => neg(a) + (Math.abs(a) === 1 ? '' : num(a));
/** Weiterer Summand c·t; ohne t eine Konstante. */
function plus(c, t = '') {
  if (c === 0) return '';
  return op(c < 0 ? '−' : '+') + (t && Math.abs(c) === 1 ? '' : num(c)) + t;
}
const shifted = (d) => X + plus(-d);
/** Faktor (x − d), ohne Klammern bei d = 0. */
const factor = (d) => (d === 0 ? X : paren(shifted(d)));

/** Argument b(x − d). */
const argument = (b, d) => (b === 1 ? shifted(d) : coef(b) + factor(d));

// --- Grundfunktionen --------------------------------------------------------
// term(a, b, d) liefert den Term a · g(b(x − d)); „even“: Spiegeln an der y-Achse
// ändert nichts.
const power = (n) => ({
  g: (t) => t ** n,
  even: n % 2 === 0,
  term: (a, b, d) => coef(a) + pow(b === 1 ? factor(d) : paren(argument(b, d)), `<mn>${n}</mn>`),
});
const reciprocal = (n) => ({
  g: (t) => 1 / t ** n,
  even: n % 2 === 0,
  pole: true,
  asymptote: [-1, 1],
  term(a, b, d) {
    const den = n === 1 ? argument(b, d)
      : pow(b === 1 ? factor(d) : paren(argument(b, d)), `<mn>${n}</mn>`);
    return Number.isInteger(a) ? neg(a) + over(num(a), den)
      : coef(a) + op('⋅') + over('<mn>1</mn>', den);
  },
});
const exponential = (base, symbol) => ({
  g: (t) => base ** t,
  asymptote: [-1],
  term: (a, b, d) => coef(a) + (Math.abs(a) !== 1 && base !== Math.E ? op('⋅') : '') + pow(symbol, argument(b, d)),
});
const named = (g, name, more = {}) => ({
  g, ...more, term: (a, b, d) => coef(a) + `<mi>${name}</mi>` + paren(argument(b, d)),
});

const BASES = {
  quadratic: [power(2)],
  polynomial: [power(3), power(4)],
  rational: [reciprocal(1), reciprocal(2)],
  exponential: [exponential(2, '<mn>2</mn>'), exponential(Math.E, E)],
  logarithm: [named((t) => (t > 0 ? Math.log(t) : NaN), 'ln', { pole: true, halfLine: true })],
  trig: [
    named(Math.sin, 'sin', { trig: true }),
    named(Math.cos, 'cos', { trig: true, even: true }),
  ],
  rootabs: [
    {
      g: (t) => (t >= 0 ? Math.sqrt(t) : NaN),
      halfLine: true,
      term: (a, b, d) => `${coef(a)}<msqrt>${argument(b, d)}</msqrt>`,
    },
    { g: Math.abs, even: true, term: (a, b, d) => coef(a) + row(op('|'), argument(b, d), op('|')) },
  ],
};

function generators(rng) {
  const pick = (...a) => a[Math.floor(rng() * a.length)];
  const int = (lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
  const nonzero = (n) => pick(-1, 1) * int(1, n);
  const shuffle = (a) => {
    const rest = [...a];
    return a.map(() => rest.splice(Math.floor(rng() * rest.length), 1)[0]);
  };

  /** Welche Parameter weichen in dieser Stufe von der Grundfunktion ab? */
  function steps(level) {
    if (level === 0) return [];
    if (level === 1) return [pick('shiftX', 'shiftY')];
    if (level === 2) return [pick('outer', 'inner')];
    return shuffle(['shiftX', 'shiftY', 'outer', 'inner']).slice(0, level === 3 ? 2 : pick(3, 4));
  }

  function transformed(type, level) {
    const base = pick(...BASES[type]);
    const chosen = steps(level);
    let [a, b, c, d] = [1, 1, 0, 0];
    if (chosen.includes('shiftX')) d = base.trig ? pick(-1, 1) * pick(Math.PI / 2, Math.PI) : nonzero(3);
    if (chosen.includes('shiftY')) c = nonzero(base.trig ? 2 : 3);
    // Eine Spiegelung ist der Faktor −1. Erst kombinierte Stufen haben auch −2 oder −1/2.
    const negative = level > 2 ? [-1, -2, -1 / 2] : [-1];
    if (chosen.includes('outer')) a = pick(2, 3, 1 / 2, ...negative);
    // Bei geraden Funktionen ändert ein Minus innen nichts
    if (chosen.includes('inner')) b = pick(2, 1 / 2, ...(base.even ? [] : negative));
    // Außer bei Sinus und Kosinus: höchstens ein echter Streckfaktor, der andere spiegelt nur
    if (!base.trig && Math.abs(a) !== 1 && Math.abs(b) !== 1) {
      if (base.even || rng() < 0.5) a = -1; else b = -1;
    }
    return {
      params: { a, b, c, d },
      math: base.term(a, b, d) + plus(c),
      f: (x) => a * base.g(b * (x - d)) + c,
      poles: base.pole ? [d] : [],
      asymptotes: base.asymptote ? [{ y: c, sides: base.asymptote.map((s) => s * Math.sign(b)) }] : [],
      domain: !base.halfLine ? [-Infinity, Infinity] : b > 0 ? [d, Infinity] : [-Infinity, d],
      piAxis: Boolean(base.trig),
    };
  }

  /** Bei f(x) = x fallen Verschiebungen und Faktoren zusammen, daher eigene Stufen. */
  function linear(level) {
    const easy = () => pick(2, 3, 1 / 2);
    const hard = () => pick(1 / 3, 2 / 3, 3 / 4, 3 / 2, 4 / 3, 5 / 2);
    const [m, c] = [
      () => [1, 0],
      () => [1, nonzero(4)],
      () => [pick(-1, 2, 3, 1 / 2, 1 / 3, 3 / 2), 0],
      () => [pick(-1, 1) * easy(), nonzero(3)],
      () => [pick(-1, 1) * hard(), nonzero(3)],
    ][level]();
    return { params: { a: m, b: 1, c, d: 0 }, math: coef(m) + X + plus(c), f: (x) => m * x + c };
  }

  return (type, level) => (type === 'linear' ? linear(level) : transformed(type, level));
}

const NEEDS_EXTREMUM = ['quadratic', 'trig'];

/** Erzeugt eine Aufgabe, die im Bildausschnitt sinnvoll zeichenbar ist. */
export function createTask(type, level, { rng = Math.random, avoid = '' } = {}) {
  const make = generators(rng);
  for (let i = 0; i < 300; i++) {
    const task = {
      type, level, poles: [], asymptotes: [], domain: [-Infinity, Infinity], piAxis: false, ...make(type, level),
    };
    task.view = task.piAxis ? 2 * Math.PI : 6;
    // Stufe 0 hat oft nur eine Funktion, dann ist Wiederholung erlaubt
    if (task.math === avoid && i < 50) continue;
    Object.assign(task, analyse(task));
    const extremumOk = !NEEDS_EXTREMUM.includes(type) || task.extrema.length > 0;
    if (task.visibleLength >= 5 && extremumOk) return task;
  }
  throw new Error(`Keine Aufgabe für ${type}/${level} gefunden`);
}
