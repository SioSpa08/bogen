import { type AccentToken, getAccentHex, THEMES, type ThemeId } from '../design/tokens';
import type { ParamValues } from '../physics/simulations/types';

/**
 * Zeichenstift für alle 2D-Versuche.
 *
 * Koordinaten: x von 0 bis 160 nach rechts, y von 0 bis 100 nach oben. Dieser Bereich ist immer
 * ganz zu sehen; ist die Bühne breiter oder höher, geht das Bild über L/R/B/T hinaus weiter.
 */
export const W = 160;
export const H = 100;

export type Ink = AccentToken | 'ink' | 'soft' | 'faint' | 'hair' | 'paper' | `#${string}`;
export type Pt = readonly [number, number];
export type Align = 'left' | 'center' | 'right';

export interface Frame {
  width: number;
  height: number;
  dpr: number;
  theme: ThemeId;
  /** Sekunden, die nur weiterlaufen, solange der Versuch läuft (für Strömungen und Elektronen). */
  clock: number;
  hideValues: boolean;
  /** Fürs Arbeitsblatt: weißer Grund, keine dunklen Flächen. */
  print?: boolean;
  /** Pixel am unteren Rand, die für die Abspielleiste frei bleiben (der Hintergrund läuft weiter). */
  foot?: number;
}

export interface Handle {
  x: number;
  y: number;
  r: number;
  /** 'tap' ist ein Schalter zum Antippen, alles andere wird gezogen. */
  move: 'x' | 'y' | 'xy' | 'tap';
  set: (x: number, y: number) => ParamValues;
}

export interface Shape {
  fill?: Ink | CanvasGradient;
  c?: Ink;
  w?: number;
  a?: number;
  dash?: boolean | number[];
  close?: boolean;
}

/** Kräftigere Töne für helle Hintergründe. */
const LIGHT_ACCENTS: Record<AccentToken, string> = {
  electric: '#B86E00',
  magnetic: '#0F6CB0',
  lorentz: '#C22F45',
  forceEl: '#07805A',
  motion: '#4B8514',
  electron: '#1F66C4',
  positive: '#C43D5C',
  neutral: '#535B67',
};

const GREEK: Record<string, string> = {
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', eta: 'η', theta: 'θ', vartheta: 'ϑ', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', varphi: 'φ', phi: 'φ', psi: 'ψ', omega: 'ω',
  Delta: 'Δ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω', Sigma: 'Σ', Gamma: 'Γ',
  cdot: ' · ', approx: ' ≈ ', times: ' × ', to: ' → ', infty: '∞', circ: '°', le: ' ≤ ', ge: ' ≥ ', pm: '±', sin: 'sin ', cos: 'cos ',
};

export interface Run {
  t: string;
  font: 'ui' | 'it' | 'rm';
  k: number;
  dy: number;
  vec?: boolean;
}

const runCache = new Map<string, Run[]>();

/** Zerlegt Beschriftungen: `$…$` ist Formelschrift mit \vec, Griechisch, _ und ^. */
function parseRuns(src: string): Run[] {
  const hit = runCache.get(src);
  if (hit) return hit;
  const runs: Run[] = [];
  src.split('$').forEach((seg, i) => {
    if (!seg) return;
    if (i % 2 === 0) runs.push({ t: seg, font: 'ui', k: 1, dy: 0 });
    else parseMath(seg, 1, 0, runs);
  });
  if (runCache.size > 1500) runCache.clear();
  runCache.set(src, runs);
  return runs;
}

function parseMath(src: string, k: number, dy: number, out: Run[], upright = false): void {
  const push = (t: string, font: Run['font']) => {
    const last = out[out.length - 1];
    if (last && last.font === font && last.k === k && last.dy === dy && !last.vec) last.t += t;
    else out.push({ t, font, k, dy });
  };
  let i = 0;
  const group = (): string => {
    if (src[i] !== '{') return src[i++] ?? '';
    let depth = 0;
    const start = i + 1;
    for (; i < src.length; i++) {
      if (src[i] === '{') depth++;
      else if (src[i] === '}' && --depth === 0) return src.slice(start, i++);
    }
    return src.slice(start);
  };
  while (i < src.length) {
    const ch = src[i];
    if (ch === '\\') {
      const m = /^\\([A-Za-z]+|.)/.exec(src.slice(i))!;
      i += m[0].length;
      const cmd = m[1];
      if (cmd === 'vec') {
        const inner = group();
        out.push({ t: GREEK[inner.replace('\\', '')] ?? inner, font: 'it', k, dy, vec: true });
      } else if (cmd === 'text') push(group(), 'rm');
      else if (cmd === ',') push(' ', 'rm');
      else {
        const g = GREEK[cmd] ?? cmd;
        push(g, /^[α-ωϑ]$/.test(g) ? 'it' : 'rm');
        if (src[i] === ' ') i++;
      }
    } else if (ch === '_' || ch === '^') {
      i++;
      const inner = group();
      parseMath(inner, k * 0.72, dy + (ch === '_' ? 0.24 : -0.36) * k, out, inner.length > 1 && !inner.includes('\\'));
    } else {
      push(ch, /[A-Za-z]/.test(ch) && !upright ? 'it' : 'rm');
      i++;
    }
  }
}

const FONT_UI = '"IBM Plex Sans", system-ui, sans-serif';
const FONT_IT = 'KaTeX_Math, "Times New Roman", serif';
const FONT_RM = 'KaTeX_Main, "Times New Roman", serif';

/** Zahl in deutscher Schreibweise. */
export const de = (v: number, digits = 1): string => {
  const x = Number.isFinite(v) ? v : 0;
  const s = x.toFixed(digits);
  return (Number(s) === 0 ? s.replace('-', '') : s).replace('.', ',').replace('-', '−');
};
export const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const TAU = Math.PI * 2;
export const RAD = Math.PI / 180;
/** Feste Pseudozufallszahl 0..1, damit Teilchen nicht bei jedem Bild springen. */
export const rnd = (i: number, seed = 1): number => {
  const v = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
export const mod = (a: number, n: number): number => ((a % n) + n) % n;
export const num = (p: ParamValues, key: string, fallback = 0): number => {
  const v = Number(p[key]);
  return Number.isFinite(v) ? v : fallback;
};
/** Punkte einer Kurve für t von 0 bis 1. */
export const curve = (f: (t: number) => Pt, n = 60): Pt[] => Array.from({ length: n + 1 }, (_, i) => f(i / n));

const phases = new Map<string, { t: number; v: number }>();
/** Dreht oder fließt mit wechselndem Tempo weiter, ohne zu springen, wenn ein Regler bewegt wird. */
export function phase(key: string, t: number, rate: number): number {
  const p = phases.get(key);
  const v = !p || t < p.t || t - p.t > 1 ? rate * t : p.v + rate * (t - p.t);
  phases.set(key, { t, v });
  return v;
}

function hexRgb(hex: string): [number, number, number] {
  const h = hex.length === 4 ? hex.replace(/[0-9a-f]/gi, '$&$&') : hex;
  return [Number.parseInt(h.slice(1, 3), 16), Number.parseInt(h.slice(3, 5), 16), Number.parseInt(h.slice(5, 7), 16)];
}
export function mix(a: string, b: string, t: number): `#${string}` {
  const p = hexRgb(a);
  const q = hexRgb(b);
  return `#${p.map((v, i) => Math.round(lerp(v, q[i], clamp(t, 0, 1))).toString(16).padStart(2, '0')).join('')}`;
}
export function rgba(hex: string, a: number): string {
  const [r, g, b] = hexRgb(hex);
  return `rgba(${r},${g},${b},${Math.round(clamp(a, 0, 1) * 1000) / 1000})`;
}

export class Pen {
  readonly L: number;
  readonly R: number;
  readonly B: number;
  readonly T: number;
  readonly handles: Handle[] = [];
  /** Wo Schrift steht (links, unten, rechts, oben), damit Hinweise nichts verdecken */
  readonly written: Array<readonly [number, number, number, number]> = [];
  readonly clock: number;
  readonly print: boolean;
  readonly hide: boolean;
  /** Pixel pro Einheit */
  k: number;
  dark: boolean;
  /** Farbe hinter der Schrift, damit sie auf jedem Untergrund lesbar bleibt */
  halo: string;
  protected ox: number;
  protected oy: number;
  protected pal;
  protected readonly textK: number;
  protected readonly lineK: number;

  constructor(
    readonly ctx: CanvasRenderingContext2D,
    readonly frame: Frame
  ) {
    const { width, height, theme } = frame;
    const free = height - (frame.foot ?? 0);
    this.k = Math.min(width / W, free / H);
    this.ox = width / 2 - (W / 2) * this.k;
    this.oy = free / 2 + (H / 2) * this.k;
    this.L = -this.ox / this.k;
    this.R = (width - this.ox) / this.k;
    this.B = (this.oy - height) / this.k;
    this.T = this.oy / this.k;
    this.clock = frame.clock;
    this.print = Boolean(frame.print);
    this.hide = frame.hideValues;
    this.dark = theme === 'obsidian' && !this.print;
    this.pal = this.print ? { ...THEMES.daylight, bgSurface: '#ffffff' } : THEMES[theme];
    this.halo = this.pal.bgSurface;
    this.textK = theme === 'projector' ? 1.12 : 1;
    this.lineK = theme === 'projector' ? 1.25 : 1;
    ctx.setTransform(frame.dpr, 0, 0, frame.dpr, 0, 0);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    this.paper();
  }

  /** Handgezeichnet statt räumlich: Bauteile lassen dann Glanz, Maserung und Schatten weg. */
  get sketch(): boolean {
    return false;
  }
  /** Kleine Vorschaubilder kommen ohne Beschriftung aus, dann fallen auch die Schildchen weg. */
  get lettering(): boolean {
    return true;
  }

  X(x: number): number {
    return this.ox + x * this.k;
  }
  Y(y: number): number {
    return this.oy - y * this.k;
  }
  /** Umkehrung von X und Y für das Ziehen mit Maus oder Finger. */
  toWorld(px: number, py: number): Pt {
    return [(px - this.ox) / this.k, (this.oy - py) / this.k];
  }

  // ---------- Farben ----------
  col(c: Ink, a = 1): string {
    let hex: string;
    switch (c) {
      case 'ink': hex = this.pal.textPrimary; break;
      case 'soft': hex = this.pal.textSecondary; break;
      case 'faint': hex = this.dark ? '#6E675C' : '#8D9199'; break;
      case 'hair': hex = this.dark ? '#3A352E' : '#CFCFC7'; break;
      case 'paper': hex = this.pal.bgSurface; break;
      default: hex = c.startsWith('#') ? c : this.dark ? getAccentHex(c as AccentToken, 'obsidian') : LIGHT_ACCENTS[c as AccentToken];
    }
    return a >= 1 ? hex : rgba(hex, a);
  }
  /** Echte Lichtfarbe einer Wellenlänge, auf Papier etwas dunkler. */
  light(nm: number): `#${string}` {
    if (nm < 385) return this.dark ? '#9A6BFF' : '#7A4FE0';
    if (nm > 760) return '#8E2A2A';
    const seg = (a: number, b: number) => clamp((nm - a) / (b - a), 0, 1);
    const R = nm < 440 ? 1 - seg(380, 440) : nm < 510 ? 0 : seg(510, 580);
    const G = nm < 440 ? 0 : nm < 580 ? seg(440, 490) : 1 - seg(580, 645);
    const B = nm < 490 ? 1 : 1 - seg(490, 510);
    // An den Rändern sieht das Auge schwächer, ganz dunkel soll es im Bild aber nicht werden
    const k = nm < 420 ? 0.62 + 0.38 * seg(380, 420) : nm > 690 ? 1 - 0.4 * seg(690, 760) : 1;
    const hex = `#${[R, G, B].map((v) => Math.round(255 * (0.06 + 0.94 * (v * k) ** 0.8)).toString(16).padStart(2, '0')).join('')}` as const;
    return this.dark ? hex : mix(hex, '#101010', 0.14);
  }

  /** Ruhiger Grund mit ganz leichtem Licht in der Mitte. */
  protected paper(): void {
    const { ctx, frame } = this;
    if (this.print) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, frame.width, frame.height);
      return;
    }
    const s = this.pal.bgSurface;
    const g = ctx.createRadialGradient(frame.width / 2, frame.height * 0.42, 0, frame.width / 2, frame.height * 0.42, Math.max(frame.width, frame.height) * 0.72);
    g.addColorStop(0, this.dark ? mix(s, '#ffffff', 0.035) : mix(s, '#ffffff', 0.6));
    g.addColorStop(1, this.dark ? mix(s, '#000000', 0.25) : mix(s, '#8f8d84', 0.12));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, frame.width, frame.height);
  }

  /** Dunkler Raum für Weltall und Optik: unabhängig vom Design, damit Licht leuchten kann. */
  night(top = '#0B0F16', bottom = '#05070B'): void {
    if (this.print) return;
    this.dark = true;
    this.pal = THEMES.obsidian;
    this.fillBox(this.L, this.B, this.R, this.T, this.vgrad(this.T, this.B, [top, bottom]));
    this.halo = mix(top, bottom, 0.5);
  }

  /** Himmel und Boden für Versuche im Freien. */
  outdoors(ground: number, kind: 'gras' | 'asphalt' | 'none' = 'gras'): void {
    if (this.print) {
      this.line(this.L, ground, this.R, ground, 'ink', 0.5);
      return;
    }
    const sky = this.dark ? ['#0F1824', '#1D2C3B'] : ['#CFE4F3', '#F3F8FA'];
    this.fillBox(this.L, this.B, this.R, this.T, this.vgrad(this.T, ground, sky));
    this.halo = this.dark ? '#182430' : '#EAF3F8';
    if (kind === 'none') return;
    const soil = kind === 'gras' ? (this.dark ? ['#26352A', '#141C16'] : ['#B9CFA4', '#8FAE7B']) : this.dark ? ['#33363B', '#1D1F22'] : ['#A9ADB3', '#83878E'];
    this.fillBox(this.L, this.B, this.R, ground, this.vgrad(ground, this.B, soil));
    this.line(this.L, ground, this.R, ground, this.dark ? '#5C7161' : '#6E8A5C', 0.3);
  }

  fillBox(x1: number, y1: number, x2: number, y2: number, fill: Ink | CanvasGradient, a = 1): void {
    this.ctx.fillStyle = typeof fill === 'string' ? this.col(fill, a) : fill;
    this.ctx.fillRect(this.X(x1), this.Y(y2), (x2 - x1) * this.k, (y2 - y1) * this.k);
  }

  vgrad(yTop: number, yBottom: number, stops: readonly string[]): CanvasGradient {
    return this.grad(0, yTop, 0, yBottom, stops);
  }
  grad(x1: number, y1: number, x2: number, y2: number, stops: readonly string[]): CanvasGradient {
    const g = this.ctx.createLinearGradient(this.X(x1), this.Y(y1), this.X(x2), this.Y(y2));
    stops.forEach((s, i) => {
      g.addColorStop(i / Math.max(1, stops.length - 1), s);
    });
    return g;
  }
  radial(x: number, y: number, r: number, stops: readonly string[], fx = x, fy = y): CanvasGradient {
    const g = this.ctx.createRadialGradient(this.X(fx), this.Y(fy), 0, this.X(x), this.Y(y), Math.max(0.01, r * this.k));
    stops.forEach((s, i) => {
      g.addColorStop(i / Math.max(1, stops.length - 1), s);
    });
    return g;
  }

  // ---------- Grundformen ----------
  protected paint(o: Shape): void {
    const { ctx } = this;
    if (o.fill) {
      ctx.fillStyle = typeof o.fill === 'string' ? this.col(o.fill, o.a ?? 1) : o.fill;
      ctx.fill();
    }
    if (o.c) {
      ctx.strokeStyle = this.col(o.c, o.fill ? 1 : (o.a ?? 1));
      ctx.lineWidth = Math.max(0.7, (o.w ?? 0.35) * this.k * this.lineK);
      ctx.setLineDash(o.dash ? (o.dash === true ? [1.3, 1.5] : o.dash).map((d) => d * this.k) : []);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  line(x1: number, y1: number, x2: number, y2: number, c: Ink = 'ink', w = 0.4, o: { dash?: boolean | number[]; a?: number } = {}): void {
    const { ctx } = this;
    ctx.beginPath();
    ctx.moveTo(this.X(x1), this.Y(y1));
    ctx.lineTo(this.X(x2), this.Y(y2));
    this.paint({ c, w, ...o });
  }

  path(pts: readonly Pt[], o: Shape): void {
    if (pts.length < 2) return;
    const { ctx } = this;
    ctx.beginPath();
    pts.forEach(([x, y], i) => {
      if (i === 0) ctx.moveTo(this.X(x), this.Y(y));
      else ctx.lineTo(this.X(x), this.Y(y));
    });
    if (o.close ?? Boolean(o.fill && !o.c)) ctx.closePath();
    this.paint(o);
  }

  /** Weiche Kurve durch alle Punkte. */
  smooth(pts: readonly Pt[], o: Shape): void {
    if (pts.length < 3) {
      this.path(pts, o);
      return;
    }
    const { ctx } = this;
    const n = pts.length;
    const at = (i: number): Pt => (o.close ? pts[mod(i, n)] : pts[clamp(i, 0, n - 1)]);
    ctx.beginPath();
    ctx.moveTo(this.X(pts[0][0]), this.Y(pts[0][1]));
    for (let i = 0; i < (o.close ? n : n - 1); i++) {
      const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      ctx.bezierCurveTo(
        this.X(p1[0] + (p2[0] - p0[0]) / 6), this.Y(p1[1] + (p2[1] - p0[1]) / 6),
        this.X(p2[0] - (p3[0] - p1[0]) / 6), this.Y(p2[1] - (p3[1] - p1[1]) / 6),
        this.X(p2[0]), this.Y(p2[1])
      );
    }
    if (o.close) ctx.closePath();
    this.paint(o);
  }

  /** Rechteck um seinen Mittelpunkt. */
  rect(cx: number, cy: number, w: number, h: number, o: Shape & { r?: number }): void {
    const { ctx } = this;
    ctx.beginPath();
    ctx.roundRect(this.X(cx - w / 2), this.Y(cy + h / 2), Math.max(0, w * this.k), Math.max(0, h * this.k), Math.max(0, Math.min(o.r ?? 0, w / 2, h / 2)) * this.k);
    this.paint(o);
  }

  circle(x: number, y: number, r: number, o: Shape): void {
    this.ellipse(x, y, r, r, o);
  }
  ellipse(x: number, y: number, rx: number, ry: number, o: Shape & { deg?: number; from?: number; to?: number }): void {
    const { ctx } = this;
    ctx.beginPath();
    // Winkel gegen den Uhrzeigersinn, wie in der Schule
    ctx.ellipse(this.X(x), this.Y(y), Math.max(0, rx * this.k), Math.max(0, ry * this.k), -(o.deg ?? 0) * RAD, -(o.from ?? 0) * RAD, -(o.to ?? 360) * RAD, true);
    this.paint(o);
  }

  /** So weit ist gerade alles gedreht. Vorzeichen auf Ladungen bleiben damit aufrecht. */
  drehung = 0;
  /** Alles in `draw` relativ zu (x|y), gedreht um `deg` und skaliert. */
  at(x: number, y: number, deg: number, draw: () => void, scale = 1, mirror = false): void {
    const { ctx } = this;
    const keep: [number, number, number] = [this.ox, this.oy, this.k];
    const vorher = this.drehung;
    this.drehung += mirror ? 0 : deg;
    ctx.save();
    ctx.translate(this.X(x), this.Y(y));
    ctx.rotate(-deg * RAD);
    if (mirror) ctx.scale(-1, 1);
    this.ox = 0;
    this.oy = 0;
    this.k = keep[2] * scale;
    draw();
    [this.ox, this.oy, this.k] = keep;
    this.drehung = vorher;
    ctx.restore();
  }

  /** Nur innerhalb der Form zeichnen. */
  clipRect(x1: number, y1: number, x2: number, y2: number, draw: () => void, r = 0): void {
    const { ctx } = this;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(this.X(x1), this.Y(y2), (x2 - x1) * this.k, (y2 - y1) * this.k, r * this.k);
    ctx.clip();
    draw();
    ctx.restore();
  }
  clipCircle(x: number, y: number, r: number, draw: () => void): void {
    const { ctx } = this;
    ctx.save();
    ctx.beginPath();
    ctx.arc(this.X(x), this.Y(y), r * this.k, 0, TAU);
    ctx.clip();
    draw();
    ctx.restore();
  }
  clipPath(pts: readonly Pt[], draw: () => void): void {
    const { ctx } = this;
    ctx.save();
    ctx.beginPath();
    pts.forEach(([x, y], i) => {
      if (i === 0) ctx.moveTo(this.X(x), this.Y(y));
      else ctx.lineTo(this.X(x), this.Y(y));
    });
    ctx.closePath();
    ctx.clip();
    draw();
    ctx.restore();
  }

  /** Leuchten: auf dunklem Grund heller, auf Papier als zarter Farbhauch. */
  glow(x: number, y: number, r: number, c: Ink, a = 0.6): void {
    if (r <= 0 || a <= 0) return;
    const { ctx } = this;
    const hex = this.col(c);
    ctx.save();
    if (this.dark) ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = this.radial(x, y, r, [rgba(hex, a * (this.dark ? 1 : 0.7)), rgba(hex, a * 0.28), rgba(hex, 0)]);
    ctx.fillRect(this.X(x - r), this.Y(y + r), 2 * r * this.k, 2 * r * this.k);
    ctx.restore();
  }

  /** Alles in `draw` wirft einen weichen Schatten nach unten, `h` ist die Höhe über dem Grund. */
  lift(h: number, draw: () => void, a = 0.5): void {
    if (this.print) {
      draw();
      return;
    }
    const { ctx } = this;
    const px = h * this.k * this.frame.dpr;
    ctx.save();
    ctx.shadowColor = rgba(this.dark ? '#000000' : '#2b2a24', a * (this.dark ? 1 : 0.55));
    ctx.shadowBlur = px * 2.2;
    ctx.shadowOffsetY = px * 0.9;
    draw();
    ctx.restore();
  }

  shadow(x: number, y: number, rx: number, ry: number, a = 0.35): void {
    if (this.print) return;
    const { ctx } = this;
    ctx.save();
    ctx.translate(this.X(x), this.Y(y));
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx * this.k);
    const s = this.dark ? '#000000' : '#3a3a30';
    g.addColorStop(0, rgba(s, a * (this.dark ? 1 : 0.7)));
    g.addColorStop(0.55, rgba(s, a * 0.4));
    g.addColorStop(1, rgba(s, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx * this.k, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // ---------- Schrift ----------
  protected laeufe(t: string): Run[] {
    return parseRuns(t);
  }
  private fontOf(r: Run, px: number, bold: boolean): string {
    if (r.font === 'ui') return `${bold ? 600 : 400} ${px * r.k}px ${FONT_UI}`;
    return r.font === 'it' ? `italic ${px * r.k * 1.1}px ${FONT_IT}` : `${bold ? '' : ''}${px * r.k * 1.1}px ${FONT_RM}`;
  }
  protected px(size: number): number {
    return Math.max(this.print ? 13 : 12, size * this.k * this.textK);
  }
  textWidth(t: string, size = 3.5, bold = false): number {
    const px = this.px(size);
    let w = 0;
    for (const r of parseRuns(t)) {
      this.ctx.font = this.fontOf(r, px, bold);
      w += this.ctx.measureText(r.t).width;
    }
    return w / this.k;
  }

  /** y ist die Mitte der Schrift. */
  text(x: number, y: number, t: string, o: { size?: number; c?: Ink; align?: Align; bold?: boolean; halo?: boolean; a?: number } = {}): void {
    const { ctx } = this;
    const px = this.px(o.size ?? 3.5);
    const runs = parseRuns(t);
    const widths = runs.map((r) => {
      ctx.font = this.fontOf(r, px, Boolean(o.bold));
      return ctx.measureText(r.t).width;
    });
    const total = widths.reduce((a, b) => a + b, 0);
    let cx = this.X(x) - (o.align === 'left' ? 0 : o.align === 'right' ? total : total / 2);
    const cy = this.Y(y) + px * 0.35;
    const left = (cx - this.ox) / this.k;
    this.written.push([left, y - px / this.k / 2, left + total / this.k, y + px / this.k / 2]);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    const fill = this.col(o.c ?? 'ink', o.a ?? 1);
    runs.forEach((r, i) => {
      ctx.font = this.fontOf(r, px, Boolean(o.bold));
      const ry = cy + r.dy * px;
      if (o.halo !== false) {
        ctx.strokeStyle = rgba(this.halo.startsWith('#') ? this.halo : '#000000', 0.82 * (o.a ?? 1));
        ctx.lineWidth = Math.max(2.4, px * 0.24);
        ctx.strokeText(r.t, cx, ry);
      }
      ctx.fillStyle = fill;
      ctx.fillText(r.t, cx, ry);
      if (r.vec) {
        const ay = ry - px * 0.86 * r.k;
        const e = cx + widths[i];
        ctx.strokeStyle = fill;
        ctx.lineWidth = Math.max(1, px * 0.06);
        ctx.beginPath();
        ctx.moveTo(cx + widths[i] * 0.12, ay);
        ctx.lineTo(e, ay);
        ctx.moveTo(e - px * 0.16, ay - px * 0.09);
        ctx.lineTo(e, ay);
        ctx.lineTo(e - px * 0.16, ay + px * 0.09);
        ctx.stroke();
      }
      cx += widths[i];
    });
  }

  /** Messwert im Bild; im Unterricht verdeckbar. */
  n(v: number, digits = 1): string {
    return this.hide ? '?' : de(v, digits);
  }

  /** Beschriftung mit dünner Linie zum Gegenstand. */
  callout(tx: number, ty: number, x: number, y: number, t: string, o: { align?: Align; c?: Ink; size?: number } = {}): void {
    this.line(x, y, tx, ty, 'faint', 0.25);
    this.circle(x, y, 0.55, { fill: 'faint' });
    const align = o.align ?? (tx > x + 1 ? 'left' : tx < x - 1 ? 'right' : 'center');
    const dx = align === 'left' ? 1 : align === 'right' ? -1 : 0;
    this.text(tx + dx, ty + (align === 'center' ? (ty > y ? 2.4 : -2.4) : 0), t, { size: o.size ?? 3.2, c: o.c ?? 'soft', align });
  }

  /** Kräftiger Pfeil. `label` steht an der Spitze oder bei `at`. */
  arrow(x: number, y: number, dx: number, dy: number, c: Ink, label = '', o: { w?: number; at?: Pt; align?: Align; a?: number; size?: number; gap?: number } = {}): void {
    const len = Math.hypot(dx, dy);
    if (len < 0.4 || !Number.isFinite(len)) return;
    const { ctx, k } = this;
    const w = (o.w ?? 0.95) * this.lineK;
    const head = Math.min(w * 3.7, len * 0.62);
    const hw = head * 0.48;
    const ux = dx / len;
    const uy = dy / len;
    const P = (a: number, b: number): [number, number] => [this.X(x + ux * a - uy * b), this.Y(y + uy * a + ux * b)];
    const sw = Math.min(w / 2, hw * 0.55);
    const shape = () => {
      ctx.beginPath();
      ctx.moveTo(...P(0, sw * 0.8));
      ctx.lineTo(...P(len - head * 0.9, sw));
      ctx.lineTo(...P(len - head, hw));
      ctx.lineTo(...P(len, 0));
      ctx.lineTo(...P(len - head, -hw));
      ctx.lineTo(...P(len - head * 0.9, -sw));
      ctx.lineTo(...P(0, -sw * 0.8));
      ctx.closePath();
    };
    shape();
    ctx.strokeStyle = rgba(this.halo, 0.75 * (o.a ?? 1));
    ctx.lineWidth = 0.7 * k;
    ctx.stroke();
    ctx.fillStyle = this.col(c, o.a ?? 1);
    ctx.fill();
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = 0.18 * k;
    ctx.stroke();
    if (!label) return;
    const size = o.size ?? 4;
    if (o.at) {
      this.text(o.at[0], o.at[1], label, { size, c, align: o.align, bold: true });
      return;
    }
    const lw = this.textWidth(label, size, true) / 2;
    const gap = o.gap ?? 1.4;
    this.text(x + dx + ux * (gap + lw * Math.abs(ux)), y + dy + uy * (gap + 1.7), label, { size, c, bold: true });
  }

  /** Maßlinie mit Endstrichen. */
  dim(x1: number, y1: number, x2: number, y2: number, label: string, side = 3, c: Ink = 'soft'): void {
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 0.8) return;
    const nx = -(y2 - y1) / len;
    const ny = (x2 - x1) / len;
    this.line(x1, y1, x2, y2, c, 0.28);
    for (const [x, y] of [[x1, y1], [x2, y2]]) this.line(x - nx * 1.1, y - ny * 1.1, x + nx * 1.1, y + ny * 1.1, c, 0.28);
    const flat = Math.abs(nx) < 0.7;
    this.text((x1 + x2) / 2 + nx * side, (y1 + y2) / 2 + ny * side, label, { size: 3.4, c, align: flat ? 'center' : nx * side > 0 ? 'left' : 'right' });
  }

  /** Winkelbogen, Winkel in Grad gegen den Uhrzeigersinn. */
  angle(x: number, y: number, r: number, from: number, to: number, label = '', c: Ink = 'electric'): void {
    const [a, b] = from < to ? [from, to] : [to, from];
    if (b - a < 0.3) return;
    this.path([[x, y], ...curve((t) => [x + r * Math.cos((a + (b - a) * t) * RAD), y + r * Math.sin((a + (b - a) * t) * RAD)], 24)], { fill: c, a: 0.18, close: true });
    this.ellipse(x, y, r, r, { c, w: 0.35, from: a, to: b });
    if (label) {
      const m = ((a + b) / 2) * RAD;
      const d = r + 2.2 + this.textWidth(label, 3.6) * 0.5 * Math.abs(Math.cos(m));
      this.text(x + d * Math.cos(m), y + d * Math.sin(m), label, { size: 3.6, c });
    }
  }

  /** Greifbarer Gegenstand: Ziehen verändert die Regler. */
  handle(x: number, y: number, r: number, move: Handle['move'], set: Handle['set']): void {
    if (this.print) return;
    this.handles.push({ x, y, r, move, set });
  }
  /** Kleiner Hinweis neben einem Griff. */
  hint(x: number, y: number, w: number, t: string): void {
    this.rect(x, y, w, 6, { r: 3, fill: mix(this.col('electric'), '#000000', this.dark ? 0 : 0.05) });
    this.text(x, y, t, { size: 3.4, bold: true, c: this.dark ? '#17130C' : '#ffffff', halo: false });
  }
  /** Schalter oder Taste im Bild. */
  tap(x: number, y: number, r: number, patch: ParamValues): void {
    this.handle(x, y, r, 'tap', () => patch);
  }
}
