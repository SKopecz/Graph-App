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

// --- MathML-Bausteine -------------------------------------------------------
const X = '<mi>x</mi>';
const E = '<mi>e</mi>';
const op = (s) => `<mo>${s}</mo>`;
const row = (...s) => `<mrow>${s.join('')}</mrow>`;
const paren = (s) => row(op('('), s, op(')'));
const pow = (b, e) => `<msup>${row(b)}${row(e)}</msup>`;
const over = (n, d) => `<mfrac>${row(n)}${row(d)}</mfrac>`;

/** Betrag einer Zahl, einfache Brüche als Bruch. */
function num(v) {
  const a = Math.abs(v);
  for (const d of [1, 2, 3, 4]) {
    const n = Math.round(a * d);
    if (Math.abs(a * d - n) < 1e-9) {
      return d === 1 ? `<mn>${n}</mn>` : over(`<mn>${n}</mn>`, `<mn>${d}</mn>`);
    }
  }
  return `<mn>${String(a).replace('.', ',')}</mn>`;
}
const neg = (v) => (v < 0 ? op('−') : '');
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

// --- Generatoren je Typ, mit Schwierigkeitsgrad 1 bis 3 ---------------------
function makers(rng) {
  const pick = (...a) => a[Math.floor(rng() * a.length)];
  const int = (lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
  const nonzero = (n) => pick(-1, 1) * int(1, n);

  return {
    linear(level) {
      const m = level === 1 ? pick(-2, -1, 1, 2)
        : level === 2 ? pick(-1, 1) * pick(1 / 2, 3 / 2, 3)
          : pick(-1, 1) * pick(1 / 3, 2 / 3, 3 / 4, 4 / 3, 5 / 2);
      const b = level === 3 ? nonzero(3) + 0.5 : int(-3, 3);
      return { math: coef(m) + X + plus(b), f: (x) => m * x + b };
    },

    quadratic(level) {
      if (level === 3) {
        const a = pick(-1, -0.5, 0.5, 1);
        const r = int(-4, 2);
        const s = r + pick(2, 4);
        const b = -a * (r + s);
        const c = a * r * s;
        return {
          math: coef(a) + pow(X, '<mn>2</mn>') + plus(b, X) + plus(c),
          f: (x) => a * x * x + b * x + c,
        };
      }
      const a = level === 1 ? pick(-1, 1) : pick(-2, -1, -0.5, 0.5, 2);
      const both = level === 2 || rng() < 0.3;
      const inX = rng() < 0.5;
      const d = both || inX ? nonzero(3) : 0;
      const e = both || !inX ? nonzero(3) : 0;
      return {
        math: coef(a) + pow(factor(d), '<mn>2</mn>') + plus(e),
        f: (x) => a * (x - d) ** 2 + e,
      };
    },

    polynomial(level) {
      if (level === 1) {
        const n = pick(3, 3, 4);
        const a = pick(-1, -0.5, 0.5, 1);
        const c = int(-2, 2);
        return { math: coef(a) + pow(X, `<mn>${n}</mn>`) + plus(c), f: (x) => a * x ** n + c };
      }
      const a = pick(-1, 1) * pick(0.25, 0.5, 1);
      if (level === 2) {
        const r = int(-4, 0);
        const s = r + int(1, 3);
        const t = s + int(1, 3);
        return {
          math: coef(a) + factor(r) + factor(s) + factor(t),
          f: (x) => a * (x - r) * (x - s) * (x - t),
        };
      }
      if (rng() < 0.5) {
        const r = int(-3, 3);
        const s = r + pick(-3, -2, 2, 3);
        return {
          math: coef(a) + pow(factor(r), '<mn>2</mn>') + factor(s),
          f: (x) => a * (x - r) ** 2 * (x - s),
        };
      }
      // Nur Kombinationen, deren Extrema alle im Bild liegen
      const p = 1;
      const q = pick(2, 3);
      const k = pick(-1, 1) * (q === 3 ? 0.25 : pick(0.25, 0.5));
      const b = -k * (p * p + q * q);
      const c = k * p * p * q * q;
      return {
        math: coef(k) + pow(X, '<mn>4</mn>') + plus(b, pow(X, '<mn>2</mn>')) + plus(c),
        f: (x) => k * x ** 4 + b * x * x + c,
      };
    },

    rational(level) {
      const variant = level === 3 ? pick('square', 'moebius') : 'simple';
      if (variant === 'moebius') {
        const p = pick(-2, -1, 1, 2);
        const b = nonzero(2);
        const res = nonzero(3);
        const q = res - p * b;
        return {
          math: over(coef(p) + X + plus(q), shifted(b)),
          f: (x) => (p * x + q) / (x - b),
          poles: [b],
          asymptotes: [{ y: p, sides: [-1, 1] }],
        };
      }
      const a = level === 1 ? nonzero(3) : nonzero(4);
      const b = level === 1 ? 0 : nonzero(2);
      const c = level === 1 ? 0 : int(-2, 2);
      const n = variant === 'square' ? 2 : 1;
      const den = n === 2 ? pow(factor(b), '<mn>2</mn>') : shifted(b);
      return {
        math: neg(a) + over(num(a), den) + plus(c),
        f: (x) => a / (x - b) ** n + c,
        poles: [b],
        asymptotes: [{ y: c, sides: [-1, 1] }],
      };
    },

    exponential(level) {
      if (level === 3) {
        const a = pick(-1, 1) * int(2, 4);
        if (rng() < 0.5) {
          return {
            math: coef(a) + pow(E, op('−') + pow(X, '<mn>2</mn>')),
            f: (x) => a * Math.exp(-x * x),
            asymptotes: [{ y: 0, sides: [-1, 1] }],
          };
        }
        return {
          math: coef(a) + X + op('⋅') + pow(E, op('−') + X),
          f: (x) => a * x * Math.exp(-x),
          asymptotes: [{ y: 0, sides: [1] }],
        };
      }
      const k = pick(-1, 1);
      const side = [-k];
      if (level === 1) {
        const [base, sym] = pick([2, '<mn>2</mn>'], [3, '<mn>3</mn>'], [Math.E, E]);
        return {
          math: pow(sym, neg(k) + X),
          f: (x) => base ** (k * x),
          asymptotes: [{ y: 0, sides: side }],
        };
      }
      const a = pick(-1, 1);
      const d = nonzero(2);
      const c = nonzero(3);
      const exponent = k > 0 ? shifted(d) : op('−') + X + plus(d);
      return {
        math: neg(a) + pow(E, exponent) + plus(c),
        f: (x) => a * Math.exp(k * (x - d)) + c,
        asymptotes: [{ y: c, sides: side }],
      };
    },

    logarithm(level) {
      const a = level === 1 ? pick(-1, 1) : level === 2 ? 1 : pick(-2, -1, 2);
      const k = level === 3 ? pick(-1, 1) : 1;
      const d = level === 1 ? 0 : nonzero(3);
      const c = level === 1 ? 0 : int(-2, 2);
      const arg = k > 0 ? shifted(d) : (d > 0 ? num(d) : neg(d) + (d ? num(d) : '')) + op('−') + X;
      return {
        math: coef(a) + '<mi>ln</mi>' + paren(arg) + plus(c),
        f: (x) => (k * (x - d) > 0 ? a * Math.log(k * (x - d)) + c : NaN),
        poles: [d],
        domain: k > 0 ? [d, Infinity] : [-Infinity, d],
      };
    },

    trig(level) {
      const sine = rng() < 0.5;
      const g = sine ? Math.sin : Math.cos;
      const name = `<mi>${sine ? 'sin' : 'cos'}</mi>`;
      const a = level === 1 ? pick(-2, -1, 1, 2, 3) : pick(-3, -2, 2, 3);
      const b = level === 1 ? 1 : pick(0.5, 2);
      const c = level === 3 ? pick(-1, 1) * pick(Math.PI / 2, Math.PI) : 0;
      const d = level === 1 ? 0 : nonzero(2);
      const pi = Math.abs(c) === Math.PI ? '<mi>π</mi>' : over('<mi>π</mi>', '<mn>2</mn>');
      const inner = c === 0 ? X : X + op(c > 0 ? '−' : '+') + pi;
      const arg = b === 1 || c === 0 ? coef(b) + inner : coef(b) + paren(inner);
      return {
        math: coef(a) + name + paren(arg) + plus(d),
        f: (x) => a * g(b * (x - c)) + d,
        piAxis: true,
      };
    },

    rootabs(level) {
      const root = rng() < 0.5;
      const a = level === 1 ? pick(-1, 1) : level === 2 ? pick(-1, 1, 2) : pick(-2, -0.5, 0.5, 2);
      const k = root && level === 3 ? pick(-1, 1) : 1;
      const d = level === 1 ? 0 : nonzero(3);
      const c = level === 1 ? (root ? 0 : int(-2, 2)) : nonzero(3);
      if (root) {
        const arg = k > 0 ? shifted(d) : neg(d) + num(d) + op('−') + X;
        return {
          math: `${coef(a)}<msqrt>${arg}</msqrt>${plus(c)}`,
          f: (x) => (k * (x - d) >= 0 ? a * Math.sqrt(k * (x - d)) + c : NaN),
          domain: k > 0 ? [d, Infinity] : [-Infinity, d],
        };
      }
      return {
        math: coef(a) + row(op('|'), shifted(d), op('|')) + plus(c),
        f: (x) => a * Math.abs(x - d) + c,
      };
    },
  };
}

const NEEDS_EXTREMUM = {
  quadratic: () => true,
  trig: () => true,
  polynomial: (level) => level > 1,
};

/** Erzeugt eine Aufgabe, die im Bildausschnitt sinnvoll zeichenbar ist. */
export function createTask(type, level, { rng = Math.random, avoid = '' } = {}) {
  const make = makers(rng)[type];
  let task;
  for (let i = 0; i < 300; i++) {
    task = { type, level, poles: [], asymptotes: [], domain: [-Infinity, Infinity], piAxis: false, ...make(level) };
    task.view = task.piAxis ? 2 * Math.PI : 6;
    if (task.math === avoid) continue;
    Object.assign(task, analyse(task));
    const extremumOk = !NEEDS_EXTREMUM[type]?.(level) || task.extrema.length > 0;
    if (task.visibleLength >= 5 && extremumOk) return task;
  }
  throw new Error(`Keine Aufgabe für ${type}/${level} gefunden`);
}
