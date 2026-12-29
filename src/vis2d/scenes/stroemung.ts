import type { ExperimentSnapshot } from '../../physics/simulations/types';
import { bench, block, cloud, glass, hills, liquid, pixels, rod, stars, tree, wheel } from '../parts';
import { clamp, curve, type Ink, lerp, mix, mod, num, type Pen, phase, type Pt, RAD, rgba, rnd, TAU } from '../pen';
import { type Scenes, tx } from './index';

type Hex = `#${string}`;

const view = <T>(s: ExperimentSnapshot, key: string): Partial<T> => ((s.view2D as unknown as Record<string, T | undefined> | undefined)?.[key] ?? {}) as Partial<T>;
const smooth01 = (t: number): number => { const q = clamp(t, 0, 1); return q * q * (3 - 2 * q); };

/** Kernaussage oben links: eine große Zahl, darunter eine ruhige Zeile. */
function head(g: Pen, big: string, sub: string, c: Ink = 'electric'): void {
  g.text(8, 91, big, { size: 6.8, bold: true, c, align: 'left' });
  if (sub) g.text(8, 83.6, sub, { size: 4.2, c: 'soft', align: 'left' });
}
const note = (g: Pen, x: number, y: number, t: string, align: 'left' | 'center' | 'right' = 'center', c: Ink = 'soft') => g.text(x, y, t, { size: 3.4, c, align });

/** Große Zahl mit schmalem Abstand statt Punkt, damit niemand sie als Komma liest. */
const big = (v: number): string => Math.round(v).toLocaleString('de-DE').replace(/\./g, '\u202f');

const store = new Map<string, unknown>();
/** Teure Rechnung nur einmal je Einstellung. */
function once<T>(key: string, make: () => T): T {
  if (store.has(key)) return store.get(key) as T;
  if (store.size > 24) store.clear();
  const v = make();
  store.set(key, v);
  return v;
}

// ---------- Strömungsrechnung ----------
type Flow = (x: number, y: number) => Pt | null;
/** Stromlinien mit festem Zeitschritt: Punkt i jeder Linie liegt i·dt nach dem Start. */
function trace(f: Flow, x0: number, x1: number, ys: readonly number[], dt: number, max = 700): Pt[][] {
  return ys.map((y0) => {
    const pts: Pt[] = [[x0, y0]];
    let [x, y] = [x0, y0];
    for (let i = 0; i < max && x < x1; i++) {
      const a = f(x, y);
      if (!a) break;
      const b = f(x + (a[0] * dt) / 2, y + (a[1] * dt) / 2) ?? a;
      x += b[0] * dt;
      y += b[1] * dt;
      pts.push([x, y]);
    }
    return pts;
  });
}

interface Foil {
  mx: number;
  my: number;
  R: number;
  a: number;
  k: number;
  body: Pt[];
}
/** Joukowski-Profil im Wind: Strömung aus links, Nase um `a` angehoben. Sehnenlänge etwa 4. */
function makeFoil(alpha: number, camber: number, eps: number, lift = 1): Foil {
  const [mx, my] = [-eps, camber * 2];
  const R = Math.hypot(1 - mx, my);
  const k = 2 * R * Math.sin(alpha + Math.asin(my / R)) * lift;
  const [c, s] = [Math.cos(alpha), Math.sin(alpha)];
  const body = curve((t): Pt => {
    const [p, q] = [mx + R * Math.cos(t * TAU), my + R * Math.sin(t * TAU)];
    const n = p * p + q * q;
    const [x, y] = [p + p / n, q - q / n];
    return [x * c + y * s, -x * s + y * c];
  }, 160);
  return { mx, my, R, a: alpha, k, body };
}
const foilFlow = (f: Foil): Flow => {
  const [c, s] = [Math.cos(f.a), Math.sin(f.a)];
  return (X, Y) => {
    const [x, y] = [X * c - Y * s, X * s + Y * c];
    // Umkehrung von z = ζ + 1/ζ, außen liegende Lösung
    const [a, b] = [(x * x - y * y) / 4 - 1, (x * y) / 2];
    const m = Math.hypot(a, b);
    let [p, q] = [Math.sqrt(Math.max(0, (m + a) / 2)), Math.sqrt(Math.max(0, (m - a) / 2)) * (b < 0 ? -1 : 1)];
    if (Math.hypot(x / 2 + p - f.mx, y / 2 + q - f.my) < Math.hypot(x / 2 - p - f.mx, y / 2 - q - f.my)) [p, q] = [-p, -q];
    const [zx, zy] = [x / 2 + p, y / 2 + q];
    const [dx, dy] = [zx - f.mx, zy - f.my];
    const d2 = dx * dx + dy * dy;
    if (d2 < f.R * f.R * 0.998) return null;
    // W' = e^{-ia} − e^{ia}R²/d² + ik/d
    const [ix, iy] = [(dx * dx - dy * dy) / (d2 * d2), (-2 * dx * dy) / (d2 * d2)];
    const r2 = f.R * f.R;
    const wx = c - r2 * (c * ix - s * iy) + (f.k * dy) / d2;
    const wy = -s - r2 * (c * iy + s * ix) + (f.k * dx) / d2;
    const n = zx * zx + zy * zy;
    const [jx, jy] = [1 - (zx * zx - zy * zy) / (n * n), (2 * zx * zy) / (n * n)];
    const j2 = Math.max(0.004, jx * jx + jy * jy);
    const [ux, uy] = [(wx * jx + wy * jy) / j2, (wy * jx - wx * jy) / j2];
    // u − iv zurück in die Lage der Bühne gedreht
    return [ux * c - uy * s, -ux * s - uy * c];
  };
};

/** Zylinder mit Drehung, Anströmung in +x, k > 0 dreht gegen den Uhrzeigersinn. */
const spinFlow = (k: number): Flow => (x, y) => {
  const r2 = x * x + y * y;
  if (r2 < 0.995) return null;
  const [cx, cy] = [(x * x - y * y) / (r2 * r2), (2 * x * y) / (r2 * r2)];
  return [1 - cx - (k * y) / r2, -cy + (k * x) / r2];
};

type Wake = 'glatt' | 'ordnung' | 'chaos' | 'schmal';
/**
 * Rauchfäden hinter einem umströmten Körper: abwechselnd ablösende Wirbel wandern stromabwärts,
 * die Fäden werden wirklich mitgetragen. Ergebnis ist eine geschlossene Bildfolge.
 */
function smokeFilm(kind: Wake, R: number, ys: readonly number[], x0: number, x1: number): Pt[][][] {
  const dt = 0.2;
  const [T, U] = [10, 0.85];
  const cyc = kind === 'ordnung' ? 1 : 2;
  const frames = Math.round((T * cyc) / dt);
  const warm = Math.round(((x1 - x0) / 0.75) / dt);
  const wide = kind === 'schmal' ? 0.55 : 1;
  const G0 = (kind === 'schmal' ? 1.8 : 3.3) * R;
  const lines: Array<Array<[number, number]>> = ys.map(() => []);
  const film: Pt[][][] = [];
  for (let step = 0; step < warm + frames; step++) {
    const t = (step - warm) * dt;
    const vort: Array<[number, number, number, number]> = [];
    for (let n = Math.floor((t - 34) / (T / 2)); n * (T / 2) <= t; n++) {
      const age = t - n * (T / 2);
      const id = mod(n, 2 * cyc);
      const j = kind === 'ordnung' ? 0 : 1;
      const x = 0.7 * R + U * age;
      if (x > x1 + 3) continue;
      const up = mod(n, 2) === 0 ? 1 : -1;
      vort.push([x, up * R * wide * (0.62 + 0.4 * smooth01(age / 6)) + j * (rnd(id, 3) - 0.5) * 0.9 * wide, -up * G0 * smooth01(age / 2.4) * (1 + j * (rnd(id, 5) - 0.5) * 0.7), 0.55 + 0.05 * age]);
      if (j) for (let q = 0; q < 2; q++) vort.push([x + 1.5 + 1.5 * q + rnd(id, 7 + q), (rnd(id, 9 + q) - 0.5) * 2.4 * wide * R, (rnd(id, 11 + q) > 0.5 ? 1 : -1) * G0 * 0.42 * smooth01(age / 2.4), 0.4 + 0.04 * age]);
    }
    const vel = (x: number, y: number): Pt => {
      const r2 = Math.max(x * x + y * y, R * R);
      let u = 1 - (R * R * (x * x - y * y)) / (r2 * r2);
      let v = (-2 * R * R * x * y) / (r2 * r2);
      u -= 0.42 * Math.exp(-((y / (R * wide)) ** 2)) * smooth01((x - 0.3) / 2) * (1 - 0.5 * smooth01((x - 4) / 12));
      for (const [vx, vy, G, c] of vort) {
        const [dx, dy] = [x - vx, y - vy];
        const d2 = dx * dx + dy * dy + 1e-4;
        const w = (G / (TAU * d2)) * (1 - Math.exp(-d2 / c));
        u -= w * dy;
        v += w * dx;
      }
      return [u, v];
    };
    lines.forEach((l, i) => {
      l.push([x0, ys[i]]);
      for (const p of l) {
        const [u, v] = vel(p[0], p[1]);
        p[0] += u * dt;
        p[1] += v * dt;
        const r = Math.hypot(p[0], p[1]);
        if (r < R * 1.03) {
          const q = (R * 1.03) / (r || 1);
          p[0] *= q;
          p[1] *= q;
        }
      }
      while (l.length && l[0][0] > x1) l.shift();
    });
    if (step >= warm) film.push(lines.map((l) => l.map(([x, y]): Pt => [x, y])));
  }
  return film;
}
/** Linienzug, der an zu großen Lücken absetzt. */
function thread(g: Pen, pts: readonly Pt[], P: (p: Pt) => Pt, gap: number, c: Ink, w: number, a: number): void {
  let run: Pt[] = [];
  const flush = () => { if (run.length > 3) g.smooth(run, { c, w, a }); run = []; };
  for (let i = 0; i < pts.length; i++) {
    if (i && Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) > gap) flush();
    run.push(P(pts[i]));
  }
  flush();
}

/** Druck als Farbe: Blau saugt, Rot drückt. */
const tint = (cp: number, o: Float32Array, a: number): void => {
  const v = clamp(cp, -1, 1);
  [o[0], o[1], o[2]] = v < 0 ? [44, 128, 206] : [214, 74, 72];
  o[3] = a * Math.abs(v);
};
const airInk = (g: Pen): Hex => (g.dark ? '#D6E7F2' : '#3B6B8C');

// ---------- Flugzeuge ----------
interface JetOpts {
  deg?: number;
  gear?: boolean;
  spoiler?: boolean;
  reverse?: boolean;
  heat?: number;
  hump?: boolean;
  engines?: readonly number[];
  roll?: number;
  elevator?: number;
  flaps?: number;
}
const GROUND = 13.2;
/** Verkehrsflugzeug von der Seite, fliegt nach rechts. (x|y) ist die Rumpfmitte, L die Länge. */
function jet(g: Pen, x: number, y: number, L: number, o: JetOpts = {}): void {
  const k = L / 100;
  const engines = o.engines ?? [6];
  g.at(x, y, o.deg ?? 0, () => {
    const metal = ['#F4F6F8', '#D5DBE0', '#A7B0B9', '#6F7983'];
    const edge: Hex = '#4B545D';
    // Leitwerk hinten
    g.path([[-46.5, 4], [-51, 19.5], [-44.6, 19.5], [-31.5, 5]], { fill: g.grad(-51, 19, -33, 4, ['#3E79B0', '#24537F', '#1B3F62']), c: '#16324D', w: 0.2, close: true });
    g.line(-46, 6, -49.3, 19, '#ffffff', 0.25, { a: 0.3 });
    if (o.gear) {
      const wheels: ReadonlyArray<readonly [number, number]> = o.hump ? [[37, 1.7], [-9.5, 2], [-4.6, 2], [-0.6, 2]] : [[36, 1.6], [-7.6, 2.05], [-3.2, 2.05]];
      for (const [wx, r] of wheels) {
        g.line(wx, -4, wx, -GROUND + r, '#8D959E', 0.9);
        const h = wx < 10 ? clamp(o.heat ?? 0, 0, 1) : 0;
        if (h > 0) g.glow(wx, -GROUND + r, 7 + 5 * h, '#FF6A2B', 0.9 * h);
        wheel(g, wx, -GROUND + r, r, -(o.roll ?? 0) / (r * k), 0.42);
        if (h > 0) g.circle(wx, -GROUND + r, r * 0.6, { fill: mix('#7F2A14', '#FFD08A', h), a: 0.9 });
      }
    }
    // Rumpf
    const top: Pt[] = o.hump ? [[-50, 3.2], [-38, 5.1], [2, 5.3], [12, 7.4], [30, 8], [38, 7.2], [44, 4.2], [48.6, 1]] : [[-50, 3.2], [-38, 5.1], [30, 5.2], [40, 4.6], [45.4, 2.8], [49, 0.2]];
    const body = [...top, [50, -1.4], [47.6, -3], [42, -4.6], [34, -5.2], [-20, -5.2], [-36, -1.8], [-50, 1.8]] as Pt[];
    g.lift(0.7, () => g.smooth(body, { fill: g.vgrad(o.hump ? 8 : 5.3, -5.4, metal), c: edge, w: 0.18, close: true }), 0.35);
    g.clipPath(body, () => {
      g.fillBox(-52, -6, 52, -2.7, g.vgrad(-2.7, -6, [rgba('#7D8791', 0.55), rgba('#59626B', 0.75)]));
      g.fillBox(-52, o.hump ? 4.2 : 3.5, 52, o.hump ? 5 : 4.3, '#ffffff', 0.4);
    });
    for (let i = 0; i < 40; i++) {
      const wx = -33 + i * 1.8;
      if (wx > 38 || i === 12 || i === 27) continue;
      g.rect(wx, 1.5, 0.82, 1.25, { r: 0.35, fill: '#26323D' });
      if (o.hump && wx > 10 && wx < 34) g.rect(wx, 5.3, 0.82, 1.15, { r: 0.35, fill: '#26323D' });
    }
    for (const dx of [-11.4, 15.6, 39.4]) g.rect(dx, 0.7, 1.7, 3.6, { r: 0.4, c: '#8A939C', w: 0.16 });
    if (o.hump) g.path([[39.4, 6.3], [43, 4.5], [41, 4.2], [38, 5.5]], { fill: '#1C2833', close: true });
    else g.path([[42.2, 3.5], [45.6, 2.2], [43.6, 1.8], [40.6, 2.4]], { fill: '#1C2833', close: true });
    // Höhenleitwerk
    g.at(-41, 3.4, -(o.elevator ?? 0), () => g.path([[5, 0], [-6, 0.7], [-10.6, 0.5], [-7, -0.7]], { fill: g.vgrad(0.9, -0.9, ['#EDF0F3', '#8F99A3']), c: edge, w: 0.18, close: true }));
    // Triebwerke unter der Fläche
    for (const ex of engines) {
      g.path([[ex - 3, -3.4], [ex + 3.4, -3.4], [ex + 5, -5.6], [ex - 5, -5.6]], { fill: '#8E98A2', close: true });
      const open = o.reverse ? 2.4 : 0;
      g.smooth([[ex + 7, -4.9], [ex + 1, -4.2], [ex - 5 - open, -5.2], [ex - 8 - open, -6.6], [ex - 8 - open, -8.4], [ex - 4 - open, -10], [ex + 2, -10.9], [ex + 7, -10.2]], { fill: g.vgrad(-4.2, -10.9, ['#F2F4F6', '#C3CAD1', '#7C868F', '#59626B']), c: edge, w: 0.18, close: true });
      if (o.reverse) g.rect(ex - 1.6, -7.5, 2.4, 6, { fill: '#23282E' });
      g.ellipse(ex + 7, -7.5, 1, 2.8, { fill: '#14181C', c: '#E4E8EC', w: 0.5 });
      g.path([[ex - 8 - open, -6.7], [ex - 10.6 - open, -7.2], [ex - 10.6 - open, -7.9], [ex - 8 - open, -8.4]], { fill: '#4A525A', close: true });
    }
    // Tragfläche, zum Betrachter hin
    const wing: Pt[] = [[14, -3.2], [-12, 0.5], [-17.4, 0.7], [-10.4, -4.5], [4, -4.7]];
    if (o.flaps) g.path([[-10, -4.2], [-17, 0.4], [-19.6 - o.flaps * 0.03, -0.4 - o.flaps * 0.06], [-13.4 - o.flaps * 0.03, -5 - o.flaps * 0.07]], { fill: '#9AA4AE', c: edge, w: 0.18, close: true });
    g.lift(0.5, () => g.path(wing, { fill: g.grad(-14, 1, -4, -5, ['#F7F9FA', '#C2CAD1', '#87919B']), c: edge, w: 0.2, close: true }), 0.4);
    g.path([[-12, 0.5], [-17.4, 0.7], [-19, 3.4], [-17, 3.4]], { fill: '#2F6AA0', close: true });
    if (o.spoiler) for (const q of [0, 1, 2]) g.path([[-2 - q * 4, -2 + q * 0.9], [-4.4 - q * 4, -1.6 + q * 0.9], [-7 - q * 4, 2.6 + q * 0.9], [-5.6 - q * 4, 2.8 + q * 0.9]], { fill: g.vgrad(4, -2, ['#E7EBEE', '#8B959F']), c: edge, w: 0.16, close: true });
  }, k);
}

/** Kleines Propellerflugzeug, (x|y) Rumpfmitte. */
function propPlane(g: Pen, x: number, y: number, L: number, o: { deg?: number; roll?: number } = {}): void {
  g.at(x, y, o.deg ?? 0, () => {
    const edge: Hex = '#4B545D';
    g.path([[-47, 4], [-53, 22], [-43, 22], [-28, 5]], { fill: g.grad(-50, 20, -32, 4, ['#D44B52', '#932A33']), c: '#5E161D', w: 0.3, close: true });
    for (const [wx, wy] of [[24, -19], [-4, -19]]) {
      g.line(wx, -7, wx + (wx > 0 ? 2 : -2), wy, '#8D959E', 1.3);
      wheel(g, wx + (wx > 0 ? 2 : -2), wy, 4.2, -(o.roll ?? 0) / 1.6, 0.45);
    }
    g.lift(0.8, () => g.smooth([[-50, 5], [-24, 8], [-10, 16], [8, 16], [18, 8], [38, 6], [42, 0], [38, -7], [14, -9], [-16, -7], [-50, 2]], { fill: g.vgrad(16, -9, ['#FFFFFF', '#E4E8EC', '#A7B0B9', '#707A84']), c: edge, w: 0.3, close: true }), 0.35);
    g.path([[-9, 8], [-7, 14.4], [3, 14.4], [3, 8]], { fill: g.vgrad(15, 8, ['#CFE6F5', '#5D7F96']), close: true });
    g.path([[5, 8], [5, 14.4], [8.6, 14.4], [15, 8]], { fill: g.vgrad(15, 8, ['#CFE6F5', '#5D7F96']), close: true });
    g.line(-46, 3.6, 38, 1, '#D44B52', 1.6);
    g.path([[-42, 5], [-56, 5.8], [-52, 3.6], [-40, 3.4]], { fill: '#C6CCD2', c: edge, w: 0.25, close: true });
    g.line(-2, -7, 4, 16.6, '#A7B0B9', 1);
    block(g, 0, 17.6, 30, 3, 'white', { r: 1.4 });
    g.ellipse(44, 0, 1.2, 15, { fill: '#8FA0AE', a: 0.35 });
    g.circle(43, 0, 2.2, { fill: '#59616A' });
  }, L / 100);
}

/** Überschalljet von oben, Nase bei (x|y), fliegt nach rechts. */
function topJet(g: Pen, x: number, y: number, L: number, wing: string): void {
  g.at(x, y, 0, () => {
    const edge: Hex = '#3F4850';
    const half: Pt[] = wing === 'delta' ? [[-22, 2.2], [-46, 9], [-70, 27], [-84, 30], [-86, 3]] : wing === 'straight' ? [[-42, 3], [-44, 34], [-54, 34], [-58, 3]] : [[-34, 3], [-68, 34], [-76, 34], [-62, 3]];
    const tail: Pt[] = [[-84, 2.4], [-95, 14], [-101, 14], [-97, 2.4]];
    g.lift(1.6, () => {
      for (const s of [1, -1]) {
        const M = (p: readonly Pt[]) => p.map(([a, b]): Pt => [a, b * s]);
        if (wing !== 'delta') g.path(M(tail), { fill: g.vgrad(14 * s, 2 * s, ['#AEB7C0', '#DDE2E7']), c: edge, w: 0.35, close: true });
        g.path(M(half), { fill: g.vgrad(32 * s, 2 * s, s > 0 ? ['#C7CED5', '#EDF0F2'] : ['#8C96A0', '#C9D0D6']), c: edge, w: 0.35, close: true });
      }
    }, 0.45);
    for (const s of [1, -1]) block(g, -88, 4.4 * s, 20, 4.6, 'dark', { r: 1.6, flat: true });
    g.smooth([[0, 0], [-12, 2.4], [-30, 4], [-80, 4], [-98, 2.6], [-98, -2.6], [-80, -4], [-30, -4], [-12, -2.4]], { fill: g.vgrad(4, -4, ['#FFFFFF', '#DDE2E7', '#9BA5AF']), c: edge, w: 0.35, close: true });
    g.smooth([[-13, 0], [-18, 1.7], [-27, 1.7], [-31, 0], [-27, -1.7], [-18, -1.7]], { fill: g.vgrad(2, -2, ['#9CCBE8', '#24435A']), close: true });
    g.path([[-74, 0.5], [-97, 0.8], [-97, -0.8], [-74, -0.5]], { fill: '#2F6AA0', close: true });
  }, L / 100);
}

export const SCENES: Scenes = {
  'fluid-archimedes': (g, _p, s) => {
    const v = view<{ mode: string; bodyDensity: number; fluidDensity: number; ballastPct: number; depthM: number; state: string; submergedFrac: number; tiltRad: number; xOffsetM: number; ySurfaceM: number; splashEnergy: number }>(s, 'archimedes');
    const { fBuoyKn = 0, fWeightKn = 0, hydroPressBar = 1, submergedFrac = 0 } = s.metrics;
    const rho = v.fluidDensity ?? 1000;
    if (v.mode === 'submarine') {
      const depth = v.depthM ?? 12;
      const top = 78;
      const Y = (m: number) => top - m * 0.86;
      if (!g.print) {
        g.fillBox(g.L, top, g.R, g.T, g.vgrad(g.T, top, g.dark ? ['#0F1824', '#22384A'] : ['#CFE4F3', '#F3F8FA']));
        g.fillBox(g.L, g.B, g.R, top, g.vgrad(top, g.B, g.dark ? ['#1D5A7C', '#0E2E47', '#051320'] : ['#7DBBDD', '#3C86B4', '#1C4E78']));
        for (let i = 0; i < 7; i++) {
          const x = lerp(g.L, g.R, (i + 0.5) / 7) + 3 * Math.sin(g.clock * 0.4 + i);
          g.path([[x - 3, top], [x + 4, top], [x - 12, 20], [x - 26, 20]], { fill: g.vgrad(top, 24, [rgba('#ffffff', 0.13), rgba('#ffffff', 0)]), close: true });
        }
      }
      g.path(curve((t) => [lerp(g.L, g.R, t), top + 0.7 * Math.sin(t * 40 + g.clock * 1.6) + 0.4 * Math.sin(t * 73 - g.clock * 2)], 120), { c: '#DDF1FB', w: 0.5, a: 0.85 });
      const [cx, cy] = [80, clamp(Y(depth) - 5, 25, 76)];
      const fill = clamp((v.ballastPct ?? 50) / 100, 0, 1);
      const dir = v.state === 'sinking' ? -1 : v.state === 'floating' ? 1 : 0;
      // Rumpf im Schnitt
      const hull: Pt[] = [[38, 0], [34, 4.4], [24, 7], [-22, 7], [-34, 4], [-42, 0.8], [-42, -0.8], [-34, -4], [-22, -7], [24, -7], [34, -4.4]].map(([a, b]) => [cx + a, cy + b]);
      g.path([[cx - 4, cy + 6], [cx - 2, cy + 13], [cx + 10, cy + 13], [cx + 13, cy + 6]], { fill: g.vgrad(cy + 13, cy + 6, ['#7D8E9B', '#4A5A67']), c: '#1C262E', w: 0.3, close: true });
      rod(g, cx + 6, cy + 13, cx + 6, cy + 18, 0.8, 'steel');
      const turn = g.clock * 7;
      for (const q of [0, 1]) g.ellipse(cx - 43.6, cy, 0.9, 5.4 * Math.abs(Math.cos(turn + (q * Math.PI) / 2)) + 0.5, { fill: '#C79A4B' });
      g.path([[cx - 40, cy + 1], [cx - 42, cy + 7.6], [cx - 37, cy + 7.6], [cx - 32, cy + 3]], { fill: '#4A5A67', close: true });
      g.path([[cx - 40, cy - 1], [cx - 42, cy - 7.6], [cx - 37, cy - 7.6], [cx - 32, cy - 3]], { fill: '#36444F', close: true });
      g.lift(0.9, () => g.smooth(hull, { fill: g.vgrad(cy + 7, cy - 7, ['#93A5B2', '#5B6D7B', '#33424E']), c: '#1C262E', w: 0.35, close: true }), 0.4);
      g.rect(cx + 1, cy, 32, 8.6, { r: 1.6, fill: g.vgrad(cy + 4.3, cy - 4.3, ['#FFE9B8', '#C89850']), c: '#1C262E', w: 0.35 });
      for (const q of [-8, 1, 10]) g.line(cx + q, cy - 4.2, cx + q, cy + 4.2, '#7A5A2C', 0.3);
      for (const q of [-24.5, 25]) {
        g.rect(cx + q, cy, 13, 8.6, { r: 1.6, fill: '#E9F2F7', c: '#1C262E', w: 0.35 });
        g.clipRect(cx + q - 6.3, cy - 4.1, cx + q + 6.3, cy + 4.1, () => liquid(g, cx + q - 6.4, cy - 4.2, cx + q + 6.4, cy - 4.2 + 8.4 * fill, '#2F86C4', 0.25, g.clock), 1.4);
        g.handle(cx + q, cy - 4.2 + 8.4 * fill, 3.4, 'y', (_x, y) => ({ ballastPct: clamp(((y - cy + 4.2) / 8.4) * 100, 0, 100) }));
      }
      if (dir > 0) for (let i = 0; i < 16; i++) { const u = mod(g.clock * 0.5 + rnd(i, 4), 1); g.circle(cx + (i % 2 ? 25 : -24.5) + (rnd(i, 2) - 0.5) * 12, cy - 6 - u * 12, 0.4 + 0.6 * rnd(i, 6), { c: '#DDF1FB', w: 0.2, a: 1 - u }); }
      const f = 19 / 1210;
      g.arrow(cx + 1, cy + 7, 0, fBuoyKn * f, 'magnetic', '$F_A$', { at: [cx + 5, cy + 6 + fBuoyKn * f], align: 'left', size: 4.2, w: 1.2 });
      g.arrow(cx + 1, cy - 7, 0, -fWeightKn * f, 'lorentz', '$F_G$', { at: [cx + 5, cy - 6 - fWeightKn * f], align: 'left', size: 4.2, w: 1.2 });
      for (const m of [0, 20, 40, 60]) { g.line(150, Y(m), 153, Y(m), '#DDF1FB', 0.35); g.text(148.6, Y(m), `${m} m`, { size: 3.4, align: 'right', c: '#EAF5FB', halo: false }); }
      g.line(153, Y(0), 153, Y(60), '#DDF1FB', 0.35);
      g.text(cx - 24.5, cy + (cy > 60 ? -11 : 10.4), 'Ballasttank', { size: 3.4, c: '#EAF5FB', halo: false });
      head(g, dir < 0 ? 'Das U-Boot sinkt' : dir > 0 ? (depth < 0.5 ? 'Das U-Boot schwimmt' : 'Das U-Boot steigt') : 'Das U-Boot schwebt', `${g.n(depth, 0)} m tief, Druck ${g.n(hydroPressBar)} bar`);
      return {
        look: 'Das verdrängte Wasser trägt immer gleich stark. Mit Wasser in den Tanks wird das Boot schwerer, mit Luft leichter.',
        calc: `F_A = \\varrho\\,g\\,V = ${tx(fBuoyKn, 0)}\\,kN \\quad F_G = ${tx(fWeightKn, 0)}\\,kN`,
      };
    }
    // Klotz im Überlaufbecken
    const dens = v.bodyDensity ?? 700;
    const S = 26;
    const [x1, x2, y0, top] = [50, 116, 9, 60];
    bench(g, y0 - 1);
    const cx = 83 + (v.xOffsetM ?? 0) * S;
    const cy = Math.max(y0 + S / 2, top + (v.ySurfaceM ?? -0.3) * S);
    const ice = dens > 880 && dens < 950;
    const kind = ice ? 'Eis' : dens < 880 ? 'Holz' : dens < 1300 ? 'Kunststoff' : 'Stein';
    const deg = ((v.tiltRad ?? 0) * 180) / Math.PI;
    if (ice) g.at(cx, cy, deg, () => { g.rect(0, 0, S, S, { r: 1.4, fill: g.grad(-13, 13, 13, -13, ['#FFFFFF', '#CFE9F6', '#8CC1DE']), c: '#7FB2CF', w: 0.4 }); g.path([[-9, 9], [-3, 2], [-6, -8]], { c: '#ffffff', w: 0.5, a: 0.7 }); g.path([[4, 11], [8, 3], [5, -4]], { c: '#ffffff', w: 0.4, a: 0.6 }); });
    else block(g, cx, cy, S, S, kind === 'Holz' ? 'wood' : kind === 'Stein' ? '#8E8B84' : '#D9804A', { deg, r: 1 });
    liquid(g, x1 + 0.6, y0, x2 - 0.6, top, '#2F86C4', 0.35 + 2 * (v.splashEnergy ?? 0), g.clock);
    glass(g, (x1 + x2) / 2, (y0 + 72) / 2, x2 - x1, 72 - y0, { a: 0.55, r: 1 });
    // Überlauf in den Messbecher
    g.path([[x2, top + 1.4], [x2 + 9, top - 2.4], [x2 + 9, top - 5], [x2, top - 1.6]], { fill: '#9CC7E6', a: 0.5, c: '#6E9DBB', w: 0.3, close: true });
    const [jx, jw] = [136, 24];
    const level = (submergedFrac * S * S) / jw;
    liquid(g, jx - jw / 2 + 0.6, y0, jx + jw / 2 - 0.6, y0 + level, '#2F86C4', 0.15, g.clock);
    glass(g, jx, y0 + 16, jw, 32, { a: 0.55, r: 1 });
    note(g, jx, y0 + 40, 'verdrängtes');
    note(g, jx, y0 + 35.4, 'Wasser');
    g.text(jx, y0 + Math.max(4.4, level / 2), `${g.n(fBuoyKn, 2)} kN`, { size: 4.2, bold: true, c: '#ffffff', halo: false });
    const f = 24 / Math.max(fWeightKn, fBuoyKn, 6);
    g.arrow(cx - 4, cy, 0, fBuoyKn * f, 'magnetic', '$F_A$', { at: [cx - 7, cy + fBuoyKn * f - 1.4], align: 'right', size: 4.2, w: 1.2 });
    g.arrow(cx + 4, cy, 0, -fWeightKn * f, 'lorentz', '$F_G$', { at: [cx + 7, Math.max(cy - fWeightKn * f + 1.4, y0 + 2)], align: 'left', size: 4.2, w: 1.2 });
    g.handle(cx, cy, 11, 'y', (_x, y) => ({ bodyDensity: clamp(((top - y + S / 2) / S) * rho, 250, 2400) }));
    g.text(8, 60, kind, { size: 4.2, bold: true, align: 'left' });
    note(g, 8, 55, `${g.n(dens, 0)} kg/m³`, 'left');
    g.text(8, 44, 'Flüssigkeit', { size: 4.2, bold: true, align: 'left' });
    note(g, 8, 39, `${g.n(rho, 0)} kg/m³`, 'left');
    const sinks = dens > rho * 1.01;
    head(g, sinks ? 'Der Klotz geht unter' : `${g.n(submergedFrac * 100, 0)} % unter Wasser`, sinks ? 'dichter als die Flüssigkeit' : 'der Rest schaut heraus');
    return {
      look: 'Der Auftrieb ist genau so groß wie das Gewicht des verdrängten Wassers im Becher. Der Klotz sinkt so weit ein, bis beides passt.',
      calc: sinks ? `\\varrho_K = ${tx(dens, 0)} > \\varrho_W = ${tx(rho, 0)}\\,\\tfrac{kg}{m^3}` : `\\frac{\\varrho_K}{\\varrho_W} = \\frac{${tx(dens, 0)}}{${tx(rho, 0)}} = ${tx((dens / rho) * 100, 0)}\\,\\%`,
    };
  },

  'fluid-venturi': (g, p, s) => {
    const { v1Ms = 1, v2Ms = 2, p2Kpa = 100, cavitation = 0 } = s.metrics;
    const [d1, d2, Q, p1] = [num(p, 'd1Cm', 12), num(p, 'd2Cm', 6), num(p, 'flowLps', 16), num(p, 'p1Kpa', 140)];
    const cy = 25;
    const [r1, r2] = [d1 * 0.8, d2 * 0.8];
    const [a, b, c, d] = [58, 74, 96, 122];
    const r = (x: number) => (x < a ? r1 : x < b ? lerp(r1, r2, smooth01((x - a) / (b - a))) : x < c ? r2 : x < d ? lerp(r2, r1, smooth01((x - c) / (d - c))) : r1);
    const xs = curve((t) => [lerp(g.L, g.R, t), 0], 180).map((q) => q[0]);
    const wall: Pt[] = [...xs.map((x): Pt => [x, cy + r(x)]), ...xs.map((x): Pt => [x, cy - r(x)]).reverse()];
    // Druck als Wassersäule
    const tube = (x: number, kpa: number, side: number, own: boolean) => {
      const base = cy + r(x) - 0.4;
      const h = kpa * 0.16;
      liquid(g, x - 2.3, base, x + 2.3, base + h, '#2F86C4', 0.12, g.clock);
      glass(g, x, base + 20, 5.4, 40, { r: 0.6, a: 0.8 });
      g.text(x + side * 5, base + Math.max(h, 11) + 0.6, `${g.n(kpa, 0)} kPa`, { size: 5.2, bold: true, c: 'magnetic', align: side > 0 ? 'left' : 'right' });
      note(g, x + side * 5, base + Math.max(h, 11) - 5, 'Druck', side > 0 ? 'left' : 'right');
      if (own) g.handle(x, base + h, 3.2, 'y', (_x, y) => ({ p1Kpa: clamp((y - base) / 0.16, 105, 240) }));
    };
    tube(34, p1, 1, true);
    tube(85, p2Kpa, 1, false);
    // Rohr mit Wasser
    const lo = g.dark ? '#143A58' : '#8CC3E4';
    const hi = g.dark ? '#58B4EC' : '#2F7FB8';
    const G = g.ctx.createLinearGradient(g.X(a), 0, g.X(d), 0);
    for (let i = 0; i <= 12; i++) { const x = lerp(a, d, i / 12); G.addColorStop(i / 12, mix(lo, hi, clamp((r1 / r(x)) ** 2 - 1, 0, 6) / 6)); }
    g.path(wall, { fill: g.print ? '#E3EFF7' : G, close: true });
    // gleiche Zeitabstände: der Ort folgt aus dem durchgeflossenen Volumen
    const table = once(`vent|${d1}|${d2}|${Math.round(g.L)}|${Math.round(g.R)}`, () => {
      const t: number[] = [0];
      for (let i = 1; i < xs.length; i++) t.push(t[i - 1] + (xs[i] - xs[i - 1]) * r((xs[i] + xs[i - 1]) / 2) ** 2);
      return t;
    });
    const total = table[table.length - 1];
    const gap = r1 * r1 * 6.4;
    const n = Math.ceil(total / gap);
    const shift = phase('venturi', g.clock, (3 + Q * 0.55) * r1 * r1);
    for (let i = 0; i < n; i++) {
      const q = mod(i * gap + shift, n * gap);
      if (q > total) continue;
      let j = 1;
      while (j < table.length - 1 && table[j] < q) j++;
      const x = lerp(xs[j - 1], xs[j], (q - table[j - 1]) / (table[j] - table[j - 1] || 1));
      for (const f of [-0.78, -0.4, 0, 0.4, 0.78]) g.circle(x, cy + f * r(x), 0.72, { fill: '#ffffff', a: 0.92 });
    }
    if (cavitation > 0.5) for (let i = 0; i < 46; i++) { const u = mod(g.clock * 1.6 + rnd(i, 2), 1); const x = lerp(b - 3, d - 4, u); g.circle(x, cy + (rnd(i, 5) - 0.5) * 1.7 * r(x), 0.5 + 1.1 * rnd(i, 7) * Math.sin(u * Math.PI), { fill: '#ffffff', a: 0.55 }); }
    for (const q of [1, -1]) {
      g.path(xs.map((x): Pt => [x, cy + q * (r(x) + 0.7)]), { c: g.dark ? '#7FA3BC' : '#6E9DBB', w: 1.4 });
      g.path(xs.map((x): Pt => [x, cy + q * (r(x) + 1)]), { c: '#ffffff', w: 0.3, a: 0.5 });
    }
    const f = 30 / Math.max(v2Ms, 1);
    g.arrow(20, cy, Math.max(v1Ms * f, 1.6), 0, 'motion', '', { w: 1.3 });
    g.arrow(70, cy, 30, 0, 'motion', '', { w: 1.3 });
    note(g, 24, cy - r1 - 5, `${g.n(v1Ms)} m/s`, 'center', 'motion');
    g.text(85, cy - r2 - 6.4, `${g.n(v2Ms)} m/s`, { size: 4.2, bold: true, c: 'motion' });
    note(g, 152, cy - r1 - 5, `Rohr ${g.n(d1, 0)} cm, Engstelle ${g.n(d2)} cm`, 'right');
    g.handle(85, cy - r2, 3.4, 'y', (_x, y) => ({ d2Cm: clamp((cy - y) / 0.8, 3, Math.min(14, d1 - 0.5)) }));
    head(g, `${g.n(v2Ms / Math.max(v1Ms, 0.01))}-mal so schnell`, cavitation > 0.5 ? 'so wenig Druck, dass das Wasser verdampft' : 'und trotzdem weniger Druck in der Engstelle');
    return {
      look: cavitation > 0.5 ? 'Der Druck fällt fast auf null. Das Wasser kocht kalt, und es bilden sich Dampfblasen. Schiffsschrauben gehen daran kaputt.' : 'Durch die enge Stelle muss gleich viel Wasser, darum fließt es dort schneller. Für das Tempo braucht es Energie, und die fehlt dann beim Druck.',
      calc: `v_2 = v_1\\,\\frac{A_1}{A_2} = ${tx(v1Ms, 2)}\\,\\tfrac{m}{s} \\cdot ${tx((d1 / d2) ** 2, 2)} = ${tx(v2Ms, 2)}\\,\\tfrac{m}{s}`,
    };
  },

  'fluid-reynolds': (g, p, s) => {
    const { reNumber = 1000, cw = 0.4, dragN = 0 } = s.metrics;
    const shape = String(p.shape);
    const K = 8;
    const [cx, cy] = [46, 44];
    const kind: Wake = shape === 'airfoil' ? 'glatt' : reNumber < 1000 ? 'ordnung' : reNumber > 200000 && cw < 0.4 ? 'schmal' : 'chaos';
    const R = shape === 'plate' ? 1.12 : 1;
    const [x0, x1] = [Math.floor((g.L - cx) / K) - 0.5, Math.ceil((g.R - cx) / K) + 0.5];
    const ys = Array.from({ length: 19 }, (_, i) => (i - 9) * 0.5 + 0.02);
    const P = ([x, y]: Pt): Pt => [cx + x * K, cy + y * K];
    const ink = airInk(g);
    g.clipRect(g.L, 13, g.R, 79, () => {
      if (kind === 'glatt') {
        const f = foilFlow(makeFoil(0, 0, 0.24));
        const lines = once(`drop|${x0}|${x1}`, () => trace((x, y) => f((x - 0.7) * 1.05, y * 1.05), x0, x1, ys, 0.08, 900));
        const sh = phase('drop', g.clock, 1.4 + num(p, 'vMs', 12) * 0.05);
        lines.forEach((l, i) => {
          g.path(l.map(P), { c: ink, w: 0.5, a: 0.75 });
          for (let q = mod(sh, 3); q < l.length * 0.08; q += 3) { const pt = l[Math.floor(q / 0.08)]; if (pt && i % 2) g.circle(...P(pt), 0.7, { fill: 'electric' }); }
        });
      } else {
        const film = once(`smoke|${kind}|${R}|${x0}|${x1}`, () => smokeFilm(kind, R, ys, x0, x1));
        const now = film[Math.floor(mod(phase('smoke', g.clock, 14 + num(p, 'vMs', 12) * 0.7), film.length))];
        now.forEach((l, i) => {
          const mid = 1 - Math.abs(i - 9) / 9;
          thread(g, l, P, 1.3, mid > 0.72 ? 'electric' : ink, mid > 0.72 ? 0.62 : 0.46, 0.45 + 0.45 * mid);
        });
      }
    });
    if (shape === 'plate') block(g, cx, cy, 2.6, 17.4, 'steel', { r: 0.4, side: true });
    else if (shape === 'airfoil') g.lift(0.8, () => g.path(makeFoil(0, 0, 0.24).body.map(([x, y]): Pt => P([x / 1.05 + 0.7, y / 1.05])), { fill: g.vgrad(cy + 5, cy - 5, ['#FBE3A0', '#DDB24B', '#8C6623']), c: '#5A3F12', w: 0.3, close: true }));
    else g.lift(0.8, () => g.circle(cx, cy, K, { fill: shape === 'cylinder' ? g.vgrad(cy + K, cy - K, ['#F6DE9E', '#CFA145', '#8C6623']) : g.radial(cx, cy, K, ['#FFF7DE', '#F6DE9E', '#CFA145', '#8C6623'], cx - 3, cy + 3.4), c: '#5A3F12', w: 0.3 }));
    const order = ['sphere', 'cylinder', 'plate', 'airfoil'];
    g.tap(cx, cy, 9, { shape: order[(order.indexOf(shape) + 1) % 4] });
    const re = reNumber >= 10000 ? Math.round(reNumber / 1000) * 1000 : Math.round(reNumber / 10) * 10;
    const len = clamp(dragN * 3, 3, 46);
    g.arrow(cx + (shape === 'plate' ? 2 : K * 0.4), cy, len + 4, 0, 'lorentz', '', { w: 1.4 });
    g.text(8, 7, `Widerstand ${g.n(dragN, dragN < 1 ? 2 : 1)} N`, { size: 4.2, bold: true, c: 'lorentz', align: 'left' });
    head(g, `Re = ${g.hide ? '?' : big(re)}`, kind === 'glatt' ? 'die Luft liegt überall an' : kind === 'ordnung' ? 'geordnete Wirbel lösen sich abwechselnd' : kind === 'schmal' ? 'die Luft klebt länger, der Wirbelschleier wird schmal' : 'hinter dem Körper wirbelt alles durcheinander');
    return {
      look: kind === 'glatt' ? 'Die Tropfenform führt die Luft hinten sanft zusammen. Fast keine Wirbel, darum fast kein Widerstand.' : kind === 'ordnung' ? 'Zähe Luft bleibt ordentlich: Oben und unten löst sich abwechselnd ein Wirbel. Tippe auf den Körper für eine andere Form.' : 'Schnelle, dünne Luft kommt hinten nicht mehr herum. Die Wirbel kosten Energie, und das spürt man als Widerstand.',
      calc: `F_W = c_W\\,A\\,\\tfrac{1}{2}\\varrho v^2 = ${tx(cw, 2)} \\cdot 0{,}05\\,m^2 \\cdot ${tx(0.5 * 1.225 * num(p, 'vMs', 12) ** 2, 0)}\\,Pa = ${tx(dragN, 2)}\\,N`,
    };
  },

  'aero-airfoil': (g, p, s) => {
    const { cL = 0.8, liftKn = 0, dragKn = 0, mach = 0.2, alphaEffDeg = 6, stalled = 0 } = s.metrics;
    const v = view<{ camber: number; flapsDeg: number; visMode: string; vUpperMs: number; vLowerMs: number }>(s, 'airfoil');
    const flaps = v.flapsDeg ?? 0;
    const al = alphaEffDeg * RAD;
    const camber = clamp((v.camber ?? 0.04) + flaps * 0.0016, 0, 0.12);
    const sup = mach >= 1;
    const K = 17;
    const [cx, cy] = [86, 43];
    const P = ([x, y]: Pt): Pt => [cx + x * K, cy + y * K];
    const [x0, x1] = [(g.L - cx) / K - 0.2, (g.R - cx) / K + 0.2];
    const foil = makeFoil(al, camber, 0.1, stalled > 0.5 ? 0.45 : 1);
    const id = `${alphaEffDeg.toFixed(2)}|${camber.toFixed(3)}|${stalled}|${x0.toFixed(1)}|${x1.toFixed(1)}`;
    const mode = v.visMode ?? 'dye';
    const beta = Math.sqrt(Math.max(0.05, mach * mach - 1));
    // Oberflächen für die Überschallrechnung (Störungen laufen auf Machlinien weg)
    const surf = (x: number, side: number): number => {
      const q = clamp((x + 2) / 4, 0, 1);
      return -Math.sin(al) * (q - 0.5) * 4 + (4 * camber * q * (1 - q) + side * 0.32 * q * (1 - q)) * 2.2;
    };
    const f = foilFlow(foil);
    const [yb, yt] = [(g.B - cy) / K, (80 - cy) / K];
    if (!g.print) {
      pixels(g, `foil|${sup ? mach.toFixed(2) : ''}|${id}|${mode === 'speed'}|${g.dark}`, g.L, g.B, g.R, 80, 300, (X, Y, o) => {
        const [x, y] = [(X - cx) / K, (Y - cy) / K];
        const fade = smooth01((yt - y) / 0.5);
        if (sup) {
          const sd = y > surf(clamp(x, -2, 2), 0) ? 1 : -1;
          const xi = x - Math.abs(y - surf(clamp(x, -2, 2), 0)) * beta;
          if (xi < -2 || xi > 2) return;
          tint(((sd * (surf(xi + 0.03, sd) - surf(xi - 0.03, sd))) / 0.06 / beta) * 2.4, o, 0.62 * fade);
          return;
        }
        const u = f(x, y);
        if (!u) return;
        const V2 = u[0] * u[0] + u[1] * u[1];
        if (mode === 'speed') {
          const t = clamp(Math.sqrt(V2) - 1, -1, 1);
          [o[0], o[1], o[2]] = t > 0 ? [232, 156, 40] : [70, 92, 128];
          o[3] = clamp(Math.abs(t) * 1.3, 0, 0.75) * fade;
        } else tint((1 - V2) * 0.95, o, (stalled > 0.5 ? 0.4 : 0.66) * fade);
      });
    }
    // Stromlinien, Punkte einer Reihe sind gleichzeitig gestartet
    const n = 17;
    const ys = Array.from({ length: n }, (_, i) => lerp(yb + 0.1, yt - 0.25, (i + 0.5) / n));
    const dt = 0.05;
    const lines = once(`fl|${sup ? mach.toFixed(2) : ''}|${id}`, () => sup ? ys.map((y0) => curve((t): Pt => {
      const x = lerp(x0, x1, t);
      const sd = y0 > 0 ? 1 : -1;
      const xi = x - Math.abs(y0) * beta;
      return [x, y0 + (xi < -2 ? 0 : surf(Math.min(xi, 2), sd) - surf(-2, sd))];
    }, Math.round((x1 - x0) / dt))) : trace(f, x0, x1, ys, dt, 420));
    const ink = airInk(g);
    const sh = phase('foil', g.clock, 1.1 + mach * 1.2);
    g.clipRect(g.L, g.B, g.R, 79.5, () => {
    for (const l of lines) g.path(l.map(P), { c: ink, w: 0.42, a: 0.62 });
    for (const l of lines) for (let q = mod(sh, 1.7); q < l.length * dt; q += 1.7) { const pt = l[Math.floor(q / dt)]; if (pt) g.circle(...P(pt), 0.78, { fill: g.dark ? '#ffffff' : '#1F4E70' }); }
    });
    const shape = sup ? [...curve((t): Pt => [lerp(-2, 2, t), surf(lerp(-2, 2, t), 1)], 40), ...curve((t): Pt => [lerp(2, -2, t), surf(lerp(2, -2, t), -1)], 40)] : foil.body;
    if (stalled > 0.5) {
      // abgelöste Strömung über der Oberseite
      const [nx, ny] = P([-1.75 * Math.cos(al), 1.75 * Math.sin(al) + 0.28]);
      const [tx0, ty0] = P([2 * Math.cos(al), -2 * Math.sin(al)]);
      const zone: Pt[] = [[nx, ny], [nx + 24, ny + 7], [nx + 60, ny + 8], [g.R + 4, ny + 4], [g.R + 4, ty0 - 9], [tx0 + 18, ty0 - 4], [tx0, ty0]];
      g.smooth(zone, { fill: g.dark ? '#1B232B' : '#EEF1F2', a: 0.93, close: true });
      for (let i = 0; i < 9; i++) {
        const u = mod(g.clock * 0.16 + i / 9, 1);
        const x = lerp(nx + 10, g.R + 2, u);
        const y = lerp(ny + 1, (ny + ty0) / 2, clamp(u * 2, 0, 1)) + (rnd(i, 3) - 0.5) * 13 * u;
        const r = 2.4 + 5 * u;
        g.path(curve((t) => { const a = t * 11 - g.clock * 3 + i; return [x + r * t * Math.cos(a), y + r * t * Math.sin(a) * 0.8]; }, 44), { c: ink, w: 0.5, a: 0.85 * Math.min(1, u * 6) });
      }
    }
    if (flaps > 1) {
      const hm = 1.6 * camber;
      const [hx, hy] = P([1.5 * Math.cos(al) + hm * Math.sin(al), -1.5 * Math.sin(al) + hm * Math.cos(al)]);
      g.at(hx, hy, -alphaEffDeg - flaps * 0.8, () => g.path([[0, 1.5], [17, 0], [0, -1.3]], { fill: g.vgrad(2, -2, ['#EDF0F3', '#8D959E']), c: '#3E454D', w: 0.25, close: true }));
    }
    g.lift(0.9, () => g.path(shape.map(P), { fill: g.vgrad(cy + 9, cy - 9, ['#FFFFFF', '#D3D9DF', '#8D959E', '#59616A']), c: '#2F363D', w: 0.35, close: true }));
    const nose = P([-1.95 * Math.cos(al), 1.95 * Math.sin(al)]);
    g.handle(nose[0], nose[1], 4, 'y', (_x, y) => ({ alphaDeg: clamp(Math.asin(clamp((y - cy) / (1.95 * K), -0.4, 0.45)) / RAD - num(p, 'windDirDeg', 0), -8, 24) }));
    // Kräfte im gleichen Maßstab
    const [fx, fy] = P([-0.9 * Math.cos(al), 0.9 * Math.sin(al)]);
    const len = clamp(cL * 24, -30, 31);
    g.arrow(fx, fy, 0, len, 'electric', '', { w: 1.6 });
    const dl = (len * dragKn) / Math.max(Math.abs(liftKn), 0.01);
    if (Math.abs(dl) > 0.6) g.arrow(fx, fy, clamp(Math.abs(dl), 0, 40), 0, 'lorentz', '', { w: 1.2 });
    g.text(fx + 4, fy + clamp(len - 3, -24, 30), 'Auftrieb', { size: 4.2, bold: true, c: 'electric', align: 'left' });
    if (!g.print && stalled < 0.5) {
      g.text(cx + 16, cy + 20, mode === 'speed' ? 'schnelle Luft' : 'Sog', { size: 4.2, bold: true, c: mode === 'speed' ? 'ink' : 'magnetic', align: 'left' });
      if (al > 0.02 || sup) g.text(cx - 14, cy - 14, mode === 'speed' ? 'langsame Luft' : 'Überdruck', { size: 4.2, bold: true, c: mode === 'speed' ? 'ink' : 'lorentz', align: 'left' });
    }
    head(g, stalled > 0.5 ? 'Strömung reißt ab' : `${g.n(liftKn, 0)} kN Auftrieb`, stalled > 0.5 ? `zu steil angestellt: ${g.n(alphaEffDeg, 0)}°` : `trägt ${g.n(liftKn / 9.81, liftKn < 100 ? 1 : 0)} Tonnen, Widerstand ${dragKn < liftKn * 0.1 ? 'nur ' : ''}${g.n(dragKn, dragKn < 10 ? 1 : 0)} kN`, stalled > 0.5 ? 'lorentz' : 'electric');
    return {
      look: stalled > 0.5 ? 'Die Luft schafft den steilen Bogen nicht mehr und löst sich oben ab. Der Auftrieb bricht ein, der Widerstand steigt stark.' : sup ? 'Schneller als der Schall: Die Luft wird erst an der Stoßfront gewarnt. Druck und Sog laufen schräg nach außen weg.' : 'Der Flügel lenkt die Luft nach unten. Oben läuft sie schneller und saugt, die Punkte kommen dort sogar früher hinten an.',
      calc: `F_A = c_A\\,\\tfrac{1}{2}\\varrho v^2 A = ${tx(liftKn, 0)}\\,kN \\quad (c_A = ${tx(cL, 2)})`,
    };
  },

  'fluid-magnus': (g, _p, s) => {
    const { fMagnusN = 0, deflectM = 0 } = s.metrics;
    const v = view<{ bodyType: string; vMs: number; spinRpm: number; pts: Array<[number, number]> }>(s, 'magnus2d');
    const body = v.bodyType ?? 'soccer';
    const [rpm, vMs] = [v.spinRpm ?? 0, v.vMs ?? 24];
    const rad = body === 'tennis' ? 0.0335 : body === 'flettner' ? 0.14 : 0.11;
    const S = clamp(((rpm * TAU) / 60) * rad / vMs, -1.7, 1.7);
    const [cx, cy, K] = [110, 50, 14];
    // Luft kommt von oben (Ball fliegt nach oben): Strömung um 90° gedreht
    const P = ([x, y]: Pt): Pt => [cx + y * K, cy - x * K];
    const half = Math.min(3.3, (g.R - cx) / K);
    const [x0, x1] = [-(g.T - cy) / K - 0.2, (cy - g.B) / K + 0.2];
    const flowS = spinFlow(S);
    const key = `${S.toFixed(3)}|${half.toFixed(2)}|${x0.toFixed(1)}|${x1.toFixed(1)}`;
    if (!g.print) pixels(g, `mag|${key}`, cx - half * K, g.B, cx + half * K, g.T, 150, (X, Y, o) => {
      const [y, x] = [(X - cx) / K, (cy - Y) / K];
      const u = flowS(x, y);
      if (u) tint((1 - u[0] ** 2 - u[1] ** 2) * 0.6, o, 0.5 * smooth01((half - Math.abs(y)) / 0.9));
    });
    const lines = once(`magl|${key}`, () => trace(flowS, x0, x1, Array.from({ length: 13 }, (_, i) => ((i - 6) / 6.4) * half + 0.01), 0.05, 420));
    const sh = phase('magnus', g.clock, 1 + vMs * 0.05);
    for (const l of lines) {
      g.path(l.map(P), { c: airInk(g), w: 0.46, a: 0.7 });
      for (let q = mod(sh, 1.6); q < l.length * 0.05; q += 1.6) { const pt = l[Math.floor(q / 0.05)]; if (pt) g.circle(...P(pt), 0.75, { fill: g.dark ? '#ffffff' : '#1F4E70' }); }
    }
    // Ball
    const turn = phase('ball', g.clock, clamp(rpm / 330, -4, 4));
    const white = body === 'soccer';
    g.lift(1.2, () => g.circle(cx, cy, K, { fill: body === 'flettner' ? g.radial(cx, cy, K, ['#F1F3F5', '#C6CCD2', '#7F8790'], cx - 5, cy + 5) : white ? g.radial(cx, cy, K * 1.05, ['#FFFFFF', '#F1F1EE', '#C9C8C2', '#8F8D86'], cx - 5, cy + 6) : g.radial(cx, cy, K * 1.05, ['#F6FBA8', '#DCEB4E', '#AEBF27', '#6F7B12'], cx - 5, cy + 6), c: '#2F3338', w: 0.35 }));
    g.clipCircle(cx, cy, K - 0.2, () => g.at(cx, cy, turn / RAD, () => {
      const pent = (x: number, y: number, r: number, rot: number, sq = 1) => g.at(x, y, rot, () => g.path(curve((t) => [r * sq * Math.cos(t * TAU), r * Math.sin(t * TAU)], 5), { fill: '#23272C', close: true }));
      if (white) {
        pent(0, 0, 4.4, 0);
        for (let i = 0; i < 5; i++) {
          const a = i * 72;
          const [c, d] = [Math.cos(a * RAD), Math.sin(a * RAD)];
          g.line(4.4 * c, 4.4 * d, 8.6 * c, 8.6 * d, '#23272C', 0.4);
          for (const q of [-1, 1]) { const b = (a + q * 36) * RAD; g.line(8.6 * c, 8.6 * d, 10.6 * Math.cos(b), 10.6 * Math.sin(b), '#23272C', 0.4); }
          pent(12.8 * Math.cos((a + 36) * RAD), 12.8 * Math.sin((a + 36) * RAD), 4, a + 36, 0.55);
        }
      } else if (body === 'tennis') for (const q of [-1, 1]) g.path(curve((t) => [q * (16 - 9.5 * Math.sin(t * Math.PI)), lerp(-14, 14, t)], 30), { c: '#FBFBEF', w: 1 });
      else { g.line(0, 0, 13, 0, '#C22F45', 1.2); g.circle(0, 0, 3, { fill: '#59616A' }); }
    }));
    if (!g.print && white) g.ellipse(cx - 5.4, cy + 6.6, 3.4, 2, { deg: 38, fill: '#ffffff', a: 0.6 });
    if (Math.abs(rpm) > 20) {
      const w = Math.sign(rpm);
      const a1 = w > 0 ? 142 : 38;
      g.ellipse(cx, cy, K + 3, K + 3, { c: 'motion', w: 0.9, from: 38, to: 142 });
      const e = a1 * RAD;
      g.arrow(cx + (K + 3) * Math.cos(e - (w * 6 * RAD)), cy + (K + 3) * Math.sin(e - (w * 6 * RAD)), -w * 3.6 * Math.sin(e), w * 3.6 * Math.cos(e), 'motion', '', { w: 1.3 });
    }
    const len = clamp(fMagnusN * (body === 'flettner' ? 0.9 : body === 'tennis' ? 12 : 4.6), -30, 30);
    g.arrow(cx, cy, len + Math.sign(len) * 8, 0, 'electric', '', { w: 1.8 });
    if (Math.abs(rpm) > 20) {
      const d = Math.sign(fMagnusN);
      g.text(clamp(cx + d * 27, 80, 140), 28, 'Luft schneller, Sog', { size: 3.4, c: 'magnetic', bold: true });
    }
    // Flugbahn von oben, Tor in 22 m
    const u = 2.15;
    const [fx, fy] = [31, 8];
    if (body !== 'flettner') {
      g.rect(fx, fy + 28, 46, 60, { r: 2, fill: g.dark ? '#1D3325' : '#B9D3A6' });
      for (let i = 0; i < 6; i += 2) g.fillBox(fx - 23, fy - 2 + i * 10, fx + 23, fy + 8 + i * 10, '#ffffff', g.dark ? 0.03 : 0.12);
      const gy = fy + 22 * u;
      g.rect(fx, gy + 2.4, 7.32 * u, 4.4, { c: '#ffffff', w: 0.6 });
      g.line(fx - 23, gy, fx + 23, gy, '#ffffff', 0.4, { a: 0.8 });
      g.line(fx, fy + 2, fx, gy, '#ffffff', 0.4, { dash: true, a: 0.7 });
      const path = (v.pts ?? []).map(([a, b]): Pt => [clamp(fx + b * u, fx - 21, fx + 21), fy + 2 + (a / 22) * (gy - fy - 2)]);
      g.path(path, { c: 'electric', w: 1 });
      const at = path[Math.floor(mod(g.clock * 0.55, 1.25) * path.length)] ?? path[path.length - 1];
      if (at) g.circle(at[0], at[1], 1.7, { fill: '#ffffff', c: '#23272C', w: 0.35 });
      note(g, fx, fy - 5, 'Schuss von oben, 22 m');
    } else {
      g.smooth([[31, 62], [38, 48], [38, 22], [35, 12], [27, 12], [24, 22], [24, 48]], { fill: g.grad(24, 0, 38, 0, ['#E8ECEF', '#B7BFC7']), c: '#4B545D', w: 0.4, close: true });
      for (const y of [46, 24]) { g.circle(31, y, 3.4, { fill: g.radial(31, y, 3.4, ['#ffffff', '#9BA5AF']), c: '#3F4850', w: 0.3 }); g.line(31, y, 31 + 3.4 * Math.cos(turn), y + 3.4 * Math.sin(turn), '#C22F45', 0.6); }
      g.arrow(31, 35, Math.sign(fMagnusN) * 16, 0, 'electric', '', { w: 1.4 });
      note(g, 31, 3, 'Schiff mit zwei Rotoren');
    }
    head(g, `${g.n(Math.abs(fMagnusN))} N zur Seite`, body === 'flettner' ? 'Wind schiebt über drehende Zylinder' : `${g.n(Math.abs(deflectM))} m daneben gezirkelt`);
    return {
      look: Math.abs(rpm) < 20 ? 'Ohne Drehung strömt die Luft links und rechts gleich. Der Ball fliegt geradeaus. Gib ihm Drall.' : 'Auf einer Seite dreht sich die Oberfläche mit der Luft mit, dort strömt sie schneller und saugt. Der Ball biegt zu dieser Seite ab.',
      calc: `s = \\tfrac{1}{2}\\,\\frac{F}{m}\\,t^2 = ${tx(Math.abs(deflectM))}\\,m \\quad (t = ${tx(22 / vMs, 2)}\\,s)`,
    };
  },

  'cap-wind-turbine': (g, p, s) => {
    const { pElecMw = 0, cp = 0, pWindMw = 1, rpm = 0, stormBrake = 0 } = s.metrics;
    const [wind, R] = [num(p, 'windMs', 11), num(p, 'bladeRadiusM', 65)];
    const ground = 17;
    g.outdoors(ground);
    const m = 0.345;
    for (const [i, x, y, w] of [[0, 30, 66, 30], [1, 118, 90, 26], [2, 150, 70, 24]]) cloud(g, mod(x + g.clock * wind * 0.08 + i * 3 - g.L, g.R - g.L + 40) + g.L - 20, y, w, 0.55);
    hills(g, ground, 13, 2);
    for (const [x, h] of [[10, 7], [18, 5.6], [58, 6.4], [126, 6], [g.R - 6, 7]]) tree(g, x, ground - 0.6, h);
    const hub = (R + 30) * m;
    const [cx, cy] = [88, ground + hub];
    const r = R * m;
    // Kölner Dom als Vergleich
    const dom: Hex = g.dark ? '#3B4A57' : '#8FA3AF';
    const dx = 143;
    const H = 157 * m;
    for (const q of [-4.2, 4.2]) g.path([[dx + q - 3.2, ground], [dx + q - 3, ground + H * 0.56], [dx + q - 1.7, ground + H * 0.66], [dx + q, ground + H], [dx + q + 1.7, ground + H * 0.66], [dx + q + 3, ground + H * 0.56], [dx + q + 3.2, ground]], { fill: g.vgrad(ground + H, ground, [mix(dom, '#ffffff', 0.12), dom]), close: true });
    g.path([[dx - 2, ground], [dx - 2, ground + 14], [dx, ground + 21], [dx + 2, ground + 14], [dx + 2, ground]], { fill: mix(dom, '#000000', 0.12), close: true });
    note(g, dx, ground + H + 4, 'Kölner Dom');
    // Luftschlauch: hinter dem Rotor langsamer und breiter
    let ax = 0;
    for (let i = 0; i < 30; i++) ax = cp / (4 * (1 - ax) ** 2);
    const after = 1 - 2 * ax;
    const wide = (x: number) => lerp(Math.sqrt(1 - ax), Math.sqrt((1 - ax) / Math.max(after, 0.3)), smooth01((x - cx + 44) / 88));
    const speed = wind * 0.9 + 3;
    for (let i = 0; i < 26; i++) {
      const f = (i + 0.5) / 13 - 1;
      const q = mod(g.clock * speed * 0.035 + rnd(i, 4), 1);
      const x = lerp(cx - 62, cx + 50, q);
      const l = (x < cx ? 1 : after) * (3 + wind * 0.55);
      g.path([[x - l, cy + f * r * wide(x - l)], [x, cy + f * r * wide(x)]], { c: g.dark ? '#BFE0F5' : '#4C86AC', w: 0.55, a: 0.75 * Math.sin(q * Math.PI) });
    }
    // Turm, Gondel, Rotor (leicht schräg gesehen)
    g.shadow(cx + 3, ground, 9, 1, 0.5);
    g.path([[cx - 1.7, ground], [cx - 0.9, cy], [cx + 1.1, cy], [cx + 1.9, ground]], { fill: g.grad(cx - 1.7, 0, cx + 1.9, 0, ['#FFFFFF', '#E3E7EA', '#A1ABB4']), c: '#7C868F', w: 0.18, close: true });
    block(g, cx + 2.6, cy + 0.6, 8.4, 3, 'white', { r: 1.2 });
    const turn = phase('rotor', g.clock, (rpm / 60) * TAU * 1.4);
    const sq = 0.5;
    const slim = lerp(1, 0.35, clamp(num(p, 'pitchDeg', 2) / 85 + stormBrake, 0, 1));
    g.ellipse(cx - 2, cy, r * sq, r, { c: g.dark ? '#BFD3E0' : '#6E8A9C', w: 0.25, dash: true, a: 0.6 });
    for (let i = 0; i < 3; i++) {
      const a = turn + (i * TAU) / 3 + 0.35;
      const B = (q: number, w: number): Pt => [cx - 2 + sq * (Math.cos(a) * q * r - Math.sin(a) * w), cy + Math.sin(a) * q * r + Math.cos(a) * w];
      const w = r * 0.052 * slim;
      g.smooth([B(0.03, w * 0.5), B(0.2, w * 1.5), B(0.6, w * 0.8), B(1, w * 0.12), B(1, -w * 0.12), B(0.6, -w * 0.3), B(0.2, -w * 0.5), B(0.03, -w * 0.5)], { fill: g.vgrad(cy + r, cy - r, ['#FFFFFF', '#E9EDF0', '#B4BDC5']), c: '#7C868F', w: 0.16, close: true });
    }
    g.ellipse(cx - 2.4, cy, 1.5, 1.9, { fill: g.radial(cx - 2.4, cy, 2, ['#ffffff', '#AEB7C0'], cx - 3, cy + 0.6), c: '#7C868F', w: 0.16 });
    g.handle(cx - 2, cy + r, 3.4, 'y', (_x, y) => ({ bladeRadiusM: clamp((y - ground - 30 * m) / (2 * m), 25, 90) }));
    g.dim(cx + 17 + r * 0.3, ground, cx + 17 + r * 0.3, cy + r, `${g.n(2 * R + 30, 0)} m`, -2);
    g.arrow(cx - 60, cy, 12, 0, 'motion', '', { w: 1.2 });
    g.text(cx - 54, cy - 5, `${g.n(wind, 0)} m/s`, { size: 4.2, bold: true, c: 'motion' });
    if (cp > 0.03) note(g, cx + 38, cy + 9, `dahinter ${g.n(wind * after, 0)} m/s`, 'center', 'motion');
    // Was der Wind hat, was herauskommt
    const [bx, bw, by] = [8, 144, 10];
    g.rect(bx + bw / 2, by, bw, 6, { r: 1.4, fill: g.dark ? '#2C4A5E' : '#B7D3E4' });
    if (pElecMw > 0.005) g.clipRect(bx, by - 3, bx + bw, by + 3, () => g.fillBox(bx, by - 3, bx + (bw * pElecMw) / Math.max(pWindMw, 0.01), by + 3, 'electric'), 1.4);
    g.line(bx + bw * 0.593, by - 4, bx + bw * 0.593, by + 4, 'ink', 0.6);
    g.text(bx + bw * 0.593 + 2, by, 'mehr als 59 % geht nie', { size: 3.4, align: 'left', halo: false });
    note(g, bx + bw, by - 6.4, `Im Wind steckt ${g.n(pWindMw)} MW`, 'right', 'ink');
    head(g, stormBrake > 0.5 ? 'Sturm: abgeschaltet' : pElecMw < 0.005 ? 'Zu wenig Wind' : `${g.n(pElecMw, 2)} MW Strom`, stormBrake > 0.5 ? 'die Blätter stehen, sonst bricht die Anlage' : pElecMw < 0.005 ? 'der Rotor läuft erst ab 3 m/s an' : `reicht gerade für ${g.hide ? '?' : big(Math.round((pElecMw * 1000) / 0.4 / 100) * 100)} Haushalte`, stormBrake > 0.5 ? 'lorentz' : 'electric');
    return {
      look: stormBrake > 0.5 ? 'Ab 25 m/s drehen sich die Blätter aus dem Wind und der Rotor steht. So bleibt die Anlage heil.' : 'Der Rotor bremst den Wind und nimmt ihm Energie. Ganz anhalten darf er ihn nicht, sonst käme keine neue Luft nach.',
      calc: `P_{Wind} = \\tfrac{1}{2}\\varrho\\,\\pi R^2 v^3 = ${tx(pWindMw)}\\,MW \\quad \\text{doppelter Wind} \\Rightarrow 8\\text{-fache Leistung}`,
    };
  },

  'cap-reentry': (g, p, s) => {
    const { altKm = 120, vNowKms = 7.8, gLoad = 0, shieldTempC = 80 } = s.metrics;
    const v = view<{ outcome: string; corridorPts: Array<[number, number]> }>(s, 'capReentry');
    const out = v.outcome ?? 'flying';
    const [ang, vIn, ld] = [num(p, 'entryAngleDeg', 6.2), num(p, 'vEntryKms', 7.8), num(p, 'liftToDrag', 0.28)];
    g.night('#04070D', '#0A1626');
    const day = 1 - smooth01((altKm - 12) / 62);
    if (!g.print) {
      stars(g, Math.round(90 * (1 - day)));
      g.fillBox(g.L, g.B, g.R, g.T, g.vgrad(g.T, 6, [rgba('#0C2A52', 0.9 * day), rgba('#2E77B8', 0.9 * day), rgba('#A9D3EE', 0.95 * day)]));
      // Erdrand mit Lufthülle und Wolken, einmal gerechnet
      const [ex, ey, er] = [80, -190, 203];
      const cell = (i: number, j: number) => rnd(i + j * 61, 5);
      const soft = (x: number, y: number) => {
        const [i, j] = [Math.floor(x), Math.floor(y)];
        const [u, w] = [smooth01(x - i), smooth01(y - j)];
        return lerp(lerp(cell(i, j), cell(i + 1, j), u), lerp(cell(i, j + 1), cell(i + 1, j + 1), u), w);
      };
      const wave = (x: number, y: number) => { const q = soft(x * 0.5, y * 0.5); return 0.5 * soft(x + 2 * q, y) + 0.28 * soft(x * 2.1 + 9, y * 2.1 + 2 * q) + 0.15 * soft(x * 4.3, y * 4.3 + 5) + 0.07 * soft(x * 9, y * 9); };
      pixels(g, `limb|${Math.round(g.L)}|${Math.round(g.R)}|${Math.round(g.B)}`, g.L, g.B, g.R, 46, 640, (x, y, o) => {
        const d = Math.hypot(x - ex, y - ey) - er;
        if (d > 0) {
          const q = clamp(1 - d / 26, 0, 1);
          [o[0], o[1], o[2]] = [lerp(18, 226, q ** 7), lerp(62, 244, q ** 4), lerp(140, 255, q ** 1.6)];
          o[3] = 0.95 * q ** 2.6;
          return;
        }
        // schräger Blick: zum Rand hin wird alles flach zusammengedrückt
        const deep = Math.sqrt(clamp(-d / 34, 0, 1));
        const c = smooth01((wave((x - ex) / (4 + 9 * deep) + 40, deep * 9 + 3) - 0.46) / 0.26) * 0.85;
        const h = (1 - deep) ** 1.6;
        [o[0], o[1], o[2]] = [lerp(lerp(14, 120, h), 240, c), lerp(lerp(52, 190, h), 247, c), lerp(lerp(96, 236, h), 252, c)];
        o[3] = 1;
      });
    }
    const [cx, cy] = [112, 56];
    const heat = out === 'safe' ? 0 : out === 'skip' ? 0.05 : clamp((shieldTempC - 500) / 1900, 0, 1);
    const deg = out === 'safe' ? -90 : out === 'skip' ? 14 : -16;
    const { ctx } = g;
    if (heat > 0.02) g.at(cx, cy, deg, () => {
      // Plasmahülle: heiße Stoßfront vorn, Schweif hinten
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const fl = 1 + 0.05 * Math.sin(g.clock * 31) + 0.04 * Math.sin(g.clock * 53);
      for (let i = 0; i < 10; i++) {
        const q = i / 9;
        const w = lerp(23, 9.6, q);
        const L2 = lerp(104, 26, q ** 0.8) * (0.45 + 0.55 * heat) * fl;
        const c0 = q < 0.5 ? mix('#B02A6A', '#FF6A2E', q * 2) : mix('#FF6A2E', '#FFF0C8', q * 2 - 1);
        const al = (0.13 + 0.17 * q) * (0.35 + 0.65 * heat);
        g.smooth([[13.4 - q * 0.8, 0], [10.4, w * 0.62], [2, w], [-L2 * 0.35, w * 0.86], [-L2, w * 0.1], [-L2, -w * 0.1], [-L2 * 0.35, -w * 0.86], [2, -w], [10.4, -w * 0.62]], { fill: g.grad(14, 0, -L2, 0, [rgba(mix(c0, '#ffffff', 0.4), al * 1.5), rgba(c0, al), rgba(c0, al * 0.45), rgba(c0, al * 0.12), rgba(c0, 0)]), close: true });
      }
      ctx.restore();
      g.glow(9, 0, 24, '#FFB060', 0.8 * heat);
      for (let i = 0; i < 22; i++) { const u = mod(g.clock * 1.7 + rnd(i, 3), 1); g.circle(-6 - u * 76 * (0.4 + heat), (rnd(i, 5) - 0.5) * 24 * (1 - u * 0.4), 0.55 * (1 - u) + 0.1, { fill: '#FFE3A8', a: heat * (1 - u) }); }
    });
    if (out === 'safe') {
      for (const q of [-14, 0, 14]) {
        const [px, py] = [cx + q, 86 - Math.abs(q) * 0.22];
        for (let i = 0; i <= 4; i++) g.line(cx, cy + 9, px - 8 + i * 4, py, '#E8E4DA', 0.2);
        g.path([...curve((t) => [px + 8.4 * Math.cos(t * Math.PI), py + 7.4 * Math.sin(t * Math.PI)] as Pt, 26), ...curve((t) => [px - 8.4 + 16.8 * t, py - 1.1 * Math.abs(Math.sin(t * Math.PI * 4))] as Pt, 24)], { fill: g.grad(px - 8, 0, px + 8, 0, ['#FF9A5C', '#E8552F', '#FFFFFF', '#E8552F', '#A5321A']), c: '#7A2413', w: 0.2, close: true });
      }
    }
    const crumble = out === 'burnup';
    g.at(cx, cy, deg, () => {
      // Kapsel, Hitzeschild in Flugrichtung
      g.path([[6, 9.4], [-9, 4.2], [-11, 3.2], [-11, -3.2], [-9, -4.2], [6, -9.4]], { fill: g.vgrad(9.4, -9.4, ['#F2F4F5', '#C9CFD5', '#7C868F']), c: '#2F363D', w: 0.3, close: true });
      for (const y of [4.6, 0, -4.6]) g.line(5.6, y * 1.8, -9, y * 0.8, '#7C868F', 0.2);
      g.circle(-1.4, 2.6, 1.3, { fill: '#1C2833', c: '#DDE2E7', w: 0.35 });
      block(g, -12, 0, 2.2, 5.2, 'dark', { r: 0.5, flat: true });
      g.path([[6, 9.9], ...curve((t) => [6 + 3.6 * Math.sin(t * Math.PI), 9.9 - 19.8 * t] as Pt, 24)], { fill: mix('#3B2F28', heat > 0.6 ? '#FFE2B0' : '#FF7A32', heat * 0.92), c: '#1B1512', w: 0.3, close: true });
      if (crumble) for (let i = 0; i < 26; i++) { const [dx, dy, l] = [-6 - rnd(i, 2) * 58, (rnd(i, 3) - 0.5) * 26, 2 + 7 * rnd(i, 4)]; g.line(dx, dy, dx - l, dy * 1.05, mix('#FFE3A8', '#FF7A32', rnd(i, 5)), 0.4 + 0.7 * rnd(i, 6), { a: 0.85 }); g.glow(dx, dy, 2.6, '#FFC46B', 0.8); }
    }, 1.12);
    // Einflugkorridor für genau diese Werte
    const zones = once(`korr|${vIn}|${ld}`, () => {
      const end = (a0: number): number => {
        let [V, ga, h, T] = [vIn * 1000, -a0 * RAD, 120000, 353];
        for (let i = 0; i < 2600; i++) {
          const rho = 1.225 * Math.exp(-h / 7200);
          const D = (0.5 * rho * V * V) / 320;
          const gl = 9.81 * (6371000 / (6371000 + h)) ** 2;
          const Te = Math.max(350 ** 4, (1.83e-4 * Math.sqrt(rho / 2.2) * V ** 3) / (0.85 * 5.67e-8)) ** 0.25;
          const dt = 0.25;
          V = Math.max(150, V + (-D - gl * Math.sin(ga)) * dt);
          ga = clamp(ga + ((D * ld - (gl - (V * V) / (6371000 + h)) * Math.cos(ga)) / V) * dt, -1.31, 0.44);
          h += V * Math.sin(ga) * dt;
          T += (Te - T) * 0.22 * dt;
          if (T > 2673 || (D * Math.hypot(1, ld)) / 9.81 > 14.5) return 1;
          if (h > 125000 && ga > 0.009) return -1;
          if (h < 10000) return 0;
        }
        return 0;
      };
      return Array.from({ length: 47 }, (_, i) => end(2.2 + i * 0.2));
    });
    const [ox, oy, rr] = [14, 40, 34];
    const A = (a: number) => -a * 4.6 * RAD;
    if (!g.print) g.rect(35, 24, 58, 42, { r: 3, fill: '#0A121C', a: 0.72 });
    g.line(ox, oy, ox + 40, oy, 'faint', 0.3, { dash: true });
    zones.forEach((z, i) => {
      const a0 = 2.2 + (i - 0.5) * 0.2;
      g.path([[ox, oy], [ox + rr * Math.cos(A(a0)), oy + rr * Math.sin(A(a0))], [ox + rr * Math.cos(A(a0 + 0.21)), oy + rr * Math.sin(A(a0 + 0.21))]], { fill: z === 0 ? 'motion' : z < 0 ? 'magnetic' : 'lorentz', a: z === 0 ? 0.6 : 0.34, close: true });
    });
    const mid = (z: number) => { const l = zones.map((q, i) => [q, i] as const).filter(([q]) => q === z); return l.length > 2 ? 2.2 + ((l[0][1] + l[l.length - 1][1]) / 2) * 0.2 : null; };
    for (const [z, t, c] of [[-1, 'prallt ab', 'magnetic'], [0, 'richtig', 'motion'], [1, 'zu steil', 'lorentz']] as const) { const m = mid(z); if (m) g.text(ox + (rr + 1.6) * Math.cos(A(m)), oy + (rr + 1.6) * Math.sin(A(m)), t, { size: 3.4, bold: true, c, align: 'left' }); }
    g.arrow(ox, oy, rr * Math.cos(A(ang)), rr * Math.sin(A(ang)), 'ink', '', { w: 1.1 });
    g.handle(ox + rr * Math.cos(A(ang)), oy + rr * Math.sin(A(ang)), 3.4, 'xy', (x, y) => ({ entryAngleDeg: clamp(Math.atan2(oy - y, x - ox) / RAD / 4.6, 2.2, 11.5) }));
    g.text(ox - 5, 6.4, `Eintrittswinkel ${g.n(ang)}°`, { size: 3.4, align: 'left' });
    const T = Math.round(shieldTempC / 10) * 10;
    head(g, out === 'safe' ? 'Sicher am Fallschirm' : out === 'burnup' ? 'Zu steil: verglüht' : out === 'skip' ? 'Zu flach: abgeprallt' : `${g.hide ? '?' : big(T)} °C am Schild`, `${g.n(vNowKms, vNowKms < 1 ? 2 : 1)} km/s in ${g.n(altKm, 0)} km Höhe${gLoad > 0.3 && out !== 'safe' ? `, ${g.n(gLoad)} g` : ''}`, out === 'burnup' || out === 'skip' ? 'lorentz' : 'electric');
    return {
      look: out === 'skip' ? 'Zu flach angeflogen: Die dünne Luft trägt die Kapsel, und sie springt wieder ins All wie ein Stein auf dem Wasser.' : out === 'burnup' ? 'Zu steil angeflogen: Die Kapsel kommt zu schnell in dichte Luft. Hitze und Kräfte werden zu groß.' : 'Nicht Reibung macht die Hitze, sondern die Luft, die vor dem Schild schlagartig zusammengedrückt wird.',
      calc: `E_{kin} = \\tfrac{1}{2} v^2 \\cdot m = ${tx(0.5 * vNowKms ** 2)}\\,MJ \\text{ je Kilogramm}`,
    };
  },

  'aero-ground-effect': (g, p, s) => {
    const { phiGround = 1, dragSavingPct = 0 } = s.metrics;
    const [hb, AR] = [num(p, 'heightSpanFrac', 0.25), num(p, 'aspectRatio', 9.5)];
    const lets = p.winglets !== false;
    const ground = 13;
    g.outdoors(ground, 'none');
    if (!g.print) {
      hills(g, ground, 8, 4);
      g.fillBox(g.L, g.B, g.R, ground, g.vgrad(ground, g.B, g.dark ? ['#3A3E44', '#1C1E22'] : ['#B0B4BA', '#878B92']));
      g.path([[100, ground], [108, ground], [112, g.B], [96, g.B]], { fill: '#ffffff', a: 0.5, close: true });
      for (const q of [-1, 1]) g.line(104 + q * 44, ground, 104 + q * 60, g.B, '#ffffff', 0.7, { a: 0.6 });
    }
    const B = Math.min(74, 80 / (hb + 0.16));
    const half = B / 2;
    const cx = 104;
    const cy = ground + hb * B;
    // Randwirbel und ihre Spiegelbilder am Boden
    const G = 0.75 * B * num(p, 'cL', 0.95) * (lets ? 0.82 : 1);
    const vort: ReadonlyArray<readonly [number, number, number]> = [[cx + half * 0.94, cy, 1], [cx - half * 0.94, cy, -1], [cx + half * 0.94, 2 * ground - cy, -1], [cx - half * 0.94, 2 * ground - cy, 1]];
    const vel = (x: number, y: number): Pt => {
      let [u, w] = [0, 0];
      for (const [vx, vy, d] of vort) { const [dx, dy] = [x - vx, y - vy]; const r2 = dx * dx + dy * dy + 5; u -= (d * G * dy) / r2; w += (d * G * dx) / r2; }
      return [u, w];
    };
    const c = g.dark ? '#A9D8F5' : '#2C7CB0';
    for (let i = 0; i < 300; i++) {
      const life = mod(g.clock * 0.42 + rnd(i, 9), 1);
      let x = cx + (rnd(i, 1) - 0.5) * 124;
      let y = ground + 0.6 + rnd(i, 2) * 84;
      const pts: Pt[] = [];
      const steps = Math.round(life * 26);
      for (let q = 0; q < steps; q++) { const [u, w] = vel(x, y); x += u * 0.16; y = Math.max(ground + 0.3, y + w * 0.16); if (q > steps - 9) pts.push([x, y]); }
      const sp = Math.hypot(...vel(x, y));
      if (pts.length > 2 && sp > 0.35) g.path(pts, { c, w: 0.6, a: clamp(sp / 2, 0.15, 1) * Math.sin(life * Math.PI) ** 0.6 });
    }
    // Flugzeug von vorn, auf 54 Einheiten Spannweite gezeichnet und passend skaliert
    g.shadow(cx, ground - 0.4, half * 1.05, 2.4, 0.6 * (1 - 0.55 * clamp(hb, 0, 1)));
    const chord = 1.6 + 9 / AR;
    const metal = ['#FFFFFF', '#D5DBE0', '#8E98A2'];
    g.at(cx, cy, 0, () => {
      g.path([[-0.55, 5], [-0.35, 14], [0.35, 14], [0.55, 5]], { fill: '#2F6AA0', c: '#1B3F62', w: 0.2, close: true });
      for (const q of [-1, 1]) {
        g.path([[q * 1.5, 5.8], [q * 9.5, 6.8], [q * 9.5, 6.3], [q * 1.5, 4.8]], { fill: '#A7B0B9', close: true });
        g.lift(0.6, () => g.path([[q * 2, -0.6 + chord / 2], [q * 27, 1.5], [q * 27, 1], [q * 2, -0.9 - chord / 2]], { fill: g.vgrad(2, -2, metal), c: '#4B545D', w: 0.2, close: true }), 0.4);
        if (lets) g.path([[q * 27, 1], [q * 28.3, 5.4], [q * 27.7, 5.4], [q * 26.4, 1.6]], { fill: '#2F6AA0', close: true });
        const ex = q * 9.4;
        g.circle(ex, -2.2, 2.1, { fill: g.vgrad(0, -4.4, metal), c: '#4B545D', w: 0.2 });
        g.circle(ex, -2.2, 1.55, { fill: '#14181C' });
        for (let i = 0; i < 9; i++) { const a = g.clock * 9 + (i * TAU) / 9; g.line(ex, -2.2, ex + 1.45 * Math.cos(a), -2.2 + 1.45 * Math.sin(a), '#7F8A94', 0.18); }
        g.circle(ex, -2.2, 0.4, { fill: '#C6CCD2' });
      }
      g.lift(0.5, () => g.ellipse(0, 1.6, 3.8, 4, { fill: g.radial(0, 1.6, 4.2, ['#FFFFFF', '#E4E8EC', '#A1ABB4', '#6F7983'], -1.4, 3.4), c: '#4B545D', w: 0.2 }), 0.4);
      g.path([[-2.2, 3.2], [-1.7, 4.3], [1.7, 4.3], [2.2, 3.2]], { fill: '#1C2833', close: true });
      g.line(0, 3.2, 0, 4.3, '#8E98A2', 0.2);
    }, B / 54);
    for (const q of [-1, 1]) g.tap(cx + q * (half + 1), cy + 3, 4, { winglets: !lets });
    g.handle(cx, cy + 1, 6, 'y', (_x, y) => { const q = clamp(y - 1 - ground, 2, 76); return { heightSpanFrac: clamp(q < 68 ? q / 74 : (0.16 * q) / (80 - q), 0.08, 1.5) }; });
    const dx = cx - half - 9;
    if (hb * B > 5) g.dim(dx, ground, dx, cy, `${g.n(hb, 2)} Spannweiten`, 2);
    const near = phiGround < 0.985;
    head(g, `${g.n(dragSavingPct, 0)} % gespart`, near ? 'weniger Widerstand durch die Wirbel' : lets ? 'nur durch die hochgebogenen Flügelspitzen' : 'der Boden ist zu weit weg');
    return {
      look: near ? 'Unter dem Flügel ist hoher Druck, oben Sog. An den Spitzen wirbelt die Luft herum. Der Boden steht den Wirbeln im Weg, das spart Kraft.' : 'An den Flügelspitzen strömt Luft von unten nach oben und wirbelt. Zieh das Flugzeug nach unten und schau, was der Boden macht.',
      calc: `\\frac{h}{b} = ${tx(hb, 2)} \\;\\Rightarrow\\; \\text{Wirbel-Widerstand auf } ${tx(phiGround * 100, 0)}\\,\\%${lets ? ' \\text{, Winglets sparen weitere } 15\\,\\%' : ''}`,
    };
  },

  'aero-flight-stability': (g, p, s) => {
    const { staticMarginPct = 12, stable = 1, pitchDeg = 0 } = s.metrics;
    const cg = num(p, 'cgPctMac', 26);
    const trim = num(p, 'trimDeg', 0);
    g.outdoors(-30, 'none');
    cloud(g, mod(40 - g.clock * 6 - g.L, g.R - g.L + 60) + g.L - 30, 74, 34, 0.7);
    cloud(g, mod(130 - g.clock * 6 - g.L, g.R - g.L + 60) + g.L - 30, 20, 44, 0.6);
    const L = 128;
    const kk = L / 100;
    const [cx, cy] = [82, 53];
    // Flügeltiefe im Bild: von x = 14 bis −17,4 im Flugzeugmaß
    const X = (pct: number) => (14 - (31.4 * pct) / 100) * kk;
    const pit = clamp(pitchDeg, -24, 24);
    const [gx, gy] = [cx + X(cg), cy - 1.2];
    // Drehung um den Schwerpunkt
    const [co, si] = [Math.cos(pit * RAD), Math.sin(pit * RAD)];
    const at = (x: number, y: number): Pt => [gx + x * co - y * si, gy + x * si + y * co];
    const [jx, jy] = at(-X(cg), 1.2);
    jet(g, jx, jy, L, { deg: pit, elevator: trim * 2 });
    const [nx, ny] = at(X(38) - X(cg), 0);
    g.arrow(nx, ny, 0, 24, 'magnetic', 'Auftrieb', { w: 1.6, size: 4.2, at: [nx - 3, ny + 21], align: 'right' });
    g.arrow(gx, gy, 0, -26, 'lorentz', 'Gewicht', { w: 1.6, size: 4.2, at: [gx + 3, gy - 23], align: 'left' });
    g.circle(nx, ny, 2.2, { fill: 'magnetic', c: '#ffffff', w: 0.5 });
    g.circle(gx, gy, 3, { fill: '#ffffff', c: '#14181C', w: 0.4 });
    for (const q of [0, 180]) g.path([[gx, gy], ...curve((t) => [gx + 3 * Math.cos((q + 90 * t) * RAD), gy + 3 * Math.sin((q + 90 * t) * RAD)] as Pt, 10)], { fill: '#14181C', close: true });
    g.handle(gx, gy, 4.4, 'x', (x) => ({ cgPctMac: clamp(((14 - (x - cx) / kk) / 31.4) * 100, 14, 54) }));
    // Vergleich: Kugel in der Mulde oder auf dem Hügel
    const [bx, by] = [132, 13];
    const up = stable > 0.5 ? 1 : -1;
    const hill = (x: number) => up * (x * x) / 26;
    const off = clamp(pitchDeg * 0.45, -9, 9);
    g.path([...curve((t) => { const x = lerp(-14, 14, t); return [bx + x, by + hill(x) - 2.4 + (up < 0 ? 6 : 0)] as Pt; }, 30), [bx + 14, 2], [bx - 14, 2]], { fill: g.dark ? '#33424E' : '#B9C6CF', c: 'soft', w: 0.35, close: true });
    g.circle(bx + off, by + hill(off) + (up < 0 ? 6 : 0) - 0.1, 2.3, { fill: g.radial(bx + off, by + hill(off) + (up < 0 ? 6 : 0), 2.4, ['#FFF3CF', '#E5A92E', '#A97413'], bx + off - 0.8, by + hill(off) + 1), c: '#694607', w: 0.2 });
    const m = Math.abs(staticMarginPct);
    head(g, stable > 0.5 ? 'Fliegt stabil' : 'Kippt weg', `Schwerpunkt liegt ${g.n(m, 0)} % der Flügeltiefe ${staticMarginPct >= 0 ? 'vor' : 'hinter'} dem Auftrieb`, stable > 0.5 ? 'electric' : 'lorentz');
    return {
      look: stable > 0.5 ? 'Das Gewicht zieht vor dem Auftrieb. Hebt sich die Nase, drückt der Auftrieb sie wieder herunter, wie eine Kugel in der Mulde.' : 'Das Gewicht sitzt hinter dem Auftrieb. Jede kleine Störung wird größer, wie bei einer Kugel auf dem Hügel.',
      calc: `x_{NP} - x_{SP} = 38\\,\\% - ${tx(cg, 0)}\\,\\% = ${tx(staticMarginPct, 0)}\\,\\%${staticMarginPct > 0 ? ' > 0' : ' \\le 0'}`,
    };
  },

  'aero-supersonic': (g, p, s) => {
    const { mach = 1.6, machAngleDeg = 90, cdWave = 0 } = s.metrics;
    const wing = String(p.wingType);
    g.outdoors(-40, 'none');
    cloud(g, 40, 18, 40, 0.4);
    cloud(g, 130, 84, 34, 0.35);
    cloud(g, 24, 62, 26, 0.3);
    const [x0, y0] = [118, 45];
    const fast = mach > 1.001;
    const c = 9;
    const step = 1;
    const c0 = g.dark ? '#BFE0F5' : '#2C74A3';
    const mu = machAngleDeg * RAD;
    if (fast) {
      const far = 220;
      g.path([[x0, y0], [x0 - far * Math.cos(mu), y0 + far * Math.sin(mu)], [x0 - 260, y0 + far], [x0 - 260, y0 - far], [x0 - far * Math.cos(mu), y0 - far * Math.sin(mu)]], { fill: g.grad(x0, y0, x0 - 110, y0, [rgba(g.col('electric'), 0.26), rgba(g.col('electric'), 0.03)]), close: true });
    }
    const t0 = mod(g.clock * 0.9, step);
    for (let i = 0; i < 26; i++) {
      const tau = t0 + i * step;
      const x = x0 - mach * c * tau;
      const a = 0.85 * Math.exp(-tau / 11) + 0.08;
      g.circle(x, y0, c * tau, { c: c0, w: 0.55, a });
      if (i < 7) g.circle(x, y0, 0.55, { fill: c0, a });
    }
    if (fast) {
      for (const q of [-1, 1]) g.line(x0, y0, x0 - 200 * Math.cos(mu), y0 + q * 200 * Math.sin(mu), 'electric', 0.9 + clamp(mach - 1, 0, 1) * 0.5);
      if (machAngleDeg < 80) g.angle(x0, y0, 26, 180, 180 + machAngleDeg, '', 'electric');
      const m = (180 + machAngleDeg / 2) * RAD;
      g.text(x0 + 33 * Math.cos(m), y0 + 33 * Math.sin(m), `${g.n(machAngleDeg, 0)}°`, { size: 4.2, bold: true, c: 'electric' });
      const [hx, hy] = [x0 - 42 * Math.cos(mu), y0 + 42 * Math.sin(mu)];
      g.handle(hx, hy, 3.6, 'xy', (x, y) => ({ mach: clamp(1 / Math.sin(clamp(Math.atan2(Math.abs(y - y0), Math.max(x0 - x, 0.1)), 0.34, 1.56)), 1, 3) }));
    }
    topJet(g, x0, y0, 34, wing);
    g.arrow(x0 + 4, y0, clamp(mach * 10, 5, 30), 0, 'motion', '', { w: 1.4 });
    const order = ['straight', 'swept', 'delta'];
    g.tap(x0 - 18, y0, 9, { wingType: order[(order.indexOf(wing) + 1) % 3] });
    g.text(152, 10, `Wellenwiderstand ${g.n(cdWave * 1000, 0)} ‰`, { size: 4.2, bold: true, align: 'right' });
    note(g, 152, 5, `${wing === 'delta' ? 'Deltaflügel' : wing === 'swept' ? 'gepfeilte Flügel' : 'gerade Flügel'}, zum Wechseln antippen`, 'right');
    head(g, `Mach ${g.n(mach, 2)}`, `${g.hide ? '?' : big(mach * 1225)} km/h in Bodennähe`);
    return {
      look: !fast ? 'Jeder Kreis ist Schall, der sich ausbreitet. Er ist schneller als das Flugzeug, vorne rücken die Kreise nur zusammen.' : mach < 1.08 ? 'Das Flugzeug fliegt genau so schnell wie sein Schall. Alle Wellen stauen sich an der Nase, das ist die Schallmauer.' : 'Das Flugzeug überholt seinen eigenen Schall. Alle Kreise liegen auf einem Kegel, und wo der vorbeikommt, knallt es.',
      calc: fast ? `\\sin\\mu = \\frac{c}{v} = \\frac{1}{${tx(mach, 2)}} \\;\\Rightarrow\\; \\mu = ${tx(machAngleDeg, 0)}^\\circ` : `v = ${tx(mach, 2)} \\cdot 340\\,\\tfrac{m}{s} = ${tx(mach * 340, 0)}\\,\\tfrac{m}{s} < c`,
    };
  },

  'aero-rto-brake': (g, _p, s) => {
    const { usedM = 0, remM = 0, brakeTempC = 75, overrun = 0, stopped = 0 } = s.metrics;
    const v = view<{ phase: string; aircraft: string; aircraftLabel: string; v1Kts: number; vRKts: number; vNowKts: number; vGroundKts: number; altM: number; pitchDeg: number; runwayM: number; fThrustKn: number; fBrakeKn: number; fWeightKn: number; reverserOn: boolean; spoilersOn: boolean; surface: string; flapsDeg: number }>(s, 'aircraftRto');
    const ph = v.phase ?? 'roll';
    const kt = v.vGroundKts ?? 0;
    const runway = v.runwayM ?? 2400;
    const ground = 30;
    const small = v.aircraft === 'c172';
    const L = small ? 46 : v.aircraft === 'b747' ? 116 : v.aircraft === 'a350' ? 108 : 98;
    const alt = v.altM ?? 0;
    const air = ph === 'climb' || ph === 'approach' || ph === 'flare' || alt > 0.5;
    g.outdoors(ground, 'gras');
    const back = usedM * 0.12;
    cloud(g, mod(50 - back * 0.4 - g.L, g.R - g.L + 60) + g.L - 30, 80, 30, 0.6);
    hills(g, ground, 9, 3, back);
    for (let i = 0; i < 5; i++) tree(g, mod(i * 47 - usedM * 0.4 - g.L, g.R - g.L + 30) + g.L - 15, ground, 6 + (i % 3));
    // Startbahn, läuft mit dem gerollten Weg
    if (!g.print) {
      const wet = v.surface === 'ice' ? ['#D6E6EF', '#9DB6C4'] : v.surface === 'wet' ? ['#4B5762', '#262E36'] : g.dark ? ['#44484E', '#25282C'] : ['#9B9FA6', '#73777E'];
      g.fillBox(g.L, 17, g.R, ground - 1, g.vgrad(ground - 1, 17, wet));
    }
    g.line(g.L, ground - 1.4, g.R, ground - 1.4, '#ffffff', 0.5, { a: 0.85 });
    g.line(g.L, 17.4, g.R, 17.4, '#ffffff', 0.7, { a: 0.85 });
    for (let i = 0; i < 9; i++) { const x = mod(i * 26 - usedM * 1.2 - g.L, 234) + g.L - 20; g.fillBox(x, 21.4, x + 13, 22.8, '#ffffff', 0.9); }
    const px = 82;
    const braking = ph === 'abort' || ph === 'rollout' || (ph === 'overrun' && kt > 1);
    const heat = clamp((brakeTempC - 260) / 900, 0, 1);
    const roll = usedM * 1.2;
    const lift = air ? clamp(alt * 0.3, 0, 30) : 0;
    const wy = ground - 4.4;
    if (small) propPlane(g, px, wy + 23.2 * (L / 100) + lift, L, { deg: v.pitchDeg ?? 0, roll });
    else {
      const k = L / 100;
      g.shadow(px, wy - 0.2, L * 0.48 * (1 - lift / 70), 1.6, 0.6 * (1 - lift / 50));
      jet(g, px, wy + GROUND * k + lift, L, { deg: v.pitchDeg ?? 0, gear: alt < 60, roll, heat: braking || stopped ? heat : 0, hump: v.aircraft === 'b747', engines: v.aircraft === 'b747' ? [14, -3] : [6], reverse: braking && Boolean(v.reverserOn), spoiler: (braking || stopped > 0.5) && Boolean(v.spoilersOn), flaps: v.flapsDeg });
      const ey = wy + (GROUND - 7.6) * k;
      if (braking && v.reverserOn && kt > 25) for (let i = 0; i < 16; i++) { const u = mod(g.clock * 1.6 + i / 16, 1); const q = i % 2 ? 1 : -0.6; const [rx, ry, rr] = [px + (5 + u * 26) * k, ey + q * (4 + u * 9) * k, (1.2 + 4.4 * u) * k]; g.circle(rx, ry, rr, { fill: g.radial(rx, ry, rr, [rgba('#F2F6F9', 0.42 * (1 - u)), rgba('#F2F6F9', 0.16 * (1 - u)), rgba('#F2F6F9', 0)]) }); }
      if (braking && kt > 5) for (let i = 0; i < 9; i++) { const u = mod(g.clock * 1.4 + rnd(i, 2), 1); const r = 1 + 4 * u; const [sx, sy] = [px - (6 + u * 30) * k, wy + r * 0.6]; g.circle(sx, sy, r, { fill: g.radial(sx, sy, r, [rgba('#E9EDF0', 0.4 * (1 - u)), rgba('#E9EDF0', 0)]) }); }
    }
    const W = Math.max(v.fWeightKn ?? 1, 1);
    if (braking && (v.fBrakeKn ?? 0) > 1) { const l = clamp(((v.fBrakeKn ?? 0) / W) * 62, 4, 40); g.arrow(px - 4, wy + 1, -l, 0, 'lorentz', '', { w: 1.6 }); g.text(px - 6 - l, wy + 6, 'Bremskraft', { size: 4.2, bold: true, c: 'lorentz', align: 'right' }); }
    else if (!stopped && (v.fThrustKn ?? 0) > 1 && ph !== 'approach' && ph !== 'flare') { const l = clamp(((v.fThrustKn ?? 0) / W) * 62, 4, 30); const y = wy + (small ? 8 : (GROUND - 7.6) * (L / 100)) + lift; const x = px + (small ? 20 : 0.15 * L); g.arrow(x, y, l, 0, 'motion', '', { w: 1.6 }); g.text(x + l + 2, y, 'Schub', { size: 4.2, bold: true, c: 'motion', align: 'left' }); }
    if (brakeTempC > 180 && !air) g.text(px - 3, ground - 9.4, `Bremsen ${g.hide ? '?' : big(Math.round(brakeTempC / 10) * 10)} °C`, { size: 4.2, bold: true, c: heat > 0.25 ? '#FFB27A' : '#ffffff' });
    // Bahn im Überblick
    const [bx, bw, by] = [10, 140, 8.4];
    const kx = bw / (runway * 1.1);
    g.rect(bx + (runway * kx) / 2, by, runway * kx, 4.4, { r: 0.6, fill: g.dark ? '#5A6068' : '#7A7F87' });
    for (let i = 1; i < 14; i++) g.fillBox(bx + (runway * kx * i) / 14 - 1.6, by - 0.3, bx + (runway * kx * i) / 14 + 1.6, by + 0.3, '#ffffff', 0.8);
    g.fillBox(bx, by - 2.2, bx + clamp(usedM, 0, runway * 1.1) * kx, by + 2.2, overrun > 0.5 ? 'lorentz' : 'electric', 0.55);
    const mx = bx + clamp(usedM, 0, runway * 1.1) * kx;
    g.path([[mx + 3, by], [mx - 1.6, by + 2.6], [mx - 0.6, by], [mx - 1.6, by - 2.6]], { fill: '#ffffff', c: '#14181C', w: 0.35, close: true });
    note(g, bx, by - 5.4, 'Bahnanfang', 'left', 'ink');
    note(g, bx + runway * kx, by - 5.4, remM < 0 ? 'Bahnende' : `noch ${g.n(Math.max(remM, 0), 0)} m`, 'right', 'ink');
    const words: Record<string, string> = { roll: kt * 1 < (v.v1Kts ?? 0) ? `bis ${g.n((v.v1Kts ?? 0) * 1.852, 0)} km/h darf abgebrochen werden` : 'zu schnell zum Abbrechen, jetzt wird gestartet', rotate: 'die Nase hebt sich', climb: `abgehoben, ${g.n(alt, 0)} m hoch`, abort: 'Startabbruch, volle Bremsung', approach: `Landeanflug, ${g.n(alt, 0)} m hoch`, flare: 'kurz vor dem Aufsetzen', rollout: 'gelandet, volle Bremsung', stopped: 'steht sicher auf der Bahn', overrun: 'über das Bahnende hinausgerutscht' };
    head(g, overrun > 0.5 ? 'Bahn zu kurz' : stopped > 0.5 ? 'Geschafft' : `${g.n(kt * 1.852, 0)} km/h`, words[ph] ?? '', overrun > 0.5 ? 'lorentz' : 'electric');
    const ms = kt * 0.5144;
    const m = W / 9.81;
    return {
      look: ph === 'abort' || ph === 'rollout' || ph === 'stopped' || ph === 'overrun' ? 'Die ganze Bewegungsenergie wird in den Bremsen zu Wärme. Doppeltes Tempo heißt vierfacher Bremsweg.' : 'Vor der Entscheidungsgeschwindigkeit reicht die Bahn noch zum Bremsen. Danach muss das Flugzeug starten, auch wenn ein Triebwerk ausfällt.',
      calc: kt > 2 ? `E_{kin} = \\tfrac{1}{2} m v^2 = \\tfrac{1}{2} \\cdot ${tx(m, 0)}\\,t \\cdot (${tx(ms, 0)}\\,\\tfrac{m}{s})^2 = ${tx((0.5 * m * ms * ms) / 1000, 0)}\\,MJ` : `s = \\frac{v^2}{2a}`,
    };
  },
};
