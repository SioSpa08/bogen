import { globe, remember } from './globe';
import { clamp, curve, de, type Ink, lerp, mix, mod, type Pen, type Pt, RAD, rgba, rnd, TAU } from './pen';

/** Baukasten für 2D-Versuche: Geräte, Materialien, Fahrzeuge und kleine Diagramme. */

type Hex = `#${string}`;
export type Mat = 'steel' | 'alu' | 'dark' | 'iron' | 'brass' | 'copper' | 'wood' | 'red' | 'blue' | 'green' | 'yellow' | 'white' | 'rubber' | 'gold';

/** Licht, Grundton, Schatten, Kante */
const MATS: Record<Mat, readonly [Hex, Hex, Hex, Hex]> = {
  steel: ['#DDE2E7', '#A3ABB4', '#6B737D', '#3E454D'],
  alu: ['#F1F3F5', '#C6CCD2', '#8D959E', '#59616A'],
  dark: ['#5B626B', '#3A4047', '#23272C', '#14171A'],
  iron: ['#8A929B', '#626A73', '#40464E', '#23272C'],
  brass: ['#F6DE9E', '#CFA145', '#8C6623', '#5A3F12'],
  copper: ['#F5BE97', '#CC7A48', '#8C4824', '#582B12'],
  wood: ['#E2BE8E', '#BE8E57', '#8F6335', '#5E3E1D'],
  red: ['#F29A94', '#D44B52', '#932A33', '#5E161D'],
  blue: ['#9BCCEF', '#4588C2', '#265A8A', '#143859'],
  green: ['#92DAB6', '#339E70', '#1C6848', '#0E402B'],
  yellow: ['#FBDD8A', '#E5A92E', '#A97413', '#694607'],
  white: ['#FFFFFF', '#E9E7E1', '#BDBAB1', '#7F7C74'],
  rubber: ['#4A4D52', '#2A2C30', '#17181B', '#0B0C0D'],
  gold: ['#FCE7A8', '#DDB24B', '#96701F', '#5F4510'],
};
export function tones(m: Mat | Hex): readonly [Hex, Hex, Hex, Hex] {
  return m.startsWith('#') ? [mix(m, '#ffffff', 0.45), m as Hex, mix(m, '#000000', 0.38), mix(m, '#000000', 0.62)] : MATS[m as Mat];
}

// ---------- Oberflächen ----------
/** Feine Struktur über einer Fläche: gebürstetes Metall, Holzmaserung oder Korn. */
let grainMetal: HTMLCanvasElement | null = null;
let grainWood: HTMLCanvasElement | null = null;
function grain(kind: 'metall' | 'holz'): HTMLCanvasElement | null {
  const have = kind === 'metall' ? grainMetal : grainWood;
  if (have) return have;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const x = c.getContext('2d');
  if (!x) return null;
  if (kind === 'metall') {
    for (let i = 0; i < 700; i++) {
      x.fillStyle = rnd(i, 4) > 0.5 ? rgba('#ffffff', 0.05 + 0.09 * rnd(i, 5)) : rgba('#000000', 0.04 + 0.08 * rnd(i, 5));
      x.fillRect(rnd(i, 1) * 256 - 40, Math.floor(rnd(i, 2) * 256), 40 + rnd(i, 3) * 150, 1);
    }
    grainMetal = c;
  } else {
    for (let j = 0; j < 46; j++) {
      x.strokeStyle = rnd(j, 8) > 0.3 ? rgba('#2A1606', 0.07 + 0.13 * rnd(j, 5)) : rgba('#FFE9C4', 0.12);
      x.lineWidth = 0.6 + 1.6 * rnd(j, 6);
      x.beginPath();
      for (let q = 0; q <= 256; q += 8) x.lineTo(q, j * 5.6 + 3.4 * Math.sin((q / 256) * TAU + j * 0.35) + 1.6 * Math.sin((q / 256) * TAU * 3 + j));
      x.stroke();
    }
    grainWood = c;
  }
  return c;
}
const TEXTURE: Partial<Record<Mat, 'metall' | 'holz'>> = { steel: 'metall', alu: 'metall', iron: 'metall', brass: 'metall', copper: 'metall', gold: 'metall', wood: 'holz' };

// ---------- Körper ----------
export function block(g: Pen, cx: number, cy: number, w: number, h: number, m: Mat | Hex, o: { r?: number; deg?: number; side?: boolean; flat?: boolean } = {}): void {
  const [hi, base, lo, edge] = tones(m);
  const r = Math.min(o.r ?? 0.7, w / 2, h / 2);
  const thin = Math.min(w, h);
  const rich = thin * g.k > 9 && !g.print;
  const draw = (x: number, y: number) => {
    const fill = o.side ? g.grad(x - w / 2, y, x + w / 2, y, [mix(base, hi, 0.35), hi, base, base, lo]) : g.vgrad(y + h / 2, y - h / 2, [hi, mix(base, hi, 0.3), base, mix(base, lo, 0.55), lo]);
    const body = () => g.rect(x, y, w, h, { r, fill, c: edge, w: 0.2 });
    if (!rich) {
      body();
      return;
    }
    if (o.flat) body();
    else g.lift(clamp(thin * 0.1, 0.25, 1), body, 0.45);
    const kind = TEXTURE[m as Mat];
    const tex = kind && thin * g.k > 16 ? grain(kind) : null;
    if (tex) {
      const { ctx } = g;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(g.X(x - w / 2), g.Y(y + h / 2), w * g.k, h * g.k, r * g.k);
      ctx.clip();
      ctx.translate(g.X(x - w / 2), g.Y(y + h / 2));
      if (h > w * 1.4) {
        ctx.rotate(Math.PI / 2);
        ctx.translate(0, -w * g.k);
      }
      const pat = ctx.createPattern(tex, 'repeat');
      if (pat) {
        ctx.fillStyle = pat;
        ctx.fillRect(0, 0, Math.max(w, h) * g.k, Math.max(w, h) * g.k);
      }
      ctx.restore();
    }
    // Lichtkante oben, Schattenkante unten
    const b = clamp(thin * 0.05, 0.14, 0.34);
    g.line(x - w / 2 + r + b, y + h / 2 - b, x + w / 2 - r - b, y + h / 2 - b, '#ffffff', b * 0.8, { a: 0.42 });
    g.line(x - w / 2 + r + b, y - h / 2 + b, x + w / 2 - r - b, y - h / 2 + b, '#000000', b * 0.8, { a: 0.2 });
  };
  if (o.deg) g.at(cx, cy, o.deg, () => draw(0, 0));
  else draw(cx, cy);
}

export function ball(g: Pen, x: number, y: number, r: number, m: Mat | Hex, a = 1): void {
  const [hi, base, lo, edge] = tones(m);
  g.ctx.globalAlpha *= a;
  g.circle(x, y, r, { fill: g.radial(x, y, r, [mix(hi, '#ffffff', 0.55), hi, base, mix(base, lo, 0.5), lo, mix(lo, base, 0.45)], x - r * 0.35, y + r * 0.38), c: edge, w: Math.min(0.2, r * 0.1) });
  if (r * g.k > 7) g.ellipse(x - r * 0.34, y + r * 0.44, r * 0.26, r * 0.15, { deg: 38, fill: '#ffffff', a: 0.55 });
  g.ctx.globalAlpha /= a;
}

/** Runder Stab mit Glanzlicht längs der Achse. */
export function rod(g: Pen, x1: number, y1: number, x2: number, y2: number, w: number, m: Mat | Hex, cap: CanvasLineCap = 'butt'): void {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 0.01) return;
  const [hi, base, lo, edge] = tones(m);
  const nx = -(y2 - y1) / len;
  const ny = (x2 - x1) / len;
  const { ctx } = g;
  if (g.sketch) {
    const q: Pt = [(nx * w) / 2, (ny * w) / 2];
    g.path([[x1 + q[0], y1 + q[1]], [x2 + q[0], y2 + q[1]], [x2 - q[0], y2 - q[1]], [x1 - q[0], y1 - q[1]]], { fill: base, c: edge, w: 0.2, close: true });
    return;
  }
  const run = (width: number, style: string | CanvasGradient) => {
    ctx.beginPath();
    ctx.moveTo(g.X(x1), g.Y(y1));
    ctx.lineTo(g.X(x2), g.Y(y2));
    ctx.lineCap = cap;
    ctx.lineWidth = width * g.k;
    ctx.strokeStyle = style;
    ctx.stroke();
    ctx.lineCap = 'round';
  };
  run(w + 0.35, edge);
  run(w, g.grad(x1 + (nx * w) / 2, y1 + (ny * w) / 2, x1 - (nx * w) / 2, y1 - (ny * w) / 2, ny >= 0 ? [base, hi, base, lo] : [lo, base, hi, base]));
}

/** Schraubenfeder oder Drahtwicklung: hintere Bögen dunkel, vordere hell. */
export function coil(g: Pen, x1: number, y1: number, x2: number, y2: number, turns: number, r: number, wire: number, m: Mat | Hex, o: { ends?: boolean } = {}): void {
  const len = Math.hypot(x2 - x1, y2 - y1) || 0.01;
  const u: Pt = [(x2 - x1) / len, (y2 - y1) / len];
  const v: Pt = [-u[1], u[0]];
  const [hi, base, lo, edge] = tones(m);
  const pad = o.ends === false ? 0 : Math.min(3, len * 0.1);
  const P = (phi: number): Pt => {
    const s = pad + ((len - 2 * pad) * phi) / (turns * TAU);
    const q = r * Math.cos(phi);
    return [x1 + u[0] * s + v[0] * q, y1 + u[1] * s + v[1] * q];
  };
  const half = (i: number): Pt[] => curve((t) => P(Math.PI * (i + t)), 9);
  const n = Math.round(turns * 2);
  if (g.sketch) {
    for (let i = 1; i < n; i += 2) g.path(half(i), { c: 'faint', w: 0.25 });
    if (pad > 0) {
      g.line(x1, y1, ...P(0), 'soft', 0.4);
      g.line(...P(turns * TAU), x2, y2, 'soft', 0.4);
    }
    for (let i = 0; i < n; i += 2) g.path(half(i), { c: 'soft', w: 0.45 });
    return;
  }
  for (let i = 1; i < n; i += 2) g.path(half(i), { c: mix(lo, edge, 0.35), w: wire });
  if (pad > 0) {
    g.line(x1, y1, ...P(0), base, wire);
    g.line(...P(turns * TAU), x2, y2, base, wire);
  }
  for (let i = 0; i < n; i += 2) {
    const pts = half(i);
    g.path(pts, { c: edge, w: wire + 0.35 });
    g.path(pts, { c: base, w: wire });
    g.path(pts.slice(2, 8), { c: hi, w: wire * 0.38 });
  }
}

/** Tisch oder Boden über die ganze Breite. */
export function bench(g: Pen, y: number, m: 'tisch' | 'boden' = 'tisch'): void {
  if (g.print) {
    g.line(g.L, y, g.R, y, 'ink', 0.5);
    return;
  }
  const d = g.dark;
  const c: readonly [Hex, Hex, Hex] = m === 'tisch' ? (d ? ['#57493A', '#3A3026', '#1C1814'] : ['#E3CDAA', '#CFB48A', '#B79A6E']) : d ? ['#3F3C37', '#2A2825', '#181614'] : ['#DAD8D0', '#C6C3B9', '#B2AFA4'];
  g.fillBox(g.L, g.B, g.R, y, g.vgrad(y, y - 16, [c[1], c[2]]));
  const tex = m === 'tisch' ? grain('holz') : null;
  if (tex) {
    const { ctx } = g;
    ctx.save();
    ctx.beginPath();
    ctx.rect(g.X(g.L), g.Y(y - 1.1), (g.R - g.L) * g.k, (y - g.B) * g.k);
    ctx.clip();
    ctx.translate(g.X(g.L), g.Y(y));
    ctx.scale(2.6, 1);
    const pat = ctx.createPattern(tex, 'repeat');
    if (pat) {
      ctx.globalAlpha = d ? 0.75 : 0.6;
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, (g.R - g.L) * g.k, (y - g.B) * g.k);
    }
    ctx.restore();
  }
  g.fillBox(g.L, y - 1.1, g.R, y, c[0]);
  g.fillBox(g.L, y - 2.6, g.R, y - 1.1, g.vgrad(y - 1.1, y - 2.6, [rgba('#000000', d ? 0.5 : 0.22), rgba('#000000', 0)]));
  g.line(g.L, y, g.R, y, d ? mix(c[0], '#ffffff', 0.22) : mix(c[0], '#000000', 0.25), 0.22);
}

export function ceiling(g: Pen, x1: number, x2: number, y: number): void {
  block(g, (x1 + x2) / 2, y + 1.3, x2 - x1, 2.6, 'dark', { r: 0.4 });
  g.shadow((x1 + x2) / 2, y - 0.4, (x2 - x1) * 0.45, 1.2, 0.3);
}

/** Stativ mit Fuß auf Höhe `y`. */
export function stand(g: Pen, x: number, y: number, h: number, w = 24): void {
  g.shadow(x, y, w * 0.62, 1.4, 0.4);
  rod(g, x, y + 2, x, y + h, 1.5, 'steel');
  block(g, x, y + 1.2, w, 2.4, 'dark', { r: 0.8 });
}

export function wheel(g: Pen, x: number, y: number, r: number, turn = 0, tyre = 0.34): void {
  g.circle(x, y, r, { fill: g.radial(x, y, r, ['#4A4D52', '#2C2E33', '#18191C']), c: '#0B0C0D', w: 0.18 });
  g.circle(x, y, r * (1 - tyre), { fill: g.radial(x, y, r * (1 - tyre), ['#F1F3F5', '#B7BEC6', '#7F8790']) });
  for (let i = 0; i < 5; i++) {
    const a = turn + (i * TAU) / 5;
    g.line(x, y, x + Math.cos(a) * r * (1 - tyre) * 0.92, y + Math.sin(a) * r * (1 - tyre) * 0.92, '#4C545D', r * 0.13);
  }
  g.circle(x, y, r * 0.16, { fill: '#4C545D' });
}

/** Rollwagen; x = Mitte, y = Fahrbahn, `s` = gefahrener Weg für die Radspeichen. */
export function cart(g: Pen, x: number, y: number, w: number, c: Mat | Hex, text = '', s = 0): void {
  const r = 1.9;
  g.shadow(x, y - 0.1, w * 0.6, 1, 0.45);
  block(g, x, y + r + 3.6, w, 5.6, c, { r: 1.2 });
  block(g, x, y + r + 0.5, w * 0.94, 1.1, 'dark', { r: 0.4 });
  for (const q of [-0.32, 0.32]) wheel(g, x + w * q, y + r, r, -s / r);
  if (text) g.text(x, y + r + 3.7, text, { size: 3.3, bold: true, c: '#ffffff', halo: false });
}

export function pulley(g: Pen, x: number, y: number, r: number, turn = 0): void {
  g.circle(x, y, r, { fill: g.radial(x, y, r, ['#F1F3F5', '#C6CCD2', '#7F8790']), c: '#3E454D', w: 0.25 });
  g.circle(x, y, r * 0.72, { fill: g.dark ? '#2B2E33' : '#6B737D' });
  for (let i = 0; i < 4; i++) {
    const a = turn + (i * TAU) / 4;
    g.line(x, y, x + Math.cos(a) * r * 0.74, y + Math.sin(a) * r * 0.74, '#C6CCD2', r * 0.17);
  }
  g.circle(x, y, r * 0.2, { fill: '#59616A' });
}

/** Gewichtsstück mit Haken; (x|y) ist der Haken. */
export function weight(g: Pen, x: number, y: number, size: number, text = '', m: Mat = 'brass'): void {
  g.path(curve((t) => [x + 0.9 * Math.sin(t * Math.PI * 1.5), y - 0.9 + 0.9 * Math.cos(t * Math.PI * 1.5)], 12), { c: '#A3ABB4', w: 0.4 });
  g.line(x, y - 1.7, x, y - 3, '#A3ABB4', 0.45);
  block(g, x, y - 3.4, size * 0.42, 1, m, { r: 0.4, side: true });
  block(g, x, y - 3.8 - size * 0.42, size, size * 0.84, m, { r: 0.8, side: true });
  if (text) g.text(x, y - 3.8 - size * 0.42, text, { size: 3.2, bold: true, c: '#2A1D08', halo: false });
}

/** Lineal ab (x|y) in Richtung oben, unten oder rechts, mit Beschriftung. */
export function ruler(g: Pen, x: number, y: number, len: number, dir: 'up' | 'down' | 'right', o: { from?: number; to: number; step: number; minor?: number; unit?: string; w?: number; digits?: number }): void {
  const w = o.w ?? 5;
  const from = o.from ?? 0;
  const vert = dir !== 'right';
  const sg = dir === 'down' ? -1 : 1;
  const [hi, base, , edge]: readonly Hex[] = ['#F7E7B4', '#E9CE86', '#C9A650', '#7D6120'];
  g.rect(vert ? x + w / 2 : x + len / 2, vert ? y + (sg * len) / 2 : y - w / 2, vert ? w : len, vert ? len : w, { r: 0.4, fill: vert ? g.grad(x, 0, x + w, 0, [hi, base]) : g.vgrad(y, y - w, [hi, base]), c: edge, w: 0.2 });
  const span = o.to - from;
  const minor = o.minor ?? o.step / 5;
  const count = Math.round(span / minor);
  for (let i = 0; i <= count; i++) {
    const v = from + i * minor;
    const q = (len * (v - from)) / span;
    const big = Math.abs(v / o.step - Math.round(v / o.step)) < 1e-6;
    const l = big ? w * 0.32 : w * 0.18;
    if (vert) g.line(x, y + sg * q, x + l, y + sg * q, '#3A2E12', big ? 0.28 : 0.18);
    else g.line(x + q, y, x + q, y - l, '#3A2E12', big ? 0.28 : 0.18);
    if (big && q > 0.5 && q < len - 0.5) {
      const t = de(v, o.digits ?? 0);
      if (vert) g.text(x + w * 0.68, y + sg * q, t, { size: 2.5, c: '#3A2E12', halo: false });
      else g.text(x + q, y - w * 0.68, t, { size: 2.5, c: '#3A2E12', halo: false });
    }
  }
  if (o.unit) {
    if (vert) g.text(x + w / 2, y + sg * (len + 2.2), o.unit, { size: 2.9, c: 'soft' });
    else g.text(x + len + 1.2, y - w / 2, o.unit, { size: 2.9, c: 'soft', align: 'left' });
  }
}

// ---------- Geräte ----------
/** Zeigerinstrument. */
export function meter(g: Pen, x: number, y: number, r: number, v: number, min: number, max: number, unit: string, text = ''): void {
  g.shadow(x, y - r * 1.05, r * 1.1, 1, 0.4);
  block(g, x, y, r * 2.3, r * 2.05, 'dark', { r: 1.2 });
  g.rect(x, y + r * 0.1, r * 2, r * 1.6, { r: 0.7, fill: g.vgrad(y + r, y - r * 0.7, ['#FFFFFF', '#ECEAE3']) });
  const cy = y - r * 0.5;
  const R = r * 1.12;
  const A = (q: number) => (145 - 110 * q) * RAD;
  g.ellipse(x, cy, R, R, { c: '#2B2E33', w: 0.22, from: 35, to: 145 });
  for (let i = 0; i <= 10; i++) {
    const a = A(i / 10);
    const l = i % 5 === 0 ? 0.84 : 0.91;
    g.line(x + R * Math.cos(a), cy + R * Math.sin(a), x + R * l * Math.cos(a), cy + R * l * Math.sin(a), '#2B2E33', 0.22);
  }
  g.text(x, y - r * 0.02, unit, { size: r * 0.4, bold: true, c: '#8A8F96', halo: false });
  const q = clamp((v - min) / (max - min || 1), -0.04, 1.04);
  g.line(x, cy, x + R * 0.95 * Math.cos(A(q)), cy + R * 0.95 * Math.sin(A(q)), '#C22F45', 0.4);
  g.circle(x, cy, r * 0.13, { fill: '#2B2E33' });
  if (text) g.text(x, y - r * 1.05 - 2.4, text, { size: 3.4, bold: true });
}

/** Digitale Anzeige. */
export function display(g: Pen, x: number, y: number, w: number, text: string, o: { c?: Hex; label?: string; h?: number } = {}): void {
  const h = o.h ?? 6.4;
  block(g, x, y, w + 1.6, h + 1.6, 'dark', { r: 0.9 });
  g.rect(x, y, w, h, { r: 0.5, fill: g.vgrad(y + h / 2, y - h / 2, ['#0A1210', '#12201B']) });
  g.text(x, y, text, { size: h * 0.62, bold: true, c: o.c ?? '#7FE8AE', halo: false });
  if (o.label) g.text(x, y + h / 2 + 3, o.label, { size: 3, c: 'soft' });
}

/** Labornetzgerät. Liefert die Lage von Plus- und Minusbuchse. */
export function supply(g: Pen, x: number, y: number, text: string, o: { w?: number; h?: number; vertical?: boolean } = {}): { plus: Pt; minus: Pt } {
  const w = o.w ?? 26;
  const h = o.h ?? 16;
  g.shadow(x, y - h / 2, w * 0.6, 1.2, 0.45);
  block(g, x, y, w, h, 'white', { r: 1.4 });
  g.rect(x - w * 0.12, y + h * 0.2, w * 0.6, h * 0.36, { r: 0.5, fill: '#101A17' });
  g.text(x - w * 0.12, y + h * 0.2, text, { size: h * 0.23, bold: true, c: '#7FE8AE', halo: false });
  g.circle(x + w * 0.34, y + h * 0.2, h * 0.14, { fill: '#3A4047', c: '#14171A', w: 0.2 });
  g.line(x + w * 0.34, y + h * 0.2, x + w * 0.34 + h * 0.08, y + h * 0.29, '#ffffff', 0.3);
  const minus: Pt = [x - w * 0.22, y - h * 0.26];
  const plus: Pt = [x + w * 0.22, y - h * 0.26];
  g.circle(...minus, h * 0.1, { fill: '#2D6CA8', c: '#143859', w: 0.2 });
  g.circle(...plus, h * 0.1, { fill: '#D44B52', c: '#5E161D', w: 0.2 });
  g.text(minus[0] - h * 0.24, minus[1], '−', { size: 3.4, bold: true, c: '#2B2E33', halo: false });
  g.text(plus[0] + h * 0.24, plus[1], '+', { size: 3.4, bold: true, c: '#2B2E33', halo: false });
  return { plus, minus };
}

/** Glühlampe, Helligkeit 0..1. */
export function bulb(g: Pen, x: number, y: number, r: number, bright: number): void {
  const b = clamp(bright, 0, 1);
  g.glow(x, y, r * (2 + 3.4 * b), '#FFC857', 0.75 * b);
  g.circle(x, y, r, { fill: g.radial(x, y, r, b > 0.02 ? [rgba('#FFF6D8', 0.35 + 0.65 * b), rgba('#FFD877', 0.25 + 0.7 * b), rgba('#FFC857', 0.12 + 0.35 * b)] : [rgba('#FFFFFF', 0.28), rgba('#C9D4DE', 0.12), rgba('#C9D4DE', 0.2)]), c: g.dark ? '#9FB2C2' : '#6E7F8E', w: 0.25 });
  g.path([[x - r * 0.3, y - r * 0.75], [x - r * 0.35, y], [x - r * 0.12, y + r * 0.22], [x, y - r * 0.02], [x + r * 0.12, y + r * 0.22], [x + r * 0.35, y], [x + r * 0.3, y - r * 0.75]], { c: b > 0.05 ? mix('#8a6a3a', '#FFF9E6', b) : '#7d7a72', w: 0.3 });
  block(g, x, y - r * 1.25, r * 0.85, r * 0.62, 'brass', { r: 0.3, side: true });
}

/** Leitung mit runden Ecken. */
export function wire(g: Pen, pts: readonly Pt[], c: Ink = 'soft', w = 0.65, r = 2): void {
  if (g.sketch) {
    const soft = pts.flatMap((p, i): Pt[] => {
      if (!i || i === pts.length - 1) return [p];
      const cut = (q: Pt): Pt => {
        const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
        const k = Math.min(r, l / 2) / l;
        return [lerp(p[0], q[0], k), lerp(p[1], q[1], k)];
      };
      const [a, b] = [cut(pts[i - 1]), cut(pts[i + 1])];
      return curve((t) => [lerp(lerp(a[0], p[0], t), lerp(p[0], b[0], t), t), lerp(lerp(a[1], p[1], t), lerp(p[1], b[1], t), t)], 4);
    });
    g.path(soft, { c, w: Math.min(w, 0.5) });
    return;
  }
  const { ctx } = g;
  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(g.X(pts[0][0]), g.Y(pts[0][1]));
    for (let i = 1; i < pts.length - 1; i++) ctx.arcTo(g.X(pts[i][0]), g.Y(pts[i][1]), g.X(pts[i + 1][0]), g.Y(pts[i + 1][1]), r * g.k);
    ctx.lineTo(g.X(pts[pts.length - 1][0]), g.Y(pts[pts.length - 1][1]));
  };
  const hex = g.col(c) as Hex;
  const run = (width: number, style: string, dy = 0) => {
    ctx.save();
    ctx.translate(0, dy * g.k);
    trace();
    ctx.strokeStyle = style;
    ctx.lineWidth = Math.max(0.6, width * g.k);
    ctx.stroke();
    ctx.restore();
  };
  if (g.print || w * g.k < 2.2) {
    run(w, hex);
    return;
  }
  // rundes Kabel: Schatten, Mantel, Glanz
  run(w + 0.5, rgba('#000000', g.dark ? 0.45 : 0.14), 0.32);
  run(w + 0.12, mix(hex, '#000000', 0.42));
  run(w * 0.84, hex);
  run(w * 0.26, rgba('#ffffff', 0.42), -w * 0.2);
}

/** Punkt auf einem Linienzug bei Weglänge s. */
export function along(pts: readonly Pt[], s: number): Pt {
  let rest = s;
  for (let i = 1; i < pts.length; i++) {
    const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (rest <= l) return [lerp(pts[i - 1][0], pts[i][0], l ? rest / l : 0), lerp(pts[i - 1][1], pts[i][1], l ? rest / l : 0)];
    rest -= l;
  }
  return pts[pts.length - 1];
}
export const lengthOf = (pts: readonly Pt[]): number => pts.reduce((a, p, i) => (i ? a + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);

/** Teilchen, die einem Weg folgen; `shift` ist der zurückgelegte Weg. */
export function flow(g: Pen, pts: readonly Pt[], shift: number, o: { gap?: number; r?: number; c?: Ink; sign?: '-' | '+'; ohne?: (x: number, y: number) => boolean } = {}): void {
  const len = lengthOf(pts);
  const count = Math.max(1, Math.round(len / (o.gap ?? 7)));
  const gap = len / count;
  for (let i = 0; i < count; i++) {
    const [x, y] = along(pts, mod(i * gap + shift, len));
    // Zum Beispiel zwischen den Platten eines Kondensators ist keine Ladung unterwegs
    if (!o.ohne?.(x, y)) charge(g, x, y, o.r ?? 1, o.sign ?? '-', o.c);
  }
}

/** Ladung mit Vorzeichen. */
export function charge(g: Pen, x: number, y: number, r: number, sign: '-' | '+' | '0', c?: Ink): void {
  const col = c ?? (sign === '-' ? 'electron' : sign === '+' ? 'positive' : 'neutral');
  if (g.sketch) {
    g.circle(x, y, r, { fill: 'paper', c: col, w: 0.3 });
    if (r * g.k < 3 || sign === '0') return;
    kreuz(g, x, y, r * 0.5, sign, col, 0.25);
    return;
  }
  const hex = g.col(col) as Hex;
  g.circle(x, y, r, { fill: g.radial(x, y, r, [mix(hex, '#ffffff', 0.45), hex, mix(hex, '#000000', 0.25)], x - r * 0.3, y + r * 0.35), c: mix(hex, '#000000', 0.45), w: Math.min(0.2, r * 0.14) });
  if (r < 0.9 || sign === '0') return;
  kreuz(g, x, y, r * 0.45, sign, '#ffffff', r * 0.2);
}
/** Plus oder Minus, immer aufrecht, auch wenn das Bauteil gedreht ist. */
function kreuz(g: Pen, x: number, y: number, r: number, sign: '-' | '+', c: Ink | Hex, w: number): void {
  const a = -g.drehung * RAD;
  const [dx, dy] = [r * Math.cos(a), r * Math.sin(a)];
  g.line(x - dx, y - dy, x + dx, y + dy, c, w);
  if (sign === '+') g.line(x + dy, y - dx, x - dy, y + dx, c, w);
}

/** Stabmagnet, Nordpol rot, Südpol grün. */
export function magnetBar(g: Pen, x: number, y: number, w: number, h: number, deg = 0): void {
  g.at(x, y, deg, () => {
    block(g, w / 4, 0, w / 2, h, 'green', { r: 0.6 });
    block(g, -w / 4, 0, w / 2, h, 'red', { r: 0.6 });
    const size = Math.min(h * 0.62, 6);
    g.text(-w / 4, 0, 'N', { size, bold: true, c: '#ffffff', halo: false });
    g.text(w / 4, 0, 'S', { size, bold: true, c: '#ffffff', halo: false });
  });
}
export function pole(g: Pen, x: number, y: number, w: number, h: number, p: 'N' | 'S'): void {
  block(g, x, y, w, h, p === 'N' ? 'red' : 'green', { r: 0.8, side: w > h });
  g.text(x, y, p, { size: Math.min(w, h) * 0.5, bold: true, c: '#ffffff', halo: false });
}

/** Magnetfeld senkrecht zum Bild: Kreuz = hinein, Punkt = heraus. */
export function bField(g: Pen, x1: number, y1: number, x2: number, y2: number, into: boolean, a = 0.7, step = 10): void {
  const nx = Math.max(1, Math.round((x2 - x1) / step));
  const ny = Math.max(1, Math.round((y2 - y1) / step));
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ny; j++) {
      const x = x1 + ((i + 0.5) * (x2 - x1)) / nx;
      const y = y1 + ((j + 0.5) * (y2 - y1)) / ny;
      g.circle(x, y, 1.15, { c: 'magnetic', w: 0.22, a });
      if (into) {
        g.line(x - 0.72, y - 0.72, x + 0.72, y + 0.72, 'magnetic', 0.22, { a });
        g.line(x - 0.72, y + 0.72, x + 0.72, y - 0.72, 'magnetic', 0.22, { a });
      } else g.circle(x, y, 0.36, { fill: 'magnetic', a });
    }
  }
}

// ---------- Glas, Licht ----------
export function glass(g: Pen, cx: number, cy: number, w: number, h: number, o: { r?: number; tint?: Hex; a?: number } = {}): void {
  const t = o.tint ?? '#9CC7E6';
  const a = o.a ?? 1;
  g.rect(cx, cy, w, h, { r: o.r ?? 1.5, fill: g.vgrad(cy + h / 2, cy - h / 2, [rgba(mix(t, '#ffffff', 0.5), 0.26 * a), rgba(t, 0.09 * a), rgba(t, 0.07 * a), rgba(t, 0.2 * a)]), c: g.dark ? mix(t, '#5d7486', 0.35) : mix(t, '#1d3444', 0.4), w: 0.32 });
  if (h > 4) g.line(cx - w / 2 + (o.r ?? 1.5) + 0.6, cy + h / 2 - 1.1, cx + w / 2 - (o.r ?? 1.5) - 0.6, cy + h / 2 - 1.1, '#ffffff', 0.4, { a: 0.3 * a });
}

export function liquid(g: Pen, x1: number, y1: number, x2: number, y2: number, c: Hex = '#3E8EC9', wave = 0, t = 0): void {
  const top = curve((q) => [lerp(x1, x2, q), y2 + (wave ? Math.sin(q * 14 + t * 2.4) * wave * 0.6 + Math.sin(q * 31 - t * 3.1) * wave * 0.4 : 0)], wave ? 50 : 1);
  g.path([...top, [x2, y1], [x1, y1]], { fill: g.vgrad(y2, y1, [rgba(mix(c, '#ffffff', 0.25), 0.72), rgba(c, 0.72), rgba(mix(c, '#000000', 0.45), 0.8)]), close: true });
  g.path(top, { c: mix(c, '#ffffff', 0.55), w: 0.35 });
}

/** Lichtstrahl: im Dunkeln leuchtend, auf Papier als satte Linie. */
export function beam(g: Pen, pts: readonly Pt[], c: Ink, w = 0.7, a = 1): void {
  if (g.dark) {
    g.ctx.save();
    g.ctx.globalCompositeOperation = 'lighter';
    g.path(pts, { c, w: w * 4.2, a: 0.13 * a });
    g.path(pts, { c, w: w * 2.1, a: 0.28 * a });
    g.ctx.restore();
    g.path(pts, { c: mix(g.col(c), '#ffffff', 0.35), w: w * 0.75, a });
  } else {
    g.path(pts, { c, w: w * 2.6, a: 0.16 * a });
    g.path(pts, { c, w, a });
  }
}
/** Strahl mit Richtungspfeilen. */
export function ray(g: Pen, x1: number, y1: number, x2: number, y2: number, c: Ink, w = 0.6, a = 1, heads = 1): void {
  beam(g, [[x1, y1], [x2, y2]], c, w, a);
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 6) return;
  const u: Pt = [(x2 - x1) / len, (y2 - y1) / len];
  for (let i = 1; i <= heads; i++) {
    const q = i / (heads + 1);
    const x = lerp(x1, x2, q) + u[0] * 1.2;
    const y = lerp(y1, y2, q) + u[1] * 1.2;
    g.path([[x, y], [x - u[0] * 2.6 - u[1] * 1.2, y - u[1] * 2.6 + u[0] * 1.2], [x - u[0] * 2.6 + u[1] * 1.2, y - u[1] * 2.6 - u[0] * 1.2]], { fill: g.dark ? mix(g.col(c), '#ffffff', 0.3) : c, a, close: true });
  }
}

/** Photon als kurzes Wellenpaket mit Spitze, Mittelpunkt (x|y), Flugrichtung in Grad. */
export function photon(g: Pen, x: number, y: number, deg: number, len: number, lambda: number, c: Ink, amp = 1.5, a = 1): void {
  g.at(x, y, deg, () => {
    const pts = curve((t) => [-len / 2 + len * t, amp * Math.sin((TAU * len * t) / lambda) * Math.sin(Math.PI * Math.min(1, t * 1.06)) ** 0.7], Math.max(30, Math.round((len / lambda) * 14)));
    if (g.dark) g.path(pts, { c, w: 1.5, a: 0.22 * a });
    g.path(pts, { c, w: 0.5, a });
    g.path([[len / 2 + 2, 0], [len / 2 - 0.6, 1.1], [len / 2 - 0.6, -1.1]], { fill: c, a, close: true });
  });
}

export function laser(g: Pen, x: number, y: number, deg = 0, c: Ink = 'lorentz', w = 20, h = 8): void {
  g.at(x, y, deg, () => {
    block(g, -w / 2, 0, w, h, 'dark', { r: 1.2 });
    block(g, 0.9, 0, 1.8, h * 0.55, 'steel', { r: 0.4 });
    g.circle(-w * 0.78, h * 0.2, 0.7, { fill: c });
    g.glow(-w * 0.78, h * 0.2, 2.6, c, 0.6);
  });
}

/** Linse; f > 0 Sammellinse, f < 0 Zerstreuungslinse. */
export function lens(g: Pen, x: number, y: number, h: number, thick: number, converging: boolean): void {
  const n = 18;
  const edge = converging ? 0.25 : thick;
  const mid = converging ? thick : 0.45;
  const w = (t: number) => edge + (mid - edge) * (1 - (2 * t - 1) ** 2);
  const right = curve((t) => [x + w(t), y - h / 2 + h * t], n);
  const left = curve((t) => [x - w(1 - t), y + h / 2 - h * t], n);
  g.path([...right, ...left], { fill: g.grad(x - thick, y, x + thick, y, [rgba('#BFE3FA', 0.55), rgba('#7DB9E0', 0.22), rgba('#BFE3FA', 0.5)]), c: g.dark ? '#A9D6F2' : '#2C74A3', w: 0.32, close: true });
}

/** Spiegel, spiegelnde Seite links von der Laufrichtung (x1|y1) → (x2|y2). */
export function mirror(g: Pen, x1: number, y1: number, x2: number, y2: number, w = 1.6): void {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  const nx = (y2 - y1) / len;
  const ny = -(x2 - x1) / len;
  rod(g, x1 + nx * w * 0.5, y1 + ny * w * 0.5, x2 + nx * w * 0.5, y2 + ny * w * 0.5, w, 'dark');
  g.line(x1, y1, x2, y2, g.dark ? '#DDF0FB' : '#5E93B5', 0.45);
}

// ---------- Teilchenphysik ----------
export function nucleus(g: Pen, x: number, y: number, Z: number, N: number, r = 1.5, wobble = 0): void {
  const A = Z + N;
  if (g.sketch) {
    // Im Heft reichen ein paar Kugeln: Protonen mit Plus, Neutronen schraffiert, große Kerne als Umriss
    const m = Math.min(A, 19);
    const ganz = r * Math.sqrt(A) * 0.74 + r;
    const q = A > m ? ganz / (Math.sqrt(m) * 0.74 + 1) : r;
    if (A > m) g.circle(x, y, ganz * 1.06, { fill: 'paper', c: 'soft', w: 0.4 });
    for (let i = 0; i < m; i++) {
      const d = Math.sqrt((i + 0.5) / m) * q * Math.sqrt(m) * 0.74;
      const a = i * 2.39996 + 0.6;
      const [px, py] = [x + d * Math.cos(a) + wobble * Math.sin(g.clock * 9 + i * 2.1), y + d * Math.sin(a) + wobble * Math.cos(g.clock * 8 + i * 1.7)];
      const j = (i * 7) % m;
      const istP = Math.floor(((j + 1) * Z) / A) > Math.floor((j * Z) / A);
      if (istP) charge(g, px, py, q * 0.9, '+');
      else g.circle(px, py, q * 0.9, { fill: '#8C96A3', c: 'soft', w: 0.35 });
    }
    return;
  }
  const pts = Array.from({ length: A }, (_, i) => {
    const q = Math.sqrt((i + 0.5) / A) * r * Math.sqrt(A) * 0.74;
    const a = i * 2.39996 + 0.6;
    return { x: x + q * Math.cos(a) + wobble * Math.sin(g.clock * 9 + i * 2.1), y: y + q * Math.sin(a) + wobble * Math.cos(g.clock * 8 + i * 1.7), d: q, i };
  }).sort((a, b) => b.d - a.d);
  // gleichmäßig gemischte Reihenfolge von Protonen und Neutronen
  for (const p of pts) {
    const isP = Math.floor(((p.i + 1) * Z) / A) > Math.floor((p.i * Z) / A);
    ball(g, p.x, p.y, r, isP ? '#D9515F' : '#8C96A3');
  }
}

export function stars(g: Pen, count = 90, seed = 3): void {
  if (g.print) return;
  for (let i = 0; i < count; i++) {
    g.circle(lerp(g.L, g.R, rnd(i, seed)), lerp(g.B, g.T, rnd(i, seed + 1)), 0.1 + 0.22 * rnd(i, seed + 2) ** 3, { fill: '#ffffff', a: 0.25 + 0.6 * rnd(i, seed + 4) });
  }
}

/** Planet oder Mond mit Tag- und Nachtseite; das Licht kommt aus Richtung `lit` (Grad). */
export function planet(g: Pen, x: number, y: number, r: number, c: Hex, o: { lit?: number; bands?: boolean; air?: Hex } = {}): void {
  if (o.air) g.glow(x, y, r * 1.35, o.air, 0.35);
  const l = (o.lit ?? 135) * RAD;
  g.circle(x, y, r, { fill: g.radial(x, y, r * 1.15, [mix(c, '#ffffff', 0.4), c, mix(c, '#000000', 0.35), mix(c, '#000000', 0.72)], x + Math.cos(l) * r * 0.45, y + Math.sin(l) * r * 0.45) });
  if (o.bands) {
    g.clipCircle(x, y, r, () => {
      for (let i = -3; i <= 3; i++) g.ellipse(x, y + i * r * 0.27, r * 1.1, r * 0.055 * (2 + (i % 2)), { fill: i % 2 ? '#ffffff' : '#5A3718', a: 0.13 });
    });
  }
}
/** Erde mit echten Umrissen, Wolken und Lufthülle. */
export function earth(g: Pen, x: number, y: number, r: number, rot = 0, lit = 150): void {
  globe(g, x, y, r, 'erde', { rot: -rot, lit, front: 0.5 });
}
export function sun(g: Pen, x: number, y: number, r: number, c: Hex = '#FFC24A'): void {
  g.glow(x, y, r * 3.4, c, 0.7);
  if (r * g.k > 46 && !g.print) globe(g, x, y, r, 'stern', { tint: c });
  else g.circle(x, y, r, { fill: g.radial(x, y, r, ['#FFFDF2', mix(c, '#ffffff', 0.45), c]) });
}

export function flame(g: Pen, x: number, y: number, w: number, len: number, deg = -90, t = 0): void {
  if (len < 0.3) return;
  g.at(x, y, deg, () => {
    const f = 1 + 0.08 * Math.sin(t * 41) + 0.05 * Math.sin(t * 67);
    const shape = (l: number, b: number): Pt[] => [[0, b / 2], [l * 0.35, b * 0.62], [l * f, 0], [l * 0.35, -b * 0.62], [0, -b / 2]];
    g.glow(len * 0.4, 0, len * 0.8, '#FF9A3C', 0.4);
    g.smooth(shape(len, w), { fill: g.grad(0, 0, len, 0, ['#FFF3C4', '#FFB347', rgba('#F0502E', 0.65), rgba('#F0502E', 0)]), close: true });
    g.smooth(shape(len * 0.5, w * 0.55), { fill: g.grad(0, 0, len * 0.5, 0, ['#FFFFFF', '#FFF0B5', rgba('#FFD36B', 0)]), close: true });
  });
}

// ---------- Fahrzeuge und Umgebung ----------
/** Auto von der Seite, fährt nach rechts. x = Mitte, y = Straße, Länge L. `crush` 0..1 staucht die Front. */
export function car(g: Pen, x: number, y: number, L: number, c: Mat | Hex, o: { s?: number; crush?: number; brake?: boolean; cut?: boolean } = {}): void {
  const [hi, base, lo, edge] = tones(c);
  const k = L / 42;
  const q = clamp(o.crush ?? 0, 0, 1);
  const front = 21 - q * 8;
  g.shadow(x, y, L * 0.55, 1.3 * k, 0.55);
  g.at(x, y, 0, () => {
    const r = 3.55;
    const [wx1, wx2] = [-12.6, 12.4 - q * 3];
    const body: Pt[] = [[-20.6, 4], [-21, 7.6], [-19.6, 10.2], [-13.6, 11], [-7.4, 15.4], [-1, 16.4], [5, 15.6], [10.6 - q, 11.4 + q * 1.4], [front - 3.6, 10 + q * 2.4], [front - 0.6, 8 + q], [front, 5.4], [front - 0.8, 3.2]];
    g.smooth([...body, [front - 2, 2.6], [-19.6, 2.6]], { fill: g.vgrad(16.4, 2.6, [hi, base, base, lo]), c: edge, w: 0.28, close: true });
    g.path([[-12, 10.9], [-6.6, 14.7], [-1.8, 15.4], [-1.8, 10.9]], { fill: g.vgrad(15.4, 10.9, ['#CFE6F5', '#5D7F96']), close: true });
    g.path([[-0.4, 10.9], [-0.4, 15.4], [4.6, 14.6], [9.2 - q * 1.4, 11.2]], { fill: g.vgrad(15.4, 10.9, ['#CFE6F5', '#5D7F96']), close: true });
    g.line(-1.1, 10.6, -1.1, 3.6, edge, 0.16);
    g.line(-18.6, 7, front - 2.6, 6.6, lo, 0.3);
    g.ellipse(front - 1.2, 7.4, 1, 0.75, { fill: '#FFF4CF' });
    g.ellipse(-20.4, 8.4, 0.6, 0.95, { fill: o.brake ? '#FF4B3E' : '#9E2B2B' });
    if (o.brake) g.glow(-20.8, 8.4, 5, '#FF4B3E', 0.8);
    for (const wx of [wx1, wx2]) {
      g.ellipse(wx, r, r + 0.8, r + 0.8, { fill: edge, from: 0, to: 180 });
      wheel(g, wx, r, r, -(o.s ?? 0) / (r * k));
    }
  }, k);
}

export function hills(g: Pen, y: number, h: number, seed = 1, shift = 0): void {
  if (g.print) return;
  // zwei Ketten: die hintere blasser, so entsteht Tiefe
  for (const [q, hh, c] of [[1, h * 1.25, g.dark ? '#1C2B36' : '#C3D6D3'], [0, h, g.dark ? '#16232A' : '#A2BFAC']] as const) {
    const pts = curve((t) => {
      const x = lerp(g.L, g.R, t) + shift * (1 - 0.4 * q) + q * 40;
      return [lerp(g.L, g.R, t), y + hh * (0.45 + 0.28 * Math.sin(x * 0.045 + seed + q) + 0.17 * Math.sin(x * 0.11 + seed * 2.3) + 0.035 * Math.sin(x * 0.53) + 0.02 * Math.sin(x * 1.1 + 2))];
    }, 160);
    g.path([...pts, [g.R, y], [g.L, y]], { fill: g.vgrad(y + hh, y, [c, mix(c, g.dark ? '#22323B' : '#E3EEE6', 0.55)]), close: true });
  }
}
/** Laubbaum mit Stamm, Ästen und Licht von links oben. */
export function tree(g: Pen, x: number, y: number, h: number): void {
  if (g.sketch) return;
  const [hi, base, lo]: readonly Hex[] = g.dark ? ['#4E8A5E', '#2F5E43', '#173425'] : ['#A9CF84', '#5F9A57', '#2F6540'];
  g.shadow(x + h * 0.04, y, h * 0.42, h * 0.05, 0.4);
  g.path([[x - h * 0.045, y], [x - h * 0.025, y + h * 0.42], [x + h * 0.025, y + h * 0.42], [x + h * 0.05, y]], { fill: g.grad(x - h * 0.05, 0, x + h * 0.05, 0, ['#8A6647', '#5B3F28', '#3A2717']), close: true });
  for (const s of [-1, 1]) g.line(x, y + h * 0.3, x + s * h * 0.16, y + h * 0.5, '#5B3F28', h * 0.025);
  const n = h * g.k > 60 ? 46 : 24;
  const seed = Math.round(x * 3);
  for (const [layer, c] of [[0, lo], [1, base], [2, hi]] as const) {
    for (let i = layer; i < n; i += 3) {
      const a = i * 2.39996;
      const q = Math.sqrt((i + 0.5) / n) * 0.27;
      const [cx, cy] = [x + (Math.cos(a) * q * 1.08 - layer * 0.024) * h, y + (0.68 + Math.sin(a) * q + layer * 0.024) * h];
      const r = (0.115 - layer * 0.022 + 0.035 * rnd(i, seed)) * h;
      g.circle(cx, cy, r, { fill: g.radial(cx, cy, r, [mix(c, hi, 0.35), c, mix(c, lo, 0.35)], cx - r * 0.3, cy + r * 0.35), a: 0.96 });
    }
  }
}
export function cloud(g: Pen, x: number, y: number, w: number, a = 0.8): void {
  if (g.sketch) return;
  if (g.print) return;
  const c: Hex = g.dark ? '#4A5D74' : '#FFFFFF';
  const lo: Hex = g.dark ? '#26364A' : '#C9D9E6';
  for (const [col, dy] of [[lo, -0.028], [c, 0]] as const) {
    for (let i = 0; i < 13; i++) {
      const t = (i + 0.5) / 13;
      const r = w * (0.07 + 0.13 * Math.sin(t * Math.PI) * (0.6 + 0.6 * rnd(i, Math.round(w) + 3)));
      const [cx, cy] = [x + (t - 0.5) * w * 0.92, y + dy * w + r * 0.5 + w * 0.02 * rnd(i, 6)];
      g.circle(cx, cy, r, { fill: g.radial(cx, cy, r, [rgba(col, a), rgba(col, a * 0.72), rgba(col, 0)]) });
    }
  }
}

/** Mensch mit Hemd in Farbe `c`, Höhe h, Füße bei (x|y). */
export function person(g: Pen, x: number, y: number, h: number, c: Ink = 'soft', arms = 25): void {
  if (g.sketch) {
    const q = h / 10;
    const [sx, sy] = [Math.sin(arms * RAD) * 3 * q, 7.4 * q - Math.cos(arms * RAD) * 3 * q];
    g.circle(x, y + 9 * q, 0.95 * q, { fill: 'paper', c: 'soft', w: 0.35 });
    g.line(x, y + 8 * q, x, y + 4.4 * q, 'soft', 0.45);
    for (const m of [-1, 1]) {
      g.line(x, y + 4.4 * q, x + m * 1.1 * q, y, 'soft', 0.45);
      g.line(x, y + 7.4 * q, x + m * sx, y + sy, 'soft', 0.4);
    }
    return;
  }
  const u = h / 10;
  if (g.print || h * g.k < 26) {
    g.circle(x, y + 9.1 * u, 0.88 * u, { fill: c });
    g.path([[x, y + 7.6 * u], [x, y + 4.8 * u]], { c, w: 1.7 * u });
    for (const s of [-1, 1]) {
      g.path([[x + s * 0.4 * u, y + 4.6 * u], [x + s * 0.75 * u, y + 0.4 * u]], { c, w: 0.95 * u });
      g.path([[x + s * 0.7 * u, y + 7.5 * u], [x + s * (0.7 + 2.9 * Math.sin(arms * RAD)) * u, y + (7.5 - 2.9 * Math.cos(arms * RAD)) * u]], { c, w: 0.7 * u });
    }
    return;
  }
  const shirt = g.col(c) as Hex;
  const [skin, skinLo, hair]: readonly Hex[] = ['#EBC0A0', '#C68F6C', '#4A3325'];
  const trousers: Hex = g.dark ? '#3C4858' : '#46546A';
  const P = (px: number, py: number): Pt => [x + px * u, y + py * u];
  const shade = (a: Hex) => g.grad(x - 1.5 * u, 0, x + 1.5 * u, 0, [mix(a, '#ffffff', 0.2), a, mix(a, '#000000', 0.28)]);
  g.shadow(x, y, 2 * u, 0.35 * u, 0.5);
  for (const s of [-1, 1]) {
    g.smooth([P(s * 0.02, 4.9), P(s * 0.98, 4.9), P(s * 0.92, 2.6), P(s * 0.86, 0.45), P(s * 0.36, 0.45), P(s * 0.22, 2.6)], { fill: shade(trousers), close: true });
    g.smooth([P(s * 0.3, 0.5), P(s * 0.86, 0.5), P(s * 1.24, 0.12), P(s * 1.18, 0), P(s * 0.3, 0)], { fill: '#23262B', close: true });
    // Arm als Ärmel, Unterarm und Hand
    const [ax, ay] = [Math.sin(arms * RAD) * s, -Math.cos(arms * RAD)];
    const [sx, sy] = [s * 1.12, 7.35];
    g.path([P(sx, sy), P(sx + ax * 1.55, sy + ay * 1.55)], { c: mix(shirt, '#000000', s > 0 ? 0.24 : 0.06), w: 0.78 * u });
    g.path([P(sx + ax * 1.6, sy + ay * 1.6), P(sx + ax * 2.9, sy + ay * 2.9)], { c: s > 0 ? skinLo : skin, w: 0.52 * u });
    g.circle(...P(sx + ax * 3.05, sy + ay * 3.05), 0.33 * u, { fill: s > 0 ? skinLo : skin });
  }
  g.smooth([P(-0.42, 8.05), P(-1.28, 7.7), P(-1.22, 6.4), P(-0.98, 4.65), P(0.98, 4.65), P(1.22, 6.4), P(1.28, 7.7), P(0.42, 8.05)], { fill: shade(shirt), close: true });
  g.rect(x, y + 8.2 * u, 0.62 * u, 0.7 * u, { fill: skinLo, r: 0.2 * u });
  g.ellipse(x, y + 9.12 * u, 0.76 * u, 0.92 * u, { fill: g.radial(x, y + 9.12 * u, 0.95 * u, [skin, skin, skinLo], x - 0.25 * u, y + 9.3 * u) });
  g.smooth([P(-0.8, 9.1), P(-0.82, 9.7), P(-0.3, 10.16), P(0.4, 10.12), P(0.84, 9.7), P(0.8, 9.1), P(0.6, 9.5), P(0, 9.66), P(-0.6, 9.5)], { fill: hair, close: true });
}

// ---------- Diagramme im Bild ----------
export interface Bar {
  t: string;
  v: number;
  c: Ink;
  /** Text über dem Balken; ohne Angabe die Zahl. */
  s?: string;
}
/** Säulen, die zusammen eine Summe zeigen, z. B. Energieformen. */
export function bars(g: Pen, x: number, y: number, w: number, h: number, max: number, items: readonly Bar[]): void {
  const n = items.length;
  const bw = Math.min(10, (w / n) * 0.62);
  g.line(x, y, x + w, y, 'soft', 0.4);
  items.forEach((it, i) => {
    const cx = x + (w * (i + 0.5)) / n;
    const bh = clamp((it.v / (max || 1)) * h, 0, h * 1.06);
    const hex = g.col(it.c) as Hex;
    g.rect(cx, y + h / 2, bw, h, { r: 0.7, fill: 'hair', a: 0.45 });
    if (bh > 0.15) g.rect(cx, y + bh / 2, bw, bh, { r: Math.min(0.7, bh / 2), fill: g.sketch ? it.c : g.grad(cx - bw / 2, 0, cx + bw / 2, 0, [mix(hex, '#ffffff', 0.22), hex, mix(hex, '#000000', 0.18)]) });
    g.text(cx, y - 3, it.t, { size: 3.1, c: 'soft' });
    if (it.s !== undefined) g.text(cx, y + bh + 2.8, it.s, { size: 3.2, bold: true, c: it.c });
  });
}

export interface PlotOpts {
  x: readonly [number, number];
  y: readonly [number, number];
  xt?: string;
  yt?: string;
  /** Zahlen an den Achsen */
  xn?: readonly number[];
  yn?: readonly number[];
  digits?: number;
  /** Achsenkreuz bei y = 0 statt am unteren Rand */
  zero?: boolean;
}
/** Kleines Diagramm. Liefert die Umrechnung in Bildkoordinaten. */
export function plot(g: Pen, px: number, py: number, w: number, h: number, o: PlotOpts): (x: number, y: number) => Pt {
  const P = (x: number, y: number): Pt => [px + (w * (x - o.x[0])) / (o.x[1] - o.x[0] || 1), py + (h * (y - o.y[0])) / (o.y[1] - o.y[0] || 1)];
  const base = o.zero ? P(0, 0)[1] : py;
  for (const v of o.yn ?? []) {
    const q = P(o.x[0], v)[1];
    g.line(px, q, px + w, q, 'hair', 0.22);
    g.text(px - 1.4, q, de(v, o.digits ?? 0), { size: 2.8, c: 'soft', align: 'right' });
  }
  for (const v of o.xn ?? []) {
    const q = P(v, 0)[0];
    g.line(q, base, q, base - 1, 'soft', 0.25);
    g.text(q, base - 3, de(v, o.digits ?? 0), { size: 2.8, c: 'soft' });
  }
  g.arrow(px, base, w + 4, 0, 'soft', '', { w: 0.36 });
  g.arrow(px, py, 0, h + 4, 'soft', '', { w: 0.36 });
  if (o.xt) g.text(px + w + 4, base - ((o.xn ?? []).length ? (g.sketch ? 7.4 : 6) : 3.4), o.xt, { size: 3.2, c: 'soft', align: 'right' });
  if (o.yt) g.text(px + 1.8, py + h + 3.4, o.yt, { size: 3.2, c: 'soft', align: 'left' });
  return P;
}
/** Kurve in ein Diagramm zeichnen; mit `area` wird die Fläche bis y = 0 getönt. */
export function graph(g: Pen, P: (x: number, y: number) => Pt, f: (x: number) => number, x1: number, x2: number, c: Ink, o: { n?: number; w?: number; area?: boolean; dash?: boolean; a?: number } = {}): void {
  const pts = curve((t) => P(lerp(x1, x2, t), f(lerp(x1, x2, t))), o.n ?? 90);
  if (o.area) g.path([...pts, P(x2, 0), P(x1, 0)], { fill: c, a: 0.18, close: true });
  g.path(pts, { c, w: o.w ?? 0.6, dash: o.dash, a: o.a });
}
export function dot(g: Pen, at: Pt, c: Ink, r = 1.25): void {
  g.circle(at[0], at[1], r + 0.45, { fill: 'paper' });
  g.circle(at[0], at[1], r, { fill: c });
}

/** Zustand in einem Wort, z. B. „schwebt“. */
export function tag(g: Pen, x: number, y: number, t: string, c: Ink = 'ink', align: 'left' | 'center' | 'right' = 'center'): void {
  if (!g.lettering) return;
  const w = g.textWidth(t, 3.5, true) + 4.4;
  const cx = align === 'left' ? x + w / 2 : align === 'right' ? x - w / 2 : x;
  g.rect(cx, y, w, 6, { r: 3, fill: 'paper', c, w: 0.32 });
  g.text(cx, y, t, { size: 3.5, bold: true, c, halo: false });
}

// ---------- Schaltungen ----------
/** Widerstand als echtes Bauteil, waagerecht um (x|y). `hot` 0..1 lässt ihn glühen. */
export function resistor(g: Pen, x: number, y: number, w: number, text = '', o: { deg?: number; hot?: number; c?: Hex } = {}): void {
  const h = w * 0.34;
  if (o.hot) g.glow(x, y, w, '#FF7A3C', o.hot * 0.7);
  g.at(x, y, o.deg ?? 0, () => {
    const c = mix(o.c ?? '#D9BE93', '#F0592E', (o.hot ?? 0) * 0.7);
    block(g, 0, 0, w, h, c, { r: h * 0.45 });
    for (const [q, b] of [[-0.3, '#7A3B1D'], [-0.12, '#1F1F1F'], [0.06, '#C0392B'], [0.3, '#C9A227']] as const) g.rect(q * w, 0, w * 0.06, h * 0.96, { fill: b });
  });
  if (text) {
    const side = Math.abs(Math.sin((o.deg ?? 0) * RAD)) > 0.7;
    g.text(side ? x + h / 2 + 2 : x, side ? y : y + h / 2 + 3, text, { size: 3.5, bold: true, align: side ? 'left' : 'center' });
  }
}

/** Hebelschalter, waagerecht um (x|y). */
export function knife(g: Pen, x: number, y: number, w: number, closed: boolean, deg = 0): void {
  g.at(x, y, deg, () => {
    block(g, 0, -1.6, w * 1.2, 1.8, 'dark', { r: 0.6 });
    rod(g, -w / 2, 0.4, -w / 2 + w * Math.cos(closed ? 0 : 0.62), 0.4 + w * Math.sin(closed ? 0 : 0.62), 0.9, 'copper', 'round');
    for (const q of [-1, 1]) g.circle((q * w) / 2, 0.3, 1, { fill: '#C6CCD2', c: '#3E454D', w: 0.25 });
  });
}

/** Batterie, Pluspol rechts. */
export function battery(g: Pen, x: number, y: number, w: number, text = '', deg = 0): void {
  g.at(x, y, deg, () => {
    const h = w * 0.42;
    block(g, w * 0.53, 0, w * 0.08, h * 0.4, 'steel', { r: 0.3 });
    block(g, w * 0.2, 0, w * 0.6, h, 'copper', { r: 0.9 });
    block(g, -w * 0.3, 0, w * 0.42, h, 'dark', { r: 0.9 });
    for (const [sx, t, c] of [[0.38, '+', '#2A1408'], [-0.4, '−', '#ffffff']] as const) g.at(w * sx, 0, -deg, () => g.text(0, 0, t, { size: h * 0.62, bold: true, c, halo: false }));
  });
  if (text) g.text(x + (Math.abs(Math.sin(deg * RAD)) > 0.7 ? -w * 0.21 - 2 : 0), y + (Math.abs(Math.sin(deg * RAD)) > 0.7 ? 0 : w * 0.21 + 3.2), text, { size: 4, bold: true, align: Math.abs(Math.sin(deg * RAD)) > 0.7 ? 'right' : 'center' });
}

/** Plattenkondensator, Platten senkrecht, `q` −1..1 ist die Ladung (links positiv). */
export function plates(g: Pen, x: number, y: number, gap: number, h: number, q: number, n = 6): void {
  for (const s of [-1, 1]) block(g, x + (s * gap) / 2, y, 1.7, h, 'alu', { r: 0.3, side: true });
  if (Math.abs(q) < 0.04) return;
  const k = Math.round(1 + Math.abs(q) * (n - 1));
  g.fillBox(x - gap / 2 + 1, y - h / 2, x + gap / 2 - 1, y + h / 2, 'forceEl', 0.05 + 0.2 * Math.abs(q));
  for (let i = 0; i < k; i++) {
    const yy = y - h / 2 + (h * (i + 0.5)) / k;
    charge(g, x - gap / 2 - 2.4, yy, 1.1, q > 0 ? '+' : '-');
    charge(g, x + gap / 2 + 2.4, yy, 1.1, q > 0 ? '-' : '+');
  }
}

// ---------- Flächige Felder ----------
let buffer: HTMLCanvasElement | null = null;
const rgb = (h: Hex): [number, number, number] => [Number.parseInt(h.slice(1, 3), 16), Number.parseInt(h.slice(3, 5), 16), Number.parseInt(h.slice(5, 7), 16)];
/** Färbt eine Fläche Punkt für Punkt: `f` liefert −1..1, gemischt über lo, mid, hi. */
export function field(g: Pen, x1: number, y1: number, x2: number, y2: number, f: (x: number, y: number) => number, lo: Hex, mid: Hex, hi: Hex, nx = 210): void {
  const ny = Math.max(2, Math.round((nx * (y2 - y1)) / (x2 - x1)));
  buffer ??= document.createElement('canvas');
  if (buffer.width !== nx || buffer.height !== ny) {
    buffer.width = nx;
    buffer.height = ny;
  }
  const c = buffer.getContext('2d');
  if (!c) return;
  const img = c.createImageData(nx, ny);
  const [a, b, d] = [rgb(lo), rgb(mid), rgb(g.sketch && !lo.startsWith('#05') ? (g.col('magnetic') as Hex) : hi)];
  for (let j = 0, i = 0; j < ny; j++) {
    const y = y2 - ((j + 0.5) / ny) * (y2 - y1);
    for (let q = 0; q < nx; q++, i += 4) {
      const v = clamp(f(x1 + ((q + 0.5) / nx) * (x2 - x1), y), -1, 1);
      if (g.sketch) {
        // Mit dem Stift schraffiert: Berge kräftig, Täler bleiben Papier, dazu etwas Korn
        img.data.set([...d, Math.max(0, v) * (165 + 60 * rnd(q + j * nx, 7))], i);
        continue;
      }
      const [m, n, t] = v < 0 ? [b, a, -v] : [b, d, v];
      img.data[i] = m[0] + (n[0] - m[0]) * t;
      img.data[i + 1] = m[1] + (n[1] - m[1]) * t;
      img.data[i + 2] = m[2] + (n[2] - m[2]) * t;
      img.data[i + 3] = 255;
    }
  }
  c.putImageData(img, 0, 0);
  g.ctx.imageSmoothingEnabled = true;
  // Reicht die Fläche über das ganze Bild, bekommt sie im Heft einen gezeichneten Rand
  if (g.sketch && x1 <= g.L && x2 >= g.R) g.rect((g.L + g.R) / 2, (g.B + g.T) / 2, g.R - g.L - 1.4, g.T - g.B - 1.4, { c: 'soft', w: 0.35 });
  g.ctx.drawImage(buffer, g.X(x1), g.Y(y2), (x2 - x1) * g.k, (y2 - y1) * g.k);
}

/**
 * Bild aus einzelnen Punkten, z. B. Elektronenwolke oder Strömungsfarben. `f` schreibt Rot, Grün, Blau
 * (0..255) und Deckkraft (0..1) nach `o`. Mit festem `key` wird nur neu gerechnet, wenn er sich ändert; beginnt er mit „live“, dann bei jedem Bild.
 */
export function pixels(g: Pen, key: string, x1: number, y1: number, x2: number, y2: number, nx: number, f: (x: number, y: number, o: Float32Array) => void, add = false, stift?: Ink): void {
  const ny = Math.max(2, Math.round((nx * (y2 - y1)) / (x2 - x1)));
  // Was keine echte Lichtfarbe ist, wird im Heft mit dem Stift getönt
  const ton = g.sketch && stift ? rgb(g.col(stift) as Hex) : null;
  const pic = remember(`${key.startsWith('live') ? key : `px|${key}|${nx}`}${ton ? `|${ton[0]}` : ''}`, nx, ny, (img) => {
    const o = new Float32Array(4);
    for (let j = 0, i = 0; j < ny; j++) {
      const y = y2 - ((j + 0.5) / ny) * (y2 - y1);
      for (let q = 0; q < nx; q++, i += 4) {
        o.fill(0);
        f(x1 + ((q + 0.5) / nx) * (x2 - x1), y, o);
        if (ton) {
          img.data.set([...ton, 255 * o[3] * (0.45 + 0.35 * rnd(q + j * nx, 5))], i);
          continue;
        }
        img.data[i] = o[0];
        img.data[i + 1] = o[1];
        img.data[i + 2] = o[2];
        img.data[i + 3] = 255 * o[3];
      }
    }
  });
  if (!pic) return;
  const { ctx } = g;
  ctx.save();
  if (add && g.dark) ctx.globalCompositeOperation = 'lighter';
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(pic, g.X(x1), g.Y(y2), (x2 - x1) * g.k, (y2 - y1) * g.k);
  ctx.restore();
}
