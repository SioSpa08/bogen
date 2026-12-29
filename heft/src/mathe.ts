import { EXPERIMENT_BY_ID } from '../../src/physics/curriculum/catalog';
import type { ExperimentSpec } from '../../src/physics/curriculum/catalogTypes';
import type { ParamDef } from '../../src/physics/simulations/types';
import { dot } from '../../src/vis2d/parts';
import { clamp, type Ink, num, type Pen, type Pt, RAD } from '../../src/vis2d/pen';
import type { Scene } from '../../src/vis2d/scenes';
import { liesGleichung } from './rechnen';

/**
 * Versuche für den Mathe-Teil: Funktionen, Räume und Zufall zum Anfassen, gezeichnet wie die Physik-Versuche. Sie stehen
 * still und ändern sich nur, wenn man etwas verstellt.
 */
export interface MatheVersuch {
  id: string;
  name: string;
  stufe: 'EF' | 'Q1' | 'Q2';
  params: ParamDef[];
  szene: Scene;
}
/** Regler: Kennung, Name, von, bis, Schritt, Start. */
const r = (key: string, label: string, min: number, max: number, step: number, defaultValue: number, unit = ''): ParamDef => ({ key, label, kind: 'range', min, max, step, defaultValue, unit });
/** Auswahl: der erste Eintrag gilt am Anfang. */
const wahl = (key: string, label: string, ...optionen: Array<[string, string]>): ParamDef => ({ key, label, kind: 'select', unit: '', defaultValue: optionen[0][0], options: optionen.map(([value, name]) => ({ value, label: name })) });

/* ---------- Achsenkreuz und Kurven ---------- */

export interface System {
  P: (x: number, y: number) => Pt;
  X: (px: number) => number;
  Y: (py: number) => number;
  x: readonly [number, number];
  y: readonly [number, number];
}
interface AchsenWunsch {
  px?: number;
  py?: number;
  w?: number;
  h?: number;
  xt?: string;
  yt?: string;
  sx?: number;
  sy?: number;
}
export function achsen(g: Pen, x: readonly [number, number], y: readonly [number, number], o: AchsenWunsch = {}): System {
  // Steht die y-Achse links, brauchen ihre Zahlen Platz
  const links = x[0] >= 0;
  const { px = links ? 12 : 6, py = 7, w = links ? 98 : 104, h = 84, xt = 'x', yt = 'y', sx = 1, sy = 1 } = o;
  const P = (a: number, b: number): Pt => [px + (w * (a - x[0])) / (x[1] - x[0]), py + (h * (b - y[0])) / (y[1] - y[0])];
  const [nx, ny] = P(clamp(0, ...x), clamp(0, ...y));
  for (let v = Math.ceil(x[0] / sx) * sx; v <= x[1] - 0.2 * sx; v += sx) {
    if (Math.abs(v) < 1e-9) continue;
    const q = P(v, 0)[0];
    g.line(q, ny - 0.9, q, ny + 0.9, 'soft', 0.36);
    g.text(q, ny - 3.6, z(g, v), { size: 3.3, c: 'soft' });
  }
  for (let v = Math.ceil(y[0] / sy) * sy; v <= y[1] - 0.2 * sy; v += sy) {
    if (Math.abs(v) < 1e-9) continue;
    const q = P(0, v)[1];
    g.line(nx - 0.9, q, nx + 0.9, q, 'soft', 0.36);
    g.text(nx - 2.2, q, z(g, v), { size: 3.3, c: 'soft', align: 'right' });
  }
  g.arrow(px, ny, w + 3, 0, 'ink', '', { w: 0.45 });
  g.arrow(nx, py, 0, h + 3, 'ink', '', { w: 0.45 });
  g.text(px + w + 3, ny - 4, xt, { size: 4, bold: true, align: 'right' });
  g.text(nx + 2.6, py + h + 1.6, yt, { size: 4, bold: true, align: 'left' });
  return { P, X: (a) => x[0] + ((a - px) / w) * (x[1] - x[0]), Y: (b) => y[0] + ((b - py) / h) * (y[1] - y[0]), x, y };
}
interface KurvenWunsch {
  w?: number;
  dash?: boolean;
  a?: number;
  von?: number;
  bis?: number;
}
/** Zeichnet nur, was im Bild liegt, und verbindet nichts über eine Polstelle hinweg. */
export function kurve(g: Pen, s: System, f: (x: number) => number, c: Ink = 'electric', o: KurvenWunsch = {}): void {
  const [von, bis] = [o.von ?? s.x[0], o.bis ?? s.x[1]];
  const rand = 0.01 * (s.y[1] - s.y[0]);
  let stueck: Pt[] = [];
  const male = (): void => {
    if (stueck.length > 1) g.path(stueck, { c, w: o.w ?? 0.9, dash: o.dash, a: o.a });
    stueck = [];
  };
  let vor = Number.NaN;
  for (let i = 0; i <= 220; i++) {
    const x = von + ((bis - von) * i) / 220;
    const y = f(x);
    if (!Number.isFinite(y) || y < s.y[0] - rand || y > s.y[1] + rand || Math.abs(y - vor) > 0.5 * (s.y[1] - s.y[0])) male();
    if (Number.isFinite(y) && y >= s.y[0] - rand && y <= s.y[1] + rand) stueck.push(s.P(x, y));
    vor = y;
  }
  male();
}
/** Fläche zwischen zwei Kurven. */
export function flaeche(g: Pen, s: System, f: (x: number) => number, unten: (x: number) => number, von: number, bis: number, c: Ink, a = 0.2): void {
  if (Math.abs(bis - von) < 1e-6) return;
  const xs = Array.from({ length: 61 }, (_, i) => von + ((bis - von) * i) / 60);
  const y = (v: number): number => clamp(v, ...s.y);
  g.path([...xs.map((x) => s.P(x, y(f(x)))), ...[...xs].reverse().map((x) => s.P(x, y(unten(x))))], { fill: c, a, close: true });
}
const gerade = (g: Pen, s: System, x0: number, y0: number, m: number, c: Ink, o: KurvenWunsch = {}): void => kurve(g, s, (x) => y0 + m * (x - x0), c, o);
/** Rechte Spalte: eine Zeile nach der anderen. */
const spalte = (g: Pen, x = 118, y = 86): ((t: string, o?: { c?: Ink; bold?: boolean; size?: number; luft?: number }) => void) => {
  let hier = y;
  return (t, o = {}) => {
    g.text(x, hier, t, { size: o.size ?? 4.2, c: o.c ?? 'ink', bold: o.bold, align: 'left' });
    hier -= o.luft ?? 8.5;
  };
};
/** Zahl für eine Formel: „+ 2“, „− 3“, und null fällt weg. */
const plus = (g: Pen, v: number, d = 2): string => (Math.abs(v) < 1e-9 ? '' : ` ${v < 0 ? '−' : '+'} ${z(g, Math.abs(v), d)}`);
/** „2“ statt „2,0“, aber „2,5“ bleibt. */
const z = (g: Pen, v: number, d = 2): string => {
  let n = 0;
  while (n < d && Math.abs(v - Number(v.toFixed(n))) > 0.5 * 10 ** -d) n++;
  return g.n(Math.abs(v) < 0.5 * 10 ** -d ? 0 : v, n);
};
const runde = (v: number, s = 0.5): number => Math.round(v / s) * s;

/* ---------- Raum ---------- */

export type V3 = readonly [number, number, number];
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + k * b[0], a[1] + k * b[1], a[2] + k * b[2]];
const mal = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const laenge = (a: V3): number => Math.sqrt(mal(a, a));
const BLICK = r('blick', 'Blickrichtung', -50, 80, 1, 28, '°');
/** Räumliches Achsenkreuz, das man drehen kann. So sieht man, ob sich zwei Geraden wirklich treffen. */
function raum(g: Pen, p: Parameters<Scene>[1], o: { ox?: number; oy?: number; s?: number; n?: number } = {}): (v: V3) => Pt {
  const { ox = 56, oy = 34, s = 9.4, n = 5 } = o;
  const [phi, th] = [num(p, 'blick', 28) * RAD, 21 * RAD];
  const P = (v: V3): Pt => [ox + s * (v[1] * Math.cos(phi) - v[0] * Math.sin(phi)), oy + s * (v[2] * Math.cos(th) - (v[0] * Math.cos(phi) + v[1] * Math.sin(phi)) * Math.sin(th))];
  for (let i = 0; i < 3; i++) {
    const e: V3 = [i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0];
    const [a, b] = [P([0, 0, 0]), P(add([0, 0, 0], e, n + 0.7))];
    g.arrow(a[0], a[1], b[0] - a[0], b[1] - a[1], 'ink', '', { w: 0.42 });
    const t = P(add([0, 0, 0], e, n + 1.35));
    g.text(t[0], t[1], `$x_${i + 1}$`, { size: 4, bold: true });
    for (let k = 1; k <= n; k++) {
      const q = P(add([0, 0, 0], e, k));
      g.circle(q[0], q[1], 0.5, { fill: 'soft' });
    }
  }
  return P;
}
/** Der Weg zu einem Punkt: erst in der Grundebene, dann nach oben. */
function weg(g: Pen, P: (v: V3) => Pt, a: V3): void {
  const z: V3[] = [[a[0], 0, 0], [a[0], a[1], 0], [0, a[1], 0]];
  g.path([P(z[0]), P(z[1]), P(z[2])], { c: 'faint', w: 0.32, dash: true });
  g.path([P(z[1]), P(a)], { c: 'faint', w: 0.32, dash: true });
}
function punkt(g: Pen, P: (v: V3) => Pt, a: V3, name: string, c: Ink = 'electric', dx = 3, dy = 3): void {
  dot(g, P(a), c);
  if (name) g.text(P(a)[0] + dx, P(a)[1] + dy, name, { size: 4, bold: true, c });
}
const pfeil = (g: Pen, P: (v: V3) => Pt, a: V3, b: V3, c: Ink, name = ''): void => {
  const [u, v] = [P(a), P(b)];
  g.arrow(u[0], u[1], v[0] - u[0], v[1] - u[1], c, name, { w: 0.85 });
};
const strecke = (g: Pen, P: (v: V3) => Pt, a: V3, b: V3, c: Ink, w = 0.8, dash = false): void => {
  const [u, v] = [P(a), P(b)];
  g.line(u[0], u[1], v[0], v[1], c, w, { dash });
};
const tripel = (g: Pen, v: V3, d = 1): string => `(${v.map((q) => g.n(q, Number.isInteger(+q.toFixed(4)) ? 0 : d)).join(' | ')})`;

/* ---------- EF: Funktionen ---------- */

const potenz: Scene = (g, p) => {
  const [n, a] = [num(p, 'n', 2), num(p, 'a', 1)];
  const s = achsen(g, [-4, 4], [-6, 6], { sy: 2 });
  const f = (x: number): number => a * x ** n;
  kurve(g, s, f);
  const bei = clamp(num(p, 'x', 1.5), ...s.x);
  const y = f(bei);
  if (Number.isFinite(y) && Math.abs(y) <= 6) {
    dot(g, s.P(bei, y), 'electric');
    // Der gespiegelte Punkt zeigt die Symmetrie
    if (Math.abs(f(-bei)) <= 6) dot(g, s.P(-bei, f(-bei)), 'ink', 1);
    g.handle(...s.P(bei, y), 3, 'x', (q) => ({ x: Math.round(s.X(q) * 10) / 10 }));
  }
  const t = spalte(g);
  t(`$f(x) = ${a === 1 ? '' : a === -1 ? '−' : `${z(g, a)} \\cdot `}x^{${n < 0 ? `−${-n}` : n}}$`, { c: 'electric', bold: true, size: 5, luft: 14 });
  if (n === 0) t('überall gleich');
  else {
    t(n % 2 === 0 ? 'symmetrisch zur' : 'symmetrisch zum', { luft: 5.5 });
    t(n % 2 === 0 ? 'y-Achse' : 'Ursprung', { luft: 12 });
  }
  if (n < 0) {
    t('bei x = 0', { luft: 5.5 });
    t('nicht definiert');
  }
  return { look: '' };
};

const nullstellen: Scene = (g, p) => {
  const [x1, x2, x3, a] = [num(p, 'x1', -3), num(p, 'x2', 0), num(p, 'x3', 2), num(p, 'a', 0.5)];
  const s = achsen(g, [-5, 5], [-8, 8], { sy: 2 });
  kurve(g, s, (x) => a * (x - x1) * (x - x2) * (x - x3));
  for (const [key, v] of [['x1', x1], ['x2', x2], ['x3', x3]] as const) {
    dot(g, s.P(v, 0), 'ink');
    g.handle(...s.P(v, 0), 3, 'x', (q) => ({ [key]: clamp(runde(s.X(q)), -4, 4) }));
  }
  const faktor = (v: number): string => (v === 0 ? 'x' : `(x ${v < 0 ? '+' : '−'} ${z(g, Math.abs(v))})`);
  const t = spalte(g);
  t('$f(x) =$', { c: 'electric', bold: true, size: 5 });
  t(`$${z(g, a)} \\cdot ${faktor(x1)}$`, { c: 'electric', luft: 7 });
  t(`$\\cdot ${faktor(x2)} \\cdot ${faktor(x3)}$`, { c: 'electric', luft: 14 });
  const anzahl = new Set([x1, x2, x3]).size;
  if (anzahl === 3) t('drei Nullstellen');
  else if (anzahl === 2) {
    t('doppelte Nullstelle:', { luft: 5.5 });
    t('nur berührt');
  } else {
    t('dreifache Nullstelle:', { luft: 5.5 });
    t('Sattelpunkt');
  }
  return { look: '' };
};

const verschieben: Scene = (g, p) => {
  const [a, b, c, d] = [num(p, 'a', 1), num(p, 'b', 1), num(p, 'c', 1), num(p, 'd', 1)];
  const sinus = p.art === 'sinus';
  const basis = sinus ? Math.sin : (x: number): number => x * x;
  const s = achsen(g, sinus ? [-1, 8] : [-5, 5], sinus ? [-5, 5] : [-5, 7], { sy: sinus ? 1 : 2 });
  kurve(g, s, basis, 'soft', { dash: true, w: 0.5 });
  const f = (x: number): number => a * basis(b * (x - c)) + d;
  kurve(g, s, f);
  dot(g, s.P(c, clamp(f(c), ...s.y)), 'ink');
  g.handle(...s.P(c, clamp(f(c), ...s.y)), 3, 'xy', (x, y) => ({ c: clamp(runde(s.X(x)), -4, 4), d: clamp(runde(s.Y(y)), -3, 3) }));
  const innen = `${b === 1 ? '' : `${z(g, b)} \\cdot `}(x${plus(g, -c)})`;
  const t = spalte(g);
  t('$f(x) =$', { c: 'electric', bold: true, size: 5 });
  t(sinus ? `$${a === 1 ? '' : a === -1 ? '−' : `${z(g, a)} \\cdot `}\\sin(${c === 0 ? innen.replace(/[()]/g, '') : innen})$` : `$${a === 1 ? '' : a === -1 ? '−' : `${z(g, a)} \\cdot `}(${innen.replace(/^\((.*)\)$/, '$1')})^2$`, { c: 'electric', luft: 7 });
  if (d) t(`$${plus(g, d).trim()}$`, { c: 'electric', luft: 7 });
  t('', { luft: 6 });
  t(c ? `${z(g, Math.abs(c))} nach ${c > 0 ? 'rechts' : 'links'}` : 'nicht zur Seite', { luft: 6.5 });
  t(d ? `${z(g, Math.abs(d))} nach ${d > 0 ? 'oben' : 'unten'}` : 'gleiche Höhe', { luft: 6.5 });
  if (sinus) t(`Periode ${g.n((2 * Math.PI) / b, 2)}`);
  else if (a < 0) t('nach unten geöffnet');
  return { look: '' };
};

/* ---------- EF: Ableitung ---------- */

const sekante: Scene = (g, p) => {
  const [x0, h] = [num(p, 'x0', 1), num(p, 'h', 2)];
  const s = achsen(g, [-3, 5], [-2, 8], { sy: 2 });
  const f = (x: number): number => 0.5 * x * x;
  const m = (f(x0 + h) - f(x0)) / h;
  const nah = h < 0.06;
  kurve(g, s, f);
  if (!nah) gerade(g, s, x0, f(x0), x0, 'soft', { dash: true, w: 0.45 });
  gerade(g, s, x0, f(x0), m, 'ink', { w: 0.8 });
  const [A, B] = [s.P(x0, f(x0)), s.P(x0 + h, f(x0 + h))];
  if (h > 0.4) {
    g.path([A, [B[0], A[1]], B], { c: 'soft', w: 0.4 });
    g.text((A[0] + B[0]) / 2, A[1] + 3.4, '$h$', { size: 4 });
    g.text(B[0] + 4.5, (A[1] + B[1]) / 2, '$\\Delta y$', { size: 4, align: 'left' });
  }
  if (!nah) dot(g, B, 'ink');
  dot(g, A, 'electric');
  g.handle(...B, 3, 'x', (q) => ({ h: clamp(Math.round((s.X(q) - x0) * 100) / 100, 0.01, 3) }));
  const t = spalte(g);
  t(`$f(x) = ${g.n(0.5)} \\cdot x^2$`, { c: 'electric', luft: 13 });
  t(nah ? 'Tangente' : 'Sekante', { bold: true, c: 'ink', luft: 8 });
  t(`Steigung ${g.n(m, 2)}`, { c: 'ink', luft: 14 });
  if (!nah) {
    t('Tangente:', { c: 'soft', luft: 6.5 });
    t(`Steigung ${g.n(x0, 2)}`, { c: 'soft' });
  }
  return { look: '' };
};

const ableiten: Scene = (g, p) => {
  const x0 = clamp(num(p, 'x', -2.4), -4, 4);
  const f = (x: number): number => x ** 3 / 8 - x;
  const fs = (x: number): number => (3 * x * x) / 8 - 1;
  const oben = achsen(g, [-4, 4], [-4.4, 4.4], { py: 53, h: 40, sy: 2, yt: '$f(x)$' });
  const unten = achsen(g, [-4, 4], [-2, 5.4], { py: 5, h: 38, sy: 2, yt: "$f'(x)$" });
  kurve(g, oben, f);
  gerade(g, oben, x0, f(x0), fs(x0), 'ink', { von: Math.max(-4, x0 - 1.4), bis: Math.min(4, x0 + 1.4), w: 0.8 });
  // Die Ableitung entsteht Punkt für Punkt aus den Steigungen
  kurve(g, unten, fs, 'ink', { bis: x0 });
  const [A, B] = [oben.P(x0, f(x0)), unten.P(x0, fs(x0))];
  g.line(A[0], A[1], B[0], B[1], 'faint', 0.35, { dash: true });
  dot(g, A, 'electric');
  dot(g, B, 'ink');
  g.handle(...A, 3, 'x', (q) => ({ x: Math.round(oben.X(q) * 20) / 20 }));
  const t = spalte(g);
  t(`bei x = ${z(g, x0)}`, { luft: 8 });
  t(`Steigung ${g.n(fs(x0), 2)}`, { c: 'ink', bold: true, luft: 14 });
  const m = fs(x0);
  t(Math.abs(m) < 0.06 ? 'waagerecht:' : m > 0 ? 'f steigt:' : 'f fällt:', { luft: 6.5 });
  t(Math.abs(m) < 0.06 ? "$f'$ ist null" : m > 0 ? "$f'$ ist positiv" : "$f'$ ist negativ");
  return { look: '' };
};

const extrema: Scene = (g, p) => {
  const [a, x0] = [num(p, 'a', 3), clamp(num(p, 'x', 0.5), -3, 3)];
  const s = achsen(g, [-3, 3], [-6, 6], { sy: 2, py: 14, h: 78 });
  const f = (x: number): number => x ** 3 - a * x;
  const fs = (x: number): number => 3 * x * x - a;
  const e = a > 0 ? Math.sqrt(a / 3) : 0;
  const stuecke = a > 0 ? [[-3, -e, 1], [-e, e, -1], [e, 3, 1]] : [[-3, 3, 1]];
  for (const [von, bis, v] of stuecke) {
    kurve(g, s, f, v > 0 ? 'electric' : 'ink', { von, bis });
    const mitte = s.P((von + bis) / 2, 0)[0];
    g.text(mitte, 6, v > 0 ? "$f' > 0$" : "$f' < 0$", { size: 4, c: v > 0 ? 'electric' : 'ink' });
  }
  if (a > 0) {
    dot(g, s.P(-e, f(-e)), 'ink');
    dot(g, s.P(e, f(e)), 'ink');
    g.text(s.P(-e, f(-e))[0], s.P(0, f(-e))[1] + 4.6, 'Hochpunkt', { size: 3.8, bold: true });
    g.text(s.P(e, f(e))[0], s.P(0, f(e))[1] - 4.8, 'Tiefpunkt', { size: 3.8, bold: true });
  } else if (a === 0) dot(g, s.P(0, 0), 'ink');
  if (Math.abs(f(x0)) < 6) {
    gerade(g, s, x0, f(x0), fs(x0), 'soft', { von: Math.max(-3, x0 - 0.8), bis: Math.min(3, x0 + 0.8), w: 0.7 });
    dot(g, s.P(x0, f(x0)), 'electric');
    g.handle(...s.P(x0, f(x0)), 3, 'x', (q) => ({ x: Math.round(s.X(q) * 10) / 10 }));
  }
  const t = spalte(g);
  t(`$f(x) = x^3${plus(g, -a)}${a ? 'x' : ''}$`, { c: 'electric', luft: 14 });
  t(`$f'(${z(g, x0)}) = ${z(g, fs(x0))}$`, { luft: 12 });
  t(a > 0 ? 'zwei Extrempunkte' : a === 0 ? 'nur ein Sattelpunkt' : 'keine Extrempunkte');
  return { look: '' };
};

const wendepunkt: Scene = (g, p) => {
  const x0 = clamp(num(p, 'x', -0.5), -2, 4);
  const s = achsen(g, [-2, 4], [-4, 4], { sy: 1 });
  const f = (x: number): number => 0.5 * x ** 3 - 1.5 * x * x + 1;
  const [m, k] = [1.5 * x0 * x0 - 3 * x0, 3 * x0 - 3];
  kurve(g, s, f, 'ink', { bis: 1 });
  kurve(g, s, f, 'electric', { von: 1 });
  gerade(g, s, x0, f(x0), m, 'soft', { von: Math.max(-2, x0 - 1.1), bis: Math.min(4, x0 + 1.1), w: 0.7 });
  dot(g, s.P(1, f(1)), 'ink');
  g.text(s.P(1, 0)[0] + 3, s.P(1, f(1))[1] + 5, 'Wendepunkt', { size: 3.8, bold: true, align: 'left' });
  if (Math.abs(f(x0)) <= 4) {
    dot(g, s.P(x0, f(x0)), k < 0 ? 'ink' : 'electric');
    g.handle(...s.P(x0, f(x0)), 3, 'x', (q) => ({ x: Math.round(s.X(q) * 10) / 10 }));
  }
  const t = spalte(g);
  t(`$f(x) = ${g.n(0.5)}x^3 − ${g.n(1.5)}x^2 + 1$`, { c: 'electric', size: 3.8, luft: 13 });
  t(Math.abs(k) < 0.05 ? 'Wendepunkt' : k < 0 ? 'Rechtskurve' : 'Linkskurve', { bold: true, size: 5, c: k < 0 ? 'ink' : 'electric', luft: 9 });
  t(`$f''(${z(g, x0)}) = ${z(g, k)}$`, { luft: 14 });
  t('Die Kurve liegt', { c: 'soft', luft: 6 });
  t(Math.abs(k) < 0.05 ? 'auf beiden Seiten' : k < 0 ? 'unter der Tangente' : 'über der Tangente', { c: 'soft' });
  return { look: '' };
};

/* ---------- EF: Vektoren ---------- */

const vektor: Scene = (g, p) => {
  const P = raum(g, p);
  const A: V3 = [4, 1, 1];
  const B: V3 = [num(p, 'b1', 1), num(p, 'b2', 5), num(p, 'b3', 3)];
  const v = add(B, A, -1);
  weg(g, P, A);
  weg(g, P, B);
  pfeil(g, P, A, B, 'ink');
  punkt(g, P, A, 'A', 'electric', -4, 1);
  punkt(g, P, B, 'B');
  const t = spalte(g, 116);
  t(`A${tripel(g, A)}`, { c: 'electric', luft: 7 });
  t(`B${tripel(g, B)}`, { c: 'electric', luft: 14 });
  t('$\\vec{AB} = \\vec{b} - \\vec{a}$', { c: 'ink', bold: true, luft: 9 });
  t(`= ${tripel(g, v)}`, { c: 'ink', luft: 14 });
  t(`Länge ${g.n(laenge(v), 2)}`);
  return { look: '' };
};

const geradeImRaum: Scene = (g, p) => {
  const P = raum(g, p);
  const [A, u]: [V3, V3] = [[4, 0, 1], [-1, 2, 1]];
  const k = num(p, 'r', 1.5);
  const X = add(A, u, k);
  strecke(g, P, add(A, u, -0.9), add(A, u, 3), 'soft', 0.6);
  weg(g, P, X);
  pfeil(g, P, A, add(A, u), 'ink', '');
  g.text(P(add(A, u, 0.5))[0] - 2, P(add(A, u, 0.5))[1] + 5, '$\\vec{u}$', { size: 4.4, c: 'ink', bold: true });
  punkt(g, P, A, 'A', 'ink', -4, 1);
  punkt(g, P, X, 'X');
  const t = spalte(g, 116);
  t('$\\vec{x} = \\vec{a} + r \\cdot \\vec{u}$', { bold: true, luft: 13 });
  t(`A${tripel(g, A)}`, { luft: 7 });
  t(`$\\vec{u}$ = ${tripel(g, u)}`, { c: 'ink', luft: 13 });
  t(`r = ${z(g, k)}`, { luft: 7 });
  t(`X${tripel(g, X)}`, { c: 'electric', bold: true });
  return { look: '' };
};

const LAGEN: Record<string, { b: V3; v: V3; text: [string, string] }> = {
  schneiden: { b: [3, 5, 1], v: [-1, -1, 1], text: ['schneiden sich', 'in (1 | 3 | 3)'] },
  // Von vorn sieht es aus, als träfen sie sich. Erst beim Drehen sieht man die Lücke
  windschief: { b: [1, 4, 0], v: [-1, -1, 1], text: ['windschief:', 'kein Treffpunkt'] },
  parallel: { b: [4, 2, 0], v: [-2, 2, 2], text: ['parallel:', 'gleiche Richtung'] },
  identisch: { b: [2, 2, 2], v: [-2, 2, 2], text: ['identisch:', 'dieselbe Gerade'] },
};
const lage: Scene = (g, p) => {
  const P = raum(g, p);
  const [a, u]: [V3, V3] = [[3, 1, 1], [-1, 1, 1]];
  const q = LAGEN[String(p.lage)] ?? LAGEN.schneiden;
  const { b, v } = q;
  const gleich = q === LAGEN.identisch;
  const lang = Math.sqrt(3 / mal(v, v));
  strecke(g, P, add(a, u, -0.8), add(a, u, 3.6), 'electric', 0.95);
  strecke(g, P, add(b, v, -1.2 * lang), add(b, v, 3.4 * lang), 'ink', 0.95, gleich);
  const [e, f] = [P(add(a, u, 3.6)), P(add(b, v, 3.4 * lang))];
  g.text(e[0] - 2, e[1] + 5, gleich ? 'g = h' : 'g', { size: 4.6, bold: true, c: 'electric' });
  if (!gleich) g.text(f[0] + 3, f[1] - 2, 'h', { size: 4.6, bold: true });
  if (q === LAGEN.schneiden) punkt(g, P, [1, 3, 3], 'S', 'ink', 4, 0);
  const t = spalte(g, 116);
  t(q.text[0], { bold: true, size: 4.8, luft: 7 });
  t(q.text[1], { luft: 16 });
  t('Dreh den Blick:', { c: 'soft', luft: 6 });
  t('Nur im Bild kreuzen', { c: 'soft', luft: 6 });
  t('heißt noch nichts.', { c: 'soft' });
  return { look: '' };
};

/* ---------- Q1: Funktionen anwenden ---------- */

const zaun: Scene = (g, p) => {
  const x = clamp(num(p, 'x', 2.5), 0.5, 9.5);
  const [b, A] = [20 - 2 * x, x * (20 - 2 * x)];
  // Links die Wiese an der Wand, rechts die Fläche als Funktion
  const k = 2.6;
  const [mx, oben] = [33, 78];
  g.rect(mx, oben + 3, 62, 6, { fill: 'hair', c: 'soft', w: 0.4 });
  const [l, u] = [mx - (b * k) / 2, oben - x * k];
  g.path([[l, oben], [l, u], [l + b * k, u], [l + b * k, oben]], { fill: 'electric', a: 0.14 });
  g.path([[l, oben], [l, u], [l + b * k, u], [l + b * k, oben]], { c: 'electric', w: 1 });
  g.text(l - 3, oben - (x * k) / 2, 'x', { size: 4.2, bold: true, c: 'electric' });
  g.text(mx, u - 4.6, '20 − 2x', { size: 4.2, bold: true, c: 'electric' });
  g.handle(mx, u, 3, 'y', (_, y) => ({ x: clamp(runde((oben - y) / k, 0.1), 0.5, 9.5) }));
  g.text(mx, 38, `x = ${z(g, x)} m`, { size: 4.2 });
  g.text(mx, 31, `A = ${z(g, A)} m²`, { size: 4.6, bold: true, c: 'electric' });
  g.text(mx, 20, '20 m Zaun, eine Seite', { size: 3.6, c: 'soft' });
  g.text(mx, 14.5, 'ist die Wand', { size: 3.6, c: 'soft' });
  const s = achsen(g, [0, 10], [0, 55], { px: 82, py: 14, w: 68, h: 74, sx: 2, sy: 10, xt: 'x', yt: 'A(x)' });
  kurve(g, s, (q) => q * (20 - 2 * q));
  const T = s.P(x, A);
  g.line(T[0], s.P(0, 0)[1], T[0], T[1], 'faint', 0.35, { dash: true });
  gerade(g, s, x, A, 20 - 4 * x, 'ink', { von: Math.max(0, x - 1.3), bis: Math.min(10, x + 1.3), w: 0.7 });
  dot(g, T, 'electric');
  g.handle(...T, 3, 'x', (q) => ({ x: clamp(runde(s.X(q), 0.1), 0.5, 9.5) }));
  return { look: '' };
};

/** Ganzrationale Funktion dritten Grades mit Extrempunkten bei H und T. */
export function kubisch(xh: number, yh: number, xt: number, yt: number): [number, number, number, number] {
  const [d, h] = [xt - xh, yt - yh];
  const a = (-2 * h) / d ** 3;
  const b = (3 * h) / d ** 2 - 3 * a * xh;
  const c = -3 * a * xh * xh - 2 * b * xh;
  return [a, b, c, yh - a * xh ** 3 - b * xh ** 2 - c * xh];
}
const steckbrief: Scene = (g, p) => {
  const [xh, yh, xt, yt] = [num(p, 'xh', -1), num(p, 'yh', 3), num(p, 'xt', 2), num(p, 'yt', -2)];
  const s = achsen(g, [-4, 5], [-5, 5]);
  const [a, b, c, d] = kubisch(xh, yh, xt, yt);
  kurve(g, s, (x) => ((a * x + b) * x + c) * x + d);
  for (const [x, y, name, kx, ky] of [[xh, yh, 'H', 'xh', 'yh'], [xt, yt, 'T', 'xt', 'yt']] as const) {
    const q = s.P(x, y);
    g.line(q[0] - 7, q[1], q[0] + 7, q[1], 'ink', 0.6);
    dot(g, q, 'ink');
    g.text(q[0] + 3.4, q[1] + (name === 'H' ? 4.4 : -4.6), name, { size: 4.4, bold: true });
    g.handle(...q, 3, 'xy', (u, v) => ({ [kx]: name === 'H' ? clamp(runde(s.X(u)), -3, 0) : clamp(runde(s.X(u)), 1, 4), [ky]: name === 'H' ? clamp(runde(s.Y(v)), 1, 4) : clamp(runde(s.Y(v)), -4, 0) }));
  }
  const t = spalte(g);
  t(`f(${z(g, xh)}) = ${z(g, yh)}`, { luft: 7 });
  t(`$f'(${z(g, xh)}) = 0$`, { luft: 7 });
  t(`f(${z(g, xt)}) = ${z(g, yt)}`, { luft: 7 });
  t(`$f'(${z(g, xt)}) = 0$`, { luft: 14 });
  for (const [n, v] of [['a', a], ['b', b], ['c', c], ['d', d]] as const) t(`${n} ${Math.abs(v - Number(v.toFixed(2))) < 1e-9 ? '=' : '≈'} ${z(g, v)}`, { c: 'electric', bold: true, luft: 7 });
  return { look: '' };
};

const schar: Scene = (g, p) => {
  const k = num(p, 'k', 2);
  const s = achsen(g, [-4, 4], [-5, 6]);
  for (const q of [-4, -3, -2, -1, 0, 1, 2, 3, 4]) kurve(g, s, (x) => x * x - q * x, 'faint', { w: 0.4 });
  kurve(g, s, (x) => -x * x, 'ink', { dash: true, w: 0.6 });
  kurve(g, s, (x) => x * x - k * x);
  const T = s.P(k / 2, (-k * k) / 4);
  dot(g, T, 'electric');
  g.handle(...T, 3, 'x', (q) => ({ k: clamp(runde(2 * s.X(q), 0.1), -4, 4) }));
  const t = spalte(g);
  t('$f_k(x) = x^2 − k \\cdot x$', { c: 'electric', luft: 11 });
  t(`k = ${z(g, k)}`, { bold: true, c: 'electric', luft: 14 });
  t('Tiefpunkt:', { luft: 6.5 });
  t(`(${z(g, k / 2)} | ${z(g, (-k * k) / 4)})`, { luft: 14 });
  t('Alle Tiefpunkte', { c: 'soft', luft: 6 });
  t('liegen auf y = −x²', { c: 'soft' });
  return { look: '' };
};

/* ---------- Q1: e-Funktion ---------- */

const efunktion: Scene = (g, p) => {
  const a = num(p, 'a', 2);
  const s = achsen(g, [-3, 3], [-1, 8]);
  const m = Math.log(a);
  kurve(g, s, (x) => a ** x);
  kurve(g, s, (x) => m * a ** x, 'ink', { dash: true, w: 0.6 });
  gerade(g, s, 0, 1, m, 'ink', { von: -1.4, bis: 1.6, w: 0.75 });
  dot(g, s.P(0, 1), 'electric');
  const t = spalte(g);
  t(`$f(x) = ${z(g, a)}^x$`, { c: 'electric', bold: true, size: 5, luft: 13 });
  t('Steigung bei x = 0:', { luft: 7 });
  t(z(g, m), { bold: true, size: 5, luft: 14 });
  const e = Math.abs(a - Math.E) < 0.011;
  t(e ? 'Genau 1. Das ist e:' : 'gestrichelt:', { luft: 6 });
  t(e ? 'Kurve = Ableitung' : 'die Ableitung', { c: e ? 'electric' : 'ink' });
  return { look: '' };
};

const kette: Scene = (g, p) => {
  const [k, x0] = [num(p, 'k', 1.5), num(p, 'x', 0.5)];
  const sinus = p.art === 'sinus';
  const s = achsen(g, sinus ? [-1, 7] : [-3, 3], sinus ? [-3.4, 3.4] : [-4, 8], { sy: sinus ? 1 : 2 });
  const f = (x: number): number => (sinus ? Math.sin(k * x) : Math.exp(k * x));
  const fs = (x: number): number => (sinus ? k * Math.cos(k * x) : k * Math.exp(k * x));
  kurve(g, s, fs, 'ink', { dash: true, w: 0.6 });
  kurve(g, s, f);
  const [y, m] = [f(x0), fs(x0)];
  if (y <= s.y[1]) {
    gerade(g, s, x0, y, m, 'ink', { von: x0 - 0.7, bis: x0 + 0.7, w: 0.75 });
    dot(g, s.P(x0, y), 'electric');
    g.handle(...s.P(x0, y), 3, 'x', (q) => ({ x: clamp(runde(s.X(q), 0.1), -1, 3) }));
  }
  const t = spalte(g);
  const kt = z(g, k);
  t(sinus ? `$f(x) = \\sin(${kt} \\cdot x)$` : `$f(x) = e^{${kt} \\cdot x}$`, { c: 'electric', luft: 9 });
  t(sinus ? `$f'(x) = ${kt} \\cdot \\cos(${kt} \\cdot x)$` : `$f'(x) = ${kt} \\cdot e^{${kt} \\cdot x}$`, { size: 3.8, luft: 14 });
  t(`bei x = ${z(g, x0)}:`, { luft: 7 });
  t(`Wert ${z(g, y)}`, { c: 'electric', luft: 7 });
  t(`Steigung ${z(g, m)}`, { bold: true, luft: 7 });
  return { look: '' };
};

const wachstum: Scene = (g, p) => {
  const [k, S] = [num(p, 'k', 0.3), num(p, 'S', 80)];
  const begrenzt = p.art === 'begrenzt';
  const s = achsen(g, [0, 10], [0, 100], { sx: 2, sy: 20, xt: 't', yt: 'f(t)' });
  const f = (t: number): number => (begrenzt ? S - (S - 10) * Math.exp(-k * t) : 10 * Math.exp(k * t));
  if (begrenzt) {
    g.line(...s.P(0, S), ...s.P(10, S), 'ink', 0.6, { dash: true });
    g.text(s.P(9, 0)[0], s.P(0, S)[1] + 4, 'Schranke S', { size: 3.8 });
  }
  kurve(g, s, f);
  dot(g, s.P(0, 10), 'electric');
  const T = Math.log(2) / k;
  const t = spalte(g);
  if (begrenzt) {
    t('begrenzt', { bold: true, size: 4.8, luft: 10 });
    t(`$f(t) = ${z(g, S)} − ${z(g, S - 10)} \\cdot e^{−${z(g, k)} t}$`, { c: 'electric', size: 3.5, luft: 13 });
    t('Der Abstand zu S', { luft: 6.5 });
    t('halbiert sich alle', { luft: 6.5 });
    if (T <= 10) {
      const q = s.P(T, f(T));
      g.line(q[0], s.P(0, 0)[1], q[0], q[1], 'faint', 0.35, { dash: true });
      dot(g, q, 'ink', 1);
    }
  } else {
    t('unbegrenzt', { bold: true, size: 4.8, luft: 10 });
    t(`$f(t) = 10 \\cdot e^{${z(g, k)} t}$`, { c: 'electric', luft: 13 });
    t('Verdoppelt sich', { luft: 6.5 });
    t('immer nach', { luft: 6.5 });
    for (let n = 1; 10 * 2 ** n <= 100; n++) {
      if (n * T > 10) break;
      const q = s.P(n * T, 10 * 2 ** n);
      g.line(q[0], s.P(0, 0)[1], q[0], q[1], 'faint', 0.35, { dash: true });
      dot(g, q, 'ink', 1);
    }
  }
  t(z(g, T), { bold: true, size: 5, c: 'electric' });
  return { look: '' };
};

const umkehr: Scene = (g, p) => {
  const x = num(p, 'x', 1);
  const s = achsen(g, [-3, 6], [-3, 5], { sx: 1, w: 94.5 });
  gerade(g, s, 0, 0, 1, 'faint', { dash: true, w: 0.45 });
  kurve(g, s, Math.exp);
  kurve(g, s, (q) => (q > 0 ? Math.log(q) : Number.NaN), 'ink');
  const y = Math.exp(x);
  const [A, B] = [s.P(x, y), s.P(y, x)];
  g.line(A[0], A[1], B[0], B[1], 'faint', 0.4, { dash: true });
  dot(g, A, 'electric');
  dot(g, B, 'ink');
  g.handle(...A, 3, 'x', (q) => ({ x: clamp(runde(s.X(q), 0.1), -2, 1.6) }));
  g.text(s.P(-1.9, 0)[0], s.P(0, 0.75)[1], '$e^x$', { size: 4.6, bold: true, c: 'electric' });
  g.text(s.P(5.3, 0)[0], s.P(0, 1.1)[1], 'ln(x)', { size: 4.6, bold: true });
  const t = spalte(g);
  t(`$e^{${z(g, x)}} = ${z(g, y)}$`, { c: 'electric', bold: true, luft: 9 });
  t(`ln(${z(g, y)}) = ${z(g, x)}`, { bold: true, luft: 15 });
  t('Steigungen:', { luft: 7 });
  t(`${z(g, y)} und ${z(g, 1 / y)}`, { luft: 7 });
  t('Kehrwerte', { c: 'soft' });
  return { look: '' };
};

/* ---------- Q1: Integral ---------- */

const summe: Scene = (g, p) => {
  const n = num(p, 'n', 6);
  const ober = p.art === 'ober';
  const s = achsen(g, [0, 5], [0, 7]);
  const f = (x: number): number => 0.25 * x * x + 0.5;
  const b = 4 / n;
  let A = 0;
  for (let i = 0; i < n; i++) {
    const h = f((i + (ober ? 1 : 0)) * b);
    A += h * b;
    const [u, v] = [s.P(i * b, 0), s.P((i + 1) * b, h)];
    g.path([[u[0], u[1]], [u[0], v[1]], [v[0], v[1]], [v[0], u[1]]], { fill: 'electric', a: 0.16, close: true });
    g.path([[u[0], u[1]], [u[0], v[1]], [v[0], v[1]], [v[0], u[1]]], { c: 'electric', w: n > 24 ? 0.25 : 0.45 });
  }
  kurve(g, s, f, 'ink');
  const t = spalte(g);
  t(`${n} Rechtecke`, { bold: true, luft: 9 });
  t(`Breite ${z(g, b)}`, { luft: 14 });
  t(ober ? 'Obersumme' : 'Untersumme', { c: 'electric', luft: 7 });
  t(g.n(A, 2), { c: 'electric', bold: true, size: 5, luft: 14 });
  t('Integral', { luft: 7 });
  t(g.n(64 / 12 + 2, 2), { bold: true, size: 5 });
  return { look: '' };
};

const hauptsatz: Scene = (g, p) => {
  const x = clamp(num(p, 'x', 1.5), 0, 5);
  const f = (q: number): number => 2 - q;
  const F = (q: number): number => 2 * q - (q * q) / 2;
  const oben = achsen(g, [0, 5], [-3.2, 3], { py: 54, h: 39, sy: 2, yt: 'f(x)' });
  const unten = achsen(g, [0, 5], [-3, 3], { py: 4, h: 40, sy: 2, yt: 'F(x)' });
  flaeche(g, oben, f, () => 0, 0, Math.min(x, 2), 'electric', 0.24);
  if (x > 2) flaeche(g, oben, f, () => 0, 2, x, 'ink', 0.16);
  kurve(g, oben, f);
  kurve(g, unten, F, 'ink', { bis: x });
  const [A, B] = [oben.P(x, f(x)), unten.P(x, F(x))];
  g.line(A[0], A[1], B[0], B[1], 'faint', 0.35, { dash: true });
  dot(g, A, 'electric');
  dot(g, B, 'ink');
  g.handle(...A, 3, 'x', (q) => ({ x: clamp(runde(oben.X(q), 0.05), 0, 5) }));
  const t = spalte(g);
  t('f(x) = 2 − x', { c: 'electric', luft: 8 });
  t(`$F(x) = 2x − ${g.n(0.5)}x^2$`, { luft: 14 });
  t(`von 0 bis ${z(g, x)}:`, { luft: 7 });
  t(z(g, F(x)), { bold: true, size: 5, luft: 14 });
  t(x > 2 ? 'Unter der Achse' : 'f ist positiv:', { c: 'soft', luft: 6 });
  t(x > 2 ? 'zählt es negativ.' : 'F wächst', { c: 'soft' });
  return { look: '' };
};

const zwischen: Scene = (g, p) => {
  const [m, c] = [num(p, 'm', 1), num(p, 'c', 2)];
  const s = achsen(g, [-4, 4], [-3, 6]);
  const f = (x: number): number => 4 - x * x;
  const h = (x: number): number => m * x + c;
  const w = Math.sqrt(m * m + 4 * (4 - c));
  const [x1, x2] = [(-m - w) / 2, (-m + w) / 2];
  flaeche(g, s, f, h, x1, x2, 'electric', 0.2);
  kurve(g, s, f);
  kurve(g, s, h, 'ink');
  dot(g, s.P(x1, h(x1)), 'ink');
  dot(g, s.P(x2, h(x2)), 'ink');
  g.handle(...s.P(0, c), 3, 'y', (_, y) => ({ c: clamp(runde(s.Y(y)), -2, 3) }));
  const t = spalte(g);
  t('$f(x) = 4 − x^2$', { c: 'electric', luft: 7.5 });
  t(`$g(x) = ${m === 0 ? z(g, c) : `${m === 1 ? '' : m === -1 ? '−' : z(g, m)}x${plus(g, c)}`}$`, { luft: 14 });
  t('Schnittstellen', { luft: 7 });
  t(`${z(g, x1)} und ${z(g, x2)}`, { luft: 14 });
  t('Fläche', { c: 'electric', luft: 7 });
  t(z(g, w ** 3 / 6), { bold: true, size: 5, c: 'electric' });
  return { look: '' };
};

const rotation: Scene = (g, p) => {
  const [b, dicke] = [num(p, 'b', 4), 0.24];
  const s = achsen(g, [0, 6], [-3, 3]);
  const f = Math.sqrt;
  const [ax, ay] = s.P(b, 0);
  const [, r1] = s.P(0, f(b));
  const [R, q] = [r1 - ay, dicke];
  flaeche(g, s, f, (x) => -f(x), 0, b, 'electric', 0.12);
  kurve(g, s, f, 'electric', { bis: b });
  kurve(g, s, (x) => -f(x), 'electric', { bis: b, w: 0.6 });
  for (const x of [0.25, 0.5, 0.75].map((v) => v * b)) {
    const [u, h] = [s.P(x, 0)[0], s.P(0, f(x))[1] - ay];
    g.ellipse(u, ay, h * q, h, { c: 'electric', w: 0.35, a: 0.7 });
  }
  g.ellipse(ax, ay, R * q, R, { fill: 'electric', a: 0.18 });
  g.ellipse(ax, ay, R * q, R, { c: 'electric', w: 0.8 });
  g.line(ax, ay, ax, r1, 'ink', 0.6);
  g.text(ax + 2.6, (ay + r1) / 2, 'f(x)', { size: 3.8, align: 'left' });
  g.handle(ax, ay, 3, 'x', (v) => ({ b: clamp(runde(s.X(v), 0.1), 1, 5) }));
  const t = spalte(g);
  t('f(x) = √x', { c: 'electric', luft: 13 });
  t('Jede Scheibe ist', { luft: 6.5 });
  t('ein Kreis mit', { luft: 6.5 });
  t('Radius f(x).', { luft: 14 });
  t(`von 0 bis ${z(g, b)}:`, { luft: 7 });
  t(`V = ${z(g, (Math.PI * b * b) / 2)}`, { bold: true, size: 5, c: 'electric' });
  return { look: '' };
};

const unendlich: Scene = (g, p) => {
  const b = num(p, 'b', 3);
  const eins = p.art === 'eins';
  const weit = b > 9 ? 100 : 10;
  const s = achsen(g, [0, weit], [0, 1.6], { sx: weit / 5, sy: 0.5 });
  const f = (x: number): number => (eins ? 1 / x : 1 / (x * x));
  flaeche(g, s, f, () => 0, 1, b, 'electric', 0.24);
  kurve(g, s, f, 'electric', { von: 0.62 });
  const B = s.P(b, f(b));
  g.line(B[0], s.P(0, 0)[1], B[0], B[1], 'ink', 0.6);
  g.text(B[0], B[1] + 4.6, 'b', { size: 4.4, bold: true });
  const t = spalte(g);
  t(eins ? 'f(x) = 1 : x' : '$f(x) = 1 : x^2$', { c: 'electric', luft: 14 });
  t(`von 1 bis ${z(g, b)}:`, { luft: 7 });
  t(z(g, eins ? Math.log(b) : 1 - 1 / b, 3), { bold: true, size: 5, c: 'electric', luft: 14 });
  t(eins ? 'wächst immer weiter' : 'bleibt unter 1');
  return { look: '' };
};

/* ---------- Q1: Raum ---------- */

const skalar: Scene = (g, p) => {
  const [phi, a, b] = [num(p, 'phi', 50), num(p, 'a', 5), num(p, 'b', 4)];
  const [ox, oy, k] = [36, 34, 10.5];
  const [bx, by] = [ox + b * k * Math.cos(phi * RAD), oy + b * k * Math.sin(phi * RAD)];
  const sk = a * b * Math.cos(phi * RAD);
  // Der Schatten von b auf a: genau dieser Teil zählt
  g.line(bx, by, bx, oy, 'faint', 0.4, { dash: true });
  if (Math.abs(bx - ox) > 0.6) g.line(ox, oy - 1.6, bx, oy - 1.6, 'electric', 1.6, { a: 0.5 });
  g.arrow(ox, oy, a * k, 0, 'ink', '$\\vec{a}$', { w: 0.9 });
  g.arrow(ox, oy, bx - ox, by - oy, 'electric', '$\\vec{b}$', { w: 0.9 });
  if (phi > 4) g.angle(ox, oy, 11, 0, phi, `${z(g, phi, 0)}°`, 'ink');
  g.handle(bx, by, 3, 'xy', (x, y) => ({ phi: clamp(Math.round(Math.atan2(y - oy, x - ox) / RAD), 0, 180) }));
  const t = spalte(g);
  t('$\\vec{a} \\cdot \\vec{b}$', { bold: true, luft: 9 });
  t(`= ${z(g, a)} · ${z(g, b)} · cos(${z(g, phi, 0)}°)`, { size: 3.8, luft: 8 });
  t(`= ${z(g, Math.abs(sk) < 1e-9 ? 0 : sk)}`, { bold: true, size: 5, c: 'electric', luft: 16 });
  t(phi === 90 ? 'null: senkrecht' : sk > 0 ? 'positiv: spitz' : 'negativ: stumpf');
  return { look: '' };
};

/** Größter gemeinsamer Teiler, damit in der Ebenengleichung kleine Zahlen stehen. */
const ggt = (a: number, b: number): number => (b ? ggt(b, a % b) : Math.abs(a));
const ebenenText = (g: Pen, n: V3, d: number): string => {
  const teile = n.map((v, i) => (v ? `${v < 0 ? '− ' : '+ '}${Math.abs(v) === 1 ? '' : z(g, Math.abs(v))}x_${i + 1}` : '')).filter(Boolean).join(' ');
  return `$${teile.replace(/^\+ /, '')} = ${z(g, d)}$`;
};
/** Dreieck zwischen den Achsenschnittpunkten: So zeichnet man eine Ebene. */
const spurdreieck = (g: Pen, P: (v: V3) => Pt, e: V3[]): void => {
  g.path(e.map(P), { fill: 'electric', a: 0.16, close: true });
  g.path(e.map(P), { c: 'electric', w: 0.7, close: true });
};

const ebene: Scene = (g, p) => {
  const P = raum(g, p);
  const [a, b, c] = [num(p, 's1', 4), num(p, 's2', 5), num(p, 's3', 3)];
  const e: V3[] = [[a, 0, 0], [0, b, 0], [0, 0, c]];
  spurdreieck(g, P, e);
  const roh: V3 = [b * c, a * c, a * b];
  const teiler = ggt(ggt(roh[0], roh[1]), ggt(roh[2], a * b * c));
  const n: V3 = [roh[0] / teiler, roh[1] / teiler, roh[2] / teiler];
  const M: V3 = [a / 3, b / 3, c / 3];
  pfeil(g, P, M, add(M, n, 2.4 / laenge(n)), 'ink');
  const [mx, my] = P(add(M, n, 2.4 / laenge(n)));
  g.text(mx + 3, my + 3, '$\\vec{n}$', { size: 4.6, bold: true });
  for (const [i, q] of e.entries()) punkt(g, P, q, `$S_${i + 1}$`, 'electric', i === 0 ? -4 : 3, i === 1 ? 4 : 3);
  const t = spalte(g, 114);
  t(ebenenText(g, n, (a * b * c) / teiler), { c: 'electric', bold: true, size: 3.9, luft: 13 });
  t('Normalenvektor', { luft: 7 });
  t(`$\\vec{n}$ = ${tripel(g, n)}`, { bold: true, luft: 14 });
  t('Er steht senkrecht', { c: 'soft', luft: 6 });
  t('auf der Ebene.', { c: 'soft' });
  return { look: '' };
};

const EBENE: { n: V3; d: number; spur: V3[] } = { n: [1, 1, 2], d: 6, spur: [[6, 0, 0], [0, 6, 0], [0, 0, 3]] };
const durchstoss: Scene = (g, p) => {
  const P = raum(g, p, { s: 8.6 });
  const [A, u]: [V3, V3] = [[0, 1, 4], [num(p, 'u1', 1), num(p, 'u2', 1), num(p, 'u3', -2)]];
  spurdreieck(g, P, EBENE.spur);
  const nu = mal(EBENE.n, u);
  const t = spalte(g, 114);
  t(ebenenText(g, EBENE.n, EBENE.d), { c: 'electric', size: 3.9, luft: 8 });
  t(`$\\vec{u}$ = ${tripel(g, u)}`, { luft: 13 });
  const lang = 3 / laenge(u);
  if (Math.abs(nu) < 1e-9) {
    strecke(g, P, add(A, u, -lang * 0.6), add(A, u, lang), 'ink', 0.95);
    t('$\\vec{n} \\cdot \\vec{u} = 0$', { bold: true, luft: 8 });
    t('parallel, kein', { luft: 6.5 });
    t('Schnittpunkt');
  } else {
    const r0 = (EBENE.d - mal(EBENE.n, A)) / nu;
    const S = add(A, u, r0);
    strecke(g, P, A, S, 'ink', 0.95);
    strecke(g, P, S, add(S, u, Math.sign(r0) * lang * 0.6), 'ink', 0.8, true);
    punkt(g, P, S, 'S');
    const winkel = Math.asin(Math.abs(nu) / (laenge(EBENE.n) * laenge(u))) / RAD;
    t(`r = ${z(g, r0)}`, { luft: 7 });
    t(`S${tripel(g, S)}`, { c: 'electric', bold: true, size: 3.9, luft: 14 });
    t('Schnittwinkel', { luft: 7 });
    t(`${g.n(winkel, 1)}°`, { bold: true, size: 5 });
  }
  punkt(g, P, A, 'A', 'ink');
  return { look: '' };
};

const abstand: Scene = (g, p) => {
  const P = raum(g, p, { s: 8.6 });
  const A: V3 = [num(p, 'p1', 2), num(p, 'p2', 4), num(p, 'p3', 5)];
  spurdreieck(g, P, EBENE.spur);
  const nn = mal(EBENE.n, EBENE.n);
  const r0 = (EBENE.d - mal(EBENE.n, A)) / nn;
  const [F, Q] = [add(A, EBENE.n, r0), add(A, EBENE.n, 2 * r0)];
  if (Math.abs(r0) > 1e-9) {
    strecke(g, P, A, F, 'ink', 0.9);
    strecke(g, P, F, Q, 'ink', 0.6, true);
    punkt(g, P, F, 'F', 'electric', -4, -3);
    punkt(g, P, Q, "P'", 'ink', 4, -2);
  }
  punkt(g, P, A, 'P', 'ink');
  const t = spalte(g, 114);
  t(ebenenText(g, EBENE.n, EBENE.d), { c: 'electric', size: 3.9, luft: 8 });
  t(`P${tripel(g, A)}`, { luft: 13 });
  t('Lotfußpunkt', { luft: 7 });
  t(`F${tripel(g, F)}`, { c: 'electric', size: 3.9, luft: 13 });
  t('Abstand', { luft: 7 });
  t(z(g, Math.abs(r0) * Math.sqrt(nn)), { bold: true, size: 5 });
  return { look: '' };
};

/* ---------- Q2: Zufall ---------- */

const LN: number[] = [0];
const lnFak = (n: number): number => {
  for (let i = LN.length; i <= n; i++) LN.push(LN[i - 1] + Math.log(i));
  return LN[n];
};
/** P(X = k) der Binomialverteilung, auch für große n genau. */
export const binom = (n: number, p: number, k: number): number => (k < 0 || k > n ? 0 : p <= 0 ? Number(k === 0) : p >= 1 ? Number(k === n) : Math.exp(lnFak(n) - lnFak(k) - lnFak(n - k) + k * Math.log(p) + (n - k) * Math.log(1 - p)));
export const binomBis = (n: number, p: number, k: number): number => {
  let s = 0;
  for (let i = 0; i <= Math.min(k, n); i++) s += binom(n, p, i);
  return Math.min(1, s);
};
/** Φ(x): Reihe von Marsaglia, auf mehr als zwölf Stellen genau. */
export function phi(x: number): number {
  if (x < -8) return 0;
  if (x > 8) return 1;
  let [s, t, i] = [x, x, 1];
  while (Math.abs(t) > 1e-17) {
    i += 2;
    t *= (x * x) / i;
    s += t;
  }
  return 0.5 + s * Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
}
const prozent = (g: Pen, v: number, d = 1): string => `${g.n(v * 100, d)} %`;

const baum: Scene = (g, p) => {
  const [a, b, c] = [num(p, 'krank', 1) / 100, num(p, 'erkannt', 95) / 100, num(p, 'falsch', 5) / 100];
  const W = [[8, 50], [40, 74], [40, 26], [74, 86], [74, 62], [74, 38], [74, 14]] as const;
  const aeste: Array<[number, number, number, string]> = [[0, 1, a, 'krank'], [0, 2, 1 - a, 'gesund'], [1, 3, b, 'positiv'], [1, 4, 1 - b, 'negativ'], [2, 5, c, 'positiv'], [2, 6, 1 - c, 'negativ']];
  for (const [von, bis, w, name] of aeste) {
    const [u, v] = [W[von], W[bis]];
    const x1 = von ? u[0] + 9 : u[0];
    const pos = name === 'positiv';
    g.line(x1, u[1], v[0] - 9, v[1], pos || (bis === 1) ? 'electric' : 'soft', 0.4 + 1.6 * w);
    g.text((x1 + v[0] - 9) / 2, (u[1] + v[1]) / 2 + (v[1] > u[1] ? 5 : -5), `${z(g, w * 100, 1)} %`, { size: 3.8, c: 'ink' });
    g.text(v[0], v[1], name, { size: 4, bold: true, c: pos ? 'electric' : 'ink' });
  }
  dot(g, [8, 50], 'ink');
  const [rp, fp] = [a * b, (1 - a) * c];
  g.text(95, 86, prozent(g, rp, 2), { size: 4.2, c: 'electric', bold: true });
  g.text(95, 38, prozent(g, fp, 2), { size: 4.2, c: 'electric', bold: true });
  const t = spalte(g, 110, 74);
  t('positiv getestet', { luft: 6.5 });
  t(prozent(g, rp + fp, 2), { bold: true, c: 'electric', luft: 14 });
  t('davon wirklich krank', { luft: 7.5 });
  t(prozent(g, rp + fp ? rp / (rp + fp) : 0), { bold: true, size: 6, c: 'electric' });
  return { look: '' };
};

const erwartung: Scene = (g, p) => {
  const [p5, p2] = [num(p, 'p5', 20) / 100, num(p, 'p2', 30) / 100];
  const e = num(p, 'einsatz', 2);
  const v: Array<[number, number]> = [[0 - e, 1 - p5 - p2], [2 - e, p2], [5 - e, p5]];
  const E = v.reduce((n, [x, w]) => n + x * w, 0);
  const V = v.reduce((n, [x, w]) => n + (x - E) ** 2 * w, 0);
  const s = achsen(g, [-4, 6], [0, 1], { py: 24, h: 66, sx: 1, sy: 0.2, xt: 'x', yt: 'P(X = x)' });
  for (const [x, w] of v) {
    const [u, o] = s.P(x, w);
    const n = s.P(x, 0)[1];
    if (w > 0) g.path([[u - 3.6, n], [u - 3.6, o], [u + 3.6, o], [u + 3.6, n]], { fill: 'electric', a: 0.2, close: true });
    if (w > 0) g.path([[u - 3.6, n], [u - 3.6, o], [u + 3.6, o], [u + 3.6, n]], { c: 'electric', w: 0.7 });
    g.text(u, o + 3.6, prozent(g, w, 0), { size: 3.8, c: 'electric' });
  }
  // Der Erwartungswert ist der Punkt, an dem die Balken im Gleichgewicht sind
  const [m, y] = s.P(E, 0);
  g.path([[m, y - 7], [m - 3.4, y - 13], [m + 3.4, y - 13]], { fill: 'ink', close: true });
  g.text(m, 5.6, `µ = ${g.n(E, 2)} €`, { size: 4.2, bold: true });
  const t = spalte(g);
  t(`Einsatz ${z(g, e)} €`, { luft: 7 });
  t('X = Gewinn', { luft: 14 });
  t(`µ = ${g.n(E, 2)} €`, { bold: true, size: 5, c: 'electric', luft: 8 });
  t(`σ = ${g.n(Math.sqrt(V), 2)} €`, { luft: 14 });
  t(Math.abs(E) < 0.005 ? 'Das Spiel ist fair.' : E > 0 ? 'Gut für dich.' : 'Gut für die Bude.');
  return { look: '' };
};

/** Säulendiagramm einer Binomialverteilung. Gezeigt wird nur der Bereich, in dem etwas zu sehen ist. */
function saeulen(g: Pen, n: number, p: number, an: (k: number) => boolean, o: { py?: number; h?: number; w?: number } = {}): { s: System; max: number } {
  const [mu, sg] = [n * p, Math.sqrt(n * p * (1 - p))];
  const [k1, k2] = n <= 25 ? [0, n] : [Math.max(0, Math.floor(mu - 4.5 * sg - 1)), Math.min(n, Math.ceil(mu + 4.5 * sg + 1))];
  let max = 0;
  for (let k = k1; k <= k2; k++) max = Math.max(max, binom(n, p, k));
  const weite = k2 - k1 + 1;
  const sx = [1, 2, 5, 10, 20, 50, 100].find((q) => weite / q <= 11) ?? 200;
  const s = achsen(g, [k1 - 0.6, k2 + 0.6], [0, max * 1.12], { sx, sy: [0.02, 0.05, 0.1, 0.2, 0.5].find((q) => max / q <= 5) ?? 1, xt: 'k', yt: '', px: 13, w: 97, ...o, py: o.py ?? 9 });
  const b = Math.min(3.4, (0.42 * 97) / weite);
  for (let k = k1; k <= k2; k++) {
    const w = binom(n, p, k);
    if (w < max * 0.002) continue;
    const [x, y] = s.P(k, w);
    const u = s.P(k, 0)[1];
    const da = an(k);
    g.path([[x - b, u], [x - b, y], [x + b, y], [x + b, u]], { fill: da ? 'electric' : 'faint', a: 0.49, close: true });
    if (weite < 60) g.path([[x - b, u], [x - b, y], [x + b, y], [x + b, u]], { c: da ? 'electric' : 'soft', w: 0.4 });
  }
  return { s, max };
}
const wParam = (p: Parameters<Scene>[1], key: string, start: number): number => num(p, key, start) / 100;

const binomial: Scene = (g, p) => {
  const [n, q] = [num(p, 'n', 10), wParam(p, 'p', 40)];
  const k = Math.min(n, num(p, 'k', 4));
  const art = String(p.art ?? 'genau');
  const an = (i: number): boolean => (art === 'genau' ? i === k : art === 'bis' ? i <= k : i >= k);
  saeulen(g, n, q, an);
  const w = art === 'genau' ? binom(n, q, k) : art === 'bis' ? binomBis(n, q, k) : 1 - binomBis(n, q, k - 1);
  const t = spalte(g, 119);
  t(`n = ${n}`, { luft: 6.5 });
  t(`p = ${z(g, q)}`, { luft: 13 });
  t(`P(X ${art === 'genau' ? '=' : art === 'bis' ? '≤' : '≥'} ${k}) =`, { c: 'electric', luft: 7.5 });
  t(prozent(g, w), { bold: true, size: 5.4, c: 'electric', luft: 14 });
  t(`µ = n · p = ${z(g, n * q)}`, { luft: 7 });
  t(`σ = ${z(g, Math.sqrt(n * q * (1 - q)))}`);
  return { look: '' };
};

const sigma: Scene = (g, p) => {
  const [n, q, f] = [num(p, 'n', 100), wParam(p, 'p', 50), Number(p.f ?? 1.96)];
  const [mu, sg] = [n * q, Math.sqrt(n * q * (1 - q))];
  const [a, b] = [Math.ceil(mu - f * sg - 1e-9), Math.floor(mu + f * sg + 1e-9)];
  const { s, max } = saeulen(g, n, q, (k) => k >= a && k <= b, { py: 12, h: 74 });
  for (const v of [mu - f * sg, mu + f * sg]) {
    const x = s.P(clamp(v, ...s.x), 0)[0];
    g.line(x, 12, x, s.P(0, max * 0.92)[1], 'ink', 0.5, { dash: true });
  }
  const t = spalte(g, 119);
  t(`µ = ${z(g, mu)}`, { luft: 6.5 });
  t(`σ = ${z(g, sg)}`, { luft: 13 });
  t(`µ ± ${z(g, f)}σ`, { bold: true, luft: 7 });
  t(`von ${a} bis ${b}`, { c: 'electric', luft: 7.5 });
  t(prozent(g, binomBis(n, q, b) - binomBis(n, q, a - 1)), { bold: true, size: 5.4, c: 'electric', luft: 14 });
  t(sg > 3 ? 'σ > 3: Regel gilt' : 'σ ≤ 3: zu ungenau', { c: 'soft', size: 3.8 });
  return { look: '' };
};

/** Kleinste Zahl K, ab der man die Vermutung „p ist höchstens p0“ verwirft. */
export function kritisch(n: number, p0: number, alpha: number): number {
  let k = 0;
  while (k <= n && 1 - binomBis(n, p0, k - 1) > alpha) k++;
  return k;
}
const testen: Scene = (g, p) => {
  const [n, p0, p1, alpha] = [num(p, 'n', 50), wParam(p, 'p0', 50), wParam(p, 'p1', 65), Number(p.alpha ?? 0.05)];
  const K = kritisch(n, p0, alpha);
  const s = achsen(g, [0, n], [-0.17, 0.17], { px: 6, w: 106, py: 8, h: 80, sx: n > 60 ? 20 : 10, sy: 1, xt: 'k', yt: '' });
  const b = (0.4 * 106) / n;
  const zeichne = (q: number, auf: boolean): void => {
    for (let k = 0; k <= n; k++) {
      const w = binom(n, q, k);
      if (w < 0.0004) continue;
      const [x, y] = s.P(k, (auf ? 1 : -1) * Math.min(0.165, w));
      const u = s.P(k, 0)[1];
      const an = auf ? k >= K : k < K;
      g.path([[x - b, u], [x - b, y], [x + b, y], [x + b, u]], { fill: an ? 'electric' : 'faint', a: 0.49, close: true });
    }
  };
  zeichne(p0, true);
  zeichne(p1, false);
  const x = (s.P(K, 0)[0] + s.P(K - 1, 0)[0]) / 2;
  g.line(x, 8, x, 88, 'ink', 0.6, { dash: true });
  g.text(20, 82, `p = ${z(g, p0)}`, { size: 4.2, bold: true });
  g.text(20, 14, `p = ${z(g, p1)}`, { size: 4.2, bold: true });
  const t = spalte(g, 119);
  t('Verwerfen', { luft: 6.5 });
  t(`ab ${K} Treffern`, { bold: true, luft: 14 });
  t('Fehler 1. Art', { luft: 7 });
  t(prozent(g, 1 - binomBis(n, p0, K - 1)), { bold: true, size: 5, c: 'electric', luft: 14 });
  t('Fehler 2. Art', { luft: 7 });
  t(prozent(g, binomBis(n, p1, K - 1)), { bold: true, size: 5, c: 'electric' });
  return { look: '' };
};

const normal: Scene = (g, p) => {
  const [mu, sg] = [num(p, 'mu', 100), num(p, 'sigma', 15)];
  const [a, b] = [Math.min(num(p, 'a', 85), num(p, 'b', 115)), Math.max(num(p, 'a', 85), num(p, 'b', 115))];
  const f = (x: number): number => Math.exp(-((x - mu) ** 2) / (2 * sg * sg)) / (sg * Math.sqrt(2 * Math.PI));
  const s = achsen(g, [40, 160], [0, 0.045], { sx: 20, sy: 1, xt: 'x', yt: '', py: 10, h: 78 });
  flaeche(g, s, (x) => Math.min(f(x), 0.045), () => 0, a, b, 'electric', 0.28);
  kurve(g, s, f);
  const unten = s.P(0, 0)[1];
  for (const [key, v] of [['a', num(p, 'a', 85)], ['b', num(p, 'b', 115)]] as const) {
    const [x, y] = s.P(v, Math.min(f(v), 0.045));
    g.line(x, unten, x, y, 'ink', 0.6);
    dot(g, [x, unten], 'ink');
    g.handle(x, unten, 3, 'x', (q) => ({ [key]: clamp(Math.round(s.X(q)), 40, 160) }));
  }
  g.line(s.P(mu, 0)[0], unten, ...s.P(mu, Math.min(f(mu), 0.045)), 'faint', 0.4, { dash: true });
  const t = spalte(g, 116);
  t(`µ = ${z(g, mu)}`, { luft: 6.5 });
  t(`σ = ${z(g, sg)}`, { luft: 14 });
  t(`P(${z(g, a)} ≤ X ≤ ${z(g, b)})`, { luft: 7.5 });
  t(prozent(g, phi((b - mu) / sg) - phi((a - mu) / sg)), { bold: true, size: 5.4, c: 'electric', luft: 14 });
  t('Die ganze Fläche', { c: 'soft', luft: 6 });
  t('ist immer 1.', { c: 'soft' });
  return { look: '' };
};

/** Zufall, der bei gleicher Einstellung immer gleich ausfällt. */
const wuerfel = (keim: number): (() => number) => {
  let a = keim | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const konfidenz: Scene = (g, p) => {
  const [n, q, nr] = [num(p, 'n', 100), wParam(p, 'p', 40), num(p, 'nr', 1)];
  const w = wuerfel(nr * 7919 + n);
  const X = (v: number): number => 8 + 100 * v;
  g.arrow(8, 10, 103, 0, 'ink', '', { w: 0.45 });
  for (let v = 0; v <= 10; v += 2) {
    g.line(X(v / 10), 9, X(v / 10), 11, 'soft', 0.36);
    g.text(X(v / 10), 5.6, z(g, v / 10), { size: 3.4, c: 'soft' });
  }
  let drin = 0;
  for (let i = 0; i < 20; i++) {
    let k = 0;
    for (let j = 0; j < n; j++) if (w() < q) k++;
    const h = k / n;
    const d = 1.96 * Math.sqrt((h * (1 - h)) / n);
    const ok = Math.abs(h - q) <= d;
    if (ok) drin++;
    const y = 15 + i * 3.9;
    g.line(X(Math.max(0, h - d)), y, X(Math.min(1, h + d)), y, ok ? 'electric' : 'ink', ok ? 0.8 : 1.5);
    g.circle(X(h), y, 0.9, { fill: ok ? 'electric' : 'ink' });
  }
  g.line(X(q), 10, X(q), 93, 'ink', 0.5, { dash: true });
  g.text(X(q), 96.4, `p = ${z(g, q)}`, { size: 4, bold: true });
  const t = spalte(g);
  t('20 Stichproben,', { luft: 6.5 });
  t(`jede mit n = ${n}`, { luft: 14 });
  t(`${drin} von 20`, { bold: true, size: 5, c: 'electric', luft: 7.5 });
  t('enthalten das p', { luft: 14 });
  t('auf Dauer sind', { c: 'soft', luft: 6 });
  t('es etwa 95 %', { c: 'soft' });
  return { look: '' };
};

/* ---------- Bild zur Aufgabe ---------- */

/** Die Funktionen, die in einer Aufgabe stehen: „$f(x) = …$“ und „$g(x) = …$“. Mit Parameter gibt es kein Bild. */
export function funktionenIn(text: string): Record<string, string> | null {
  const da = [...text.matchAll(/\$([fg])\(x\) = ([^$]*)\$/g)].map(([, name, tex]) => [name, tex] as const);
  return da.length && da.every(([, tex]) => liesGleichung(`y = ${tex}`)?.groessen.join() === 'x') ? Object.fromEntries(da) : null;
}
/** Zeichnet genau die Funktionen aus der Aufgabe. Der Ausschnitt zeigt alles, wo etwas passiert: Nullstellen, Hochpunkte, Schnittpunkte. */
const aufgabenbild: Scene = (g, p) => {
  const fs = ['f', 'g'].flatMap((n) => (typeof p[n] === 'string' ? [liesGleichung(`y = ${p[n]}`)!] : [])).map((q) => (x: number): number => q.rechne({ x }));
  if (!fs.length) return { look: '' };
  const pruefe = fs.length > 1 ? [(x: number): number => fs[0](x) - fs[1](x)] : [fs[0], (x: number): number => (fs[0](x + 1e-4) - fs[0](x - 1e-4)) / 2e-4];
  const stellen = [0];
  for (const f of pruefe)
    for (let x = -8; x < 8; x += 0.02) {
      const [a, b] = [f(x), f(x + 0.02)];
      if (Number.isFinite(a) && Number.isFinite(b) && a * b <= 0 && Math.abs(a - b) < 5) stellen.push(x + 0.01);
    }
  const [a, b] = [Math.min(...stellen), Math.max(...stellen)];
  const luft = b - a < 1.2 ? 2.4 : Math.max(1, 0.35 * (b - a));
  const x = [a - luft, b + luft] as const;
  const ys = [0, ...stellen.flatMap((q) => fs.map((f) => f(q))).filter((v) => Number.isFinite(v) && Math.abs(v) < 60)];
  // Passiert nur bei null etwas, richtet sich die Höhe nach dem Großteil der Werte
  if (Math.max(...ys) - Math.min(...ys) < 0.5) {
    const alle = Array.from({ length: 81 }, (_, i) => fs[0](x[0] + ((x[1] - x[0]) * (i + 0.5)) / 81)).filter(Number.isFinite).sort((q, w) => q - w);
    ys.push(alle[Math.floor(alle.length * 0.15)], alle[Math.floor(alle.length * 0.85)]);
  }
  const [u, o] = [Math.min(...ys), Math.max(...ys)];
  const rand = Math.max(1.5, 0.45 * (o - u));
  const s = achsen(g, x, [u - rand, o + rand], { px: 8, w: 142, sx: b - a > 8 ? 2 : 1, sy: 10 ** Math.ceil(Math.log10((o - u + 2 * rand) / 9)) });
  if (fs.length > 1) flaeche(g, s, fs[0], fs[1], a, b, 'electric', 0.2);
  for (const [i, f] of fs.entries()) kurve(g, s, f, i ? 'ink' : 'electric', { w: 1.1 });
  return { look: '' };
};

/* ---------- Verzeichnis ---------- */

export const MATHE: readonly MatheVersuch[] = [
  { id: 'm-potenz', name: 'Potenzfunktionen', stufe: 'EF', szene: potenz, params: [r('n', 'Exponent n', -3, 5, 1, 2), r('a', 'Faktor a', -3, 3, 0.5, 1), r('x', 'Stelle x', -4, 4, 0.1, 1.5)] },
  { id: 'm-nullstellen', name: 'Nullstellen und Linearfaktoren', stufe: 'EF', szene: nullstellen, params: [r('x1', '$x_1$', -4, 4, 0.5, -3), r('x2', '$x_2$', -4, 4, 0.5, 0), r('x3', '$x_3$', -4, 4, 0.5, 2), r('a', 'Faktor a', -1, 1, 0.1, 0.5)] },
  { id: 'm-verschieben', name: 'Verschieben und strecken', stufe: 'EF', szene: verschieben, params: [wahl('art', 'Grundfunktion', ['quadrat', 'x²'], ['sinus', 'sin(x)']), r('a', 'Faktor a', -3, 3, 0.5, 1), r('b', 'Faktor b', 0.5, 3, 0.5, 1), r('c', 'Verschiebung c', -4, 4, 0.5, 1), r('d', 'Verschiebung d', -3, 3, 0.5, 1)] },
  { id: 'm-sekante', name: 'Von der Sekante zur Tangente', stufe: 'EF', szene: sekante, params: [r('h', 'Abstand h', 0.01, 3, 0.01, 2), r('x0', 'Stelle $x_0$', -2, 2, 0.1, 1)] },
  { id: 'm-ableiten', name: 'Graphisch ableiten', stufe: 'EF', szene: ableiten, params: [r('x', 'Stelle x', -4, 4, 0.05, -2.4)] },
  { id: 'm-extrema', name: 'Hoch- und Tiefpunkte', stufe: 'EF', szene: extrema, params: [r('x', 'Stelle x', -3, 3, 0.1, 0.5), r('a', 'Zahl a', -3, 6, 0.5, 3)] },
  { id: 'm-wendepunkt', name: 'Krümmung und Wendepunkt', stufe: 'EF', szene: wendepunkt, params: [r('x', 'Stelle x', -2, 4, 0.1, -0.5)] },
  { id: 'm-vektor', name: 'Punkte und Vektoren im Raum', stufe: 'EF', szene: vektor, params: [r('b1', '$b_1$', 0, 5, 1, 1), r('b2', '$b_2$', 0, 5, 1, 5), r('b3', '$b_3$', 0, 5, 1, 3), BLICK] },
  { id: 'm-gerade', name: 'Gerade im Raum', stufe: 'EF', szene: geradeImRaum, params: [r('r', 'Parameter r', -0.5, 3, 0.1, 1.5), BLICK] },
  { id: 'm-lage', name: 'Lage zweier Geraden', stufe: 'EF', szene: lage, params: [wahl('lage', 'Lage', ['schneiden', 'schneiden sich'], ['windschief', 'windschief'], ['parallel', 'parallel'], ['identisch', 'identisch']), BLICK] },

  { id: 'm-zaun', name: 'Möglichst viel Fläche', stufe: 'Q1', szene: zaun, params: [r('x', 'Breite x', 0.5, 9.5, 0.1, 2.5, 'm')] },
  { id: 'm-steckbrief', name: 'Steckbrief', stufe: 'Q1', szene: steckbrief, params: [r('xh', 'Hochpunkt x', -3, 0, 0.5, -1), r('yh', 'Hochpunkt y', 1, 4, 0.5, 3), r('xt', 'Tiefpunkt x', 1, 4, 0.5, 2), r('yt', 'Tiefpunkt y', -4, 0, 0.5, -2)] },
  { id: 'm-schar', name: 'Funktionsschar', stufe: 'Q1', szene: schar, params: [r('k', 'Parameter k', -4, 4, 0.1, 2)] },
  { id: 'm-efunktion', name: 'Exponentialfunktion', stufe: 'Q1', szene: efunktion, params: [r('a', 'Basis a', 1.1, 4, 0.01, 2)] },
  { id: 'm-kette', name: 'Kettenregel', stufe: 'Q1', szene: kette, params: [wahl('art', 'Funktion', ['e', 'e-Funktion'], ['sinus', 'Sinus']), r('k', 'Faktor k', -2, 3, 0.1, 1.5), r('x', 'Stelle x', -1, 3, 0.1, 0.5)] },
  { id: 'm-wachstum', name: 'Wachstum', stufe: 'Q1', szene: wachstum, params: [wahl('art', 'Wachstum', ['unbegrenzt', 'unbegrenzt'], ['begrenzt', 'begrenzt']), r('k', 'Wachstum k', 0.05, 1, 0.01, 0.3), { ...r('S', 'Schranke S', 40, 95, 5, 80), visibleWhen: { art: 'begrenzt' } }] },
  { id: 'm-umkehr', name: 'e-Funktion und Logarithmus', stufe: 'Q1', szene: umkehr, params: [r('x', 'Stelle x', -2, 1.6, 0.1, 1)] },
  { id: 'm-summe', name: 'Fläche aus Rechtecken', stufe: 'Q1', szene: summe, params: [wahl('art', 'Rechtecke', ['unter', 'Untersumme'], ['ober', 'Obersumme']), r('n', 'Anzahl n', 1, 60, 1, 6)] },
  { id: 'm-hauptsatz', name: 'Hauptsatz', stufe: 'Q1', szene: hauptsatz, params: [r('x', 'Obere Grenze x', 0, 5, 0.05, 1.5)] },
  { id: 'm-zwischen', name: 'Fläche zwischen zwei Kurven', stufe: 'Q1', szene: zwischen, params: [r('m', 'Steigung m', -2, 2, 0.5, 1), r('c', 'Achsenabschnitt c', -2, 3, 0.5, 2)] },
  { id: 'm-rotation', name: 'Rotationskörper', stufe: 'Q1', szene: rotation, params: [r('b', 'Obere Grenze b', 1, 5, 0.1, 4)] },
  { id: 'm-unendlich', name: 'Fläche ohne Ende', stufe: 'Q1', szene: unendlich, params: [wahl('art', 'Funktion', ['zwei', '1 : x²'], ['eins', '1 : x']), r('b', 'Grenze b', 1.5, 100, 0.5, 3)] },
  { id: 'm-skalar', name: 'Skalarprodukt', stufe: 'Q1', szene: skalar, params: [r('phi', 'Winkel', 0, 180, 1, 50, '°'), r('a', 'Länge von a', 1, 6, 0.5, 5), r('b', 'Länge von b', 1, 5, 0.5, 4)] },
  { id: 'm-ebene', name: 'Ebene im Raum', stufe: 'Q1', szene: ebene, params: [r('s1', 'Schnitt mit $x_1$', 1, 5, 1, 4), r('s2', 'Schnitt mit $x_2$', 1, 5, 1, 5), r('s3', 'Schnitt mit $x_3$', 1, 5, 1, 3), BLICK] },
  { id: 'm-durchstoss', name: 'Gerade trifft Ebene', stufe: 'Q1', szene: durchstoss, params: [r('u1', '$u_1$', -2, 2, 1, 1), r('u2', '$u_2$', -2, 2, 1, 1), r('u3', '$u_3$', -3, -1, 1, -2), BLICK] },
  { id: 'm-abstand', name: 'Abstand Punkt und Ebene', stufe: 'Q1', szene: abstand, params: [r('p1', '$p_1$', 0, 5, 1, 2), r('p2', '$p_2$', 0, 5, 1, 4), r('p3', '$p_3$', 0, 5, 1, 5), BLICK] },

  { id: 'm-baum', name: 'Baumdiagramm und Test', stufe: 'Q2', szene: baum, params: [r('krank', 'krank', 0.5, 50, 0.5, 1, '%'), r('erkannt', 'richtig erkannt', 50, 100, 1, 95, '%'), r('falsch', 'falscher Alarm', 0, 50, 1, 5, '%')] },
  { id: 'm-erwartung', name: 'Glücksrad', stufe: 'Q2', szene: erwartung, params: [r('einsatz', 'Einsatz', 0, 4, 0.1, 2, '€'), r('p2', 'Chance auf 2 €', 0, 50, 5, 30, '%'), r('p5', 'Chance auf 5 €', 0, 50, 5, 20, '%')] },
  { id: 'm-binomial', name: 'Binomialverteilung', stufe: 'Q2', szene: binomial, params: [wahl('art', 'Gesucht', ['genau', 'genau k'], ['bis', 'höchstens k'], ['ab', 'mindestens k']), r('n', 'Versuche n', 1, 100, 1, 10), r('p', 'Chance p', 1, 99, 1, 40, '%'), r('k', 'Treffer k', 0, 100, 1, 4)] },
  { id: 'm-sigma', name: 'Sigma-Regeln', stufe: 'Q2', szene: sigma, params: [wahl('f', 'Umgebung', ['1.96', '1,96σ'], ['1', '1σ'], ['1.64', '1,64σ'], ['2.58', '2,58σ']), r('n', 'Versuche n', 10, 400, 10, 100), r('p', 'Chance p', 5, 95, 1, 50, '%')] },
  { id: 'm-testen', name: 'Hypothesentest', stufe: 'Q2', szene: testen, params: [wahl('alpha', 'Höchstens', ['0.05', '5 %'], ['0.01', '1 %'], ['0.1', '10 %']), r('n', 'Versuche n', 20, 100, 5, 50), r('p0', 'Vermutung', 10, 80, 1, 50, '%'), r('p1', 'in Wahrheit', 10, 95, 1, 65, '%')] },
  { id: 'm-normal', name: 'Normalverteilung', stufe: 'Q2', szene: normal, params: [r('a', 'von', 40, 160, 1, 85), r('b', 'bis', 40, 160, 1, 115), r('mu', 'Mitte µ', 70, 130, 1, 100), r('sigma', 'Streuung σ', 9, 30, 1, 15)] },
  { id: 'm-konfidenz', name: 'Konfidenzintervalle', stufe: 'Q2', szene: konfidenz, params: [r('n', 'Stichprobe n', 20, 1000, 20, 100), r('p', 'Wahrer Anteil p', 10, 90, 1, 40, '%'), r('nr', 'Neue Stichproben', 1, 30, 1, 1)] },
];
export const istMathe = (id: string): boolean => id.startsWith('m-');
/** Nichts daran bewegt sich von selbst, also gibt es auch nichts anzuhalten. */
export const stehtStill = (id: string): boolean => id === 'diagramm' || istMathe(id);
const NACH = new Map(MATHE.map((m) => [m.id, m]));
export const matheSzene = (id: string): Scene | null => (id === 'm-bild' ? aufgabenbild : (NACH.get(id)?.szene ?? null));
// Die Bühne und die Suche schlagen hier nach, was es gibt und was man verstellen kann
for (const m of [...MATHE, { id: 'm-bild', name: 'Funktion', params: [] }]) EXPERIMENT_BY_ID[m.id] ??= { id: m.id, title: m.name, shortTitle: m.name, formulas: [], params: m.params, understand: { summary: '' } } as unknown as ExperimentSpec;
