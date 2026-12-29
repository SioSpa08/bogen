import { type Align, clamp, type Handle, type Ink, mix, Pen, type Pt, RAD, rgba, type Run, type Shape, TAU } from '../../src/vis2d/pen';
import { t as uebersetzt } from './sprache';
import { ABSTAND, beiNeuerSchrift, EINHEIT, LEER, runde, schreibe } from './schrift';
import { DUNKEL, type Farben, HELL } from './tinte';

/**
 * Zeichnet dieselben Szenen wie das Physik Lab, aber wie von Hand ins Heft: Dinge mit Bleistift,
 * physikalische Größen mit dem blauen Stift, Hervorgehobenes mit dem Marker. Echte Farbe gibt es
 * nur dort, wo sie Physik ist, also beim Licht.
 */

type Hex = `#${string}`;
type Px = [number, number];
interface Flaeche {
  hex: Hex;
  a: number;
  bunt: boolean;
}

const lum = (hex: string): number => {
  const v = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255);
  return 0.3 * v[0] + 0.59 * v[1] + 0.11 * v[2];
};
const lang = (hex: string): Hex => (hex.length === 4 ? hex.replace(/[0-9a-f]/gi, '$&$&') : hex.slice(0, 7)).toUpperCase() as Hex;

/** Farben, die eine Wellenlänge bedeuten und deshalb bunt bleiben. */
const lichter = new Set<string>();

/** Mittelwert eines Farbverlaufs, denn mit dem Stift gibt es keine Verläufe. */
function mittel(stops: readonly string[]): Flaeche {
  let [r, g, b, a] = [0, 0, 0, 0];
  let bunt: Hex | null = null;
  for (const s of stops) {
    const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/.exec(s);
    const q = m ? [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4] ?? 1)] : [...[1, 3, 5].map((i) => Number.parseInt(lang(s).slice(i, i + 2), 16)), 1];
    const hex = `#${q.slice(0, 3).map((v) => v.toString(16).padStart(2, '0')).join('')}`.toUpperCase() as Hex;
    if (lichter.has(hex)) bunt = hex;
    r += q[0];
    g += q[1];
    b += q[2];
    a += q[3];
  }
  const n = stops.length || 1;
  return { hex: bunt ?? (`#${[r, g, b].map((v) => Math.round(v / n).toString(16).padStart(2, '0')).join('')}` as Hex), a: a / n, bunt: Boolean(bunt) };
}

/* ---------- Handschrift ---------- */

/** Wörter der Beschriftung als Linienzug in Schriftgröße 1. Dasselbe Wort sieht immer gleich aus, sonst würde es flimmern. */
const worte = new Map<string, { w: number; p: Path2D }>();
beiNeuerSchrift(() => worte.clear());
function wort(t: string): { w: number; p: Path2D } {
  const da = worte.get(t);
  if (da) return da;
  const z = schreibe(t);
  const p = new Path2D();
  for (const q of z.zuege) {
    const r = runde(q, 3);
    p.moveTo(r[0], r[1]);
    for (let i = 2; i < r.length; i += 2) p.lineTo(r[i], r[i + 1]);
  }
  const neu = { w: z.w + (/\s$/.test(t) ? LEER * EINHEIT : 0) + ABSTAND * EINHEIT, p };
  if (worte.size > 1200) worte.clear();
  worte.set(t, neu);
  return neu;
}
const weite = (t: string): number => wort(t).w;

/** Wie weit der Stift mit einer Zeichnung ist, gemessen in Bildpunkten Strichlänge. */
interface Feder {
  rest: number;
  /** Zählt nur mit und zeichnet nichts: So lang ist die ganze Zeichnung. */
  lang: number;
}

export class Skizze extends Pen {
  /** Solange sie gesetzt ist, entsteht die Zeichnung Strich für Strich. */
  static feder: Feder | null = null;
  /** Nimmt sich so viel vom Weg des Stifts, wie dieser Strich lang ist. Zurück kommt der Anteil, der schon zu sehen ist. */
  private nimm(lang: number): number {
    const f = Skizze.feder;
    if (!f) return 1;
    f.lang += lang;
    const teil = lang > 0 ? Math.max(0, Math.min(1, f.rest / lang)) : f.rest > 0 ? 1 : 0;
    f.rest -= lang;
    return teil;
  }
  /** Vorschaubilder sind zu klein für Beschriftungen. */
  static ohneSchrift = false;
  private grundK = 0;
  private gedreht = false;
  private ohneHof = false;

  override get sketch(): boolean {
    return true;
  }
  override get lettering(): boolean {
    return !Skizze.ohneSchrift;
  }
  private get f(): Farben {
    return this.frame.theme === 'obsidian' ? DUNKEL : HELL;
  }

  protected override paper(): void {
    this.grundK = this.k;
    this.halo = this.f.papier;
    this.ctx.fillStyle = this.f.papier;
    this.ctx.fillRect(0, 0, this.frame.width, this.frame.height);
  }

  /* ---------- Farben ---------- */
  override col(c: Ink, a = 1): string {
    const hex = this.ton(c);
    return a >= 1 ? hex : rgba(hex, a);
  }
  private ton(c: Ink): Hex {
    const f = this.f;
    switch (c) {
      case 'ink':
      case 'soft':
      case 'neutral':
        return f.bleistift as Hex;
      case 'faint':
        return mix(f.bleistift, f.papier, 0.35);
      case 'hair':
        return mix(f.bleistift, f.papier, 0.68);
      case 'paper':
        return f.papier as Hex;
    }
    if (!c.startsWith('#')) return f.stift as Hex;
    const hex = lang(c);
    if (lichter.has(hex) || hex === lang(f.stift) || hex === lang(f.papier)) return hex;
    return lum(hex) > 0.86 ? (f.papier as Hex) : (f.bleistift as Hex);
  }
  override light(nm: number): Hex {
    const hex = lang(this.f.dunkel ? mix(super.light(nm), '#FFFFFF', 0.25) : mix(super.light(nm), '#4A4F58', 0.28));
    lichter.add(hex);
    return hex;
  }
  override grad(_x1: number, _y1: number, _x2: number, _y2: number, stops: readonly string[]): CanvasGradient {
    return mittel(stops) as unknown as CanvasGradient;
  }
  override radial(_x: number, _y: number, _r: number, stops: readonly string[]): CanvasGradient {
    return mittel(stops) as unknown as CanvasGradient;
  }

  /* ---------- Linien ---------- */
  /** Kein Strich ist ganz gerade. Die Abweichung hängt nur vom Ort ab, deshalb flimmert nichts und Ecken bleiben zu. */
  private hand(x: number, y: number): Px {
    const m = this.k / (this.grundK || this.k);
    const [u, v] = [x * m, y * m];
    const a = 0.3 * this.grundK;
    return [this.X(x) + a * (Math.sin(u * 0.19 + v * 0.27 + 1.3) + 0.55 * Math.sin(u * 0.53 - v * 0.41 + 4)), this.Y(y) + a * (Math.sin(v * 0.21 - u * 0.24 + 2.1) + 0.55 * Math.sin(v * 0.49 + u * 0.57))];
  }
  private zug(pts: readonly Pt[], zu = false): Px[] {
    const out: Px[] = [];
    const n = pts.length;
    const schritt = (3 * this.grundK) / this.k;
    for (let i = 0; i < (zu ? n : n - 1); i++) {
      const [a, b] = [pts[i], pts[(i + 1) % n]];
      const teile = clamp(Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / schritt), 1, 90);
      for (let j = 0; j < teile; j++) out.push(this.hand(a[0] + ((b[0] - a[0]) * j) / teile, a[1] + ((b[1] - a[1]) * j) / teile));
    }
    if (!zu && n) out.push(this.hand(...pts[n - 1]));
    return out;
  }
  private leg(p: readonly Px[], zu: boolean): void {
    const { ctx } = this;
    ctx.beginPath();
    p.forEach(([x, y], i) => {
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    });
    if (zu) ctx.closePath();
  }
  /** Geschlossene Formen enden nicht genau am Anfang, sondern ein kleines Stück darüber hinaus. */
  private legOffen(p: readonly Px[]): void {
    this.leg(p, false);
    const n = p.length;
    const [a, b] = [p[n - 1], p[0]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const d = 0.55 * this.grundK;
    this.ctx.lineTo(b[0] + ((b[0] - a[0]) / l) * d, b[1] + ((b[1] - a[1]) / l) * d);
  }

  private striche(p: readonly Px[], zu: boolean, c: Ink, w: number, a: number, dash?: boolean | number[]): void {
    const { ctx } = this;
    const echt = w * this.k;
    // Breite, blasse Linien sind im Physik Lab nur ein Leuchten
    if (a < 0.3 && echt > 2.4) return;
    if (Skizze.feder) {
      let lang = 0;
      for (let i = 1; i < p.length; i++) lang += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
      const teil = this.nimm(lang);
      if (!teil) return;
      if (teil < 1) [p, zu] = [p.slice(0, Math.max(2, Math.ceil(p.length * teil))), false];
    }
    if (zu && echt <= 7) this.legOffen(p);
    else this.leg(p, zu);
    const farbe = this.col(c, clamp(a * 1.25, 0.35, 1));
    const fein = this.grundK < 1.6;
    ctx.setLineDash(dash ? (dash === true ? [1.5, 1.5] : dash).map((d) => Math.max(2.5, d * this.k)) : []);
    if (echt > 7 && a > 0.3) {
      // Ganz dicke Linien werden als Rohr gezeichnet, also nur ihr Umriss
      ctx.lineCap = 'butt';
      ctx.strokeStyle = farbe;
      ctx.lineWidth = echt;
      ctx.stroke();
      ctx.strokeStyle = this.f.papier;
      ctx.lineWidth = echt - 3;
      ctx.stroke();
      ctx.lineCap = 'round';
    } else {
      ctx.strokeStyle = farbe;
      ctx.lineWidth = fein ? clamp(0.75 + echt * 0.3, 0.85, 1.6) : clamp(1.6 + (echt - 0.8) * 0.45, 1.5, 3.4);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  private fuelle(p: readonly Px[], was: Ink | CanvasGradient, a: number, mitRand: boolean): void {
    // Eine Fläche ist da, sobald der Stift bei ihr ankommt
    if (!this.nimm(24)) return;
    const { ctx, f } = this;
    let [x1, y1, x2, y2] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const [x, y] of p) {
      x1 = Math.min(x1, x);
      y1 = Math.min(y1, y);
      x2 = Math.max(x2, x);
      y2 = Math.max(y2, y);
    }
    const klein = Math.min(x2 - x1, y2 - y1);
    const gross = Math.max(x2 - x1, y2 - y1);
    this.leg(p, true);
    const male = (farbe: string): void => {
      ctx.fillStyle = farbe;
      ctx.fill();
    };
    if (typeof was === 'string' && !was.startsWith('#')) {
      if (was === 'paper') male(this.col('paper', a));
      else if (was === 'hair' || was === 'faint') male(this.col(was, a * 0.5));
      else if (was === 'electric' && a < 0.5) male(rgba(f.marker, clamp(a * 1.6, 0.5, 0.9)));
      else if (gross < 22 || klein < 4) male(this.col(was, Math.max(0.5, a)));
      else if (was === 'electric') male(rgba(f.marker, clamp(a * 1.6, 0.5, 0.9)));
      else if (a < 0.5) male(this.col(was, a * 0.55));
      else this.schraffe(p, [x1, y1, x2, y2], this.ton(was), 5, mitRand);
      return;
    }
    const { hex, a: deck, bunt } = typeof was === 'string' ? { hex: lang(was), a, bunt: lichter.has(lang(was)) } : (was as unknown as Flaeche);
    if (bunt) male(rgba(hex, clamp(deck, 0.12, 0.85)));
    else if (typeof was === 'string' && hex === lang(f.stift)) male(rgba(hex, deck));
    else if (deck < 0.4) male(rgba(f.bleistift, deck * 0.16));
    else {
      const l = lum(hex);
      if (gross < 6 || (klein < 3 && l < 0.8)) male(rgba(f.bleistift, 0.75));
      else this.schraffe(p, [x1, y1, x2, y2], f.bleistift as Hex, l > 0.6 || klein < 7 ? 0 : l > 0.34 ? 6.5 : 4, mitRand);
    }
  }

  /** Fläche in Papierfarbe, darüber schräge Bleistiftstriche. Je dunkler der Gegenstand, desto enger. */
  private schraffe(p: readonly Px[], [x1, y1, x2, y2]: readonly number[], farbe: Hex, eng: number, mitRand: boolean): void {
    const { ctx, f } = this;
    ctx.fillStyle = f.papier;
    ctx.fill();
    if (eng) {
      const d = eng * clamp(this.grundK / 3.9, 0.55, 1.2);
      ctx.save();
      ctx.clip();
      ctx.beginPath();
      const h = y2 - y1;
      for (let x = x1 - h + d / 2; x < x2; x += d) {
        ctx.moveTo(x, y2);
        ctx.lineTo(x + h, y1);
      }
      ctx.strokeStyle = rgba(farbe, 0.42);
      ctx.lineWidth = clamp(this.grundK * 0.24, 0.5, 0.95);
      ctx.stroke();
      ctx.restore();
    }
    if (!mitRand) this.striche(p, true, farbe as Ink, 0.3, 1);
  }

  private form(pts: readonly Pt[], o: Shape, zu: boolean): void {
    if (pts.length < 2) return;
    const p = this.zug(pts, zu || Boolean(o.fill && !o.c));
    if (o.fill) this.fuelle(p, o.fill, o.a ?? 1, Boolean(o.c));
    if (o.c) this.striche(p, zu, o.c, o.w ?? 0.35, o.fill ? 1 : (o.a ?? 1), o.dash);
  }

  /* ---------- Formen ---------- */
  override at(x: number, y: number, deg: number, draw: () => void, scale = 1, mirror = false): void {
    const vorher = this.gedreht;
    this.gedreht = true;
    super.at(x, y, deg, draw, scale, mirror);
    this.gedreht = vorher;
  }
  override line(x1: number, y1: number, x2: number, y2: number, c: Ink = 'ink', w = 0.4, o: { dash?: boolean | number[]; a?: number } = {}): void {
    this.form([[x1, y1], [x2, y2]], { c, w, ...o }, false);
  }
  override path(pts: readonly Pt[], o: Shape): void {
    this.form(pts, o, o.close ?? Boolean(o.fill && !o.c));
  }
  override smooth(pts: readonly Pt[], o: Shape): void {
    const n = pts.length;
    if (n < 3) {
      this.path(pts, o);
      return;
    }
    const at = (i: number): Pt => (o.close ? pts[((i % n) + n) % n] : pts[clamp(i, 0, n - 1)]);
    const out: Pt[] = [];
    for (let i = 0; i < (o.close ? n : n - 1); i++) {
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      for (let j = 0; j < 6; j++) {
        const t = j / 6;
        const q = (e: 0 | 1): number => 0.5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t ** 3);
        out.push([q(0), q(1)]);
      }
    }
    if (!o.close) out.push(pts[n - 1]);
    this.form(out, o, Boolean(o.close));
  }
  override rect(cx: number, cy: number, w: number, h: number, o: Shape & { r?: number }): void {
    if (w <= 0 || h <= 0) return;
    const r = Math.min(o.r ?? 0, w / 2, h / 2);
    const [x1, x2, y1, y2] = [cx - w / 2, cx + w / 2, cy - h / 2, cy + h / 2];
    if (r < 0.3) {
      this.form([[x1, y1], [x2, y1], [x2, y2], [x1, y2]], o, true);
      return;
    }
    const n = clamp(Math.ceil((r * this.k) / 5), 2, 14);
    const ecke = (x: number, y: number, von: number): Pt[] => Array.from({ length: n + 1 }, (_, i) => [x + r * Math.cos((von + (90 * i) / n) * RAD), y + r * Math.sin((von + (90 * i) / n) * RAD)]);
    this.form([...ecke(x2 - r, y2 - r, 0), ...ecke(x1 + r, y2 - r, 90), ...ecke(x1 + r, y1 + r, 180), ...ecke(x2 - r, y1 + r, 270)], o, true);
  }
  override ellipse(x: number, y: number, rx: number, ry: number, o: Shape & { deg?: number; from?: number; to?: number }): void {
    if (rx <= 0 || ry <= 0) return;
    const [von, bis] = [o.from ?? 0, o.to ?? 360];
    const ganz = Math.abs(bis - von) >= 359.9;
    const n = clamp(Math.round((Math.max(rx, ry) * this.k * Math.abs(bis - von)) / 700 + 16), 16, 140);
    const [c, s] = [Math.cos((o.deg ?? 0) * RAD), Math.sin((o.deg ?? 0) * RAD)];
    const pts = Array.from({ length: ganz ? n : n + 1 }, (_, i): Pt => {
      const t = (von + ((bis - von) * i) / n) * RAD;
      const [u, v] = [rx * Math.cos(t), ry * Math.sin(t)];
      return [x + u * c - v * s, y + u * s + v * c];
    });
    this.form(pts, o, ganz);
  }
  override fillBox(x1: number, y1: number, x2: number, y2: number, fill: Ink | CanvasGradient, a = 1): void {
    const { ctx, f } = this;
    const q = typeof fill !== 'string' ? (fill as unknown as Flaeche) : fill.startsWith('#') ? { hex: lang(fill), a, bunt: lichter.has(lang(fill)) } : null;
    const [w, h] = [(x2 - x1) * this.k, (y2 - y1) * this.k];
    // Hintergründe über das ganze Bild sind im Heft einfach Papier
    if (w * h > this.frame.width * this.frame.height * 0.55 || !this.nimm(24)) return;
    if (!q) ctx.fillStyle = fill === 'electric' ? rgba(f.marker, clamp(a * 1.6, 0.4, 0.9)) : this.col(fill as Ink, a * (a < 0.5 ? 0.6 : 1));
    else ctx.fillStyle = q.bunt ? rgba(q.hex, q.a) : rgba(f.bleistift, q.a * (1 - lum(q.hex)) * (Math.min(w, h) < 4 ? 0.9 : 0.28));
    ctx.fillRect(this.X(x1), this.Y(y2), w, h);
  }
  override glow(x: number, y: number, r: number, c: Ink, a = 0.6): void {
    // Nur helles, warmes Licht bekommt einen Markertupfer
    if (!this.nimm(0) || a < 0.3 || r * this.k < 6 || !(c === 'electric' || (c.startsWith('#') && lum(lang(c)) > 0.62))) return;
    const { ctx } = this;
    ctx.fillStyle = rgba(this.f.marker, clamp(a, 0.3, 0.75));
    ctx.beginPath();
    ctx.arc(this.X(x), this.Y(y), Math.min(r * 0.6, 7.5) * this.k, 0, TAU);
    ctx.fill();
  }
  override lift(_h: number, draw: () => void): void {
    draw();
  }

  /* ---------- Schrift und Pfeile ---------- */
  protected override px(size: number): number {
    return Math.max(13, size * this.k * 1.04);
  }
  /** In Formeln müssen l und I verschieden aussehen, sonst liest man „I mal I“. */
  private schriftzug(t: string): Run[] {
    return this.laeufe(t).map((r) => (r.font === 'it' ? { ...r, t: r.t.replace(/l/g, 'ℓ').replace(/I/g, 'Ⅰ') } : r));
  }
  override textWidth(roh: string, size = 3.5): number {
    const t = uebersetzt(roh);
    const px = this.px(size);
    return this.schriftzug(t).reduce((n, r) => n + weite(r.t) * px * r.k, 0) / this.k;
  }
  override text(x: number, y: number, roh: string, o: { size?: number; c?: Ink; align?: Align; bold?: boolean; halo?: boolean; a?: number } = {}): void {
    if (Skizze.ohneSchrift || !roh) return;
    const t = uebersetzt(roh);
    const { ctx } = this;
    const px = this.px(o.size ?? 3.5);
    const runs = this.schriftzug(t);
    const w = runs.map((r) => weite(r.t) * px * r.k);
    const ganz = w.reduce((a, b) => a + b, 0);
    let cx = this.X(x) - (o.align === 'left' ? 0 : o.align === 'right' ? ganz : ganz / 2);
    let cy = this.Y(y) + px * 0.36;
    if (!this.gedreht) {
      // Im kleinen Bild darf keine Beschriftung über den Rand laufen
      cx = clamp(cx, 5, Math.max(5, this.frame.width - ganz - 5));
      cy = clamp(cy, px, this.frame.height - px * 0.3);
    }
    const links = this.k ? (cx - this.X(0)) / this.k : 0;
    this.written.push([links, y - px / this.k / 2, links + ganz / this.k, y + px / this.k / 2]);
    // Weiße Schrift auf dunklen Geräten wird zu Bleistift, denn die Geräte sind hier hell
    const farbe = this.col(!o.c || o.c === 'paper' || o.c.startsWith('#') && !lichter.has(lang(o.c)) ? 'ink' : o.c, o.a ?? 1);
    const teile = runs.map((r, i) => {
      const at = cx;
      cx += w[i];
      return { r, at, k: px * r.k, y: cy + r.dy * px };
    });
    const schreibe = (dicke: number, stil: string): void => {
      ctx.strokeStyle = stil;
      for (const { r, at, k, y: gy } of teile) {
        ctx.save();
        ctx.translate(at, gy);
        ctx.scale(k, k);
        ctx.lineWidth = dicke / k;
        ctx.stroke(wort(r.t).p);
        if (r.vec) {
          const b = weite(r.t) - ABSTAND * EINHEIT;
          ctx.beginPath();
          ctx.moveTo(0.04, -0.98);
          ctx.lineTo(b + 0.12, -1);
          ctx.moveTo(b - 0.06, -1.1);
          ctx.lineTo(b + 0.12, -1);
          ctx.lineTo(b - 0.05, -0.88);
          ctx.stroke();
        }
        ctx.restore();
      }
    };
    const dick = clamp(px * (o.bold ? 0.138 : 0.118), 1.5, 3);
    const teil = this.nimm(ganz * 2.2);
    if (!teil) return;
    if (teil < 1) {
      // Ein Wort entsteht von links nach rechts
      ctx.save();
      ctx.beginPath();
      ctx.rect(teile[0].at - px, cy - 2 * px, px + ganz * teil, 3.2 * px);
      ctx.clip();
    }
    if (!this.ohneHof) schreibe(dick + px * 0.34, rgba(this.f.papier, 0.9));
    schreibe(dick, farbe);
    if (teil < 1) ctx.restore();
  }

  override arrow(x: number, y: number, dx: number, dy: number, c: Ink, label = '', o: { w?: number; at?: Pt; align?: Align; a?: number; size?: number; gap?: number } = {}): void {
    const len = Math.hypot(dx, dy);
    if (len < 0.4 || !Number.isFinite(len)) return;
    const w = o.w ?? 0.95;
    const [ux, uy] = [dx / len, dy / len];
    const kopf = Math.min(1.5 + w * 1.7, len * 0.6);
    const [ex, ey] = [x + dx, y + dy];
    const spitze = (s: number): Pt => [ex - kopf * (ux * 0.9 - s * uy * 0.46), ey - kopf * (uy * 0.9 + s * ux * 0.46)];
    const schaft = this.zug([[x, y], [ex, ey]]);
    const haken = this.zug([spitze(1), [ex, ey], spitze(-1)]);
    const { ctx } = this;
    if (!Skizze.feder || Skizze.feder.rest > 0) {
      ctx.lineWidth = 5;
      ctx.strokeStyle = rgba(this.f.papier, 0.8 * (o.a ?? 1));
      this.leg(schaft, false);
      ctx.stroke();
    }
    const a = o.a ?? 1;
    this.striche(schaft, false, c, Math.min(w, 1.1), a);
    this.striche(haken, false, c, Math.min(w, 1.1), a);
    if (!label) return;
    const size = o.size ?? 4;
    if (o.at) {
      this.text(o.at[0], o.at[1], label, { size, c, align: o.align, bold: true });
      return;
    }
    const lw = this.textWidth(label, size) / 2;
    const gap = o.gap ?? 1.4;
    this.text(ex + ux * (gap + lw * Math.abs(ux)), ey + uy * (gap + 1.7), label, { size, c, bold: true });
  }

  /* ---------- Greifen ---------- */
  override handle(x: number, y: number, r: number, move: Handle['move'], set: Handle['set']): void {
    this.handles.push({ x, y, r, move, set });
  }
  override hint(x: number, y: number, w: number, t: string): void {
    if (!this.nimm(0)) return;
    const { ctx } = this;
    ctx.strokeStyle = rgba(this.f.marker, 0.95);
    ctx.lineWidth = 4.6 * this.k;
    ctx.beginPath();
    ctx.moveTo(this.X(x - w / 2 + 2.4), this.Y(y + 0.3));
    ctx.lineTo(this.X(x + w / 2 - 2.4), this.Y(y - 0.3));
    ctx.stroke();
    this.ohneHof = true;
    this.text(x, y, t, { size: 3.6, bold: true });
    this.ohneHof = false;
  }
}
