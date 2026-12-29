import { ball, block, charge, coil, person, photon, pixels } from '../parts';
import { clamp, curve, type Ink, lerp, mod, num, type Pen, phase, type Pt, RAD, rgba, rnd, TAU } from '../pen';
import { type Scenes, tx } from './index';

/** Teilchenspuren, Detektoren und Bilder aus dem Körper. */
type Hex = `#${string}`;

const hash = (x: number, y: number): number => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
function noise(x: number, y: number): number {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [a, b] = [x - i, y - j].map((t) => t * t * (3 - 2 * t));
  return lerp(lerp(hash(i, j), hash(i + 1, j), a), lerp(hash(i, j + 1), hash(i + 1, j + 1), a), b);
}
const fbm = (x: number, y: number): number => 0.52 * noise(x, y) + 0.27 * noise(x * 2.1 + 5, y * 2.1) + 0.14 * noise(x * 4.3, y * 4.3 + 9) + 0.07 * noise(x * 8.7 + 2, y * 8.7);
const soft = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
/** 1 innen, 0 außen, weicher Rand. */
const oval = (x: number, y: number, cx: number, cy: number, rx: number, ry: number, deg = 0, edge = 0.08): number => {
  const [c, s] = [Math.cos(deg * RAD), Math.sin(deg * RAD)];
  const [dx, dy] = [x - cx, y - cy];
  return 1 - soft(1 - edge, 1 + edge, Math.hypot((dx * c + dy * s) / rx, (-dx * s + dy * c) / ry));
};

/** Große Kernaussage mit kleiner Erklärung darunter. */
function headline(g: Pen, x: number, y: number, t: string, sub: string, c: Ink = 'electric', align: 'left' | 'center' = 'center'): void {
  g.text(x, y, t, { size: 6.8, bold: true, c, align });
  g.text(x, y - 6.6, sub, { size: 3.4, c: 'soft', align });
}
/** Zweitrangige Angabe: erst das Wort, darunter der Wert. */
function fact(g: Pen, x: number, y: number, label: string, value: string, c: Ink = 'ink', align: 'left' | 'center' = 'center'): void {
  g.text(x, y, label, { size: 3.4, c: 'soft', align });
  g.text(x, y - 5.2, value, { size: 4.2, bold: true, c, align });
}
/** Auswahlfeld zum Antippen. */
function pill(g: Pen, x: number, y: number, w: number, t: string, on: boolean, patch: Record<string, string>, c: Ink = 'electric'): void {
  g.rect(x, y, w, 7, { r: 3.5, fill: on ? c : 'paper', a: on ? 1 : 0.75, c: on ? c : 'faint', w: 0.3 });
  g.text(x, y, t, { size: 3.4, bold: on, c: on ? (g.dark ? '#14110B' : '#FFFFFF') : 'soft', halo: false });
  for (const q of w > 18 ? [-0.3, 0, 0.3] : [-0.2, 0.2]) g.tap(x + q * w, y, 4.2, patch);
}

// ---------- Nebelkammer ----------
interface Track { label: string; charge: number; rCm: number; pMeVc: number; pts: Pt[] }
/** Tröpfchenspur: viele kleine Tropfen, die langsam auseinandertreiben. */
function droplets(g: Pen, P: (p: Pt) => Pt, pts: readonly Pt[], perCm: number, width: number, seed: number, grow: number, spread: number, a: number): void {
  const { ctx } = g;
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  const n = Math.min(2600, Math.round(len * perCm));
  for (const [layer, al] of [[0, 0.35], [1, 0.6], [2, 0.95]] as const) {
    ctx.beginPath();
    for (let i = layer; i < n; i += 3) {
      const q = (i / n) * (pts.length - 1);
      if (q > grow * (pts.length - 1)) break;
      const j = Math.floor(q);
      const [A, B] = [pts[j], pts[Math.min(j + 1, pts.length - 1)]];
      const s = Math.sqrt(-2 * Math.log(rnd(i, seed) + 1e-4)) * width * spread;
      const w = rnd(i, seed + 1) * TAU;
      const [x, y] = P([lerp(A[0], B[0], q - j) + s * Math.cos(w), lerp(A[1], B[1], q - j) + s * Math.sin(w)]);
      const r = (0.1 + 0.17 * rnd(i, seed + 2)) * (0.8 + 0.25 * layer) * g.k;
      ctx.moveTo(g.X(x) + r, g.Y(y));
      ctx.arc(g.X(x), g.Y(y), r, 0, TAU);
    }
    ctx.fillStyle = rgba(g.print ? '#20262E' : '#E9F3FC', al * a);
    ctx.fill();
  }
}

// ---------- Röntgenbild ----------
const TX = 260;
const TY = 284;
let thorax: { tissue: Float32Array; bone: Float32Array } | null = null;
/** Dicke von Gewebe und Knochen in cm für jeden Bildpunkt eines Brustkorbs von vorn. */
function thoraxMap(): { tissue: Float32Array; bone: Float32Array } {
  if (thorax) return thorax;
  const [tissue, bone] = [new Float32Array(TX * TY), new Float32Array(TX * TY)];
  for (let j = 0; j < TY; j++) {
    const v = 1 - (2 * (j + 0.5)) / TY;
    for (let i = 0; i < TX; i++) {
      const u = (2 * (i + 0.5)) / TX - 1;
      const s = Math.abs(u);
      // Umriss: Hals, Schultern, Brust
      const neck = soft(0.98, 0.72, v);
      const half = lerp(0.24, 1.25, neck) - 0.32 * soft(0.55, -0.3, v) * soft(0.95, 0.4, v);
      const body = Math.sqrt(Math.max(0, 1 - (s / half) ** 2));
      let T = 19 * body ** 0.8;
      // Lunge: Kuppel oben, Zwerchfell unten
      const lx = u < 0 ? -0.43 : 0.45;
      const top = 0.7 - 1.35 * (s - 0.33) ** 2;
      const floor = (u < 0 ? -0.46 : -0.54) + 0.24 * Math.exp(-(((s - 0.4) / 0.26) ** 2)) - 0.42 * soft(0.55, 0.82, s);
      const lung = soft(0.4, 0.31, Math.abs(u - lx) - 0.03 + 0.06 * soft(0.1, 0.75, v)) * soft(top + 0.03, top - 0.06, v) * soft(floor - 0.02, floor + 0.03, v);
      const heart = Math.max(oval(u, v, 0.15, -0.24, 0.31, 0.25, 32, 0.07), oval(u, v, -0.06, -0.16, 0.17, 0.26, 0, 0.1), 0.85 * oval(u, v, 0.05, 0.22, 0.12, 0.24, 0, 0.18));
      T -= 13.5 * lung * (1 - 0.8 * heart);
      // Gefäße laufen von der Mitte nach außen
      const ang = Math.atan2(v + 0.02, s - 0.12);
      const rad = Math.hypot(v + 0.02, s - 0.12);
      const wind = ang * 11 + 2.2 * noise(u * 6 + 3, v * 6) + (u < 0 ? 20 : 0);
      T += lung * (1 - heart) * 2.6 * soft(0.6, 0.9, noise(wind, rad * 9)) * soft(0.62, 0.1, rad);
      T += lung * (1 - heart) * 4.5 * Math.exp(-(((rad - 0.06) / 0.12) ** 2));
      T += 0.7 * (fbm(u * 7, v * 7) - 0.5) * body;
      let K = 0;
      const shell = (d: number, w: number, t: number) => {
        if (d < w) K += t * (0.5 + 0.75 * (d / w) ** 3) * soft(w, w * 0.86, d);
      };
      if (body > 0) {
        // Wirbelsäule
        const vert = mod(v * 7.4, 1);
        if (s < 0.09) K += 1.5 * soft(0.085, 0.06, s) * (0.62 + 0.38 * soft(0.04, 0.14, Math.min(vert, 1 - vert)));
        shell(Math.hypot(s - 0.05, (vert - 0.5) * 0.12), 0.022, 0.6);
        // Rippen: hinten steil nach unten, vorne flacher
        for (let q = 0; q < 10; q++) {
          const v0 = 0.72 - q * 0.135;
          const reach = 0.52 + 0.34 * Math.sin(Math.min(1, (q + 1.4) / 6) * 1.57);
          if (s > 0.07 && s < reach) {
            const e = s / reach;
            shell(Math.abs(v - (v0 + 0.16 * e - 0.36 * e * e * e)), 0.03, 1.75 * soft(1.0, 0.985, e));
          }
          if (q < 7 && s > 0.2 && s < reach) {
            const e = (reach - s) / (reach - 0.2);
            shell(Math.abs(v - (v0 - 0.21 - 0.27 * e + 0.05 * e * e)), 0.028, 0.75 * soft(1, 0.8, e));
          }
        }
        // Schlüsselbeine, Schulterblätter, Oberarmköpfe
        if (s > 0.08 && s < 0.86) shell(Math.abs(v - (0.6 + 0.13 * s + 0.045 * Math.sin(s * 7.2))), 0.03, 1.05);
        shell(Math.hypot((s - 1.0) * 0.95, v - 0.6), 0.15, 1.25);
        if (s > 0.62) K += 0.35 * oval(s, v, 0.86, 0.32, 0.12, 0.36, 14, 0.12);
      }
      tissue[j * TX + i] = Math.max(0, T);
      bone[j * TX + i] = K;
    }
  }
  thorax = { tissue, bone };
  return thorax;
}

// ---------- Ultraschall ----------
/** Echostärke 0..1 an der Stelle x, d (cm, d = Tiefe): Kind im Fruchtwasser. */
function echo(x: number, d: number): number {
  let e = 0.36 + 0.3 * (fbm(x * 0.9 + 3, d * 2.4) - 0.5);
  if (d < 1.5) e = 0.5 + 0.35 * Math.sin(d * 13 + 0.6 * Math.sin(x * 1.4)) ** 2;
  const sac = oval(x, d, 0.1, 5.6, 5.1, 3.15, 4, 0.03);
  const rim = oval(x, d, 0.1, 5.6, 5.35, 3.4, 4, 0.03) - sac;
  e = Math.max(e * (1 - sac), 0.8 * rim);
  if (sac < 0.02 && d > 6) e *= 1.35;
  const head = Math.max(oval(x, d, -2.35, 5.5, 1.62, 1.45, 0, 0.03), oval(x, d, -1.72, 4.0, 0.3, 0.3), oval(x, d, -1.4, 4.24, 0.24, 0.2), oval(x, d, -1.1, 4.5, 0.36, 0.32), oval(x, d, -2.35, 4.3, 0.5, 0.35));
  const inner = oval(x, d, -2.4, 5.55, 1.38, 1.2, 0, 0.05);
  const trunk = Math.max(oval(x, d, 1.0, 6.1, 2.35, 1.4, -5, 0.05), oval(x, d, -0.7, 5.5, 0.7, 0.6));
  const limb = Math.max(oval(x, d, 0.1, 4.3, 0.34, 0.95, -28, 0.12), oval(x, d, -0.55, 3.55, 0.6, 0.24, 24, 0.14), oval(x, d, 3.2, 4.9, 0.4, 1.15, 24, 0.1), oval(x, d, 3.75, 6.3, 0.95, 0.36, 68, 0.12));
  const kid = Math.max(head, trunk, limb);
  if (kid > 0) {
    let v = 0.5 + 0.35 * (fbm(x * 2, d * 2) - 0.4);
    if (head > 0.5) v = lerp(0.95, 0.3 + 0.2 * noise(x * 3, d * 3), inner);
    if (trunk > 0.5 && head < 0.5) {
      const sp = Math.abs(d - (6.95 - 0.06 * (x - 1) ** 2));
      if (sp < 0.2 && x > -1.1 && x < 3) v = 0.55 + 0.45 * soft(0.25, 0.5, mod(x * 3.4, 1));
      v -= 0.35 * oval(x, d, 0.35, 5.75, 0.5, 0.42);
    }
    e = lerp(e, v, kid);
  }
  return e;
}

// ---------- MRT-Kopf ----------
/** Signal eines Querschnitts durch den Kopf (T1-Bild): Fett hell, Wasser dunkel. */
function headSlice(x: number, y: number): number {
  const wob = 0.012 * (noise(x * 3 + 7, y * 3) - 0.5);
  const rho = Math.hypot(x / 0.78, (y + 0.02 * Math.cos(x * 3)) / 0.98) + wob;
  if (rho > 1) return 0.015;
  if (rho > 0.985) return 0.45;
  if (rho > 0.93) return 0.94;
  if (rho > 0.875) return 0.08 + 0.12 * soft(0.88, 0.9, rho) * soft(0.925, 0.905, rho);
  if (rho > 0.855) return 0.14;
  const d = 0.855 - rho;
  const a = Math.abs(x);
  const wx = a * 5.6 + 1.1 * noise(a * 5 + (x < 0 ? 13 : 0), y * 5);
  const wy = y * 5.6 + 1.1 * noise(a * 5 + 31, y * 5 + (x < 0 ? 4 : 0));
  const ridge = Math.abs(2 * noise(wx + 40, wy + 20) - 1);
  const deep = 1 - soft(0.06, 0.33, d);
  const mid = soft(0.05, 0.02, a) * (Math.abs(y) > 0.3 ? 1 : 0);
  let v = 0.76 + 0.05 * (fbm(x * 6, y * 6) - 0.5);
  if (d < 0.055 || ridge < 0.34 * deep || a < 0.05 * (Math.abs(y) > 0.28 ? 1 : 0)) v = 0.5;
  if (ridge < 0.1 * deep || mid * (a < 0.012 ? 1 : 0) > 0) v = 0.14;
  // Hirnkammern, Sehhügel und Kerne in der Tiefe
  const s = Math.max(oval(a, y, 0.24, 0.0, 0.1, 0.17, -14), oval(a, y, 0.13, -0.06, 0.085, 0.13));
  v = lerp(v, 0.52, s);
  const vent = Math.max(oval(a, y, 0.085, 0.2, 0.05, 0.17, 24, 0.12), oval(a, y, 0.15, -0.28, 0.045, 0.15, -26, 0.12), oval(a, y, 0, -0.03, 0.012, 0.09, 0, 0.3));
  return lerp(v, 0.1, vent);
}

// ---------- Kern und Quarks ----------
const QUARK: Record<'u' | 'd', Hex> = { u: '#D9515F', d: '#4C8FD6' };
function nucleon(g: Pen, x: number, y: number, r: number, quarks: readonly ('u' | 'd')[], mark: number, t: number): Pt[] {
  g.glow(x, y, r * 1.35, '#8FB7DC', 0.22);
  g.circle(x, y, r, { fill: g.radial(x, y, r, g.dark ? [rgba('#3E566E', 0.35), rgba('#4F6D8A', 0.4), rgba('#9CC3E6', 0.6)] : [rgba('#FFFFFF', 0.9), rgba('#DCE8F3', 0.9), rgba('#9DBBD6', 0.95)]), c: g.dark ? '#8FB1CF' : '#6C8DAB', w: 0.3 });
  g.ellipse(x - r * 0.42, y + r * 0.62, r * 0.26, r * 0.1, { deg: 32, fill: '#ffffff', a: g.dark ? 0.22 : 0.7 });
  const at = quarks.map((_, i): Pt => {
    const a = (90 + i * 120) * RAD;
    return [x + r * 0.5 * Math.cos(a) + 0.5 * Math.sin(t * 5 + i * 2.1), y + r * 0.5 * Math.sin(a) + 0.5 * Math.cos(t * 4.3 + i * 1.3)];
  });
  for (let i = 0; i < 3; i++) coil(g, ...at[i], ...at[(i + 1) % 3], 7, 0.75, 0.3, g.dark ? '#C9B98F' : '#A08A55', { ends: false });
  quarks.forEach((q, i) => {
    if (i === mark) g.glow(...at[i], r * 0.5, 'electric', 0.85);
    ball(g, ...at[i], r * 0.24, QUARK[q]);
    g.text(at[i][0], at[i][1], q, { size: 5.2, bold: true, c: '#FFFFFF', halo: false });
  });
  return at;
}

/** Ringausschnitt um (cx|cy), Winkel in Grad. */
function sector(g: Pen, cx: number, cy: number, r1: number, r2: number, a1: number, a2: number, fill: Ink | CanvasGradient, c?: Ink, a = 1): void {
  const arc = (r: number, p: number, q: number) => curve((t) => [cx + r * Math.cos(lerp(p, q, t) * RAD), cy + r * Math.sin(lerp(p, q, t) * RAD)] as Pt, 26);
  g.path([...arc(r1, a1, a2), ...arc(r2, a2, a1)], { fill, c, w: 0.22, a, close: true });
}

export const SCENES: Scenes = {
  'nuc-cloud-chamber': (g, p, s) => {
    const { measuredPMeVc = 0, bTesla = 0.45 } = s.metrics;
    const view = s.view2D as { cloudChamber?: { eventKind: string; tracks: Track[] } } | undefined;
    const tracks = view?.cloudChamber?.tracks ?? [];
    const kind = String(p.eventKind);
    const [cx, cy, R, k] = [56, 50, 45, 3.05];
    const P = ([x, y]: Pt): Pt => [cx + x * k, cy + y * k];
    // Kammer mit Glasrand
    g.circle(cx, cy, R + 3, { fill: g.radial(cx, cy, R + 3, ['#8D959E', '#8D959E', '#DDE2E7', '#59616A']), c: '#23272C', w: 0.3 });
    if (g.print) g.circle(cx, cy, R, { fill: '#FFFFFF', c: '#20262E', w: 0.4 });
    else g.circle(cx, cy, R, { fill: g.radial(cx, cy, R, ['#141B22', '#0B1015', '#040608'], cx - 14, cy + 8) });
    const life = mod(g.clock, 9);
    const grow = clamp(life * 2.2, 0, 1);
    const fade = 1 - soft(7.6, 9, life);
    const spread = 0.8 + life * 0.09;
    g.clipCircle(cx, cy, R, () => {
      if (!g.print) for (let i = 0; i < 9; i++) g.glow(cx + (rnd(i, 3) - 0.5) * 90 + 3 * Math.sin(g.clock * 0.2 + i), cy + (rnd(i, 4) - 0.5) * 80, 22, '#6E93B5', 0.05);
      // Feld zeigt ins Bild hinein
      for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
        const [x, y] = [cx + i * 13.5, cy + j * 13.5];
        g.circle(x, y, 0.95, { c: '#4E86B4', w: 0.18, a: 0.5 });
        for (const q of [-1, 1]) g.line(x - 0.6, y - 0.6 * q, x + 0.6, y + 0.6 * q, '#4E86B4', 0.18, { a: 0.5 });
      }
      // schwache Spuren der natürlichen Strahlung
      for (let i = 0; i < 4; i++) {
        const [x, y, a] = [(rnd(i, 21) - 0.5) * 22, (rnd(i, 22) - 0.5) * 24, rnd(i, 23) * TAU];
        droplets(g, P, [[x, y], [x + 4 * Math.cos(a), y + 4 * Math.sin(a)]], 7, 0.05, 60 + i, 1, spread, 0.35);
      }
      tracks.forEach((t, i) => {
        if (t.charge === 0) {
          const [a, b] = [P(t.pts[0]), P(t.pts[t.pts.length - 1])];
          g.line(...a, ...b, '#F2C15A', 0.35, { dash: true, a: 0.9 });
        } else droplets(g, P, t.pts, t.charge === 2 ? 210 : kind === 'muon' && i === 0 ? 34 : 26, t.charge === 2 ? 0.13 : 0.045, 5 + i * 7, grow, spread, fade);
      });
    });
    // Messkreis berührt die Spur an ihrem Anfang
    const m = tracks[kind === 'muon' ? 0 : 1];
    const r = num(p, 'rulerRadiusCm', 5.3);
    const fit = m ? Math.abs(r - m.rCm) / m.rCm : 1;
    const good = fit < 0.08;
    const c: Hex = '#F2B33D';
    if (m) {
      const S = m.pts[0];
      const down = m.charge < 0 ? -1 : 1;
      g.clipCircle(cx, cy, R, () => g.circle(...P([S[0], S[1] + down * r]), r * k, { c, w: 0.5, dash: good ? undefined : true }));
      const b = Math.min(1.75, 15 / r);
      const H = P([S[0] + r * Math.sin(b), S[1] + down * r * (1 - Math.cos(b))]);
      g.circle(...H, 2.1, { fill: c, c: '#14110B', w: 0.4 });
      g.handle(...H, 3.2, 'xy', (x, y) => {
        const [dx, dy] = [(x - cx) / k - S[0], (y - cy) / k - S[1]];
        return { rulerRadiusCm: clamp((dx * dx + dy * dy) / (2 * Math.max(0.15, dy * down)), 1.5, 18) };
      });
    }
    const L = (x: number, y: number, t: string, col: Hex) => g.text(cx + x * k, cy + y * k, t, { size: 3.4, bold: true, c: g.print ? 'ink' : col, halo: false });
    if (kind === 'pair') {
      L(-9.6, 1.5, 'γ, keine Spur', '#F2C15A');
      L(1.4, 4.6, 'Positron +', '#FF9DB0');
      L(2.2, -4.2, 'Elektron −', '#9CCBFF');
    } else if (kind === 'alphaBeta') {
      L(-2.5, 0.7, 'α: dick und kurz', '#FF9DB0');
      L(-3.2, -4.2, 'β: dünn und stark gebogen', '#9CCBFF');
    } else {
      L(-6.2, -0.3, 'Myon aus dem Weltall', '#E9F3FC');
      L(5.4, -2.7, 'angestoßenes Elektron', '#9CCBFF');
    }
    headline(g, 133, 82, `${g.n(measuredPMeVc)} MeV/c`, 'Impuls aus dem Messkreis');
    fact(g, 133, 62, 'Radius des Kreises', `${g.n(r)} cm`);
    fact(g, 133, 47, 'Magnetfeld, zeigt hinein', `${g.n(bTesla, 2)} T`);
    g.text(133, 28, good ? 'Der Kreis passt zur Spur' : m && r > m.rCm ? 'Der Kreis ist zu groß' : 'Der Kreis ist zu klein', { size: 4.2, bold: true, c: good ? 'motion' : 'lorentz' });
    return {
      look: kind === 'pair' ? 'Aus einem Lichtteilchen werden zwei Teilchen mit entgegengesetzter Ladung. Das Magnetfeld biegt sie auseinander.' : kind === 'alphaBeta' ? 'Das schwere α-Teilchen fliegt fast geradeaus und macht viele Tröpfchen. Das leichte Elektron wird sofort zur Seite gebogen.' : 'Je größer der Kreis, desto mehr Schwung hat das Teilchen. Leg den Messkreis an den Anfang der Spur.',
      calc: `p = e\\,B\\,r \\;\\Rightarrow\\; 3 \\cdot ${tx(bTesla, 2)} \\cdot ${tx(r)} = ${tx(measuredPMeVc)}\\,\\tfrac{MeV}{c}`,
    };
  },

  'nuc-standard-model': (g, p, s) => {
    const re = String(p.reaction);
    const ok = (s.metrics.valid ?? 1) > 0.5;
    const t = g.clock;
    const u = mod(t / 4.6, 1);
    const cards = (rows: ReadonlyArray<readonly [string, string, boolean]>) => rows.forEach(([a, b, good], i) => {
      const x = 28 + i * 52;
      g.lift(0.8, () => g.rect(x, 14, 48, 19, { r: 2.2, fill: g.dark ? '#24221E' : '#FFFFFF', c: good ? 'hair' : 'lorentz', w: good ? 0.25 : 0.6 }), 0.35);
      g.text(x, 19, a, { size: 3.4, c: 'soft', halo: false });
      g.text(x - 3, 11, b, { size: 5.2, bold: true, c: good ? 'ink' : 'lorentz', halo: false });
      const [q, y] = [x + 19, 11];
      if (good) g.path([[q - 1.7, y], [q - 0.5, y - 1.5], [q + 2, y + 1.9]], { c: 'motion', w: 0.75 });
      else for (const e of [-1, 1]) g.line(q - 1.6, y - 1.6 * e, q + 1.6, y + 1.6 * e, 'lorentz', 0.75);
    });
    if (re === 'pairAnnih') {
      const q = clamp(u * 2.4, 0, 1);
      const out = clamp(u * 2.4 - 1, 0, 1);
      g.text(80, 93, 'Aus Materie wird Licht', { size: 6.8, bold: true, c: 'electric' });
      g.line(18, 58, 142, 58, 'faint', 0.3, { dash: true });
      if (out > 0) g.glow(80, 58, 26 * (1 - out) + 4, '#FFE27A', 0.9 * (1 - out * 0.8));
      const [ex, a] = [lerp(48, 6, q), out > 0 ? 0 : 1];
      if (a) {
        charge(g, 80 - ex, 58, 6, '-');
        charge(g, 80 + ex, 58, 6, '+');
        g.text(80 - ex, 47, 'Elektron', { size: 4.2, bold: true });
        g.text(80 + ex, 47, 'Positron', { size: 4.2, bold: true });
      } else for (const d of [-1, 1]) photon(g, 80 + d * lerp(14, 58, out), 58, d > 0 ? 0 : 180, 22, 3.4, 'electric', 3);
      g.text(80, 33, 'zwei Lichtteilchen mit je 511 keV, genau entgegengesetzt', { size: 3.4, c: 'soft' });
      cards([['Ladung', '−1 + 1 = 0', true], ['Kernteilchen', '0 = 0', true], ['Leptonen', '1 − 1 = 0', true]]);
    } else {
      const plus = re === 'betaPlus' || re === 'electronCapture';
      const ec = re === 'electronCapture';
      const [L, R]: [Pt, Pt] = [[26, 58], [94, 58]];
      const r = 19;
      g.text(80, 93, ok ? (plus ? 'Ein Proton wird zum Neutron' : 'Ein Neutron wird zum Proton') : 'Verboten: Hier fehlt ein Teilchen', { size: 6.8, bold: true, c: ok ? 'electric' : 'lorentz' });
      const a = nucleon(g, ...L, r, plus ? ['u', 'u', 'd'] : ['d', 'u', 'd'], 0, t);
      const b = nucleon(g, ...R, r, plus ? ['d', 'u', 'd'] : ['u', 'u', 'd'], 0, t + 2);
      g.text(L[0], 35.4, plus ? 'Proton, Ladung +1' : 'Neutron, Ladung 0', { size: 3.4, c: 'soft' });
      g.text(R[0], 35.4, plus ? 'Neutron, Ladung 0' : 'Proton, Ladung +1', { size: 3.4, c: 'soft' });
      // Weg des Quarks: hier kippt es um und schickt ein W-Teilchen los
      const V: Pt = [60, 72];
      const F: Pt = [122, 72];
      const quark = (q: number): Pt => (q < 0.5 ? [lerp(a[0][0], V[0], q * 2), lerp(a[0][1], V[1], q * 2)] : [lerp(V[0], b[0][0], q * 2 - 1), lerp(V[1], b[0][1], q * 2 - 1)]);
      g.path([[a[0][0] + 5, a[0][1] + 0.6], V], { c: QUARK[plus ? 'u' : 'd'], w: 0.7 });
      g.arrow(...V, b[0][0] - 5.6 - V[0], b[0][1] - V[1], QUARK[plus ? 'd' : 'u'], '', { w: 0.7 });
      const wave = curve((q) => [lerp(V[0], F[0], q), lerp(V[1], F[1], q) + 13 * Math.sin(q * Math.PI) + 1.1 * Math.sin(q * TAU * 8)] as Pt, 150);
      g.path(wave, { c: 'electric', w: 0.65 });
      g.circle(...V, 1.3, { fill: 'electric' });
      g.circle(...F, 1.3, { fill: 'electric' });
      g.text(70, 86, plus ? '$W^+$' : '$W^-$', { size: 5.2, bold: true, c: 'electric' });
      const outE: Pt = ec ? [124, 52] : [145, 80];
      const outN: Pt = [147, 60];
      const E: Hex = plus && !ec ? '#D9515F' : '#4C8FD6';
      if (ec) g.arrow(outE[0], outE[1] + 4, F[0] - outE[0], F[1] - outE[1] - 5.6, E, '', { w: 0.7 });
      else g.arrow(...F, (outE[0] - F[0]) * 0.78, (outE[1] - F[1]) * 0.78, E, '', { w: 0.7 });
      charge(g, ...outE, 3.8, plus && !ec ? '+' : '-');
      g.text(outE[0], outE[1] + (ec ? -7 : 7), plus && !ec ? 'Positron' : 'Elektron', { size: 3.4, c: 'soft' });
      if (ok) {
        g.arrow(...F, (outN[0] - F[0]) * 0.8, (outN[1] - F[1]) * 0.8, 'neutral', '', { w: 0.7 });
        ball(g, ...outN, 2.9, '#A7AFB8');
        g.text(144, outN[1] - 6.4, plus ? 'Neutrino' : 'Antineutrino', { size: 3.4, c: 'soft' });
      } else {
        g.circle(...outN, 3.4, { c: 'lorentz', w: 0.5, dash: true });
        g.text(...outN, '?', { size: 4.2, bold: true, c: 'lorentz' });
        g.text(140, outN[1] - 7, 'Antineutrino fehlt', { size: 3.4, c: 'lorentz' });
      }
      // laufender Lichtpunkt zeigt die Reihenfolge
      const at: Pt = u < 0.3 ? quark(u / 0.6) : u < 0.7 ? wave[Math.round(((u - 0.3) / 0.4) * 150)] : [lerp(F[0], (ec ? outN : outE)[0], (u - 0.7) / 0.3), lerp(F[1], (ec ? outN : outE)[1], (u - 0.7) / 0.3)];
      g.glow(...at, 6, 'electric', 0.9);
      cards(ec
        ? [['Ladung', '1 − 1 = 0 + 0', true], ['Kernteilchen', '1 = 1', true], ['Leptonen', '1 = 1', true]]
        : plus
          ? [['Ladung', '1 = 0 + 1 + 0', true], ['Kernteilchen', '1 = 1', true], ['Leptonen', '0 = −1 + 1', true]]
          : [['Ladung', '0 = 1 − 1 + 0', true], ['Kernteilchen', '1 = 1', true], ['Leptonen', ok ? '0 = 1 − 1' : '0 ≠ 1', ok]]);
    }
    return {
      look: re === 'pairAnnih' ? 'Treffen sich Teilchen und Antiteilchen, verschwinden beide. Ihre ganze Masse wird zu Licht.' : ok ? 'Nur ein einziges Quark kippt um, das reicht für ein neues Teilchen. Vorher und nachher stimmen alle drei Zahlen überein.' : 'Ohne Antineutrino geht die Rechnung bei den Leptonen nicht auf. Deshalb passiert das in der Natur nie.',
      calc: re === 'pairAnnih' ? 'e^- + e^+ \\to \\gamma + \\gamma' : re === 'betaPlus' ? 'p \\to n + e^+ + \\nu_e \\qquad (u \\to d + W^+)' : re === 'electronCapture' ? 'p + e^- \\to n + \\nu_e \\qquad (u \\to d + W^+)' : ok ? 'n \\to p + e^- + \\bar\\nu_e \\qquad (d \\to u + W^-)' : 'n \\nrightarrow p + e^- \\qquad L:\\; 0 \\neq 1',
    };
  },

  'app-mri-pet': (g, p, s) => {
    const { tofPs = 0, gammaKev = 511 } = s.metrics;
    const [cx, cy, R] = [54, 50, 37.5];
    const cm = R / 45;
    // Lage des Herdes wie in der Rechnung: Ringradius 45 cm
    const f = (0.85 / 1.65) * R;
    const [hx, hy] = [cx + num(p, 'hotspotX', 0.35) * f, cy + num(p, 'hotspotZ', -0.2) * f];
    const ANG = [0.22, 0.95, 1.72, 2.38, 2.85];
    const run = s.time * 1.4;
    const now = Math.floor(run) % 5;
    const u = mod(run, 1);
    /** Treffpunkte der beiden Lichtteilchen auf dem Ring */
    const hit = (a: number): [Pt, Pt] => {
      const [dx, dy] = [Math.cos(a), Math.sin(a)];
      const b = (hx - cx) * dx + (hy - cy) * dy;
      const d = Math.sqrt(Math.max(0, b * b - ((hx - cx) ** 2 + (hy - cy) ** 2 - R * R)));
      return [[hx + (d - b) * dx, hy + (d - b) * dy], [hx - (d + b) * dx, hy - (d + b) * dy]];
    };
    const [A, B] = hit(ANG[now]);
    // Gehäuse und Öffnung
    g.lift(1.4, () => g.circle(cx, cy, R + 10.5, { fill: g.radial(cx, cy, R + 10.5, ['#E9E7E1', '#E9E7E1', '#E9E7E1', '#FFFFFF', '#A9ADB3']), c: '#6B737D', w: 0.3 }), 0.5);
    g.circle(cx, cy, R + 6.6, { fill: '#23272C' });
    g.circle(cx, cy, R, { fill: g.radial(cx, cy, R, ['#0D1319', '#080C10', '#040608']) });
    // Kristalle
    const N = 40;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * 360;
      const [x, y] = [cx + (R + 3.2) * Math.cos(a * RAD), cy + (R + 3.2) * Math.sin(a * RAD)];
      const near = Math.min(Math.hypot(x - A[0], y - A[1]), Math.hypot(x - B[0], y - B[1])) < 4.6 && u > 0.42;
      if (near) g.glow(x, y, 9, '#FFD05A', 1.1 - u * 0.7);
      g.at(x, y, a, () => block(g, 0, 0, 5.4, 5.2, near ? '#FFD36B' : '#6FA3A8', { r: 0.5, flat: true }));
    }
    // Schnitt durch den Oberkörper
    pixels(g, 'pet-torso', cx - 28 * cm, cy - 23 * cm, cx + 28 * cm, cy + 23 * cm, 260, (X, Y, o) => {
      const [x, y] = [(X - cx) / cm / 1.18, (Y - cy) / cm / 1.18];
      const e = oval(x, y, 0, 0, 23, 18.6, 0, 0.012);
      if (e <= 0) return;
      let v = 0.3;
      v = lerp(v, 0.5, oval(x, y, 0, 0, 21.4, 17, 0, 0.02));
      const rib = Math.hypot(x / 19.4, y / 15.2);
      if (Math.abs(rib - 1) < 0.035 && mod(Math.atan2(y, x) * 4.4, 1) > 0.42) v = 0.92;
      const lung = Math.max(oval(x, y, -10, 1, 7.6, 11, 8, 0.03), oval(x, y, 10.6, 1, 6.8, 10.4, -8, 0.03));
      v = lerp(v, 0.13 + 0.16 * soft(0.6, 0.8, fbm(x * 0.5, y * 0.5)), lung);
      v = lerp(v, 0.6, oval(x, y, 3, 4.4, 7, 5.6, 28, 0.03));
      v = lerp(v, 0.95, Math.max(oval(x, y, 0, -9.4, 3.1, 2.8, 0, 0.06), oval(x, y, 0, -14, 0.8, 2.6, 0, 0.2)));
      v += 0.07 * (fbm(x * 0.8, y * 0.8) - 0.5);
      o[0] = 205 * v;
      o[1] = 218 * v;
      o[2] = 230 * v;
      o[3] = e;
    });
    // gesammelte Linien verraten den Ort
    const seen = Math.min(46, Math.floor(run) + 6);
    g.clipCircle(cx, cy, R, () => {
      for (let i = 0; i < seen; i++) {
        const [P, Q] = hit(rnd(i, 9) * Math.PI);
        g.line(...P, ...Q, '#F2B33D', 0.24, { a: 0.32 });
      }
    });
    g.line(...A, ...B, '#F2B33D', 0.5, { a: u > 0.42 ? 0.95 : 0.2 });
    g.glow(hx, hy, 9, '#FF8A2B', 0.95);
    g.circle(hx, hy, 1.7, { fill: '#FFE9B8' });
    if (u < 0.42) for (const Q of [A, B]) {
      const q = u / 0.42;
      const len = Math.hypot(Q[0] - hx, Q[1] - hy);
      const w = Math.min(1, (q * R * 1.5) / len) * 0.86;
      photon(g, lerp(hx, Q[0], w), lerp(hy, Q[1], w), Math.atan2(Q[1] - hy, Q[0] - hx) / RAD, 9, 2, '#FFD05A', 1.5);
    }
    g.handle(hx, hy, 3.6, 'xy', (x, y) => {
      const [a, b] = [(x - cx) / f, (y - cy) / f];
      const m = Math.max(1, Math.hypot(a / 0.75, b / 0.75));
      return { hotspotX: a / m, hotspotZ: b / m };
    });
    headline(g, 132, 82, `${g.n(Math.abs(tofPs), 0)} ps`, Math.abs(tofPs) < 1 ? 'beide treffen gleichzeitig ein' : 'so viel früher trifft eines ein');
    fact(g, 132, 62, 'Energie je Lichtteilchen', `${g.n(gammaKev, 0)} keV`);
    fact(g, 132, 47, 'Winkel zwischen beiden', '180°');
    g.text(132, 29, 'orange: der Herd', { size: 3.4, c: 'soft' });
    g.text(132, 24, 'Er liegt da, wo sich alle', { size: 3.4, c: 'soft' });
    g.text(132, 19, 'Linien schneiden.', { size: 3.4, c: 'soft' });
    return {
      look: 'Ein Positron trifft auf ein Elektron, und zwei Lichtteilchen fliegen genau entgegengesetzt davon. Zieh den Herd an eine andere Stelle.',
      calc: `\\Delta s = \\tfrac{1}{2}\\,c\\,\\Delta t = \\tfrac{1}{2} \\cdot 0{,}03\\,\\tfrac{cm}{ps} \\cdot ${tx(Math.abs(tofPs), 0)}\\,ps = ${tx(Math.abs(tofPs) * 0.01499, 1)}\\,cm \\text{ neben der Mitte}`,
    };
  },

  'app-mrt-scanner': (g, p, s) => {
    const { larmorMhz = 63.9, resonanceScore = 1 } = s.metrics;
    const [B0, rf] = [num(p, 'b0Tesla', 1.5), num(p, 'rfMhz', 63.9)];
    const hot = resonanceScore > 0.6;
    // Scanner im Schnitt
    const pat = (y: number) => {
      block(g, 43, y, 66, 6.4, 'white', { r: 2.6 });
      for (let i = 0; i < 9; i++) block(g, 16.6 + i * 6.6, y, 4.4, 2.8, 'copper', { r: 0.4, flat: true });
    };
    pat(94);
    pat(73);
    block(g, 43.5, 83.5, 69, 12.4, 'dark', { r: 1.6 });
    g.at(74, 81.2, 90, () => person(g, 0, 0, 54, 'magnetic', 4), 0.98);
    g.arrow(12, 88.2, 58, 0, 'magnetic', '', { w: 0.6, a: 0.8 });
    // Lupe auf ein Proton
    const [cx, cy, r] = [40, 34, 29];
    const from: Pt = [25, 82];
    g.path([from, [cx - r * 0.86, cy + r * 0.5], [cx + r * 0.86, cy + r * 0.5]], { fill: 'paper', a: 0.5, close: true });
    g.line(...from, cx - r * 0.86, cy + r * 0.5, 'faint', 0.3);
    g.line(...from, cx + r * 0.86, cy + r * 0.5, 'faint', 0.3);
    g.lift(1.4, () => g.circle(cx, cy, r, { fill: g.radial(cx, cy, r, g.dark ? ['#22303E', '#16202B', '#0D141B'] : ['#FFFFFF', '#EEF4F9', '#D5E2EC']), c: g.dark ? '#7F9DB5' : '#7F9DB5', w: 0.7 }), 0.5);
    const tilt = (9 + 81 * resonanceScore) * RAD;
    const spin = phase('mrt-spin', g.clock, 1.6 + B0 * 0.55);
    const proton = (x: number, y: number, R: number, off: number, main: boolean) => {
      const len = R * 2.7;
      const [ax, ry] = [len * Math.cos(tilt), len * Math.sin(tilt)];
      const a = spin + off;
      const tip: Pt = [x + ax + ry * 0.38 * Math.sin(a), y + ry * Math.cos(a)];
      const behind = Math.sin(a) < 0;
      const arrow = () => g.arrow(x, y, tip[0] - x, tip[1] - y, main ? 'electric' : 'soft', '', { w: main ? 1.5 : 0.75 });
      if (main) {
        g.line(x - R * 2.3, y, x + R * 2.7, y, 'magnetic', 0.35, { dash: true });
        g.ellipse(x + ax, y, ry * 0.38, ry, { c: 'electric', w: 0.4, dash: true, a: 0.75 });
      }
      if (behind) arrow();
      ball(g, x, y, R, '#D9515F', main ? 1 : 0.5);
      if (main) g.text(x, y, '+', { size: 5.2, bold: true, c: '#FFFFFF', halo: false });
      if (!behind) arrow();
    };
    g.clipCircle(cx, cy, r, () => {
      for (const [i, [x, y]] of ([[-18, 14], [15, 19], [-19, -13], [17, -15]] as Pt[]).entries()) proton(cx + x, cy + y, 2.3, (1 - resonanceScore) * rnd(i, 8) * TAU, false);
      proton(cx - 2, cy, 6.4, 0, true);
    });
    // Radiowelle vom Sender
    const lam = clamp(420 / rf, 2.2, 10);
    g.path(curve((t) => [lerp(92, cx + r + 1, t), cy + 2.6 * Math.sin((t * 22) / lam * TAU - g.clock * 9) * Math.sin(Math.PI * t) ** 0.5] as Pt, 90), { c: 'electric', w: 0.6 });
    // Senderskala mit Resonanz
    const [x0, w, y0, h] = [98, 56, 22, 32];
    const X = (f: number) => x0 + (w * f) / 310;
    g.line(x0, y0, x0 + w, y0, 'soft', 0.4);
    for (const f of [0, 100, 200, 300]) {
      g.line(X(f), y0, X(f), y0 - 1.2, 'soft', 0.3);
      g.text(X(f), y0 - 4, String(f), { size: 3.4, c: 'soft' });
    }
    g.text(x0 + w / 2, y0 - 10, 'Sender in MHz', { size: 3.4, c: 'soft' });
    const top = (f: number) => y0 + h / (1 + ((f - larmorMhz) / 2.2) ** 2);
    const pts: Pt[] = [];
    for (let f = 0; f <= 310; f += Math.abs(f - larmorMhz) < 14 ? 0.4 : 2) pts.push([X(f), top(f)]);
    g.path([...pts, [x0 + w, y0], [x0, y0]], { fill: 'electric', a: 0.18, close: true });
    g.path(pts, { c: 'electric', w: 0.6 });
    g.line(X(rf), y0, X(rf), y0 + h + 3, 'ink', 0.35, { dash: true });
    g.lift(0.6, () => g.circle(X(rf), y0, 2.5, { fill: 'paper', c: 'ink', w: 0.7 }));
    // rastet nahe der Resonanz ein, die Spitze ist sehr schmal
    g.handle(X(rf), y0, 3.4, 'x', (x) => {
      const f = ((x - x0) / w) * 310;
      return { rfMhz: Math.abs(f - larmorMhz) < 5 ? Math.round(larmorMhz * 10) / 10 : clamp(f, 15, 300) };
    });
    headline(g, 126, 91, `${g.n(resonanceScore * 100, 0)} % Signal`, hot ? 'der Sender trifft den Takt der Protonen' : 'der Sender ist verstimmt', hot ? 'electric' : 'lorentz');
    fact(g, 110, 73, 'Protonen', `${g.n(larmorMhz)} MHz`);
    fact(g, 142, 73, 'Sender', `${g.n(rf)} MHz`);
    g.text(80, 88.2, `${g.n(B0)} T`, { size: 4.2, bold: true, c: 'magnetic', align: 'left' });
    return {
      look: hot ? 'Sender und Protonen haben denselben Takt. Alle Protonen kippen zur Seite, kreisen gemeinsam und senden ein messbares Signal.' : 'Der Sender hat den falschen Takt, die Protonen bleiben ausgerichtet. Zieh den Regler auf die Spitze.',
      calc: `f_L = \\frac{\\gamma}{2\\pi}\\,B_0 = 42{,}58\\,\\tfrac{MHz}{T} \\cdot ${tx(B0)}\\,T = ${tx(larmorMhz)}\\,MHz`,
    };
  },

  'cap-medical-imaging': (g, p, s) => {
    const { doseMsv = 0, resolutionMm = 0.25, boneAtten = 0, larmorMhz = 0 } = s.metrics;
    const mode = String(p.modality);
    const [x1, y1, x2, y2] = [6, 4, 90, 96];
    // Leuchtkasten
    g.lift(1.4, () => g.rect((x1 + x2) / 2, 50, x2 - x1 + 3, y2 - y1 + 3, { r: 2.4, fill: '#15181C', c: '#3E454D', w: 0.4 }), 0.5);
    const frame = (draw: () => void) => g.clipRect(x1, y1, x2, y2, draw, 1.4);
    const cx = (x1 + x2) / 2;
    const note = (x: number, y: number, t: string) => g.text(x, y, t, { size: 3.4, bold: true, c: '#F4F1EA', halo: false });
    let look: string;
    let calc: string;
    if (mode === 'ultrasound') {
      const f = num(p, 'freqMhz', 5);
      const deep = clamp(34 / f, 3, 24);
      const k = 84 / 13;
      const apex = 96 + 2.4 * k;
      const shot = Math.floor(g.clock * 5) % 4;
      frame(() => pixels(g, `us|${f.toFixed(1)}|${shot}`, x1, y1, x2, y2, 300, (X, Y, o) => {
        const [x, d0] = [(X - cx) / k, (apex - Y) / k];
        const rr = Math.hypot(x, d0);
        const a = Math.atan2(x, d0);
        const d = rr - 3.4;
        o[3] = 1;
        o[0] = o[1] = o[2] = 6;
        if (Math.abs(a) > 0.66 || d < 0 || d > 11.6) return;
        // Körnung: in der Tiefe so fein wie die Wellenlänge, zur Seite gröber
        const lam = resolutionMm / 10;
        const grain = noise((a * rr) / (lam * 5.5) + 90 + shot * 0.35, d / (lam * 2.2) + shot * 0.2);
        const j = lam * 2.2;
        const e = echo(a * rr * 1.02 + j * (noise(X * 3.1, Y * 3.1) - 0.5) * 2, d + j * (noise(X * 3.3 + 9, Y * 3.3) - 0.5));
        const fade = Math.exp(-((d / (deep * 1.15)) ** 2.4));
        const v = clamp(e * fade * (0.35 + 1.15 * grain), 0, 1) ** 0.85 + 0.05 * (1 - fade) * noise(X * 5, Y * 5 + shot);
        o[0] = 6 + 226 * v;
        o[1] = 6 + 232 * v;
        o[2] = 8 + 238 * v;
      }));
      g.text(12, 89.6, 'Schallkopf', { size: 3.4, c: '#C6CCD2', align: 'left', halo: false });
      g.line(86, 96 - 1.2 * k, 86, 96 - (1.2 + 10) * k, '#C6CCD2', 0.3);
      for (const c of [0, 5, 10]) {
        g.line(84.6, 96 - (1.2 + c) * k, 86, 96 - (1.2 + c) * k, '#C6CCD2', 0.3);
        g.text(83.8, 96 - (1.2 + c) * k, c === 10 ? '10 cm' : String(c), { size: 3.4, c: '#C6CCD2', align: 'right', halo: false });
      }
      headline(g, 126, 86, `${g.n(resolutionMm, 2)} mm`, 'kleinstes sichtbares Detail');
      fact(g, 126, 66, 'reicht in den Körper', `${g.n(deep)} cm`);
      fact(g, 126, 51, 'Strahlendosis', 'keine, nur Schall');
      look = f > 8 ? 'Hoher Ton: Das Bild wird feiner, aber der Schall kommt nicht mehr bis in die Tiefe.' : 'Schall prallt an jeder Grenze im Körper ein bisschen zurück. Aus den Echos entsteht das Bild.';
      calc = `\\lambda = \\frac{c}{f} = \\frac{1540\\,\\tfrac{m}{s}}{${tx(f)}\\,MHz} = ${tx(1.54 / f, 2)}\\,mm`;
    } else if (mode === 'mri') {
      const B0 = num(p, 'b0Tesla', 3);
      const vox = (resolutionMm / 190) * 2 * 1.35;
      const k = 45;
      frame(() => pixels(g, `mr|${B0.toFixed(1)}`, x1, y1, x2, y2, 300, (X, Y, o) => {
        const q = (v: number) => (Math.floor(v / vox) + 0.5) * vox;
        const [x, y] = [q((X - cx) / k), q((Y - 50) / k)];
        const v = headSlice(x, y) + ((0.24 / B0) * (hash(Math.round(x / vox) + 400, Math.round(y / vox) + 400) + hash(Math.round(x / vox) + 900, Math.round(y / vox)) - 1)) * 0.9;
        const c = clamp(v, 0, 1);
        o[0] = 6 + 236 * c;
        o[1] = 6 + 238 * c;
        o[2] = 8 + 240 * c;
        o[3] = 1;
      }));
      headline(g, 126, 86, `${g.n(larmorMhz, 0)} MHz`, 'Radiowellen statt Röntgenstrahlen');
      fact(g, 126, 66, 'kleinstes sichtbares Detail', `${g.n(resolutionMm, 2)} mm`);
      fact(g, 126, 51, 'Strahlendosis', 'keine');
      look = B0 < 1.5 ? 'Schwaches Feld: Das Signal ist klein, das Bild rauscht und wird grob. Erhöhe das Magnetfeld.' : 'Das MRT misst, wo Wasser und Fett sitzen. Deshalb sieht man Weiches wie das Gehirn besonders gut.';
      calc = `f = 42{,}58\\,\\tfrac{MHz}{T} \\cdot ${tx(B0)}\\,T = ${tx(larmorMhz, 0)}\\,MHz`;
    } else {
      const kv = num(p, 'kvPeak', 80);
      const muB = 0.55 * (60 / kv) ** 2.2;
      const muT = 0.18 * (60 / kv) ** 0.8;
      const { tissue, bone } = thoraxMap();
      frame(() => pixels(g, `xr|${Math.round(kv)}`, x1, y1, x2, y2, TX, (X, Y, o) => {
        const i = clamp(Math.floor(((X - x1) / (x2 - x1)) * TX), 0, TX - 1);
        const j = clamp(Math.floor(((y2 - Y) / (y2 - y1)) * TY), 0, TY - 1);
        // Schwächung im Körper; die Belichtung richtet sich nach dem Gewebe
        const d = (muT * tissue[j * TX + i] + muB * bone[j * TX + i]) / (muT * 19);
        const v = clamp(1 - Math.exp(-1.75 * d ** 1.5), 0, 1) * 0.98 + 0.05 * (hash(i, j) - 0.5) * (80 / kv);
        const c = clamp(v, 0, 1);
        o[0] = 5 + 232 * c;
        o[1] = 8 + 236 * c;
        o[2] = 14 + 238 * c;
        o[3] = 1;
      }));
      note(27, 50, 'Lunge');
      note(56, 34, 'Herz');
      headline(g, 126, 86, `${g.n(boneAtten * 100, 0)} %`, 'verschluckt ein 3 cm dicker Knochen');
      const wt = 1 - Math.exp(-muT * 3);
      fact(g, 126, 66, 'verschluckt 3 cm Muskel', `${g.n(wt * 100, 0)} %`);
      fact(g, 126, 51, 'Strahlendosis', `${g.n(doseMsv, 2)} mSv`);
      look = kv > 110 ? 'Harte Strahlung geht fast überall durch. Die Rippen heben sich kaum noch ab, dafür sieht man durch das Herz.' : 'Knochen halten Röntgenstrahlen auf, dort bleibt das Bild hell. Die Lunge ist voller Luft und wird dunkel.';
      calc = `\\frac{I}{I_0} = e^{-\\mu d} = e^{-${tx(muB, 2)} \\cdot 3} = ${tx(1 - boneAtten, 2)}`;
    }
    pill(g, 105.5, 24, 20, 'Röntgen', mode !== 'ultrasound' && mode !== 'mri', { modality: 'xray' });
    pill(g, 129, 24, 23, 'Ultraschall', mode === 'ultrasound', { modality: 'ultrasound' });
    pill(g, 150, 24, 15, 'MRT', mode === 'mri', { modality: 'mri' });
    return { look, calc };
  },

  'cap-cern-detector': (g, p, s) => {
    const { radiusM = 10, ecalDeposit = 0, hcalDeposit = 0, muonHit = 0, trackerHit = 0, solved = 0 } = s.metrics;
    const [B, E] = [num(p, 'bTesla', 3.8), num(p, 'energyGev', 12)];
    const riddle = p.particle === 'mystery';
    const what = muonHit > 0.5 ? 'muon' : hcalDeposit > 0.5 ? 'neutron' : trackerHit > 0.5 ? 'electron' : 'photon';
    const NAME: Record<string, string> = { electron: 'Elektron', photon: 'Photon', muon: 'Myon', neutron: 'Neutron' };
    const [cx, cy, k, A] = [14, 48, 18.4, 20.5];
    const ring = (r1: number, r2: number, fill: readonly string[], c: Ink) => sector(g, cx, cy, r1 * k, r2 * k, -A, A, g.radial(cx, cy, r2 * k, [...Array.from({ length: Math.max(1, Math.round((r1 / (r2 - r1)) * (fill.length - 1))) }, () => fill[0]), ...fill]), c);
    // von innen nach außen: Spurkammer, Kristalle, Messing, Spule, Eisen mit Myonkammern
    g.lift(1.4, () => sector(g, cx, cy, 0.04 * k, 7.12 * k, -A, A, '#15181C'), 0.5);
    ring(0.04, 1.2, ['#10161D', '#18222D'], '#2C3A48');
    for (let i = 0; i < 9; i++) g.path(curve((t) => { const a = lerp(-A, A, t) * RAD; const r = (0.16 + i * 0.122) * k; return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as Pt; }, 24), { c: '#6D8CA8', w: 0.24, a: 0.8 });
    ring(1.29, 1.77, ['#3E8F95', '#8FD0CF', '#3E8F95'], '#1D4C50');
    ring(1.82, 2.88, ['#8C6623', '#CFA145', '#A97C2E'], '#4A3410');
    ring(2.96, 3.8, ['#6B737D', '#C6CCD2', '#6B737D'], '#2B3036');
    ring(3.12, 3.3, ['#A85C31', '#E09A68', '#A85C31'], '#582B12');
    for (const [r1, r2] of [[4.05, 4.5], [4.95, 5.6], [6.05, 6.7]]) ring(r1, r2, ['#A8343C', '#D0525A', '#8A2630'], '#4A1218');
    for (const r of [3.86, 4.6, 5.7, 6.8]) ring(r, r + 0.24, ['#E9E7E1', '#FFFFFF', '#BDBAB1'], '#59616A');
    g.clipPath([[cx, cy], ...curve((t) => [cx + 8 * k * Math.cos(lerp(-A, A, t) * RAD), cy + 8 * k * Math.sin(lerp(-A, A, t) * RAD)] as Pt, 24)], () => {
      for (let i = 0; i <= 24; i++) {
        const a = lerp(-A, A, i / 24) * RAD;
        const L = (r1: number, r2: number, c: Hex, w: number) => g.line(cx + r1 * k * Math.cos(a), cy + r1 * k * Math.sin(a), cx + r2 * k * Math.cos(a), cy + r2 * k * Math.sin(a), c, w, { a: 0.6 });
        L(1.29, 1.77, '#1D4C50', 0.18);
        if (i % 2 === 0) L(1.82, 2.88, '#5A3F12', 0.24);
      }
      for (let r = 1.98; r < 2.88; r += 0.15) g.path(curve((t) => { const a = lerp(-A, A, t) * RAD; return [cx + r * k * Math.cos(a), cy + r * k * Math.sin(a)] as Pt; }, 20), { c: '#5A3F12', w: 0.22, a: 0.65 });
    });
    // Flugbahn: im Magneten gebogen, im Eisen zeigt das Feld andersherum
    const charged = trackerHit > 0.5;
    const stop = what === 'muon' ? 7.25 : what === 'neutron' ? 2.15 : 1.42;
    const walk = (start: number): Pt[] => {
      const out: Pt[] = [];
      let [x, y, a] = [0, 0, start];
      for (let i = 0; i < 260; i++) {
        const r = Math.hypot(x, y);
        out.push([x, y]);
        if (r > stop) break;
        if (charged) a -= (r < 3.4 ? 0.04 : -0.04 * 0.5) / radiusM;
        x += 0.04 * Math.cos(a);
        y += 0.04 * Math.sin(a);
      }
      return out;
    };
    const trial = walk(0);
    const aim = trial[Math.min(trial.length - 1, Math.round(Math.min(stop, 5.4) / 0.04))];
    const path = walk(-Math.atan2(aim[1], aim[0]) + (charged ? 0 : 0.03)).map(([x, y]): Pt => [cx + x * k, cy + y * k]);
    const u = clamp(mod(g.clock * 0.42, 1.55), 0, 1);
    const seen = path.slice(0, Math.max(2, Math.round(path.length * u)));
    const lit: Hex = '#FFD05A';
    if (charged) {
      g.path(seen, { c: lit, w: 1.8, a: 0.25 });
      g.path(seen, { c: '#FFF1C2', w: 0.7 });
      for (const q of seen) {
        const r = Math.hypot(q[0] - cx, q[1] - cy) / k;
        const layer = r < 1.2 ? mod(r - 0.16, 0.122) < 0.041 : what === 'muon' && [3.98, 4.72, 5.82, 6.92].some((v) => Math.abs(r - v) < 0.021);
        if (layer) g.circle(...q, r < 1.2 ? 0.7 : 1.4, { fill: '#FFFFFF', c: '#C23A2A', w: 0.25 });
      }
    } else g.path(seen, { c: '#FFF1C2', w: 0.5, dash: true, a: 0.85 });
    // Schauer: das Teilchen zerfällt in viele kleinere und bleibt stecken
    if (what !== 'muon' && u > 0.96) {
      const n = path.length;
      const end = path[n - 1];
      const a0 = Math.atan2(end[1] - path[n - 6][1], end[0] - path[n - 6][0]);
      const had = what === 'neutron';
      const size = (had ? 11 : 6.6) * (0.75 + 0.25 * Math.log10(E));
      const from: Pt = [end[0] - Math.cos(a0) * size * 0.35, end[1] - Math.sin(a0) * size * 0.35];
      g.glow(...end, size * 1.5, had ? '#FF8A2B' : '#8CFFC9', 0.95);
      for (let i = 0; i < 34; i++) {
        const a = a0 + (rnd(i, 4) - 0.5) * (had ? 1.5 : 0.85);
        const l = size * (0.35 + 0.8 * rnd(i, 5));
        const m = size * 0.3 * rnd(i, 6);
        g.line(from[0] + Math.cos(a0) * m, from[1] + Math.sin(a0) * m, from[0] + Math.cos(a) * l, from[1] + Math.sin(a) * l, i % 3 ? '#FFF1C2' : lit, 0.32, { a: 0.9 });
      }
    }
    // Namen der Schichten an der oberen Kante
    for (const [r, t] of [[1.53, 'Kristalle'], [2.35, 'Messing'], [3.4, 'Magnetspule'], [5.4, 'Eisen und Myonkammern']] as const) {
      const [x, y] = [cx + r * k * Math.cos(A * RAD), cy + r * k * Math.sin(A * RAD)];
      g.line(x, y, x - 1.4, y + 3.2, 'faint', 0.25);
      g.text(x - 0.6, y + 5, t, { size: 3.4, c: 'soft', align: 'right' });
    }
    g.text(17, 36.5, 'Spurkammer', { size: 3.4, c: 'soft' });
    if (riddle) {
      headline(g, 6, 93, solved > 0.5 ? 'Richtig, ein Myon' : 'Was war das?', 'tippe unten auf deine Lösung', solved > 0.5 ? 'motion' : 'electric', 'left');
      Object.entries(NAME).forEach(([id, t], i) => {
        const on = p.guess === id;
        pill(g, 19 + i * 27, 6, 25, t, on, { guess: id }, solved > 0.5 ? 'motion' : 'electric');
      });
    } else {
      headline(g, 6, 93, NAME[what], `${g.n(E, 0)} GeV`, 'electric', 'left');
      const where = what === 'muon' ? 'fliegt durch alle Schichten' : what === 'neutron' ? `${g.n(hcalDeposit * 100, 0)} % der Energie im Messing` : `${g.n(ecalDeposit * 100, 0)} % der Energie in den Kristallen`;
      g.text(8, 6, where, { size: 4.2, bold: true, align: 'left' });
      if (charged) g.text(8, 13, `Bahnradius ${g.n(radiusM)} m`, { size: 4.2, bold: true, align: 'left' });
    }
    return {
      look: riddle ? (solved > 0.5 ? 'Nur Myonen kommen durch das Eisen bis ganz nach außen. Daran erkennt man sie sofort.' : 'Achte darauf, welche Schichten etwas gemerkt haben und wo die Spur endet.') : what === 'electron' ? 'Das Elektron zieht eine gebogene Spur und bleibt in den Kristallen stecken.' : what === 'photon' ? 'Das Photon hat keine Ladung und macht keine Spur. Erst in den Kristallen verrät es sich.' : what === 'muon' ? 'Das Myon durchquert alle Schichten. Draußen biegt es andersherum, weil das Feld im Eisen zurückläuft.' : 'Das Neutron ist ungeladen und unsichtbar, bis es im Messing auf einen Kern trifft.',
      calc: charged ? `r = \\frac{p}{e B} = \\frac{${tx(E, 0)}}{0{,}3 \\cdot ${tx(B)}}\\,m = ${tx(radiusM)}\\,m` : `q = 0 \\;\\Rightarrow\\; F = q\\,v\\,B = 0 \\quad\\text{(gerade Bahn)}`,
    };
  },
};
