import { ball, bField, block, charge, display, dot, glass, graph, nucleus, photon, pixels, plot, rod, sun, tones } from '../parts';
import { type Align, clamp, curve, de, type Ink, lerp, mix, mod, num, type Pen, type Pt, RAD, rgba, rnd, TAU } from '../pen';
import { type Scenes, tx } from './index';

type Hex = `#${string}`;

/** Die eine große Zahl im Bild und darunter, was sie bedeutet. */
function lead(g: Pen, x: number, y: number, value: string, label: string, align: Align = 'left', c: Ink = 'electric'): void {
  g.text(x, y, value, { size: 6.8, bold: true, c, align });
  g.text(x, y - 6.4, label, { size: 3.4, c: 'soft', align });
}
const colorOf = (g: Pen, nm: number): Hex => (nm < 385 ? '#9C7BFF' : nm > 760 ? '#A8505A' : g.light(nm));
const lightName = (nm: number): string => (nm < 385 ? 'ultraviolett, unsichtbar' : nm < 440 ? 'violettes Licht' : nm < 490 ? 'blaues Licht' : nm < 565 ? 'grünes Licht' : nm < 590 ? 'gelbes Licht' : nm < 625 ? 'oranges Licht' : nm <= 760 ? 'rotes Licht' : 'infrarot, unsichtbar');

/** Sichtbares Spektrum; `lines` als helle Linien auf Schwarz oder dunkle Linien im Farbband. */
function strip(g: Pen, x1: number, x2: number, y1: number, y2: number, lines: readonly number[], dark: boolean): (nm: number) => number {
  const X = (nm: number) => lerp(x1, x2, (nm - 380) / 370);
  g.lift(0.7, () => g.rect((x1 + x2) / 2, (y1 + y2) / 2, x2 - x1 + 1.6, y2 - y1 + 1.6, { r: 1, fill: '#0A0B0D', c: '#30343A', w: 0.3 }), 0.4);
  g.clipRect(x1, y1, x2, y2, () => {
    if (dark) {
      const n = 150;
      for (let i = 0; i < n; i++) {
        const nm = 380 + (370 * (i + 0.5)) / n;
        const edge = clamp(Math.min(nm - 380, 750 - nm) / 40, 0.12, 1);
        g.fillBox(lerp(x1, x2, i / n), y1, lerp(x1, x2, (i + 1.2) / n), y2, mix('#0A0B0D', g.light(nm), edge));
      }
    }
    for (const nm of lines) {
      const x = X(nm);
      if (dark) g.line(x, y1, x, y2, '#0A0B0D', 0.75);
      else {
        const c = g.light(nm);
        g.fillBox(x - 2.6, y1, x + 2.6, y2, g.grad(x - 2.6, 0, x + 2.6, 0, [rgba(c, 0), rgba(c, 0.5), rgba(c, 0)]));
        g.line(x, y1, x, y2, mix(c, '#ffffff', 0.35), 0.6);
      }
    }
  });
  return X;
}

/** Bindungsenergie pro Kernbaustein in MeV. */
const BINDING: ReadonlyArray<Pt> = [[1, 0], [2, 1.11], [3, 2.7], [4, 7.07], [6, 5.33], [9, 6.46], [12, 7.68], [16, 7.98], [24, 8.26], [40, 8.55], [56, 8.79], [62, 8.795], [84, 8.72], [120, 8.5], [138, 8.39], [165, 8.15], [197, 7.92], [235, 7.59], [238, 7.57]];
const NUCLIDE: Record<string, readonly [number, string]> = { H2: [2, 'Deuterium'], H3: [3, 'Tritium'], He4: [4, 'Helium-4'], C12: [12, 'Kohlenstoff-12'], O16: [16, 'Sauerstoff-16'], Fe56: [56, 'Eisen-56'], Ni62: [62, 'Nickel-62'], U235: [235, 'Uran-235'], U238: [238, 'Uran-238'] };

const DECAY: Record<string, readonly [string, string]> = {
  C14: ['¹⁴C → ¹⁴N + e⁻ + ν̄', 'eine Halbwertszeit sind 5730 Jahre'],
  I131: ['¹³¹I → ¹³¹Xe + e⁻ + ν̄', 'eine Halbwertszeit sind 8 Tage'],
  Rn222: ['²²²Rn → ²¹⁸Po + ⁴He', 'eine Halbwertszeit sind 3,8 Tage'],
  Co60: ['⁶⁰Co → ⁶⁰Ni + e⁻ + ν̄', 'eine Halbwertszeit sind 5,3 Jahre'],
  custom: ['Mutterkern → Tochterkern', 'ausgedachter Stoff'],
};
let ranks: { key: string; r: Float32Array } = { key: '', r: new Float32Array() };
/** Zufällige, aber feste Reihenfolge, in der die Kerne zerfallen (0..1). */
function rankOf(n: number, seed: number): Float32Array {
  const key = `${n}|${seed}`;
  if (ranks.key === key) return ranks.r;
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => rnd(a, seed + 11) - rnd(b, seed + 11));
  const r = new Float32Array(n);
  order.forEach((i, q) => {
    r[i] = (q + 0.5) / n;
  });
  ranks = { key, r };
  return r;
}

export const SCENES: Scenes = {
  'nuc-rutherford': (g, p, s) => {
    const { thetaDeg = 60, rMinFm = 60, d0Fm = 41 } = s.metrics;
    const [b, Z] = [num(p, 'impactFm', 35), num(p, 'targetZ', 79)];
    const k = 0.42;
    const [cx, cy] = [84, 36];
    const A = Z < 21 ? 2 * Z + 1 : Math.round(2.5 * Z);
    const R = 1.25 * Math.cbrt(A) * k;
    // Abstoßung: wird zum Kern hin schnell stärker (1/r)
    const warm = g.dark ? [255, 120, 70] : [214, 74, 40];
    pixels(g, `ruth${Math.round(d0Fm)}${g.dark}${Math.round(g.L)}${Math.round(g.T)}`, g.L, g.B, g.R, g.T, 200, (x, y, o) => {
      const r = Math.hypot(x - cx, y - cy) / k;
      o[0] = warm[0];
      o[1] = warm[1];
      o[2] = warm[2];
      o[3] = clamp((d0Fm / Math.max(r, 6)) ** 1.3 * 0.3 - (g.sketch ? 0.07 : 0), 0, 0.62);
    }, true, 'electron');
    const orbit = (imp: number): { pts: Pt[]; th: number } => {
      const a = d0Fm / 2;
      const m = Math.max(Math.abs(imp), 0.4);
      const e = Math.hypot(1, m / a);
      const th = 2 * Math.atan(a / m);
      const lim = Math.acos(1 / e);
      const axis = (Math.PI + th) / 2;
      const sg = Math.sign(imp) || 1;
      const pts: Pt[] = [];
      for (let i = 0; i <= 240; i++) {
        const u = -1 + (2 * i) / 240;
        const phi = -lim * Math.sin((u * Math.PI) / 2) * 0.99999;
        const r = (a * (e * e - 1)) / (e * Math.cos(phi) - 1);
        if (r < 0 || r > 900) continue;
        pts.push([cx + k * r * Math.cos(axis + phi * -1), cy + sg * k * r * Math.sin(axis + phi * -1)]);
      }
      return { pts: pts.reverse(), th };
    };
    for (const q of [-95, -62, -36, -17, 12, 28, 52, 80, 118]) if (Math.abs(q - b) > 6) g.path(orbit(q).pts, { c: 'soft', w: 0.3, a: 0.34 });
    const { pts, th } = orbit(b);
    const meet: Pt = [cx + (k * b / Math.max(Math.cos(th / 2), 0.02)) * Math.cos((Math.PI + th) / 2), cy + (k * b / Math.max(Math.cos(th / 2), 0.02)) * Math.sin((Math.PI + th) / 2)];
    g.line(g.L, cy, cx - R - 1, cy, 'faint', 0.28, { dash: true });
    g.line(meet[0], meet[1], meet[0] + 34, meet[1], 'faint', 0.3, { dash: true });
    g.path(pts, { c: 'electric', w: 0.95 });
    if (thetaDeg > 4) g.angle(meet[0], meet[1], 11, 0, thetaDeg, '', 'electric');
    // engste Stelle
    const ax = (Math.PI + th) / 2;
    const near: Pt = [cx + k * rMinFm * Math.cos(ax), cy + k * rMinFm * Math.sin(ax)];
    g.line(cx, cy, ...near, 'ink', 0.35, { dash: true });
    if (thetaDeg > 100) g.text((cx + near[0]) / 2 - 1, (cy + near[1]) / 2 - 3.8, `${g.n(rMinFm, 0)} fm`, { size: 3.4 });
    else g.text((cx + near[0]) / 2 + 2.4, (cy + near[1]) / 2 + 0.6, `${g.n(rMinFm, 0)} fm`, { size: 3.4, align: 'left' });
    g.glow(cx, cy, 11, '#FF7A4A', 0.7);
    nucleus(g, cx, cy, Z, A - Z, R / (Math.sqrt(A) * 0.74 + 1), 0.02);
    g.text(cx + 3, cy - 7, Z === 79 ? 'Goldkern' : Z === 13 ? 'Aluminiumkern' : `Kern mit ${Z} Protonen`, { size: 3.4, c: 'soft', align: 'left' });
    // Teilchen: nahe am Kern langsamer (Energieerhaltung)
    let total = 0;
    const times = pts.map((q, i) => {
      if (!i) return 0;
      const r = Math.hypot(q[0] - cx, q[1] - cy) / k;
      total += Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1]) / Math.sqrt(clamp(1 - d0Fm / r, 0.04, 1));
      return total;
    });
    const from = pts.findIndex((q) => q[0] > g.L - 4);
    const goal = lerp(times[Math.max(0, from)], Math.min(total, times[Math.max(0, from)] + 210), mod(g.clock * 0.28, 1));
    const at = pts[Math.max(0, times.findIndex((q) => q >= goal))] ?? pts[0];
    g.glow(at[0], at[1], 6, 'electric', 0.5);
    nucleus(g, at[0], at[1], 2, 2, 1.05);
    g.dim(9, cy, 9, cy + b * k, `$b$ = ${g.n(b, 0)} fm`, -2.4);
    g.handle(16, cy + b * k, 3.4, 'y', (_x, y) => ({ impactFm: (y - cy) / k }));
    g.text(16, cy + b * k + 5, 'Heliumkern', { size: 3.4, c: 'soft', align: 'left' });
    lead(g, 153, 91, `${g.n(thetaDeg, 0)}°`, 'abgelenkt', 'right');
    return {
      look: thetaDeg > 90 ? 'Fast ein Volltreffer: Der Heliumkern prallt zurück. Das geht nur, wenn die ganze Ladung in einem winzigen Kern sitzt.' : thetaDeg > 15 ? 'Je näher der Heliumkern am Atomkern vorbeifliegt, desto stärker wird er abgestoßen. Zieh ihn auf und ab.' : 'So weit weg vom Kern passiert fast nichts. Deshalb fliegen die meisten Teilchen einfach durch das Atom hindurch.',
      calc: `\\tan\\frac{\\theta}{2} = \\frac{d_0}{2b} = \\frac{${tx(d0Fm)}\\,fm}{2 \\cdot ${tx(b, 0)}\\,fm} \\;\\Rightarrow\\; \\theta = ${tx(thetaDeg, 0)}^\\circ`,
    };
  },

  'nuc-bohr': (g, p, s) => {
    const { lambdaNm = 656, deltaEEv = 1.89 } = s.metrics;
    const [m, n] = [Math.round(num(p, 'nUpper', 3)), Math.round(num(p, 'nLower', 2))];
    const emit = p.transitionMode !== 'absorption';
    const [hi, lo] = [Math.max(m, n), Math.min(m, n)];
    const ok = emit ? m > n : m < n;
    const c = colorOf(g, lambdaNm);
    const u = mod(g.clock / 5.2, 1);
    // Anteil des oberen Zustands: ruhig oben, Übergang, ruhig unten
    const q = clamp((u - 0.3) / 0.22, 0, 1);
    const up = !ok ? (m >= n ? 1 : 0) : emit ? 1 - q * q * (3 - 2 * q) : q * q * (3 - 2 * q);
    const [cx, cy, Ra] = [37, 63, 31];
    const scale = 26 / (hi * hi * (hi === 1 ? 2.4 : 1.16));
    const wave = (k: number, r: number) => {
      const top = k * (k - 1);
      return k === 1 ? Math.exp(-r) : (r / top) ** (k - 1) * Math.exp(-(r - top) / k);
    };
    const blue = g.dark ? [96, 176, 255] : [24, 98, 196];
    const [cu, cl] = [Math.sqrt(up), Math.sqrt(1 - up)];
    // Aufenthaltswahrscheinlichkeit der Kreiszustände, im Übergang schwingt die Wolke
    pixels(g, 'live-bohr', cx - Ra, cy - Ra, cx + Ra, cy + Ra, 150, (x, y, o) => {
      const r = Math.hypot(x - cx, y - cy);
      if (r > Ra) return;
      const rho = r / scale;
      const [a, b] = [cu * wave(hi, rho), cl * wave(lo, rho)];
      const d = a * a + b * b + (ok ? 2 * a * b * Math.cos((hi - lo) * Math.atan2(y - cy, x - cx) - g.clock * 5) : 0);
      const v = clamp(d, 0, 1.25);
      o[0] = lerp(blue[0], 255, clamp(v - 0.75, 0, 0.5) * (g.dark ? 1 : 0));
      o[1] = lerp(blue[1], 255, clamp(v - 0.75, 0, 0.5) * (g.dark ? 1 : 0));
      o[2] = blue[2];
      o[3] = clamp(v ** 0.8 * 0.86, 0, 0.92) * clamp((Ra - r) / 4, 0, 1);
    }, false, 'electron');
    for (const k of [lo, hi]) g.circle(cx, cy, Math.min(k * k * scale, Ra), { c: 'soft', w: 0.25, dash: true, a: 0.7 });
    g.glow(cx, cy, 5, 'positive', 0.7);
    ball(g, cx, cy, 1.15, '#D9515F');
    g.text(cx, cy - Ra - 1.6, `Elektron im Zustand n = ${up > 0.5 ? hi : lo}`, { size: 3.4, c: 'soft' });
    // Energieleiter, maßstäblich
    const [x1, x2, y0, H] = [92, 122, 31, 60];
    const Y = (k: number) => y0 + H * (1 - 1 / (k * k));
    g.fillBox(x1, y0 + H, x2, y0 + H + 4, g.vgrad(y0 + H + 4, y0 + H, [rgba(g.col('soft'), 0), rgba(g.col('soft'), 0.3)]));
    g.arrow(x1 - 5, y0, 0, H + 3, 'soft', '', { w: 0.36 });
    g.text(x1 - 7, y0 + H + 1, 'Energie', { size: 3.4, c: 'soft', align: 'right' });
    const LY = [0, 31, 66, 73.6, 80, 86.4, 92.8];
    for (let k = 1; k <= 6; k++) {
      const on = k === hi || k === lo;
      g.line(x1, Y(k), x2, Y(k), on ? 'ink' : 'soft', on ? 0.75 : 0.35);
      g.path([[x2, Y(k)], [x2 + 4, LY[k]], [x2 + 6, LY[k]]], { c: 'faint', w: 0.25 });
      g.text(x2 + 7.4, LY[k], `n = ${k}`, { size: on ? 4.2 : 3.4, bold: on, c: on ? 'ink' : 'soft', align: 'left' });
      g.text(158, LY[k], `${g.n(-13.6 / (k * k), k === 1 ? 1 : 2)} eV`, { size: 3.4, c: 'soft', align: 'right' });
      const [a, b] = k > lo ? [k, lo] : [hi, k];
      g.tap(x2 + 14, LY[k], 3.2, emit ? { nUpper: a, nLower: b } : { nUpper: b, nLower: a });
    }
    if (ok) {
      const x = 104;
      g.arrow(x, emit ? Y(hi) : Y(lo), 0, (Y(hi) - Y(lo)) * (emit ? -1 : 1), c, '', { w: 1.1 });
      if (hi - lo > 0) g.text(x + 3, clamp((Y(hi) + Y(lo)) / 2, 34, Y(hi) - (Y(hi) - Y(lo) < 7 ? 9 : 0)), `${g.n(deltaEEv, 2)} eV`, { size: 4.2, bold: true, c, align: 'left' });
      charge(g, 96, lerp(Y(lo), Y(hi), up), 1.4, '-');
    }
    // Spektrum mit der Linie
    const X = strip(g, 10, 150, 7, 14, [656.3, 486.1, 434, 410.2], false);
    const lx = clamp(X(lambdaNm), 6, 154);
    if (ok) {
      const seen = lambdaNm >= 380 && lambdaNm <= 750;
      if (seen) g.glow(lx, 10.5, 9, c, 0.9);
      const f = clamp((emit ? (u - 0.42) / 0.4 : u / 0.34), 0, 1);
      const [sx, sy] = [cx + 12, cy - 16];
      if (f > 0 && f < 1) {
        const [ax, ay, bx, by] = emit ? [sx, sy, seen ? lx : lambdaNm < 385 ? -6 : 166, seen ? 16 : 22] : [-4, cy + 20, cx - 6, cy + 3];
        photon(g, lerp(ax, bx, f), lerp(ay, by, f), Math.atan2(by - ay, bx - ax) / RAD, 13, clamp(lambdaNm / 150, 1.6, 6), c, 1.6, clamp(Math.min(f, 1 - f) * 8, 0, 1));
      }
      const num0 = `${g.n(lambdaNm, 0)} nm`;
      const half = g.textWidth(num0, 6.8, true) / 2;
      const tx0 = clamp(lx, 10 + half, 150 - half);
      g.text(tx0, 21.6, num0, { size: 6.8, bold: true, c: 'electric' });
      g.text(tx0 + (lx > 100 ? -half - 3 : half + 3), 21.2, lightName(lambdaNm), { size: 3.4, c: 'soft', align: lx > 100 ? 'right' : 'left' });
    }
    return {
      look: !ok ? (m === n ? 'Beide Stufen sind gleich. Ohne Sprung gibt es kein Licht.' : emit ? 'Licht entsteht nur beim Sprung nach unten. Wähle eine höhere Startstufe.' : 'Beim Verschlucken von Licht geht es nach oben. Wähle eine höhere Zielstufe.') : emit ? `Das Elektron fällt von Stufe ${hi} auf Stufe ${lo}. Der Unterschied an Energie kommt als ein Lichtteilchen heraus.` : `Das Lichtteilchen passt genau und hebt das Elektron von Stufe ${lo} auf Stufe ${hi}.`,
      calc: ok ? `\\lambda = \\frac{h c}{\\Delta E} = \\frac{1240\\,eV\\,nm}{${tx(deltaEEv, 2)}\\,eV} = ${tx(lambdaNm, 0)}\\,nm` : undefined,
    };
  },

  'nuc-spectroscopy': (g, p, s) => {
    const mode = String(p.mode);
    const el = mode === 'mystery' ? '?' : String(p.element);
    const LINES: Record<string, readonly number[]> = { H: [410.2, 434, 486.1, 656.3], He: [447.1, 471.3, 492.2, 501.6, 587.6, 667.8, 706.5], Na: [589, 589.6], Hg: [404.7, 435.8, 546.1, 577, 579.1], Sun: [410.2, 434, 486.1, 517.3, 527, 589, 589.6, 656.3, 686.7] };
    const NAME: Record<string, string> = { H: 'Wasserstoff', He: 'Helium', Na: 'Natrium', Hg: 'Quecksilber', Sun: 'Sonnenlicht', '?': 'Welches Gas ist das?' };
    const GLOW: Record<string, Hex> = { H: '#FF7FB0', He: '#FFB48E', Na: '#FFA62B', Hg: '#BFD9FF', Sun: '#FFE9B0', '?': '#FFB48E' };
    const lines = mode === 'mystery' ? LINES.He : (LINES[el] ?? LINES.H);
    const solved = (s.metrics.mysterySolved ?? 0) > 0.5;
    const dark = mode === 'absorption';
    const quiz = mode === 'mystery';
    const [y1, y2] = quiz ? [30, 42] : [12, 30];
    const y = 72;
    // Prisma und Fächer
    const [px, py] = [46, y - 3];
    const [sx1, sx2] = [56, 152];
    const fan = (nm: number): Pt => [lerp(sx1, sx2, (nm - 380) / 370), y2 + 1];
    const inP: Pt = [px - 5.2, y - 1];
    const outP: Pt = [px + 5, y - 5];
    if (dark) {
      const n = 74;
      for (let i = 0; i < n; i++) {
        const [a, b] = [fan(380 + (370 * i) / n), fan(380 + (370 * (i + 1.1)) / n)];
        const c = g.light(380 + (370 * (i + 0.5)) / n);
        g.path([outP, a, b], { fill: c, a: g.dark ? 0.34 : 0.5, close: true });
      }
      for (const nm of lines) g.line(...outP, ...fan(nm), g.dark ? '#0A0B0D' : '#30343A', 0.4, { a: 0.55 });
    } else for (const nm of lines) {
      const e = fan(nm);
      if (g.dark) g.line(...outP, ...e, g.light(nm), 1.8, { a: 0.22 });
      g.line(...outP, ...e, g.light(nm), 0.6);
    }
    const beamC: Hex = dark ? (g.dark ? '#FFF6E0' : '#D9C58C') : GLOW[el];
    g.line(14, y, ...inP, beamC, 2.6, { a: 0.25 });
    g.line(14, y, ...inP, beamC, 0.9);
    g.line(...inP, ...outP, beamC, 0.9, { a: 0.7 });
    const tri: Pt[] = [[px, py + 14], [px + 14, py - 10], [px - 14, py - 10]];
    g.lift(0.8, () => g.path(tri, { fill: g.grad(px - 14, py - 10, px + 10, py + 12, [rgba('#BFE3FA', 0.34), rgba('#7DB9E0', 0.14), rgba('#E9F6FF', 0.42)]), close: true }), 0.25);
    g.path(tri, { c: g.dark ? '#A9D6F2' : '#4B86AC', w: 0.4, close: true });
    g.text(px, py + 18, 'Prisma', { size: 3.4, c: 'soft' });
    // Lichtquelle
    if (el === 'Sun') sun(g, 9, y, 8);
    else if (dark) {
      g.glow(5, y, 17, '#FFF0C8', 0.8);
      ball(g, 5, y, 4, '#FFF3D0');
      glass(g, 18, y, 13, 15, { tint: GLOW[el] });
      g.glow(18, y, 9, GLOW[el], 0.25);
      g.text(18, y + 11.4, `Gas: ${NAME[el]}`, { size: 3.4, c: 'soft' });
    } else {
      g.glow(13, y, 24, GLOW[el], 0.85);
      block(g, 13, y + 17, 7, 5, 'dark', { r: 0.8 });
      block(g, 13, y - 17, 7, 5, 'dark', { r: 0.8 });
      glass(g, 13, y, 6, 30, { r: 2.6, tint: GLOW[el] });
      g.rect(13, y, 2.3, 27, { r: 1.1, fill: g.vgrad(y + 14, y - 14, [mix(GLOW[el], '#ffffff', 0.35), mix(GLOW[el], '#ffffff', 0.75), mix(GLOW[el], '#ffffff', 0.35)]) });
    }
    block(g, 28.5, y + 9.5, 2.2, 17, 'dark', { r: 0.3, side: true });
    block(g, 28.5, y - 9.5, 2.2, 17, 'dark', { r: 0.3, side: true });
    g.text(28.5, y - 21.4, 'Spalt', { size: 3.4, c: 'soft' });
    const X = strip(g, sx1, sx2, y1, y2, lines, dark);
    if (!quiz) for (const nm of [400, 500, 600, 700]) g.text(X(nm), y1 - 4.4, `${nm} nm`, { size: 3.4, c: 'soft' });
    if (quiz) {
      const own = String(p.guess);
      ['H', 'He', 'Na', 'Hg'].forEach((k, i) => {
        const x = 12 + i * 35;
        const on = own === k;
        if (on) g.rect(x + 15.5, 13.4, 34, 19, { r: 2, c: solved ? 'motion' : 'electric', w: 0.5 });
        strip(g, x + 1, x + 30, 12.6, 19, LINES[k], false);
        g.text(x + 15.5, 7.8, NAME[k], { size: 3.4, bold: on, c: on ? 'ink' : 'soft' });
        g.tap(x + 15.5, 13, 8, { guess: k });
      });
    }
    g.text(153, 91, quiz && solved ? 'Richtig: Helium' : NAME[el], { size: 6.8, bold: true, c: quiz && solved ? 'motion' : 'electric', align: 'right' });
    g.text(153, 84.6, quiz ? 'Tippe unten das passende Muster an' : dark ? (el === 'Sun' ? 'einzelne Farben fehlen' : 'verschluckt genau diese Farben') : 'leuchtet nur in diesen Farben', { size: 3.4, c: 'soft', align: 'right' });
    return {
      look: quiz ? (solved ? 'Helium! Jeder Stoff hat sein eigenes Muster, wie einen Fingerabdruck.' : 'Vergleiche die Linien oben mit den vier Mustern unten. Nur eines passt genau.') : dark ? (el === 'Sun' ? 'Im Sonnenlicht fehlen einzelne Farben. Gase in der Sonnenhülle haben sie verschluckt, daran erkennt man, woraus die Sonne besteht.' : 'Das Gas verschluckt genau die Farben, die es selbst aussenden könnte.') : 'Das Prisma fächert das Licht auf. Leuchtendes Gas zeigt nur einzelne Linien, und jeder Stoff hat andere.',
      calc: `E = \\frac{h c}{\\lambda} = \\frac{1240\\,eV\\,nm}{${tx(lines[0], 0)}\\,nm} = ${tx(1240 / lines[0], 2)}\\,eV`,
    };
  },

  'nuc-franck-hertz': (g, p, s) => {
    const { uAccel: U = 12.5, eExcite: E = 4.9, numCollisions: k = 0, uHeater = 6, iNow = 0 } = s.metrics;
    const Ur = num(p, 'uRetard', 1.5);
    const hg = p.gas !== 'Ne';
    const on = uHeater >= 2.2;
    const c: Hex = hg ? '#9C7BFF' : '#FF6B35';
    const [xk, xg, xa, y] = [19, 88, 99, 74];
    const rest = U - k * E;
    const pass = on && rest > Ur;
    // Glasröhre
    g.lift(0.9, () => g.rect(57, y, 100, 32, { r: 14, fill: g.dark ? '#0E1318' : '#F4F8FA', c: g.dark ? '#5F7688' : '#8AA3B4', w: 0.5 }), 0.35);
    if (on) for (let i = 1; i <= k; i++) {
      const x = lerp(xk + 2, xg, (i * E) / Math.max(U, 0.1));
      g.clipRect(20, y - 15.6, 98, y + 15.6, () => {
        g.ctx.save();
        g.ctx.translate(g.X(x), g.Y(y));
        g.ctx.scale(0.42, 1);
        g.ctx.translate(-g.X(x), -g.Y(y));
        g.glow(x, y, 17, c, 0.95);
        g.ctx.restore();
      });
    }
    // Gasatome
    for (let i = 0; i < 46; i++) ball(g, lerp(24, 86, rnd(i, 3)), lerp(y - 12.5, y + 12.5, rnd(i, 4)), 0.85, hg ? '#8E98A6' : '#C58C72', 0.55);
    g.glow(16, y, 12, '#FF8A2B', on ? clamp((uHeater - 1.6) / 5, 0.1, 1) : 0.05);
    g.path(curve((t) => [15.4 + 1.5 * Math.sin(t * TAU * 5), lerp(y - 8, y + 8, t)], 70), { c: on ? '#FFB063' : '#7A5B45', w: 0.75 });
    for (let i = -7; i <= 7; i++) if (i % 1 === 0) g.line(xg, y + i * 2 - 0.55, xg, y + i * 2 + 0.55, '#C6CCD2', 0.7);
    block(g, xa + 1, y, 2.4, 22, 'steel', { r: 0.4, side: true });
    // Elektronen: Tempo folgt aus der Energie an dieser Stelle
    const N = 160;
    const T: number[] = [0];
    const En = (f: number) => mod(U * f, E) + (U * f >= E * k && f > 0.999 ? 0 : 0);
    for (let i = 1; i <= N; i++) T.push(T[i - 1] + 1 / Math.sqrt(En(i / N) + 0.35));
    if (on) for (let i = 0; i < 9; i++) {
      const t = mod(g.clock * 0.34 + i / 9, 1) * (T[N] * 1.12);
      const j = T.findIndex((q) => q >= t);
      const yy = y + (rnd(i, 9) - 0.5) * 19;
      if (j >= 0) charge(g, lerp(xk, xg, j / N), yy, 1.25, '-');
      else {
        const q = (t - T[N]) / (T[N] * 0.12);
        charge(g, pass ? lerp(xg, xa - 1, q) : xg + 6 * clamp(rest / Ur, 0.1, 1) * 4 * q * (1 - q), yy, 1.25, '-');
      }
    }
    g.text(16, y + 20, 'Glühdraht', { size: 3.4, c: 'soft' });
    g.text(xg - 3, y + 20, 'Gitter', { size: 3.4, c: 'soft' });
    g.text(107, y + 20, 'Auffänger', { size: 3.4, c: 'soft' });
    g.text(52, y + 20, hg ? 'Quecksilberdampf' : 'Neongas', { size: 3.4, c: 'soft' });
    // Energie entlang der Röhre, genau darunter
    const P = plot(g, xk, 15, xg - xk, 30, { x: [0, 1], y: [0, E * 1.25], yn: [0, E], digits: 1 });
    g.text(xk + 1.8, 50.6, 'Energie eines Elektrons in eV', { size: 3.4, c: 'soft', align: 'left' });
    g.text(xg, 9.6, 'Weg durch die Röhre', { size: 3.4, c: 'soft', align: 'right' });
    const saw: Pt[] = [P(0, 0)];
    for (let i = 1; i <= k; i++) {
      const f = (i * E) / U;
      saw.push(P(f, E), P(f, 0));
      g.line(P(f, 0)[0], P(f, 0)[1], P(f, 0)[0], y - 15, c, 0.3, { dash: true, a: 0.7 });
    }
    if (on) {
      saw.push(P(1, rest));
      g.path(saw, { c: 'electric', w: 1 });
      dot(g, P(1, rest), pass ? 'motion' : 'lorentz', 1.3);
    }
    // Strom über Spannung
    const pts = s.plot?.series?.[0]?.points ?? [];
    const uMax = hg ? (s.plot?.xMax ?? 30) : 78;
    const Q = plot(g, 118, 15, 34, 30, { x: [0, uMax], y: [0, 12], xn: hg ? [0, 10, 20] : [0, 20, 40, 60], xt: 'Volt', yt: 'Strom am Auffänger' });
    if (pts.length > 1) g.path(pts.map((q) => Q(q[0], Math.min(q[1], 12))), { c: 'soft', w: 0.7 });
    dot(g, Q(U, clamp(iNow, 0, 12)), 'electric', 1.6);
    g.handle(...Q(U, clamp(iNow, 0, 12)), 3.2, 'x', (x) => ({ uAccel: ((x - 118) / 34) * uMax }));
    lead(g, 153, 91, `${g.n(E, 1)} eV`, 'nimmt jedes Atom auf', 'right');
    g.text(153, 78, on ? `bei ${g.n(U, 1)} V: ${k === 1 ? '1 Zone' : `${k} Zonen`}` : 'Draht zu kalt', { size: 3.4, c: 'soft', align: 'right' });
    if (hg && k > 0) g.text(153, 72, 'Licht ist UV, unsichtbar', { size: 3.4, c: 'soft', align: 'right' });
    return {
      look: !on ? 'Der Glühdraht ist zu kalt, es kommen keine Elektronen heraus. Erhöhe die Heizspannung.' : k === 0 ? 'Die Elektronen sind noch zu langsam. Sie prallen von den Atomen ab, ohne Energie zu verlieren.' : pass ? `Immer wenn ein Elektron ${de(E, 1)} eV gesammelt hat, gibt es alles an ein Atom ab und startet neu. Das Atom leuchtet auf.` : 'Kurz vor dem Gitter haben die Elektronen ihre Energie abgegeben. Sie schaffen es nicht zum Auffänger, der Strom bricht ein.',
      calc: `\\Delta E = e \\cdot ${tx(E)}\\,V = ${tx(E)}\\,eV \\;\\Rightarrow\\; \\lambda = \\frac{1240\\,eV\\,nm}{${tx(hg ? E : 2.03, hg ? 1 : 2)}\\,eV} = ${tx(1240 / (hg ? E : 2.03), 0)}\\,nm`,
    };
  },

  'nuc-well': (g, p, s) => {
    const { eEv = 6, n = 2, lNm = 0.5 } = s.metrics;
    const kind = String(p.particleKind);
    const w = 30 + lNm * 38;
    const cx = 50;
    const [x1, x2] = [cx - w / 2, cx + w / 2];
    const e1 = eEv / (n * n);
    const Y = (k: number) => 24 + (k * k * 62) / 36;
    const small = e1 < 0.01;
    const unit = (v: number, d = 2) => (small ? `${g.n(v * 1000, d)} meV` : `${g.n(v, d)} eV`);
    // Topf
    for (const sd of [-1, 1]) block(g, cx + sd * (w / 2 + 3), 55, 6, 78, 'dark', { r: 0.6, side: true });
    g.fillBox(x1, 16, x2, 94, g.grad(x1, 0, x2, 0, [rgba('#6FA8DC', 0.16), rgba('#6FA8DC', 0.03), rgba('#6FA8DC', 0.16)]));
    for (let k = 1; k <= 6; k++) {
      const on = k === n;
      g.line(x1, Y(k), x2, Y(k), on ? 'ink' : 'soft', on ? 0.4 : 0.28, { a: on ? 0.9 : 0.6 });
      g.text(x2 + 8, Y(k) + (k === 1 ? -1.4 : k === 2 ? 0.8 : 0), `n = ${k}`, { size: 3.4, bold: on, c: on ? 'ink' : 'soft', align: 'left' });
      g.tap(x2 + 13, Y(k) + (k === 1 ? -1.4 : k === 2 ? 0.8 : 0), 2.9, { quantumN: k });
    }
    // Welle auf ihrer Stufe
    const amp = n === 1 ? 4.4 : 5.2;
    const psi = (t: number) => Math.sin(n * Math.PI * t);
    const now = Math.cos(g.clock * (1.6 + n * 0.5));
    const shape = (q: number) => curve((t) => [lerp(x1, x2, t), Y(n) + amp * q * psi(t)], 140);
    g.path([...shape(1), ...shape(-1).reverse()], { fill: 'electric', a: 0.14, close: true });
    if (g.dark) g.path(shape(now), { c: 'electric', w: 2.6, a: 0.22 });
    g.path(shape(now), { c: 'electric', w: 1 });
    // Wolke: wo man das Teilchen findet
    const col = g.dark ? [255, 190, 92] : [196, 112, 0];
    pixels(g, `well${n}|${Math.round(w * 4)}|${g.dark}`, x1, 4, x2, 13, 260, (x, y, o) => {
      const t = (x - x1) / w;
      o[0] = col[0];
      o[1] = col[1];
      o[2] = col[2];
      o[3] = clamp(psi(t) ** 2 * Math.exp(-(((y - 8.5) / 2.6) ** 2)), 0, 1);
    }, false, 'electron');
    g.text(x2 + 8, 8.5, 'hier findet man es am ehesten', { size: 3.4, c: 'soft', align: 'left' });
    g.handle(x2 + 3, 55, 5, 'x', (x) => ({ wellWidthNm: ((x - 3 - cx) * 2 - 30) / 38 }));
    g.dim(x1, 97, x2, 97, '', 0);
    g.text(x2 + 8, 96.6, `${g.n(lNm, 2)} nm breit`, { size: 3.4, c: 'soft', align: 'left' });
    lead(g, 155, 74, unit(eEv), `Energie auf Stufe ${n}`, 'right');
    const jump = (2 * n + 1) * e1;
    const nm = 1240 / Math.max(jump, 1e-9);
    if (kind === 'dye') {
      const c = colorOf(g, nm);
      g.glow(143, 44, 13, c, 0.8);
      ball(g, 143, 44, 6, c);
      g.text(155, 32, `Sprung nach oben: ${g.n(nm, 0)} nm`, { size: 3.4, c: 'soft', align: 'right' });
      if (n < 6) g.arrow(x1 + 5, Y(n), 0, Y(n + 1) - Y(n), c, '', { w: 0.9 });
    } else {
      g.text(155, 58, `${n * n}-mal so viel wie auf Stufe 1`, { size: 3.4, c: 'soft', align: 'right' });
      g.text(155, 51.6, kind === 'proton' ? 'Proton, 1836-mal schwerer' : 'Elektron', { size: 3.4, c: 'soft', align: 'right' });
    }
    return {
      look: kind === 'dye' ? 'In langen Farbstoffmolekülen ist das Elektron wie in einem Kasten eingesperrt. Die Länge bestimmt, welche Farbe verschluckt wird.' : n === 1 ? 'Selbst auf der untersten Stufe ist die Energie nicht null. Ein eingesperrtes Teilchen kann nie ganz still sitzen.' : `Nur Wellen, die genau in den Kasten passen, sind erlaubt: hier ${n} halbe Wellen. Deshalb gibt es feste Energiestufen.`,
      calc: `E_{${n}} = \\frac{h^2}{8 m L^2} \\cdot ${n}^2 = ${tx(small ? e1 * 1000 : e1, 2)}\\,${small ? 'meV' : 'eV'} \\cdot ${n * n} = ${tx(small ? eEv * 1000 : eEv, 2)}\\,${small ? 'meV' : 'eV'}`,
    };
  },

  'nuc-laser': (g, p, s) => {
    const { n2 = 0.5, photons = 0, lasing = 0, inversion = 0 } = s.metrics;
    const nm = num(p, 'laserNm', 633);
    const pump = num(p, 'pumpRate', 1);
    const on = lasing > 0.5;
    const c = g.light(nm);
    const [x1, x2, y] = [24, 116, 66];
    const power = on ? clamp(0.35 + photons * 0.9, 0.35, 1) : 0;
    // Strahl nach außen
    if (on) {
      g.glow(x2 + 24, y, 26, c, 0.5 * power);
      g.fillBox(x2 + 2, y - 3, g.R, y + 3, g.vgrad(y + 3, y - 3, [rgba(c, 0), rgba(c, 0.9 * power), rgba(mix(c, '#ffffff', g.dark ? 0.75 : 0.15), power), rgba(c, 0.9 * power), rgba(c, 0)]));
    }
    // Pumplampe
    g.glow((x1 + x2) / 2, 45, 34, '#FFE9A8', 0.35 * clamp(pump / 1.5, 0, 1));
    block(g, (x1 + x2) / 2, 44, 74, 5, 'dark', { r: 2.4 });
    g.rect((x1 + x2) / 2, 44, 68, 2.6, { r: 1.3, fill: mix('#6B6250', '#FFF6D2', clamp(pump / 1.3, 0, 1)) });
    for (let i = 0; i < 7; i++) g.arrow(36 + i * 11.4, 48.4 + 1.2 * mod(g.clock + i * 0.4, 1), 0, 4.4, '#E5A92E', '', { w: 0.6, a: clamp(pump, 0.2, 1) });
    // Röhre
    g.rect((x1 + x2) / 2, y, x2 - x1 - 6, 20, { r: 3, fill: g.dark ? '#11161B' : '#F3F7F9' });
    if (on) g.fillBox(x1 + 2, y - 4, x2 - 2, y + 4, g.vgrad(y + 4, y - 4, [rgba(c, 0), rgba(c, 0.75 * power), rgba(mix(c, '#ffffff', g.dark ? 0.6 : 0.1), 0.9 * power), rgba(c, 0.75 * power), rgba(c, 0)]));
    const M = 44;
    for (let i = 0; i < M; i++) {
      const [ax, ay] = [lerp(x1 + 7, x2 - 7, ((i % 11) + 0.5 + (rnd(i, 2) - 0.5) * 0.5) / 11), y - 7.4 + (Math.floor(i / 11) + 0.5) * 3.7 + (rnd(i, 5) - 0.5) * 1.2];
      const hot = rnd(i, Math.floor(g.clock * 1.4 + rnd(i, 8) * 3)) < n2;
      if (hot) g.glow(ax, ay, 3.2, '#FFC857', 0.75);
      ball(g, ax, ay, 1.15, hot ? '#FFC857' : '#6F7884');
    }
    // Photonen: im Gleichtakt oder kreuz und quer
    if (on) for (let i = 0; i < 4; i++) {
      const q = mod(g.clock * 0.55 + i / 4, 1);
      const back = i % 2 === 1;
      photon(g, back ? lerp(x2 - 10, x1 + 10, q) : lerp(x1 + 10, x2 - 10, q), y, back ? 180 : 0, 13, clamp(nm / 170, 2.4, 4.2), g.dark ? '#ffffff' : mix(c, '#000000', 0.25), 1.8, 0.75);
    } else for (let i = 0; i < Math.round(2 + pump * 6); i++) {
      const q = mod(g.clock * 0.4 + rnd(i, 4), 1);
      const a = rnd(i, 7) * 360;
      const [ax, ay] = [lerp(38, 102, rnd(i, 6)), y];
      photon(g, ax + 26 * q * Math.cos(a * RAD), ay + 26 * q * Math.sin(a * RAD), a, 6, clamp(nm / 190, 2.2, 4), c, 1, clamp((1 - q) * 2, 0, 0.9));
    }
    glass(g, (x1 + x2) / 2, y, x2 - x1 - 6, 20, { r: 3 });
    block(g, x1 - 1.6, y, 3.4, 26, 'alu', { r: 0.5, side: true });
    g.rect(x2 + 1.4, y, 2.6, 26, { r: 0.5, fill: g.grad(x2, 0, x2 + 2.8, 0, [rgba('#E6F2FA', 0.85), rgba('#8FB4CC', 0.5)]), c: '#7D98AA', w: 0.25 });
    g.text(x1 - 4, y - 16.6, 'Spiegel', { size: 3.4, c: 'soft' });
    g.text(x2 + 20, y - 16.6, 'lässt etwas Licht durch', { size: 3.4, c: 'soft' });
    // Besetzung der zwei Stufen
    const B = 20;
    const up = Math.round(B * n2);
    const [lx, lw] = [48, 66];
    for (const [yy, cnt, label, hot] of [[24, up, 'angeregt', true], [9, B - up, 'Grundzustand', false]] as const) {
      g.line(lx, yy, lx + lw, yy, 'soft', 0.5);
      g.text(lx - 3, yy + 2.4, label, { size: 3.4, c: 'soft', align: 'right' });
      for (let i = 0; i < cnt; i++) ball(g, lx + 2 + i * 3.25, yy + 1.9, 1.45, hot ? '#FFC857' : '#6F7884');
    }
    g.text(lx + lw + 5, 18.6, inversion > 0 ? 'oben sind mehr' : 'unten sind mehr', { size: 4.2, bold: true, align: 'left', c: inversion > 0 ? 'motion' : 'soft' });
    lead(g, 8, 93, on ? 'Laser an' : 'nur schwaches Leuchten', on ? `${de(nm, 0)} nm, alle Wellen im Gleichtakt` : 'Licht geht in alle Richtungen');
    return {
      look: on ? 'Mehr Atome sind angeregt als nicht. Jedes Lichtteilchen löst ein zweites aus, das genau im gleichen Takt mitläuft.' : 'Noch sind zu wenige Atome angeregt. Dreh die Pumpe auf, bis oben mehr Atome sind als unten.',
      calc: `N_2 - N_1 = ${tx(n2 * 100, 0)}\\,\\% - ${tx((1 - n2) * 100, 0)}\\,\\% = ${tx(inversion * 100, 0)}\\,\\% \\;${inversion > 0 ? '> 0' : '< 0'}`,
    };
  },

  'nuc-radiation': (g, p, s) => {
    const { totalRate = 0, tAlpha = 0, tBeta = 0, tGamma = 1, dHalfMm = 0 } = s.metrics;
    const type = String(p.radType);
    const ab = String(p.absorber);
    const d = num(p, 'thicknessMm', 4);
    const b = num(p, 'bField', 350) / 350;
    const y = 58;
    const MATS = { paper: ['Papier', 'white'], alu: ['Aluminium', 'alu'], lead: ['Blei', 'iron'] } as const;
    const thick = ab === 'none' ? 0 : ab === 'paper' ? 0.9 : 1.6 + d * 0.62;
    const [xf, xt, xw, xd] = [36, 68, 90, 122];
    // Magnetfeld
    g.fillBox(xf, 32, xt, 84, 'magnetic', 0.06 + 0.05 * clamp(b, 0, 1));
    if (b > 0.03) bField(g, xf, 32, xt, 84, true, clamp(0.25 + b * 0.35, 0, 0.8), 10.6);
    g.text((xf + xt) / 2, 87.6, b > 0.03 ? 'Magnetfeld' : 'Magnetfeld aus', { size: 3.4, c: 'soft' });
    const way = (bend: number) => (x: number) => {
      const q = clamp(x - xf, 0, xt - xf);
      const L = xt - xf;
      return y + bend * b * ((q * q) / (L * L)) + (x > xt ? (2 * bend * b * (x - xt)) / L : 0);
    };
    const beams = [
      { k: 'alpha', f: way(1), t: tAlpha, c: 'positive' as Ink, n: 'Alpha: Heliumkern' },
      { k: 'beta', f: way(-5.6), t: tBeta, c: 'electron' as Ink, n: 'Beta: Elektron' },
      { k: 'gamma', f: way(0), t: tGamma, c: '#C9A227' as Ink, n: 'Gamma: Lichtteilchen' },
    ].filter((q) => type === 'all' || type === q.k);
    for (const q of beams) {
      const stop = ab === 'none' ? xd : xw;
      g.path(curve((t) => { const x = lerp(24, stop, t); return [x, q.f(x)]; }, 50), { c: q.c, w: 0.5, a: 0.5 });
      if (ab !== 'none' && q.t > 0.02) g.path(curve((t) => { const x = lerp(xw + thick, xd, t); return [x, q.f(x)]; }, 12), { c: q.c, w: 0.5, a: 0.5 * q.t });
      const N = 6;
      for (let i = 0; i < N; i++) {
        const u = mod(g.clock * (q.k === 'alpha' ? 0.3 : 0.55) + i / N, 1);
        const x = lerp(24, xd, u);
        const id = Math.floor(g.clock * (q.k === 'alpha' ? 0.3 : 0.55) + i / N) * 7 + i;
        if (ab !== 'none' && x > xw + 0.4 * thick && rnd(id, 5) > q.t) continue;
        const [px, py] = [x, q.f(x)];
        if (q.k === 'alpha') nucleus(g, px, py, 2, 2, 0.95);
        else if (q.k === 'beta') charge(g, px, py, 1.25, '-');
        else photon(g, px, py, 0, 7, 1.7, q.c, 1.2);
      }
    }
    // Quelle im Bleiblock
    block(g, 14, y + 10, 22, 15, 'iron', { r: 1 });
    block(g, 14, y - 10, 22, 15, 'iron', { r: 1 });
    block(g, 5, y, 4.4, 6, 'iron', { r: 0.3 });
    g.glow(10, y, 6, '#9BE36B', 0.8);
    ball(g, 10, y, 1.9, '#9BE36B');
    g.text(14, y - 21, 'Quelle in Blei', { size: 3.4, c: 'soft' });
    // Platte
    if (ab !== 'none') {
      const [name, mat] = MATS[ab as keyof typeof MATS] ?? MATS.alu;
      block(g, xw + thick / 2, 56, thick, 56, mat, { r: 0.3, side: true });
      g.text(xw + thick / 2, 87.6, ab === 'paper' ? name : `${name}, ${g.n(d, 1)} mm`, { size: 3.4, c: 'soft' });
      if (ab !== 'paper') g.handle(xw + thick, 56, 4, 'x', (x) => ({ thicknessMm: (x - xw - 1.6) / 0.62 }));
      for (const q of beams) if (q.t < 0.5) g.glow(xw, q.f(xw), 5, q.c, 0.7);
    }
    // Umschalter unter dem Strahl
    const opts = [['none', 'nichts'], ['paper', 'Papier'], ['alu', 'Aluminium'], ['lead', 'Blei']] as const;
    opts.forEach(([v, t], i) => {
      const x = 22 + i * 25;
      const on = v === ab;
      g.rect(x, 9, 23, 7.4, { r: 3.7, fill: on ? 'electric' : 'hair', a: on ? 1 : 0.6 });
      g.text(x, 9, t, { size: 3.4, bold: on, c: on ? (g.dark ? '#1A1206' : '#FFFFFF') : 'ink', halo: false });
      g.tap(x, 9, 6, { absorber: v });
    });
    // Zählrohr
    g.lift(0.9, () => g.rect(136, 54, 28, 44, { r: 4, fill: g.vgrad(76, 32, tones('copper').slice(0, 3)) }));
    g.rect(124, 54, 2.4, 40, { r: 0.6, fill: '#DDEBF3', c: '#7D98AA', w: 0.25 });
    rod(g, 127, 54, 149, 54, 0.8, 'steel');
    g.text(137, 87.6, 'Zählrohr', { size: 3.4, c: 'soft' });
    const click = totalRate > 5 && rnd(Math.floor(g.clock * clamp(totalRate / 120, 1, 14)), 3) > 0.45;
    if (click) g.glow(135, 54, 12, '#FFD36B', 0.8);
    display(g, 137, 20, 32, g.hide ? '?' : de(totalRate, 0), { h: 9, c: '#FFC45E' });
    g.text(137, 11.4, 'Treffer pro Minute', { size: 3.4, c: 'soft' });
    beams.forEach((q, i) => {
      const x = 8 + (type === 'all' ? i * 37 : 0);
      g.circle(x, 95, 1.3, { fill: q.c });
      g.text(x + 3, 95, q.n, { size: 3.4, c: 'soft', align: 'left' });
    });
    const half = (type === 'all' || type === 'gamma') && (ab === 'alu' || ab === 'lead');
    return {
      look: ab === 'none' ? 'Ohne Platte kommt alles an. Das Magnetfeld trennt die drei Arten: Beta wird stark abgelenkt, Alpha kaum, Gamma gar nicht.' : ab === 'paper' ? 'Schon ein Blatt Papier stoppt die schweren Alpha-Teilchen. Beta und Gamma gehen fast ungestört durch.' : ab === 'alu' ? 'Ein paar Millimeter Aluminium stoppen auch die Elektronen. Gamma geht weiter durch.' : 'Blei schwächt sogar Gamma. Ganz auf null kommt man aber nie, jede weitere Schicht halbiert nur.',
      calc: half ? `I = I_0 \\cdot \\left(\\tfrac{1}{2}\\right)^{d / d_{1/2}} = I_0 \\cdot \\left(\\tfrac{1}{2}\\right)^{${tx(d)} / ${tx(dHalfMm)}} = ${tx(tGamma * 100, 0)}\\,\\% \\cdot I_0` : undefined,
    };
  },

  'nuc-decay': (g, p, s) => {
    const { alive = 0, total = 144, halfLife = 6, t = 0, frac = 1 } = s.metrics;
    const [eq, note] = DECAY[String(p.decayNuclide)] ?? DECAY.custom;
    const n = Math.round(total);
    const cols = n <= 144 ? 12 : n <= 1000 ? 32 : 100;
    const rows = Math.ceil(n / cols);
    const [x0, y0, size] = [8, 12, 72];
    const cell = size / Math.max(cols, rows);
    const r = rankOf(n, num(p, 'runSeed', 1));
    const share = alive / Math.max(1, total);
    const recent = 0.03;
    for (let i = 0; i < n; i++) {
      const [x, y] = [x0 + ((i % cols) + 0.5) * cell, y0 + size - (Math.floor(i / cols) + 0.5) * cell];
      const living = r[i] < share;
      if (cols > 12) {
        g.ctx.fillStyle = living ? g.col('electric') : g.col('soft', 0.22);
        const w = cell * (living ? 0.78 : 0.6) * g.k;
        g.ctx.fillRect(g.X(x) - w / 2, g.Y(y) - w / 2, w, w);
      } else if (living) ball(g, x, y, cell * 0.38, g.dark ? '#E9A23B' : '#D98A16');
      else {
        const fresh = clamp(1 - (r[i] - share) / recent, 0, 1);
        g.circle(x, y, cell * 0.3, { fill: 'soft', a: 0.22 });
        if (fresh > 0 && t > 0.05) {
          g.glow(x, y, cell * (0.7 + 0.8 * (1 - fresh)), '#FFF0B8', 0.9 * fresh);
          const a = rnd(i, 3) * TAU;
          charge(g, x + Math.cos(a) * cell * (1.6 - fresh), y + Math.sin(a) * cell * (1.6 - fresh), 0.8, '-');
        }
      }
    }
    // Zerfallskurve in Halbwertszeiten
    const P = plot(g, 98, 24, 52, 48, { x: [0, 5], y: [0, 1], xn: [0, 1, 2, 3, 4, 5], xt: 'Halbwertszeiten' });
    for (let k = 1; k <= 3; k++) {
      const v = 0.5 ** k;
      g.path([P(0, v), P(k, v), P(k, 0)], { c: 'faint', w: 0.3, dash: true });
      g.text(P(0, v)[0] - 1.6, P(0, v)[1], ['50 %', '25 %', '12,5 %'][k - 1], { size: 3.4, c: 'soft', align: 'right' });
    }
    graph(g, P, (x) => 0.5 ** x, 0, 5, 'electric', { w: 0.95, area: true });
    dot(g, P(clamp(t / Math.max(halfLife, 0.1), 0, 5), t / halfLife > 5 ? 0.5 ** 5 : share), 'ink', 1.6);
    lead(g, 153, 91, `${g.n(alive, 0)} von ${de(total, 0)}`, 'Kerne sind noch da', 'right');
    g.text(x0, 93, eq, { size: 4.2, bold: true, align: 'left' });
    g.text(153, 7, note, { size: 3.4, c: 'soft', align: 'right' });
    return {
      look: frac > 0.97 ? 'Jeder Kern kann jeden Moment zerfallen. Welcher als Nächstes dran ist, weiß niemand.' : 'Welcher Kern als Nächstes zerfällt, ist reiner Zufall. Trotzdem ist nach jeder Halbwertszeit ziemlich genau die Hälfte weg.',
      calc: `N = N_0 \\cdot \\left(\\tfrac{1}{2}\\right)^{t / T_{1/2}} = ${tx(total, 0)} \\cdot \\left(\\tfrac{1}{2}\\right)^{${tx(t)} / ${tx(halfLife)}} \\approx ${tx(total * 0.5 ** (t / Math.max(halfLife, 0.1)), 0)}`,
    };
  },

  'nuc-fission': (g, p, s) => {
    const { kEff = 1, bindPerNuc = 7.6, massDefectU = 0 } = s.metrics;
    const rods = num(p, 'controlRods', 0.45);
    const wet = p.moderator !== false;
    const heat = clamp((kEff - 0.3) / 1.3, 0.05, 1);
    // Reaktorbecken im Schnitt
    const [x1, x2, y1, y2] = [8, 84, 8, 82];
    g.lift(1, () => g.rect(46, 45, 82, 80, { r: 5, fill: g.grad(5, 0, 87, 0, tones('steel').slice(0, 3)), c: '#3E454D', w: 0.3 }), 0.5);
    g.rect(46, 45, 76, 74, { r: 3, fill: wet ? g.vgrad(y2, y1, ['#0B2B45', '#0A3E66', '#072238']) : g.vgrad(y2, y1, ['#23262B', '#17191D']) });
    if (wet) {
      g.clipRect(x1, y1, x2, y2, () => {
        g.ctx.save();
        g.ctx.globalCompositeOperation = 'lighter';
        g.ctx.fillStyle = g.radial(46, 36, 44, [rgba('#4FC3FF', 0.75 * heat), rgba('#1E8BE0', 0.32 * heat), rgba('#1E8BE0', 0)]);
        g.ctx.fillRect(g.X(x1), g.Y(y2), (x2 - x1) * g.k, (y2 - y1) * g.k);
        g.ctx.restore();
      });
    }
    const tip = lerp(60, 15, rods);
    for (let i = 0; i < 7; i++) {
      const x = 16 + i * 10;
      block(g, x, 36, 3.4, 46, 'steel', { r: 1, side: true, flat: true });
      for (let j = 0; j < 9; j++) g.rect(x, 16 + j * 5, 2, 4, { r: 0.4, fill: mix('#4A3A2A', '#FFB25A', heat * (0.7 + 0.3 * rnd(i * 9 + j, Math.floor(g.clock * 3)))) });
    }
    // Neutronen und Spaltblitze
    const N = Math.round(6 + 16 * heat);
    g.clipRect(x1, y1, x2, y2, () => {
      for (let i = 0; i < N; i++) {
        const v = wet ? 0.5 : 1.3;
        const life = g.clock * v + i * 0.618;
        const [id, u] = [Math.floor(life), mod(life, 1)];
        const seed = id * 13 + i;
        const x = 16 + Math.floor(rnd(seed, 2) * 7) * 10;
        const y = 17 + rnd(seed, 3) * 38;
        const a = rnd(seed, 4) * TAU;
        const nx = x + Math.cos(a) * 26 * u;
        const ny = y + Math.sin(a) * 26 * u;
        if (u < 0.2) g.glow(x, y, 6 * (1 - u * 4), '#FFE9A0', 0.95 * (1 - u * 5));
        if (!wet) g.line(nx - Math.cos(a) * 3, ny - Math.sin(a) * 3, nx, ny, '#DDE3EA', 0.3, { a: 0.5 });
        ball(g, nx, ny, 0.9, '#D5DBE3', clamp((1 - u) * 3, 0, 1));
      }
    });
    for (let i = 0; i < 6; i++) block(g, 21 + i * 10, (tip + 94) / 2, 2.8, 94 - tip, 'dark', { r: 0.8, side: true });
    block(g, 46, 94.4, 66, 3.4, 'steel', { r: 1 });
    g.handle(46, 88.5, 6, 'y', (_x, y) => ({ controlRods: clamp((60 - (y - 28.5)) / 45, 0, 1) }));
    g.text(46, 3, wet ? 'Brennstäbe in Wasser, dazwischen Steuerstäbe' : 'ohne Wasser: Neutronen bleiben zu schnell', { size: 3.4, c: 'soft' });
    // Lupe: eine einzelne Spaltung
    const [lx, ly, lr] = [122, 60, 17.5];
    g.path([[76, 40], [lx - lr * 0.7, ly - lr * 0.7]], { c: 'soft', w: 0.3 });
    g.lift(1, () => g.circle(lx, ly, lr, { fill: g.dark ? '#10141A' : '#F7F9FB', c: 'soft', w: 0.6 }), 0.5);
    g.clipCircle(lx, ly, lr - 0.3, () => {
      const u = mod(g.clock * 0.24, 1);
      if (u < 0.3) {
        ball(g, lerp(lx - 22, lx - 5, u / 0.3), ly, 1.1, '#D5DBE3');
        nucleus(g, lx + 1, ly, 92, 143, 0.72, 0.03);
      } else if (u < 0.46) {
        const q = (u - 0.3) / 0.16;
        const o = 5.4 * q + Math.sin(q * 16) * 0.8;
        nucleus(g, lx + 1 - o, ly + o * 0.25, 56, 85, 0.72, 0.12);
        nucleus(g, lx + 1 + o, ly - o * 0.25, 36, 56, 0.72, 0.12);
      } else {
        const q = (u - 0.46) / 0.54;
        g.glow(lx, ly, 17 * (1 - q), '#FFD36B', 0.95 * (1 - q));
        nucleus(g, lx - 5 - 18 * q, ly + 1.4 + 5 * q, 56, 85, 0.72);
        nucleus(g, lx + 7 + 20 * q, ly - 1.4 - 6 * q, 36, 56, 0.72);
        for (const a of [62, 118, 268]) ball(g, lx + Math.cos(a * RAD) * 24 * q, ly + Math.sin(a * RAD) * 24 * q, 1.1, '#D5DBE3');
      }
    });
    // Bindungsenergie
    const P = plot(g, 100, 11, 50, 22, { x: [0, 245], y: [0, 9.6], yn: [0, 8] });
    g.text(101.8, 36.6, 'Bindung je Baustein in MeV', { size: 3.4, c: 'soft', align: 'left' });
    g.path(BINDING.map((q) => P(q[0], q[1])), { c: 'soft', w: 0.7 });
    const [A, name] = NUCLIDE[String(p.nuclide)] ?? NUCLIDE.U235;
    dot(g, P(A, bindPerNuc), 'electric', 1.5);
    g.text(A < 20 ? P(A, 0)[0] + 5 : clamp(P(A, 0)[0], 112, 138), A < 20 ? 17 : P(0, bindPerNuc)[1] - 5, `${name}: ${g.n(bindPerNuc, 2)}`, { size: 3.4, bold: true, align: A < 20 ? 'left' : 'center' });
    const word = kEff > 1.02 ? 'Kettenreaktion wächst' : kEff < 0.98 ? 'Kettenreaktion stirbt aus' : 'läuft gleichmäßig';
    lead(g, 153, 94, `k = ${g.n(kEff, 2)}`, word, 'right', kEff > 1.3 ? 'lorentz' : 'electric');
    return {
      look: !wet ? 'Ohne Wasser werden die Neutronen nicht gebremst. Zu schnelle Neutronen spalten kaum Kerne, die Kette bricht ab.' : kEff > 1.02 ? 'Jede Spaltung löst mehr als eine neue aus. Schieb die Steuerstäbe tiefer hinein, sie fangen Neutronen weg.' : kEff < 0.98 ? 'Die Steuerstäbe schlucken zu viele Neutronen, die Kettenreaktion hört auf.' : 'Genau eine neue Spaltung pro Spaltung: So läuft ein Kraftwerk.',
      calc: `E = \\Delta m \\cdot 931{,}5\\,\\tfrac{MeV}{u} = ${tx(massDefectU, 3)}\\,u \\cdot 931{,}5\\,\\tfrac{MeV}{u} = ${tx(massDefectU * 931.5, 0)}\\,MeV`,
    };
  },
};
