import { globe, glowColor } from '../globe';
import { dot, flame, graph, pixels, plot, stars } from '../parts';
import { clamp, curve, de, type Ink, lerp, mix, mod, num, type Pen, type Pt, rgba, rnd, TAU } from '../pen';
import { type Scenes, tx } from './index';

type Hex = `#${string}`;
const DEG = Math.PI / 180;
const ease = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// ---------- Beschriftung mit klarer Rangfolge ----------
/** Die eine Hauptaussage eines Bildes. */
function head(g: Pen, x: number, y: number, label: string, value: string, sub = '', align: 'left' | 'center' = 'left'): void {
  g.text(x, y + 6.6, label, { size: 3.4, c: 'soft', align });
  g.text(x, y, value, { size: 6.8, bold: true, c: 'electric', align });
  if (sub) g.text(x, y - 6, sub, { size: 3.4, c: 'soft', align });
}
/** Nebenwert: kleine Bezeichnung, darunter die Zahl. */
function fact(g: Pen, x: number, y: number, label: string, value: string, c: Ink = 'ink'): void {
  g.text(x, y + 4.8, label, { size: 3.4, c: 'soft', align: 'left' });
  g.text(x, y, value, { size: 4.2, bold: true, c, align: 'left' });
}

/** Große Zahl mit Lücke bei den Tausendern. */
const big = (g: Pen, v: number): string => g.n(v, 0).replace(/(\d)(?=(\d{3})+$)/g, Math.abs(v) >= 1e4 ? '$1\u202f' : '$1');
/** Kräftigere Sternfarbe, sonst wirken im Diagramm alle Sterne weiß. */
const vivid = (T: number): Hex => {
  const c = glowColor(T) as Hex;
  return T > 6600 ? mix(c, '#5C8CFF', clamp((T - 6600) / 12000, 0, 0.62)) : mix(c, '#FF7A2A', clamp((5600 - T) / 4200, 0, 0.62));
};

/** Erdrand mit Lufthülle: Oberkante bei `top`, Krümmungsradius R. */
function limb(g: Pen, cx: number, top: number, R: number, a = 1): void {
  if (a <= 0.01) return;
  const { ctx } = g;
  const cy = top - R;
  if (g.print) {
    g.circle(cx, cy, R, { c: 'ink', w: 0.5 });
    return;
  }
  ctx.save();
  ctx.globalAlpha *= a;
  const ring = (r0: number, r1: number, stops: readonly string[]) => {
    const q = ctx.createRadialGradient(g.X(cx), g.Y(cy), Math.max(0, r0 * g.k), g.X(cx), g.Y(cy), r1 * g.k);
    stops.forEach((s, i) => {
      q.addColorStop(i / (stops.length - 1), s);
    });
    return q;
  };
  g.circle(cx, cy, R + 11, { fill: ring(R - 0.5, R + 11, [rgba('#BFE6FF', 0.85), rgba('#5FB2FF', 0.4), rgba('#2C6FD0', 0.13), rgba('#2C6FD0', 0)]) });
  g.circle(cx, cy, R, { fill: ring(R - 46, R, ['#061227', '#0D2C55', '#1B5C96', '#5FA9DC', '#CDEBFF']) });
  g.clipCircle(cx, cy, R - 0.25, () => {
    for (let i = 0; i < 90; i++) {
      const an = Math.PI / 2 + (rnd(i, 21) - 0.5) * Math.min(3, 210 / R);
      const deep = 1 + 44 * rnd(i, 22) ** 1.5;
      const [x, y] = [cx + (R - deep) * Math.cos(an), cy + (R - deep) * Math.sin(an)];
      g.at(x, y, an / DEG - 90, () => {
        g.ctx.scale(1, 0.1 + deep * 0.011);
        const r = (4 + 15 * rnd(i, 23)) * (0.6 + deep / 40);
        g.circle(0, 0, r, { fill: g.radial(0, 0, r, [rgba('#ffffff', 0.12 + 0.3 * rnd(i, 25)), rgba('#ffffff', 0.12 * rnd(i, 24)), rgba('#ffffff', 0)]) });
      });
    }
  });
  ctx.restore();
}

// ---------- Rakete ----------
const HULL = ['#7E8792', '#F6F8FA', '#DDE2E7', '#7A838E'];
const hull = (g: Pen, x: number, w: number): CanvasGradient => g.grad(x - w / 2, 0, x + w / 2, 0, HULL);
/** Aufgeschnittener Tank mit Füllstand 0..1. */
function tank(g: Pen, x: number, y: number, w: number, h: number, q: number, c: Hex): void {
  g.rect(x, y + h / 2, w, h, { r: 1, fill: '#141A22', c: '#5B6570', w: 0.16 });
  const f = clamp(q, 0, 1) * (h - 0.5);
  if (f > 0.1) g.rect(x, y + 0.25 + f / 2, w - 0.5, f, { r: Math.min(0.8, f / 2), fill: g.grad(x - w / 2, 0, x + w / 2, 0, [mix(c, '#000000', 0.3), mix(c, '#ffffff', 0.3), c, mix(c, '#000000', 0.35)]) });
}
const bell = (g: Pen, x: number, y: number, w: number, h: number): void => {
  g.path([[x - w * 0.22, y + h], [x + w * 0.22, y + h], [x + w * 0.34, y + h * 0.4], [x + w / 2, y], [x - w / 2, y], [x - w * 0.34, y + h * 0.4]], { fill: g.grad(x - w / 2, 0, x + w / 2, 0, ['#2B3036', '#8C95A0', '#30353C']), close: true });
};
/** Untere Stufe, (x|y) = Düsenunterkante. Höhe 27. */
function booster(g: Pen, x: number, y: number, fuel: number): void {
  for (const s of [-1, 1]) g.path([[x + s * 2.9, y + 9], [x + s * 5.4, y + 2.6], [x + s * 5.4, y + 1.2], [x + s * 2.9, y + 2.6]], { fill: s > 0 ? '#3A4048' : '#59626C', close: true });
  for (const s of [-1.75, 0, 1.75]) bell(g, x + s, y, 1.7, 2.6);
  g.rect(x, y + 14.2, 6, 24, { r: 0.4, fill: hull(g, x, 6), c: '#4A525B', w: 0.16 });
  tank(g, x, y + 4, 3.7, 9, fuel, '#E2A24A');
  tank(g, x, y + 14, 3.7, 10.6, fuel, '#7DBDF0');
  g.fillBox(x - 3, y + 25.4, x + 3, y + 27.2, '#2B3036');
}
/** Obere Stufe mit Nutzlastspitze. Höhe 21. */
function upper(g: Pen, x: number, y: number, fuel: number, nozzle: boolean): void {
  if (nozzle) bell(g, x, y - 2.6, 3.4, 3.4);
  g.rect(x, y + 5.6, 6, 11.4, { r: 0.4, fill: hull(g, x, 6), c: '#4A525B', w: 0.16 });
  tank(g, x, y + 0.8, 3.7, 4.2, fuel, '#E2A24A');
  tank(g, x, y + 5.6, 3.7, 4.8, fuel, '#7DBDF0');
  const nose: Pt[] = [[x - 3.3, y + 11.2], [x - 3.3, y + 15], [x - 2.2, y + 18.6], [x, y + 21.4], [x + 2.2, y + 18.6], [x + 3.3, y + 15], [x + 3.3, y + 11.2]];
  g.smooth(nose, { fill: hull(g, x, 6.6), c: '#4A525B', w: 0.16, close: true });
  g.line(x, y + 11.6, x, y + 20.8, '#8A929C', 0.16);
}
/** Abgasstrahl; in dünner Luft weitet er sich und wird durchsichtig. */
function plume(g: Pen, x: number, y: number, w: number, alt: number): void {
  const thin = ease(8, 70, alt);
  if (g.print) {
    g.path([[x - w / 2, y], [x, y - 16], [x + w / 2, y]], { c: 'ink', w: 0.4 });
    return;
  }
  if (thin < 1) {
    g.ctx.save();
    g.ctx.globalAlpha *= 1 - thin * 0.8;
    flame(g, x, y, w, 24, -90, g.clock);
    g.ctx.restore();
  }
  if (thin > 0) {
    const L = 30;
    const s = w * (0.5 + 2.6 * thin);
    const f = 1 + 0.03 * Math.sin(g.clock * 37);
    g.smooth([[x - w * 0.3, y], [x - s * 0.7, y - L * 0.3], [x - s * f, y - L], [x + s * f, y - L], [x + s * 0.7, y - L * 0.3], [x + w * 0.3, y]], { fill: g.vgrad(y, y - L, [rgba('#E8F3FF', 0.75 * thin), rgba('#8FB8FF', 0.28 * thin), rgba('#8FB8FF', 0)]), close: true });
    g.glow(x, y - 1, 6, '#CFE4FF', 0.7 * thin);
  }
}

/** Raumsonde mit Solarflächen. */
function probe(g: Pen, x: number, y: number, deg: number, k = 1): void {
  g.at(x, y, deg, () => {
    for (const s of [-1, 1]) {
      g.rect(0, s * 3.1, 1.7, 3.6, { fill: g.grad(-1, 0, 1, 0, ['#5C93D6', '#1F3F73']), c: '#C6D6EA', w: 0.12 });
      g.line(-0.8, s * 3.1, 0.8, s * 3.1, '#C6D6EA', 0.1);
    }
    g.rect(0, 0, 2.4, 2, { r: 0.3, fill: g.vgrad(1, -1, ['#FBE3A0', '#C08A2C']), c: '#6B4A12', w: 0.12 });
    g.ellipse(1.6, 0, 0.45, 1.2, { fill: '#EEF2F6', c: '#7A838E', w: 0.12 });
  }, k);
}

// ---------- Schwarzes Loch (Längen in Schwarzschildradien) ----------
/** Bahn eines Lichtstrahls: 1/r in Schritten von `dp` ab der Einfallsrichtung. */
function lightPath(b: number, dp = 0.02, maxPhi = 10.5): { u: number[]; captured: boolean } {
  let [u, v] = [0, 1 / b];
  const out = [0];
  const acc = (q: number) => 1.5 * q * q - q;
  for (let phi = 0; phi < maxPhi; phi += dp) {
    const k1 = acc(u);
    const k2 = acc(u + (dp / 2) * v);
    const k3 = acc(u + (dp / 2) * v + (dp * dp * k1) / 4);
    const k4 = acc(u + dp * v + (dp * dp * k2) / 2);
    u += dp * v + (dp * dp * (k1 + k2 + k3)) / 6;
    v += (dp * (k1 + 2 * k2 + 2 * k3 + k4)) / 6;
    if (u >= 1) return { u: [...out, 1], captured: true };
    if (u <= 0) return { u: out, captured: false };
    out.push(u);
  }
  return { u: out, captured: b < 2.598 };
}
/** Punkte der Bahn: Licht kommt von links, Abstand b über der Mitte. */
function bend(b: number, far: number): { pts: Pt[]; captured: boolean } {
  const dp = 0.01;
  const { u, captured } = lightPath(b, dp, 9);
  const pts: Pt[] = [];
  u.forEach((q, i) => {
    if (q <= 0 || 1 / q > far) return;
    const a = Math.PI - i * dp;
    pts.push([Math.cos(a) / q, Math.sin(a) / q]);
  });
  return { pts, captured };
}
let holeTable: Float32Array[] | null = null;
const BMAX = 15;
/** Ansicht der leuchtenden Scheibe, für jeden Bildpunkt den Lichtweg zurückverfolgt. */
function holeShader(cx: number, cy: number, k: number, incl: number): (x: number, y: number, o: Float32Array) => void {
  holeTable ??= Array.from({ length: 600 }, (_, i) => Float32Array.from(lightPath(((i + 0.5) / 600) * BMAX, 0.02, 9.6).u));
  const table = holeTable;
  const [ci, si] = [Math.cos(incl * DEG), Math.sin(incl * DEG)];
  const layer = (r: number, bz: number, az: number): readonly [number, number] => {
    if (r < 3 || r > 11.5) return [0, 0];
    // Temperatur der Scheibe, auf ihren Höchstwert bezogen
    const T = (r ** -0.75 * (1 - Math.sqrt(3 / r) * 0.985) ** 0.25) / 0.222;
    const shift = Math.sqrt(1 - 1.5 / r) / (1 - Math.sqrt(0.5 / r ** 3) * bz);
    const streak = 0.8 + 0.2 * Math.sin(r * 9 + 2 * Math.sin(az + r)) + 0.14 * Math.sin(r * 23 + az * 2);
    const edge = ease(11.5, 8, r);
    return [clamp(1.05 * T ** 2.1 * shift ** 2.6 * streak, 0, 3) * edge, clamp(T * shift * 0.98, 0, 1.6)];
  };
  return (x, y, o) => {
    const [X, Y] = [(x - cx) / k, (y - cy) / k];
    const b = Math.hypot(X, Y);
    if (b >= BMAX) return;
    const path = table[Math.min(599, Math.floor((b / BMAX) * 600))];
    // Winkel, bei dem der Strahl die Scheibenebene trifft
    let phi = Math.atan2(-ci, (Y / Math.max(b, 1e-4)) * si);
    if (phi < 0) phi += Math.PI;
    let [R, G, B, open] = [0, 0, 0, 1];
    for (let n = 0; n < 3; n++, phi += Math.PI) {
      const q = phi / 0.02;
      const j = Math.floor(q);
      if (j + 1 >= path.length) break;
      const u = path[j] + (path[j + 1] - path[j]) * (q - j);
      if (u <= 0) break;
      const [I, hot] = layer(1 / u, -X * si, Math.atan2(Math.sin(phi) * (Y / Math.max(b, 1e-4)), (Math.sin(phi) * X) / Math.max(b, 1e-4)));
      if (I <= 0) continue;
      const c: readonly [number, number, number] = hot > 1 ? [255, 236, 206] : [255, 120 + 116 * hot, 34 + 172 * hot * hot];
      const a = open * clamp(I, 0, 1.25);
      R += c[0] * a;
      G += c[1] * a;
      B += c[2] * a;
      open *= 1 - clamp(I * 0.9, 0, 0.94);
    }
    const lum = Math.max(R, G, B) / 255;
    const inside = b < 2.598 ? 1 : ease(2.72, 2.598, b);
    const alpha = clamp(Math.max(lum, inside), 0, 1);
    if (alpha <= 0.002) return;
    o[0] = Math.min(255, R / Math.max(alpha, 0.001));
    o[1] = Math.min(255, G / Math.max(alpha, 0.001));
    o[2] = Math.min(255, B / Math.max(alpha, 0.001));
    o[3] = alpha;
  };
}

// ---------- Lagrange-Punkte ----------
const MU = 0.02;
/** Punkte im Dreikörperproblem, Abstand Sonne–Planet = 1, Massenverhältnis zur Anschauung vergrößert. */
const LAGRANGE: readonly Pt[] = (() => {
  const F = (x: number) => x - ((1 - MU) * (x + MU)) / Math.abs(x + MU) ** 3 - (MU * (x - 1 + MU)) / Math.abs(x - 1 + MU) ** 3;
  const root = (a: number, b: number): number => {
    let [lo, hi] = [a, b];
    for (let i = 0; i < 60; i++) {
      const m = (lo + hi) / 2;
      if (F(lo) * F(m) <= 0) hi = m;
      else lo = m;
    }
    return (lo + hi) / 2;
  };
  return [[root(0.5, 0.97), 0], [root(0.99, 1.5), 0], [root(-1.5, -0.6), 0], [0.5 - MU, Math.sqrt(3) / 2], [0.5 - MU, -Math.sqrt(3) / 2]];
})();
const L_TEXT: ReadonlyArray<readonly [string, string]> = [
  ['Sonnenbeobachter SOHO', 'zwischen Sonne und Erde'],
  ['James-Webb-Teleskop', '1,5 Mio. km hinter der Erde'],
  ['noch keine Sonde', 'von der Erde aus hinter der Sonne'],
  ['Asteroiden sammeln sich hier', '60° vor der Erde'],
  ['Asteroiden sammeln sich hier', '60° hinter der Erde'],
];

/** Hyperbel um den Planeten zur Zeit t (s), Scheitel bei t = 0. Längen in 1000 km. */
function flyby(rp: number, vInf: number): { at: (t: number) => Pt; turn: number } {
  const mu = 1.26686e8;
  const a = mu / (vInf * vInf) / 1000;
  const e = 1 + rp / a;
  const n = Math.sqrt(mu / (a * 1000) ** 3);
  return {
    turn: 2 * Math.asin(1 / e),
    at: (t) => {
      const M = n * t;
      let H = Math.asinh(M / e);
      for (let i = 0; i < 12; i++) H -= (e * Math.sinh(H) - H - M) / (e * Math.cosh(H) - 1);
      return [a * (e - Math.cosh(H)), a * Math.sqrt(e * e - 1) * Math.sinh(H)];
    },
  };
}

// ---------- Sterne im HRD ----------
const HRD_STARS: ReadonlyArray<readonly [number, number, number]> = (() => {
  const out: Array<readonly [number, number, number]> = [];
  const add = (T: number, L: number, r: number) => out.push([T, L, r]);
  const gauss = (i: number, s: number) => rnd(i, s) + rnd(i, s + 1) + rnd(i, s + 2) - 1.5;
  for (let i = 0; i < 330; i++) {
    const m = 0.16 * (1 - rnd(i, 31) * 0.985) ** -1.02;
    const L = m ** 3.5;
    add(5778 * (L / m ** 1.56) ** 0.25 * 10 ** (0.022 * gauss(i, 32)), Math.log10(L) + 0.22 * gauss(i, 35), 0.34 + 0.16 * Math.log10(1 + m * 3));
  }
  for (let i = 0; i < 70; i++) add(4900 - 1700 * rnd(i, 41) ** 0.8, 1.3 + 1.3 * rnd(i, 41) + 0.62 * gauss(i, 42), 0.62);
  for (let i = 0; i < 16; i++) add(3500 + 15000 * rnd(i, 51) ** 2, 4.6 + 0.7 * gauss(i, 52), 0.95);
  for (let i = 0; i < 46; i++) {
    const T = 6500 + 18000 * rnd(i, 61);
    add(T, Math.log10(0.012 ** 2 * (T / 5778) ** 4) + 0.12 * gauss(i, 62), 0.3);
  }
  return out;
})();

export const SCENES: Scenes = {
  'ast-rocket': (g, p, s) => {
    const { altKm = 0, vMs = 0, massT = 500, idealDeltaV = 0 } = s.metrics;
    const v = s.view2D as { rocket?: { stage?: number; burnedOut?: boolean; dryMassT?: number } } | undefined;
    const [m0, ve, rate] = [num(p, 'm0T', 500), num(p, 'vExhaustMs', 3100), num(p, 'burnRateTps', 2.4)];
    const two = p.twoStage !== false;
    const dry = v?.rocket?.dryMassT ?? m0 * (1 - num(p, 'fuelFrac', 0.84));
    const stage = v?.rocket?.stage ?? 1;
    const burning = !v?.rocket?.burnedOut;
    const second = two && stage >= 2;
    const push = burning ? (second ? 0.38 : 1) * rate * ve : 0;
    const weight = massT * 9.81 * (6371 / (6371 + altKm)) ** 2;
    const stuck = altKm < 0.001 && push <= weight && burning;
    // Himmel wird mit der Höhe dunkler
    const up = 1 - Math.exp(-altKm / 16);
    if (!g.print) {
      if (up > 0.35 || g.dark) g.night();
      const day: readonly [Hex, Hex] = g.dark ? ['#16304F', '#3B6A92'] : ['#7DB6E4', '#D9ECF7'];
      const top = mix(day[0], '#05070B', up);
      const low = mix(day[1], '#0A111C', up);
      g.fillBox(g.L, g.B, g.R, g.T, g.vgrad(g.T, g.B, [top, low]));
      g.halo = mix(top, low, 0.5);
      if (up > 0.45) {
        g.ctx.save();
        g.ctx.globalAlpha = ease(0.45, 0.95, up);
        stars(g, 110, 5);
        g.ctx.restore();
      }
      limb(g, 60, lerp(-16, 15, ease(25, 170, altKm)), 330, ease(16, 60, altKm));
    }
    const X = 58;
    const base = 22;
    const drop = 34 * Math.log(1 + altKm / 0.12);
    const ground = base - 6 - drop;
    // Startplatz
    if (ground > g.B - 60) {
      if (!g.print) {
        g.fillBox(g.L, g.B - 60, g.R, ground, g.vgrad(ground, ground - 40, g.dark ? ['#2C3833', '#141A18'] : ['#A9BE9B', '#7E9872']));
        g.fillBox(X - 26, ground, X + 26, ground + 2.4, '#7C838B');
        g.fillBox(X - 7, ground + 2.4, X + 7, ground + 5, '#4A5058');
      } else g.line(g.L, ground, g.R, ground, 'ink', 0.5);
      const tw = X - 14;
      for (const q of [-2.4, 2.4]) g.line(tw + q, ground + 2, tw + q, ground + 58, '#B14A3C', 0.7);
      for (let i = 0; i < 9; i++) {
        const y = ground + 3 + i * 6.1;
        g.line(tw - 2.4, y, tw + 2.4, y + 6.1, '#B14A3C', 0.35);
        g.line(tw + 2.4, y, tw - 2.4, y + 6.1, '#B14A3C', 0.35);
        g.line(tw - 2.4, y, tw + 2.4, y, '#8E3A2F', 0.35);
      }
      const arm = clamp(altKm / 0.02, 0, 1);
      for (const h of [28, 45]) g.line(tw + 2.4, ground + h, tw + 2.4 + lerp(8, 2, arm), ground + h, '#8A929C', 0.9);
    }
    // Wolken ziehen vorbei
    if (!g.print && altKm > 0.3 && altKm < 14) for (let i = 0; i < 5; i++) {
      const y = 110 - mod(altKm * 26 + i * 37, 150);
      const x = i % 2 ? lerp(g.L, 38, rnd(i, 7)) : lerp(158, Math.max(170, g.R), rnd(i, 7));
      for (let j = 0; j < 6; j++) g.circle(x + j * 4 - 10, y + 2 * rnd(j, i + 2), 5, { fill: g.radial(x + j * 4 - 10, y + 2 * rnd(j, i + 2), 5, [rgba('#ffffff', 0.4 * (1 - up)), rgba('#ffffff', 0)]) });
    }
    // Der Strahl endet am Startplatz
    if (burning) g.clipRect(g.L, Math.max(g.B, ground + 3), g.R, g.T, () => plume(g, X, second ? base + 6 : base, second ? 3.4 : 5.4, altKm));
    if (burning && ground > -40 && !g.print) for (let i = 0; i < 34; i++) {
      // Dampf quillt unten zur Seite weg
      const q = mod(g.clock * 0.35 + i / 34, 1);
      const side = i % 2 ? 1 : -1;
      const [x, y, r] = [X + side * (3 + 40 * q ** 0.8), ground + 3 + 7 * q * rnd(i, 4), 2.5 + 8 * q];
      const tone: Hex = g.dark ? '#A9A6A1' : '#F4F2EE';
      g.circle(x, y, r, { fill: g.radial(x, y, r, [rgba(tone, 0.55 * (1 - q)), rgba(tone, 0.3 * (1 - q)), rgba(tone, 0)]) });
    }
    // Rakete
    const sep = 0.34 * m0;
    if (!second) {
      const f1 = two ? (massT - sep) / Math.max(1, m0 - sep) : (massT - dry) / Math.max(1, m0 - dry);
      booster(g, X, base, f1);
      upper(g, X, base + 27, two ? 1 : f1, false);
    } else {
      const m2 = sep - 0.62 * dry;
      const f2 = (massT - 0.38 * dry) / Math.max(1, m2 - 0.38 * dry);
      const gone = 14 + 70 * (1 - clamp(f2, 0, 1));
      if (gone < 70) g.at(X - gone * 0.2, base - gone + 6, gone * 0.7, () => booster(g, 0, 0, 0));
      upper(g, X, base + 8.6, f2, true);
    }
    // Kräfte im gleichen Maßstab
    const k = 26 / Math.max(m0 * 9.81, rate * ve);
    if (push > 0) g.arrow(X + 13, base + 20, 0, push * k, 'motion', 'Schub', { size: 3.4 });
    g.arrow(X + 13, base + 18, 0, -weight * k, 'soft', 'Gewicht', { size: 3.4 });
    const kmh = vMs * 3.6;
    head(g, 98, 74, stuck ? 'Schub kleiner als Gewicht' : 'Tempo', stuck ? 'hebt nicht ab' : `${big(g, kmh)} km/h`);
    fact(g, 98, 57, 'Höhe', altKm < 1 ? `${g.n(altKm * 1000, 0)} m` : `${g.n(altKm, altKm < 20 ? 1 : 0)} km`);
    fact(g, 98, 44, 'Masse jetzt', `${g.n(massT, 0)} t von ${de(m0, 0)} t`);
    fact(g, 98, 31, 'Treibstoff', burning ? (second ? 'zweite Stufe brennt' : 'erste Stufe brennt') : 'aufgebraucht');
    return {
      look: stuck ? 'Der Schub ist kleiner als das Gewicht, darum bleibt die Rakete stehen. Erst wenn genug Treibstoff verbrannt ist, hebt sie ab.' : burning ? 'Die Rakete stößt Gas nach unten aus und wird selbst nach oben gedrückt. Je leerer die Tanks, desto stärker beschleunigt sie.' : 'Der Treibstoff ist leer. Die Rakete fliegt antriebslos weiter und wird von der Schwerkraft gebremst.',
      calc: second || !burning ? `\\Delta v = v_e \\ln\\frac{m_{voll}}{m_{leer}},\\ \\text{${two ? 'beide Stufen zusammen' : 'ohne Schwerkraft und Luft'}: } ${tx(idealDeltaV / 1000, 2)}\\,km/s` : `\\Delta v = v_e \\ln\\frac{m_0}{m} = ${tx(ve, 0)}\\,m/s \\cdot \\ln\\frac{${tx(m0, 0)}}{${tx(massT, 0)}} = ${tx(ve * Math.log(m0 / Math.max(1, massT)), 0)}\\,m/s`,
    };
  },

  'cap-rocket-orbit': (g, _p, s) => {
    const { altKm = 0, vKms = 0, maxQKpa = 0, orbitReached = 0 } = s.metrics;
    const o = (s.view2D as { capRocketOrbit?: { stage?: number | string; trajPts?: Pt[]; pitchDeg?: number; fuelPct?: number; qDynKpa?: number } } | undefined)?.capRocketOrbit;
    const inOrbit = orbitReached > 0.5;
    g.night('#070B14', '#0A1424');
    stars(g, 120, 9);
    const [cx, top, R] = [34, 26, 150];
    const cy = top - R;
    limb(g, cx, top, R);
    // Ort über der Erde: seitlich nach Tempo, Höhe stark vergrößert
    const goal = 245;
    const hk = 30 / goal;
    const at = (v: number, h: number): Pt => {
      const a = Math.PI / 2 - 0.62 * clamp(v / 7.8, 0, 1) ** 1.7 + 0.12;
      const r = R + Math.min(h, 330) * hk;
      return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    };
    const ro = R + (inOrbit ? altKm : goal) * hk;
    g.ellipse(cx, cy, ro, ro, { c: '#9DB7D6', w: 0.3, dash: true, from: 20, to: 130 });
    const raw = (o?.trajPts ?? []).map(([v, h]) => at(v, h));
    // Die Stufentrennung macht im Tempo einen Knick, der Weg selbst ist glatt
    const track = raw.map((q, i): Pt => {
      const n = Math.min(9, i, raw.length - 1 - i);
      let [x, y] = [0, 0];
      for (let j = -n; j <= n; j++) {
        x += raw[i + j][0];
        y += raw[i + j][1];
      }
      return n ? [x / (2 * n + 1), y / (2 * n + 1)] : q;
    });
    const now = at(vKms, altKm);
    if (track.length > 1) {
      g.path([...track, now], { c: 'electric', w: 2.2, a: 0.16 });
      g.path([...track, now], { c: 'electric', w: 0.7 });
    }
    let [px, py] = now;
    let deg = o?.pitchDeg ?? 90;
    const here = Math.atan2(py - cy, px - cx);
    deg += here / DEG - 90;
    if (inOrbit) {
      const a = here - mod(g.clock * 0.07, 0.5) + 0.22;
      [px, py] = [cx + ro * Math.cos(a), cy + ro * Math.sin(a)];
      deg = a / DEG - 90;
      probe(g, px, py, deg, 1.25);
    } else {
      g.at(px, py, deg - 90, () => {
        const st1 = o?.stage === 1;
        plume(g, 0, st1 ? -2 : 6, st1 ? 5 : 3.4, altKm);
        if (st1) booster(g, 0, -2, (o?.fuelPct ?? 100) / 100);
        upper(g, 0, st1 ? 25 : 8.6, st1 ? 1 : (o?.fuelPct ?? 100) / 100, !st1);
      }, 0.36);
    }
    const vl = (vKms / 7.8) * 24;
    const nose = inOrbit ? 5 : o?.stage === 1 ? 18.5 : 12;
    if (vl > 2) g.arrow(px + nose * Math.cos(deg * DEG), py + nose * Math.sin(deg * DEG), vl * Math.cos(deg * DEG), vl * Math.sin(deg * DEG), 'motion', '$v$', { size: 4.2 });
    g.text(12, 66, `Zielbahn, ${g.n(inOrbit ? altKm : goal, 0)} km`, { size: 3.4, c: 'soft', align: 'left' });
    g.text(153, 5, 'Höhe stark vergrößert', { size: 3.4, c: 'soft', align: 'right' });
    // Tempo als Balken: das ist der eigentliche Aufwand
    head(g, 104, 82, inOrbit ? 'im Orbit angekommen' : 'Tempo', `${g.n(vKms, 2)} km/s`);
    g.rect(127, 72, 46, 2.6, { r: 1.3, fill: 'hair' });
    g.rect(104 + 23 * clamp(vKms / 7.8, 0.03, 1), 72, 46 * clamp(vKms / 7.8, 0.03, 1), 2.6, { r: 1.3, fill: 'electric' });
    g.text(150, 67.4, 'nötig: 7,8', { size: 3.4, c: 'soft', align: 'right' });
    return {
      look: inOrbit ? 'Geschafft: Die Kapsel fällt ständig um die Erde herum, ohne Antrieb. Dafür braucht sie Tempo zur Seite, nicht noch mehr Höhe.' : (o?.qDynKpa ?? 0) > 8 ? 'Hier drückt die Luft am stärksten auf die Rakete. Deshalb drosseln viele Raketen kurz die Triebwerke.' : 'Erst geht es senkrecht aus der dichten Luft, dann legt sich die Rakete auf die Seite. Fast der ganze Treibstoff geht ins seitliche Tempo.',
      calc: inOrbit ? `v = \\sqrt{\\frac{G M}{R + h}} = \\sqrt{\\frac{398\\,600\\,km^3/s^2}{6371\\,km + ${tx(altKm, 0)}\\,km}} = ${tx(Math.sqrt(398600 / (6371 + altKm)), 2)}\\,km/s` : `\\text{größter Luftdruck auf die Rakete: } q_{max} = \\tfrac{1}{2}\\rho v^2 = ${tx(maxQKpa)}\\,kPa`,
    };
  },

  'ast-hohmann': (g, p, s) => {
    const { dv1Kms = 0, dv2Kms = 0, dvTotalKms = 0, transferDays = 0 } = s.metrics;
    const target = String(p.target ?? 'mars');
    const phase = (s.view2D as { hohmann?: { phaseFrac?: number } } | undefined)?.hohmann?.phaseFrac ?? 0;
    g.night();
    stars(g, 120, 13);
    const [cx, cy] = [54, 50];
    // Radien im echten Verhältnis, nur die Mondbahn passt so nicht ins Bild
    const [r1, r2] = target === 'mars' ? [27.6, 42] : target === 'geo' ? [6.75, 42] : [7, 43];
    const f = clamp(phase / 0.88, 0, 1);
    if (target === 'mars') {
      g.glow(cx, cy, 22, '#FFC24A', 0.55);
      globe(g, cx, cy, 5, 'stern', { tint: '#FFC24A', rot: g.clock * 4 });
    } else globe(g, cx, cy, target === 'geo' ? 6.35 : 5, 'erde', { rot: -g.clock * 6, lit: 160 });
    g.circle(cx, cy, r1, { c: '#7FB4E8', w: 0.45 });
    g.circle(cx, cy, r2, { c: target === 'mars' ? '#E08A5C' : '#AEB8C4', w: 0.45 });
    // Halbellipse: Start rechts, Ziel links
    const a = (r1 + r2) / 2;
    const e = (r2 - r1) / (r2 + r1);
    const at = (E: number): Pt => [cx + a * (Math.cos(E) - e), cy + a * Math.sqrt(1 - e * e) * Math.sin(E)];
    let E = Math.PI * f;
    for (let i = 0; i < 12; i++) E -= (E - e * Math.sin(E) - Math.PI * f) / (1 - e * Math.cos(E));
    g.path(curve((t) => at(Math.PI + Math.PI * t), 50), { c: 'soft', w: 0.3, dash: true });
    g.path(curve((t) => at(Math.PI * t), 60), { c: 'electric', w: 2.4, a: 0.14 });
    g.path(curve((t) => at(Math.PI * t), 60), { c: 'electric', w: 0.55, a: 0.55 });
    g.path(curve((t) => at(E * t), 60), { c: 'electric', w: 0.95 });
    // Planeten bewegen sich so, dass sie zur richtigen Zeit da sind
    if (target === 'mars') {
      const ae = Math.PI * (a / r1) ** 1.5 * f;
      const am = Math.PI - Math.PI * (a / r2) ** 1.5 * (1 - f);
      const [ex, ey] = [cx + r1 * Math.cos(ae), cy + r1 * Math.sin(ae)];
      const [mx, my] = [cx + r2 * Math.cos(am), cy + r2 * Math.sin(am)];
      globe(g, ex, ey, 2.7, 'erde', { lit: ae / DEG + 180, rot: -g.clock * 20 });
      globe(g, mx, my, 2.3, 'mars', { lit: am / DEG + 180 });
      g.text(ex + 4 * Math.cos(ae + 3.14), ey + 5 * Math.sin(ae + 3.14), 'Erde', { size: 3.4, c: 'soft' });
      g.text(clamp(mx + 7 * Math.cos(am), 6, 100), clamp(my + 5 * Math.sin(am), 4, 96), 'Mars', { size: 3.4, c: 'soft' });
    } else if (target === 'moon') {
      const am = Math.PI - Math.PI * (a / r2) ** 1.5 * (1 - f) * 0.9;
      const [mx, my] = [cx + r2 * Math.cos(am), cy + r2 * Math.sin(am)];
      globe(g, mx, my, 2.4, 'mond', { lit: 160 });
      g.text(clamp(mx - 6, 6, 100), clamp(my + 5, 5, 95), 'Mond', { size: 3.4, c: 'soft' });
    }
    const [sx, sy] = at(E);
    const dir = Math.atan2(Math.sqrt(1 - e * e) * Math.cos(E), -Math.sin(E)) / DEG;
    const fire = f < 0.05 || f > 0.985;
    if (fire) g.at(sx, sy, dir, () => flame(g, -1.5, 0, 1.6, 7, 180, g.clock));
    probe(g, sx, sy, dir, 0.9);
    // Zündungen
    const spot = (x: number, n: string, on: boolean) => {
      g.circle(x, cy, 2.4, { fill: on ? 'electric' : g.print ? '#ffffff' : '#0B0F16', c: 'electric', w: 0.45 });
      g.text(x, cy, n, { size: 3.4, bold: true, c: on ? '#201404' : 'electric', halo: false });
    };
    spot(cx + r1 + (target === 'mars' ? 0 : 3.4), '1', f < 0.05);
    spot(cx - r2, '2', f > 0.985);
    if (target === 'moon') g.text(cx, 2.6, 'Erde und Startbahn vergrößert', { size: 3.4, c: 'soft' });
    head(g, 108, 76, 'Antrieb insgesamt', `${g.n(dvTotalKms, 2)} km/s`);
    fact(g, 108, 57, '1. Zündung: schneller werden', `${g.n(dv1Kms, 2)} km/s`);
    fact(g, 108, 44, '2. Zündung: Bahn halten', `${g.n(dv2Kms, 2)} km/s`);
    fact(g, 108, 31, 'dazwischen ohne Antrieb', transferDays < 2 ? `${g.n(transferDays * 24, 1)} Stunden` : `${g.n(transferDays, 0)} Tage`);
    return {
      look: target === 'mars' ? 'Zwei kurze Schübe genügen, dazwischen rollt die Sonde antriebslos um die Sonne. Der Mars muss beim Start so stehen, dass er zur Ankunft genau dort ist.' : 'Der erste Schub macht aus der engen Bahn eine lange Ellipse. Oben angekommen, braucht es einen zweiten Schub, sonst fällt der Satellit wieder zurück.',
      calc: `\\Delta v = \\Delta v_1 + \\Delta v_2 = ${tx(dv1Kms, 2)}\\,km/s + ${tx(dv2Kms, 2)}\\,km/s = ${tx(dvTotalKms, 2)}\\,km/s`,
    };
  },

  'ast-swingby-lagrange': (g, p, s) => {
    g.night();
    stars(g, 130, 17);
    if (String(p.mode) === 'lagrange') {
      const sel = clamp(Math.round(num(p, 'selectedL', 2)), 1, 5);
      const [cx, cy, k] = [50, 51, 37];
      // Schwerkraft und Fliehkraft zusammen als Landschaft
      const U = (x: number, y: number) => -(1 - MU) / Math.hypot(x + MU, y) - MU / Math.hypot(x - 1 + MU, y) - (x * x + y * y) / 2;
      if (!g.print) pixels(g, 'lagrange', cx - 49, cy - 49, cx + 49, cy + 49, 300, (x, y, o) => {
        const [X, Y] = [(x - cx) / k, (y - cy) / k];
        const u = U(X, Y);
        const q = clamp((-1.5 - u) / 0.32, 0, 1);
        const band = Math.abs(mod(u * 26, 1) - 0.5) * 2;
        const fade = ease(1.44, 1.05, Math.hypot(X, Y));
        o[0] = lerp(46, 14, q) + 22 * band ** 10;
        o[1] = lerp(92, 26, q) + 34 * band ** 10;
        o[2] = lerp(146, 58, q) + 46 * band ** 10;
        o[3] = fade * 0.8;
      });
      const P = ([x, y]: Pt): Pt => [cx + x * k, cy + y * k];
      g.circle(cx - MU * k, cy, k, { c: '#7FB4E8', w: 0.35, dash: true });
      const sunAt = P([-MU, 0]);
      const eAt = P([1 - MU, 0]);
      g.glow(sunAt[0], sunAt[1], 16, '#FFC24A', 0.5);
      globe(g, sunAt[0], sunAt[1], 5, 'stern', { tint: '#FFC24A', rot: g.clock * 4 });
      globe(g, eAt[0], eAt[1], 2.2, 'erde', { lit: 180, rot: -g.clock * 14 });
      const L = P(LAGRANGE[sel - 1]);
      for (const a of [sunAt, eAt]) g.line(...a, ...L, 'electric', 0.35, { dash: true, a: 0.8 });
      LAGRANGE.forEach((q, i) => {
        const [x, y] = P(q);
        const on = i + 1 === sel;
        if (on) g.glow(x, y, 8, 'electric', 0.6);
        g.circle(x, y, on ? 3.1 : 2.5, { fill: on ? 'electric' : '#16253A', c: on ? '#FFF3D6' : '#9DB7D6', w: 0.4 });
        g.text(x, y, `L${i + 1}`, { size: 3.4, bold: true, c: on ? '#201404' : '#D5E4F5', halo: false });
        g.tap(x, y, 4, { selectedL: i + 1 });
      });
      const stable = sel >= 4;
      head(g, 108, 68, stable ? 'zieht zurück, wenn man abkommt' : 'braucht ab und zu etwas Schub', stable ? 'stabil' : 'wackelig');
      fact(g, 108, 51, L_TEXT[sel - 1][1], L_TEXT[sel - 1][0]);
      g.text(cx, 3, 'Erde und ihre Wirkung stark vergrößert', { size: 3.4, c: 'soft' });
      return {
        look: `An fünf Stellen halten sich Schwerkraft und Fliehkraft die Waage. Dort bleibt eine Sonde neben der Erde, ohne zurückzufallen. Tippe auf L1 bis L5.`,
        calc: sel <= 2 ? `r = a\\,\\sqrt[3]{\\frac{m_E}{3\\,m_S}} = 149{,}6\\,Mio.\\,km \\cdot \\sqrt[3]{\\frac{1}{3 \\cdot 333\\,000}} \\approx 1{,}5\\,Mio.\\,km` : `F_{Sonne} + F_{Erde} = m\\,\\omega^2 r`,
      };
    }
    // Vorbeiflug: einmal wie von der Sonne, einmal wie vom Planeten aus gesehen
    const sunView = String(p.frame) !== 'planet';
    const { vOutKms = 11 } = s.metrics;
    const vIn = num(p, 'vInKms', 11);
    const vNear = sunView ? vIn : vOutKms;
    const rp = num(p, 'approachKm', 480);
    const VP = 13.1;
    const pd = Math.atan2(0.6, 0.4);
    const vp: Pt = [VP * Math.cos(pd), VP * Math.sin(pd)];
    const inf: Pt = [vIn - vp[0], -vp[1]];
    const vInf = Math.max(2, Math.hypot(...inf));
    const { at, turn } = flyby(rp, vInf);
    // Scheitelrichtung so drehen, dass die Sonde aus Richtung v∞ kommt und nach links abbiegt
    const rot = Math.atan2(inf[1], inf[0]) + turn / 2 - Math.PI / 2;
    const [c, si] = [Math.cos(rot), Math.sin(rot)];
    const k = 0.021;
    const [ox, oy] = sunView ? [44, 46] : [46, 50];
    const T = sunView ? 1.4e5 : 1.7e5;
    const out = sunView ? 0.62 * T : 0.78 * T;
    const planetAt = (t: number): Pt => (sunView ? [ox + (vp[0] * t * k) / 1000, oy + (vp[1] * t * k) / 1000] : [ox, oy]);
    const craft = (t: number): Pt => {
      const [x, y] = at(t);
      const q = planetAt(t);
      return [q[0] + (x * c - y * si) * k, q[1] + (x * si + y * c) * k];
    };
    const t = lerp(-T, out, mod(g.clock / 7, 1));
    if (sunView) {
      g.line(...planetAt(-T), ...planetAt(T), '#C9A27A', 0.4, { dash: true });
      for (const q of [-T, T]) {
        g.ctx.globalAlpha = 0.28;
        globe(g, ...planetAt(q), 4.4, 'jupiter', { lit: 200 });
        g.ctx.globalAlpha = 1;
      }
    }
    const pts = curve((q) => craft(lerp(-T, out, q)), 160);
    g.path(pts, { c: 'motion', w: 2.4, a: 0.14 });
    g.path(pts, { c: 'motion', w: 0.7, a: 0.7 });
    const J = planetAt(t);
    globe(g, ...J, 4.4, 'jupiter', { lit: 200, rot: g.clock * 9 });
    if (sunView) g.arrow(J[0], J[1], vp[0] * 0.9, vp[1] * 0.9, '#C9A27A', '', { w: 0.7 });
    g.text(J[0] + (sunView ? -6 : 6.5), J[1] + (sunView ? 0 : 2), 'Jupiter', { size: 3.4, c: 'soft', align: sunView ? 'right' : 'left' });
    const C = craft(t);
    const D = craft(t + 400);
    probe(g, ...C, Math.atan2(D[1] - C[1], D[0] - C[0]) / DEG, 1);
    // Tempo vorher und nachher
    const arrowAt = (q: number, v: number, label: string) => {
      const [A, B] = [craft(q), craft(q + 500)];
      const l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1;
      const u: Pt = [(B[0] - A[0]) / l, (B[1] - A[1]) / l];
      g.arrow(A[0], A[1], u[0] * v * 0.7, u[1] * v * 0.7, 'motion', label, { size: 4.2, w: 1.1, at: [A[0] + u[0] * v * 0.35 - u[1] * 5.5, A[1] + u[1] * v * 0.35 + u[0] * 5.5] });
    };
    arrowAt(-T, vNear, `${g.n(vNear)}`);
    arrowAt(out, vOutKms, `${g.n(vOutKms)}`);
    const near = craft(0);
    if (!sunView) {
      g.line(ox, oy, ...near, 'soft', 0.3, { dash: true });
      g.handle(...near, 3.4, 'xy', (x, y) => ({ approachKm: Math.hypot(x - ox, y - oy) / k }));
      g.circle(...near, 1.2, { c: 'motion', w: 0.5 });
    }
    head(g, 110, 74, sunView ? 'von der Sonne aus gesehen' : 'vom Jupiter aus gesehen', sunView ? `+${g.n(vOutKms - vIn)} km/s` : 'kein Gewinn', sunView ? 'geschenkt vom Planeten' : 'nur die Richtung ändert sich');
    fact(g, 110, 50, 'Tempo vorher und nachher', `${g.n(vNear)} → ${g.n(vOutKms)} km/s`);
    fact(g, 110, 37, 'kleinster Abstand', `${g.n(rp / 1000, 2)} Mio. km`);
    g.text(110, 24, 'Jupiter vergrößert', { size: 3.4, c: 'soft', align: 'left' });
    return {
      look: sunView ? 'Die Sonde fällt hinter Jupiter vorbei und wird mitgezogen. Sie gewinnt Tempo, Jupiter wird dafür unmessbar langsamer.' : 'Fliegt man mit Jupiter mit, ist die Sonde danach genauso schnell wie vorher. Nur ihre Richtung hat sich geändert.',
      calc: sunView ? `\\vec v_{nach} = \\vec v_{Jupiter} + \\vec v_{relativ},\\quad v: ${tx(vIn)} \\to ${tx(vOutKms)}\\,km/s` : `|\\vec v_{relativ}|\\ \\text{vorher} = |\\vec v_{relativ}|\\ \\text{nachher}`,
    };
  },

  'ast-tides-roche': (g, p, s) => {
    const { rocheRe = 2.88, disrupted = 0, tidalAccelMmS2 = 0 } = s.metrics;
    const d = num(p, 'distRe', 3.4);
    const broken = disrupted > 0.5;
    g.night();
    stars(g, 120, 23);
    const [cx, cy, k, flat] = [46, 54, 13, 0.27];
    const X = cx + d * k;
    // hinterer Teil der Bahn, dann Planet, dann vorderer Teil
    const orbit = (r: number, c: Ink, w: number, front: boolean, dash = false) => g.ellipse(cx, cy, r * k, r * k * flat, { c, w, dash, from: front ? 180 : 0, to: front ? 360 : 180 });
    const debris = (front: boolean) => {
      const { ctx } = g;
      for (let i = 0; i < 2600; i++) {
        const r = d + (rnd(i, 3) - 0.5) * 0.85 + (rnd(i, 6) - 0.5) * 0.3;
        const a = rnd(i, 4) * TAU + g.clock * 1.5 * (d / r) ** 1.5 * (2 / d) ** 1.5;
        const sn = Math.sin(a);
        if (sn < 0 !== front) continue;
        const [x, y] = [cx + r * k * Math.cos(a), cy + r * k * flat * sn + (rnd(i, 5) - 0.5) * 0.35];
        // im Schatten des Planeten bleibt es dunkel
        const shade = !front && Math.abs(r * Math.cos(a) - 0.5 * r * sn) < 1 ? 0.35 : 1;
        const z = (0.16 + 0.42 * rnd(i, 7) ** 4) * g.k;
        ctx.fillStyle = g.col(g.print ? 'ink' : rnd(i, 8) > 0.5 ? '#D8CBB6' : '#A89B8A', (0.5 + 0.5 * rnd(i, 9)) * shade);
        ctx.fillRect(g.X(x) - z / 2, g.Y(y) - z / 2, z, z);
      }
    };
    orbit(rocheRe, 'lorentz', 0.45, false, true);
    if (broken) debris(false);
    else orbit(d, 'faint', 0.3, false);
    globe(g, cx, cy, k, 'jupiter', { lit: 150, rot: g.clock * 8, tilt: 6 });
    orbit(rocheRe, 'lorentz', 0.45, true, true);
    if (broken) debris(true);
    else {
      orbit(d, 'faint', 0.3, true);
      // Dehnung: an der Grenze ist der Mond etwa doppelt so lang wie breit
      const e = 1 + 0.95 * Math.min(1, (rocheRe / d) ** 3);
      g.at(X, cy, 0, () => {
        g.ctx.scale(e ** (2 / 3), e ** (-1 / 3));
        globe(g, 0, 0, 6, 'fels', { lit: 150, front: 0.7 });
      });
      const L = clamp((rocheRe / d) ** 3 * 15, 1.6, 15);
      const half = 6 * e ** (2 / 3);
      g.arrow(X + half + 0.6, cy, L, 0, 'electric', '', { w: 1.1 });
      g.arrow(X - half - 0.6, cy, -Math.min(L, (d - 1) * k - half - 1.4), 0, 'electric', '', { w: 1.1 });
      g.text(clamp(X, 60, 140), cy + 13, 'Mond wird gedehnt', { size: 3.4, c: 'soft' });
    }
    g.handle(X, cy, 7, 'x', (x) => ({ distRe: (x - cx) / k }));
    g.text(cx + rocheRe * k * 0.5, cy - rocheRe * k * flat - 4.4, `Roche-Grenze ${g.n(rocheRe, 2)} Radien`, { size: 3.4, c: 'lorentz' });
    g.dim(cx, 24, X, 24, `Abstand ${g.n(d)} Planetenradien`, -4);
    for (const x of [cx, X]) g.line(x, 25, x, cy - (x === cx ? 14 : 8), 'faint', 0.2, { dash: true });
    head(g, 80, 88, broken ? 'näher als die Roche-Grenze' : 'weiter weg als die Roche-Grenze', broken ? 'Mond zerrissen' : 'Mond hält zusammen', '', 'center');
    g.text(80, 8, `Unterschied der Anziehung vorn und hinten: ${g.n(tidalAccelMmS2, 0)} mm/s²`, { size: 3.4, c: 'soft' });
    return {
      look: broken ? 'Der Planet zieht vorn viel stärker als hinten. Das ist mehr, als die eigene Schwerkraft des Mondes hält: Er wird zum Ring.' : 'Der Planet zieht die nahe Seite stärker an als die ferne. Das streckt den Mond in die Länge. Zieh ihn näher heran.',
      calc: `d_R = 2{,}44\\,R\\,\\sqrt[3]{\\frac{\\rho_{Planet}}{\\rho_{Mond}}} = 2{,}44\\,R \\cdot \\sqrt[3]{${tx(num(p, 'densityRatio', 1.65), 2)}} = ${tx(rocheRe, 2)}\\,R`,
    };
  },

  'ast-exoplanet': (g, p, s) => {
    const { transitDepthPpm = 10000, rvAmpMs = 0, hasTransit = 0 } = s.metrics;
    const [re, days, inc] = [num(p, 'planetRadiusRe', 11), num(p, 'periodDays', 4.5), num(p, 'inclinationDeg', 89)];
    const q = re / 109.1;
    const aR = 10.6 * (days / 4) ** (2 / 3);
    const b = aR * Math.cos(inc * DEG);
    const seen = hasTransit > 0.5;
    g.night();
    stars(g, 130, 29);
    const [cx, cy, R] = [106, 68, 24];
    g.glow(cx, cy, R * 2, '#FFC24A', 0.42);
    globe(g, cx, cy, R, 'stern', { tint: '#FFB83A', rot: g.clock * 1.5 });
    const y = cy - Math.min(b, 1.3) * R;
    const span = 2;
    const u = lerp(-span, span, mod(g.clock / 8, 1));
    g.line(cx - span * R, y, cx + span * R, y, '#ffffff', 0.25, { dash: true, a: 0.35 });
    // Planet im gleichen Maßstab wie der Stern, wir sehen seine Nachtseite
    const [px, pr] = [cx + u * R, Math.max(0.35, q * R)];
    g.circle(px, y, pr, { fill: '#05070B' });
    if (Math.hypot(u, (y - cy) / R) > 1 - q) g.circle(px, y, pr, { c: '#7FA7D8', w: 0.22 });
    g.handle(cx - span * R, y, 3, 'y', (_x, yy) => ({ inclinationDeg: Math.acos(clamp((cy - yy) / R / aR, 0, 1)) / DEG }));
    g.circle(cx - span * R, y, 1.1, { c: 'electric', w: 0.45 });
    // Helligkeit: abgedeckte Fläche mal Leuchtkraft an dieser Stelle (Randverdunkelung)
    const loss = (x: number): number => {
      let sum = 0;
      for (let i = 0; i < 24; i++) {
        const rr = q * Math.sqrt((i + 0.5) / 24);
        const an = i * 2.39996;
        const m = (x + rr * Math.cos(an)) ** 2 + (b + rr * Math.sin(an)) ** 2;
        if (m < 1) sum += 1 - 0.5 * (1 - Math.sqrt(1 - m));
      }
      return ((sum / 24) * q * q) / (1 - 0.5 / 3);
    };
    const deep = Math.max(q * q * 1.3, 1e-4) * 100;
    const P = plot(g, cx - span * R, 9, span * 2 * R, 17, { x: [-span, span], y: [100 - deep, 100 + deep * 0.12] });
    graph(g, P, (x) => 100 - loss(x) * 100, -span, span, 'soft', { w: 0.4, n: 160 });
    graph(g, P, (x) => 100 - loss(x) * 100, -span, u, 'electric', { w: 0.9, n: 160 });
    dot(g, P(u, 100 - loss(u) * 100), 'electric', 1.2);
    g.text(cx + span * R, 4.6, 'Zeit', { size: 3.4, c: 'soft', align: 'right' });
    g.text(cx - span * R - 2, P(0, 100)[1], '100 %', { size: 3.4, c: 'soft', align: 'right' });
    g.text(cx + span * R, 28.6, 'gemessene Helligkeit', { size: 3.4, c: 'soft', align: 'right' });
    const pct = transitDepthPpm / 1e4;
    head(g, 7, 82, seen ? 'Der Stern wird dunkler um' : 'von uns aus gesehen', seen ? `${g.n(pct, pct < 0.1 ? 3 : 2)} %` : 'kein Schatten');
    fact(g, 7, 65, 'Planet', `${g.n(re)} Erdradien`);
    fact(g, 7, 52, 'ein Umlauf', `${g.n(days)} Tage`);
    fact(g, 7, 39, 'Stern wackelt mit', `${g.n(rvAmpMs, 0)} m/s`);
    return {
      look: seen ? 'Den Planeten selbst sieht man nicht. Aber jedes Mal, wenn er vor seinem Stern vorbeizieht, fehlt ein kleines bisschen Licht.' : 'Die Bahn ist zu stark geneigt, der Planet zieht am Stern vorbei. Man findet ihn dann nur, weil der Stern hin und her wackelt.',
      calc: `\\frac{\\Delta F}{F} = \\left(\\frac{R_{Planet}}{R_{Stern}}\\right)^2 = \\left(\\frac{${tx(re)}}{109{,}1}\\right)^2 = ${tx(pct, pct < 0.1 ? 4 : 2)}\\,\\%`,
    };
  },

  'ast-hrd': (g, p, s) => {
    const { tempK = 5778, lumSolar = 1, radiusSolar = 1 } = s.metrics;
    const mode = String(p.setupMode ?? 'main');
    g.night();
    const [x0, y0, w, h] = [15, 14, 80, 76];
    const X = (T: number) => x0 + (w * (Math.log10(32000) - Math.log10(T))) / (Math.log10(32000) - Math.log10(2400));
    const Y = (L: number) => y0 + (h * (L + 4.6)) / 10.6;
    // Temperaturfarbe als Hintergrundhauch
    for (let i = 0; i < 40; i++) {
      const T = 10 ** lerp(Math.log10(32000), Math.log10(2400), (i + 0.5) / 40);
      g.fillBox(x0 + (w * i) / 40, y0 - 2.4, x0 + (w * (i + 1.05)) / 40, y0 - 0.6, vivid(T));
    }
    for (const L of [-4, -2, 0, 2, 4]) {
      g.line(x0, Y(L), x0 + w, Y(L), '#ffffff', 0.15, { a: 0.12 });
      g.text(x0 - 1.6, Y(L), L === 0 ? '1' : L > 0 ? (L === 2 ? '100' : '10 000') : L === -2 ? '0,01' : '0,0001', { size: 3.4, c: 'soft', align: 'right' });
    }
    for (const [T, L, r] of HRD_STARS) {
      const [x, y] = [X(T), Y(L)];
      if (x < x0 || x > x0 + w || y < y0 || y > y0 + h) continue;
      const c = vivid(T);
      if (r > 0.6) g.circle(x, y, r * 2.4, { fill: g.radial(x, y, r * 2.4, [rgba(c, 0.4), rgba(c, 0)]) });
      g.circle(x, y, r, { fill: g.print ? mix(c, '#000000', 0.35) : c, a: 0.92 });
    }
    const group = (t: string, x: number, y: number, on: boolean, patch: Record<string, string>) => {
      g.text(x, y, t, { size: 3.4, bold: on, c: on ? 'ink' : 'soft' });
      g.tap(x, y, 6, patch);
    };
    group('Riesen', X(3350), Y(0.55), mode === 'giant', { setupMode: 'giant' });
    group('Hauptreihe', X(13500), Y(1.1), mode === 'main', { setupMode: 'main' });
    group('Weiße Zwerge', X(9500), Y(-4), mode === 'dwarf', { setupMode: 'dwarf' });
    g.text(x0, y0 - 6, 'heiß', { size: 3.4, c: 'soft', align: 'left' });
    g.text(x0 + w, y0 - 6, 'kühl', { size: 3.4, c: 'soft', align: 'right' });
    g.text(x0 + w / 2, y0 - 6, 'Temperatur der Oberfläche', { size: 3.4, c: 'soft' });
    g.text(x0 - 10, y0 + h + 4.6, 'Leuchtkraft (Sonne = 1)', { size: 3.4, c: 'soft', align: 'left' });
    const at: Pt = [X(tempK), Y(Math.log10(Math.max(1e-5, lumSolar)))];
    g.glow(at[0], at[1], 7, 'electric', 0.8);
    g.circle(at[0], at[1], 2.6, { c: 'electric', w: 0.7 });
    g.circle(at[0], at[1], 1.1, { fill: glowColor(tempK) as Hex });
    if (mode === 'main') g.handle(at[0], at[1], 3.4, 'xy', (_x, y) => ({ massSolar: 10 ** ((((y - y0) / h) * 10.6 - 4.6) / 3.5) }));
    // Größenvergleich mit der Sonne im selben Maßstab
    const scale = Math.min(15 / Math.max(1, radiusSolar), 24.5 / (1 + radiusSolar));
    const [rs, r0] = [Math.max(0.35, radiusSolar * scale), Math.max(0.35, scale)];
    const c = vivid(tempK);
    const gap = Math.min(rs, r0) < 3 ? 11 : 4;
    const sy = 31;
    const sx = 131 - (2 * rs + gap + 2 * r0) / 2 + rs;
    const ox = sx + rs + gap + r0;
    const star = (x: number, r: number, tint: Hex, name: string) => {
      g.glow(x, sy, Math.max(4, r * 1.9), tint, 0.45);
      if (r > 2) globe(g, x, sy, r, 'stern', { tint, rot: g.clock * 2 });
      else g.circle(x, sy, r, { fill: tint });
      g.text(x, sy - Math.max(r, 1) - 4, name, { size: 3.4, c: 'soft' });
    };
    star(sx, rs, c, 'dieser Stern');
    star(ox, r0, vivid(5778), 'Sonne');
    head(g, 104, 84, 'strahlt so viel wie', `${lumSolar < 10 ? g.n(lumSolar, lumSolar < 0.1 ? 4 : 2) : big(g, lumSolar)} Sonnen`);
    fact(g, 104, 68, 'Oberfläche', `${big(g, tempK)} K`);
    fact(g, 104, 55, 'Radius', `${g.n(radiusSolar, radiusSolar < 0.1 ? 3 : 1)} Sonnen`);
    return {
      look: mode === 'giant' ? 'Rote Riesen sind kühl und trotzdem hell, weil ihre Oberfläche riesig ist.' : mode === 'dwarf' ? 'Weiße Zwerge sind sehr heiß, aber nur so groß wie die Erde. Deshalb leuchten sie schwach.' : 'Die meisten Sterne liegen auf einem Band: Wer mehr Masse hat, ist heißer, heller und schneller ausgebrannt.',
      calc: `\\frac{L}{L_\\odot} = \\left(\\frac{R}{R_\\odot}\\right)^2 \\left(\\frac{T}{T_\\odot}\\right)^4 = ${tx(radiusSolar, 3)}^2 \\cdot \\left(\\frac{${tx(tempK, 0)}}{5778}\\right)^4 = ${tx(lumSolar, lumSolar < 0.1 ? 4 : 2)}`,
    };
  },

  'ast-redshift': (g, p, s) => {
    const { zRedshift = 0, vKms = 0, hubbleGyr = 14 } = s.metrics;
    const [dist, h0] = [num(p, 'distMpc', 180), num(p, 'h0', 70)];
    g.night();
    stars(g, 60, 37);
    // ferne Galaxien als Hintergrund
    if (!g.print) for (let i = 0; i < 26; i++) {
      const [x, y] = [lerp(g.L, g.R, rnd(i, 71)), lerp(46, g.T, rnd(i, 72))];
      const c: Hex = rnd(i, 73) > 0.5 ? '#FFD9A8' : '#BFD4FF';
      const r = 0.5 + 1.1 * rnd(i, 74) ** 2;
      g.ellipse(x, y, r * 1.8, r * 0.7, { deg: rnd(i, 75) * 180, fill: g.radial(x, y, r * 1.8, [rgba(c, 0.8), rgba(c, 0.2), rgba(c, 0)]) });
    }
    // Spiralgalaxie, kleiner und röter mit der Entfernung
    const size = clamp(26 * (180 / (dist + 90)) ** 0.62, 9, 33);
    const [cx, cy] = [112, 72];
    const red = clamp(zRedshift * 4.5, 0, 0.6);
    pixels(g, `galaxie|${red.toFixed(2)}|${g.print}`, cx - size, cy - size, cx + size, cy + size, 260, (x, y, o) => {
      const [X0, Y0] = [(x - cx) / size, (y - cy) / size];
      const [ct, st] = [Math.cos(0.42), Math.sin(0.42)];
      const [X, Y] = [X0 * ct + Y0 * st, (-X0 * st + Y0 * ct) / 0.46];
      const r = Math.hypot(X, Y);
      if (r > 1) return;
      const an = Math.atan2(Y, X);
      const arm = 0.5 + 0.5 * Math.cos(2 * (an - 3.6 * Math.log(r + 0.045)));
      const lump = 0.72 + 0.28 * Math.sin(an * 11 + r * 31) * Math.sin(r * 47 - an * 5) + 0.2 * Math.sin(r * 90 + an * 17);
      const disk = Math.exp(-r * 3) * (0.22 + 1.1 * arm ** 2.6 * lump) * ease(1, 0.72, r);
      const bulge = Math.exp(-((r / 0.13) ** 2)) + 0.55 * Math.exp(-r * 9);
      const dust = 1 - 0.45 * ease(0.55, 0.95, 0.5 + 0.5 * Math.cos(2 * (an - 3.6 * Math.log(r + 0.045)) + 0.9)) * ease(0.08, 0.2, r);
      const l = (disk * 1.5 + bulge) * dust;
      const warm = clamp(bulge * 1.3, 0, 1);
      const pink = arm > 0.86 && lump > 1.02 && r > 0.2 ? 0.5 : 0;
      o[0] = lerp(lerp(168, 255, warm), 255, Math.max(red, pink));
      o[1] = lerp(lerp(196, 232, warm), 150, Math.max(red, pink * 0.8));
      o[2] = lerp(lerp(255, 190, warm), 110, red);
      if (g.print) o.set([38, 46, 72]);
      o[3] = clamp(l * 1.15, 0, 1);
    }, true);
    const len = clamp(vKms / 1700, 3, 22);
    g.arrow(cx + size * 0.72, cy + size * 0.44, len * 0.8, len * 0.5, 'motion', '', { w: 1.1 });
    // Zwei Spektren übereinander: Labor und Galaxie
    const [x0, w] = [30, 124];
    const nm = (l: number) => x0 + (w * (l - 380)) / (780 - 380);
    const strip = (y: number, z: number, label: string) => {
      const n = 160;
      for (let i = 0; i < n; i++) {
        const l = lerp(380, 780, (i + 0.5) / n);
        g.fillBox(x0 + (w * i) / n, y - 4, x0 + (w * (i + 1.1)) / n, y + 4, g.light(l), l > 700 ? lerp(0.95, 0.25, (l - 700) / 80) : l < 400 ? 0.7 : 0.95);
      }
      for (const l of [410.2, 434, 486.1, 656.3]) {
        const q = nm(l * (1 + z));
        if (q < x0 + w) g.fillBox(q - 0.45, y - 4, q + 0.45, y + 4, '#05070B');
      }
      g.text(x0 - 3, y, label, { size: 3.4, c: 'soft', align: 'right' });
    };
    strip(33, 0, 'im Labor');
    strip(13, zRedshift, 'Galaxie');
    for (const l of [410.2, 434, 486.1, 656.3]) g.line(nm(l), 28.6, Math.min(nm(l * (1 + zRedshift)), x0 + w), 17.4, 'electric', l > 600 ? 0.6 : 0.3, { a: l > 600 ? 1 : 0.6 });
    g.text(nm(656.3), 40.4, '656 nm', { size: 3.4, c: 'soft' });
    const obs = 656.3 * (1 + zRedshift);
    g.text(Math.min(nm(obs), 148), 5.6, `${g.n(obs, 0)} nm`, { size: 3.4, c: 'electric', bold: true });
    head(g, 7, 82, 'entfernt sich mit', `${big(g, vKms)} km/s`);
    fact(g, 7, 65, 'Entfernung', `${g.n(dist * 3.262, 0)} Mio. Lichtjahre`);
    fact(g, 7, 52, 'Alter des Weltalls, grob', `${g.n(hubbleGyr)} Mrd. Jahre`);
    return {
      look: 'Dieselben dunklen Linien wie im Labor, nur alle zum Roten verschoben. Der Raum hat sich gedehnt, während das Licht unterwegs war. Je weiter weg, desto stärker.',
      calc: `v = H_0 \\cdot d = ${tx(h0, 0)}\\,\\tfrac{km/s}{Mpc} \\cdot ${tx(dist, 0)}\\,Mpc = ${tx(vKms, 0)}\\,km/s,\\quad z = \\frac{\\Delta\\lambda}{\\lambda} = ${tx(zRedshift, 3)}`,
    };
  },

  'ast-blackhole': (g, p, s) => {
    const { rsKm = 29.5, deflectDeg = 0, captured = 0 } = s.metrics;
    const b = num(p, 'impactRs', 3.4);
    const gone = captured > 0.5;
    g.night('#070A11', '#030407');
    stars(g, 150, 41);
    // links: Lichtwege von der Seite, Maßstab überall gleich
    const [cx, cy, k] = [40, 47, 4.3];
    const S = ([x, y]: Pt): Pt => [cx + x * k, cy + y * k];
    g.clipRect(g.L, g.B, 86, g.T, () => {
      for (const q of [3, 4.5, 6.5, 9]) for (const sg of [1, -1]) {
        const { pts } = bend(q, 26);
        g.path(pts.map(([x, y]) => S([x, y * sg])), { c: '#9DB7D6', w: 0.28, a: 0.32 });
      }
    });
    g.glow(cx, cy, k * 3.4, '#FF9A3C', 0.35);
    g.circle(cx, cy, k * 1.5, { c: '#FFC98A', w: 0.35, dash: true });
    g.circle(cx, cy, k, { fill: '#000000', c: '#FFB45C', w: 0.35 });
    const ray = bend(b, 26);
    const line = ray.pts.map(S);
    g.line(g.L, cy + b * k, 86, cy + b * k, 'soft', 0.25, { dash: true });
    g.clipRect(g.L, g.B, 88, g.T, () => {
      g.path(line, { c: 'electric', w: 2.6, a: 0.18 });
      g.path(line, { c: 'electric', w: 0.9 });
      const n = line.length;
      for (let i = 0; i < 3; i++) {
        // Lichtpulse laufen in gleichen Wegstücken, nicht in gleichen Winkeln
        const total = line.reduce((a, q, j) => (j ? a + Math.hypot(q[0] - line[j - 1][0], q[1] - line[j - 1][1]) : 0), 0);
        let rest = mod(g.clock * 26 + (i * total) / 3, total);
        for (let j = 1; j < n; j++) {
          rest -= Math.hypot(line[j][0] - line[j - 1][0], line[j][1] - line[j - 1][1]);
          if (rest > 0) continue;
          g.glow(line[j][0], line[j][1], 4, '#FFF3D6', 0.9);
          g.circle(line[j][0], line[j][1], 0.8, { fill: '#FFF8E6' });
          break;
        }
      }
    });
    g.dim(4, cy, 4, cy + b * k, '', 0);
    g.text(6.4, cy + b * k * 0.5, `${g.n(b)} $r_S$`, { size: 3.4, bold: true, align: 'left' });
    g.handle(8, cy + b * k, 3.4, 'y', (_x, y) => ({ impactRs: (y - cy) / k }));
    g.circle(8, cy + b * k, 1.2, { fill: 'electric' });
    g.text(40, 4, 'Lichtwege von der Seite gesehen', { size: 3.4, c: 'soft' });
    // rechts: so sähe es aus der Nähe aus
    const [ix, iy, ik] = [122, 66, 3];
    if (!g.print) g.glow(ix, iy, 40, '#FF8A3C', 0.16);
    pixels(g, 'loch', ix - 44, iy - 28, ix + 44, iy + 28, 460, holeShader(ix, iy, ik, 81));
    g.text(ix, 94, 'mit glühender Gasscheibe, aus der Nähe', { size: 3.4, c: 'soft' });
    head(g, 98, 25, gone ? 'Dieses Licht' : 'Licht wird abgelenkt um', gone ? 'ist gefangen' : `${g.n(deflectDeg, 0)}°`);
    fact(g, 98, 10, 'Radius des Horizonts $r_S$', `${g.n(rsKm)} km`);
    return {
      look: gone ? 'Der Strahl kommt zu nah heran und dreht sich hinein. Unter 2,6 Schwarzschildradien entkommt kein Licht mehr.' : 'Schwerkraft krümmt den Weg des Lichts. Deshalb sieht man rechts sogar die Rückseite der Scheibe, über das Loch hinweggebogen.',
      calc: `r_S = \\frac{2 G M}{c^2} = 2{,}95\\,km \\cdot ${tx(num(p, 'massSolar', 10), 0)} = ${tx(rsKm)}\\,km`,
    };
  },
};
