import { beam, block, field, glass, graph, laser, lens, mirror, plot, ray, stars, tag } from '../parts';
import { clamp, curve, type Ink, lerp, mix, mod, num, type Pen, phase, type Pt, rnd, TAU } from '../pen';
import { type Scenes, tx } from './index';

type Hex = `#${string}`;
const DEG = Math.PI / 180;
const hexRgb = (h: Hex): [number, number, number] => [Number.parseInt(h.slice(1, 3), 16), Number.parseInt(h.slice(3, 5), 16), Number.parseInt(h.slice(5, 7), 16)];
const toHex = (r: number, g: number, b: number): Hex => `#${[r, g, b].map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('')}`;

/** Kerze mit Fuß auf der Achse, h negativ steht sie auf dem Kopf. */
function candle(g: Pen, x: number, y: number, h: number, a = 1): void {
  const s = Math.sign(h) || 1;
  const l = Math.abs(h);
  const w = clamp(l * 0.24, 1.4, 6);
  const f = l * 0.34;
  g.ctx.save();
  g.ctx.globalAlpha *= a;
  block(g, x, y + (s * (l - f)) / 2, w, l - f, '#E9E1CC', { r: 0.5, side: true });
  g.glow(x, y + s * (l - f * 0.5), f * 1.5, '#FFB54A', 0.7);
  g.path([[x - w * 0.36, y + s * (l - f * 0.72)], [x, y + s * l], [x + w * 0.36, y + s * (l - f * 0.72)], [x, y + s * (l - f * 0.98)]], { fill: '#FFB02E', close: true });
  g.ctx.restore();
}

/** Besselfunktion J1 (rationale Näherung). */
function j1(x: number): number {
  const a = Math.abs(x);
  if (a < 8) {
    const y = x * x;
    return (x * (72362614232 + y * (-7895059235 + y * (242396853.1 + y * (-2972611.439 + y * (15704.4826 + y * -30.16036606)))))) / (144725228442 + y * (2300535178 + y * (18583304.74 + y * (99447.43394 + y * (376.9991397 + y)))));
  }
  const z = 8 / a;
  const y = z * z;
  const q = a - 2.356194491;
  return Math.sign(x) * Math.sqrt(0.636619772 / a) * (Math.cos(q) * (1 + y * 0.00183105) - z * Math.sin(q) * 0.04687499995);
}
const airy = (r: number): number => { const x = 3.8317 * r; return x < 1e-3 ? 1 : ((2 * j1(x)) / x) ** 2; };

export const SCENES: Scenes = {
  'found-optics-lens': (g, p, s) => {
    const kind = String(p.lensKind);
    if (kind === 'prism') {
      const [n, inc] = [num(p, 'nGlass', 1.52), num(p, 'incidenceDeg', 42)];
      const [A, B, C]: Pt[] = [[72, 84], [36, 21.6], [108, 21.6]];
      const E: Pt = [54, 52.8];
      g.path([A, B, C], { fill: g.grad(36, 84, 108, 20, g.dark ? ['#35506A', '#1C2E40'] : ['#EAF4FB', '#B9D6EA']), c: g.dark ? '#9FC4E2' : '#5F87A5', w: 0.7, close: true });
      const di = (-30 + inc) * DEG;
      const from: Pt = [E[0] - 58 * Math.cos(di), E[1] - 58 * Math.sin(di)];
      beam(g, [from, E], g.dark ? '#FFFFFF' : '#59616A', 1.5);
      g.handle(E[0] - 34 * Math.cos(di), E[1] - 34 * Math.sin(di), 3, 'xy', (x, y) => ({ incidenceDeg: Math.atan2(E[1] - y, E[0] - x) / DEG + 30 }));
      let out = 0;
      const cols = 26;
      for (let i = 0; i < cols; i++) {
        const nm = lerp(700, 405, i / (cols - 1));
        const um = nm / 1000;
        const ni = n + 0.018 * (1 / um ** 2 - 1 / 0.589 ** 2);
        const r1 = Math.asin(Math.sin(inc * DEG) / ni);
        const d1 = -30 * DEG + r1;
        // Schnitt mit der rechten Seite A–C
        const [ex, ey] = [C[0] - A[0], C[1] - A[1]];
        const [vx, vy] = [Math.cos(d1), Math.sin(d1)];
        const t = ((A[0] - E[0]) * ey - (A[1] - E[1]) * ex) / (vx * ey - vy * ex);
        const Q: Pt = [E[0] + vx * t, E[1] + vy * t];
        const c = g.light(nm);
        beam(g, [E, Q], c, 0.5, 0.55);
        const sn = ni * Math.sin(60 * DEG - r1);
        if (sn >= 1) continue;
        out++;
        const d2 = 30 * DEG - Math.asin(sn);
        const x = 133;
        const y = Q[1] + (x - Q[0]) * Math.tan(d2);
        beam(g, [Q, [x, y]], c, 0.9, 0.9);
        g.circle(x + 1, y, 1.3, { fill: c });
      }
      block(g, 136, 50, 3, 92, 'white', { r: 0.4, side: true });
      if (!out) tag(g, 126, 62, 'Totalreflexion', 'lorentz');
      g.text(18, 92, 'weißes Licht', { size: 4.2, bold: true });
      g.text(114, 92, 'alle Farben', { size: 4.2, bold: true });
      g.text(72, 13, 'Auffächerung vergrößert gezeichnet', { size: 3.4, c: 'soft' });
      return { look: 'Weißes Licht besteht aus allen Farben. Glas knickt Violett stärker ab als Rot, darum fächert es sich auf.', calc: `\\frac{\\sin\\alpha}{\\sin\\beta} = n \\;\\Rightarrow\\; \\beta = \\arcsin\\frac{\\sin ${tx(inc, 0)}^\\circ}{${tx(n, 2)}} = ${tx(Math.asin(Math.sin(inc * DEG) / n) / DEG)}^\\circ` };
    }
    const { bCm = 30, mag = -1, virtual = 0, atFocus = 0 } = s.metrics;
    const conv = kind !== 'concave';
    const [f, d, G] = [num(p, 'focalCm', 15), num(p, 'objDistCm', 30), num(p, 'objHeightCm', 8)];
    const [lx, y0, kx, ky] = [80, 50, 1.2, 2.1];
    const fs = conv ? f : -f;
    const [xo, h] = [lx - d * kx, G * ky];
    const real = virtual < 0.5 && atFocus < 0.5;
    const [xi, hi] = [lx + bCm * kx, h * mag];
    g.line(g.L, y0, g.R, y0, 'faint', 0.4);
    // Strahlen von der Spitze
    const slope = (q: number) => q / (fs * kx);
    const cs: Ink[] = ['lorentz', 'magnetic', 'motion'];
    const end = g.R + 4;
    const run = (hit: number, i: number) => {
      beam(g, [[xo, y0 + h], [lx, y0 + hit]], cs[i], 0.8);
      const m = (hit - h) / (d * kx) - slope(hit);
      beam(g, [[lx, y0 + hit], [end, y0 + hit + m * (end - lx)]], cs[i], 0.8);
      if (!real && atFocus < 0.5) g.line(lx, y0 + hit, xi, y0 + hi, cs[i], 0.4, { dash: true, a: 0.8 });
    };
    run(h, 0);
    run(0, 1);
    if (atFocus < 0.5 && Math.abs(hi) < 40) run(hi, 2);
    lens(g, lx, y0, 76, 5.4, conv);
    for (const [q, t] of [[-1, '$F$'], [1, "$F'$"]] as const) {
      g.circle(lx + q * f * kx, y0, 1.3, { fill: 'electric' });
      g.text(lx + q * f * kx, y0 - 5, t, { size: 4.4, c: 'electric' });
    }
    g.handle(lx + f * kx, y0, 2.6, 'x', (x) => ({ focalCm: (x - lx) / kx }));
    candle(g, xo, y0, h);
    g.handle(xo, y0 + h, 3, 'xy', (x, y) => ({ objDistCm: (lx - x) / kx, objHeightCm: (y - y0) / ky }));
    if (atFocus < 0.5 && xi > g.L - 10 && xi < g.R + 6) {
      if (real) block(g, xi + 1.2, y0, 1.2, 82, 'white', { r: 0.2, side: true });
      candle(g, xi, y0, hi, real ? 0.95 : 0.45);
    }
    g.dim(xo, 8, lx, 8, `$g$ = ${g.n(d, 0)} cm`, 4);
    if (real && xi < g.R) g.dim(lx, 8, xi, 8, `$b$ = ${g.n(bCm)} cm`, 4);
    const txt = atFocus > 0.5 ? 'Strahlen laufen parallel, kein Bild' : real ? `Bild steht auf dem Kopf, ${g.n(Math.abs(mag), 2)}-fach` : `Bild nur scheinbar, ${g.n(Math.abs(mag), 2)}-fach`;
    g.text(120, 94, txt, { size: 4.2, bold: true });
    return {
      look: !conv ? 'Diese Linse streut das Licht. Man sieht ein kleineres Bild auf derselben Seite, so wie bei einer Brille gegen Kurzsichtigkeit.' : atFocus > 0.5 ? 'Die Kerze steht genau im Brennpunkt. Die Strahlen treffen sich nie.' : real ? 'Zieh die Kerze. Hinter der Linse treffen sich die Strahlen, dort steht das Bild auf dem Kopf.' : 'Die Kerze steht näher als der Brennpunkt. Jetzt ist die Linse eine Lupe.',
      calc: atFocus > 0.5 ? undefined : `\\frac{1}{b} = \\frac{1}{f} - \\frac{1}{g} = \\frac{1}{${tx(fs, 0)}} - \\frac{1}{${tx(d, 0)}} \\;\\Rightarrow\\; b = ${tx(bCm)}\\,cm`,
    };
  },

  'wave-fiber-optics': (g, p, s) => {
    const { critAngleDeg = 0, isTir = 0 } = s.metrics;
    const [n1, n2, al] = [num(p, 'nCore', 1.52), num(p, 'nClad', 1.44), num(p, 'angleIncDeg', 14)];
    const ok = isTir > 0.5;
    const [x0, y0, r, R] = [46, 52, 12, 22];
    const x1 = g.R + 6;
    g.fillBox(x0, y0 - R, x1, y0 + R, g.dark ? '#22405C' : '#CFE2F1');
    g.fillBox(x0, y0 - r, x1, y0 + r, g.dark ? '#3D719C' : '#93C4E8');
    for (const q of [-R, -r, r, R]) g.line(x0, y0 + q, x1, y0 + q, g.dark ? '#9FC4E2' : '#4F7FA3', 0.5);
    g.line(x0, y0 - R, x0, y0 + R, g.dark ? '#9FC4E2' : '#4F7FA3', 0.6);
    const be = Math.asin(Math.sin(al * DEG) / n1);
    const hit = 90 - be / DEG;
    const red: Hex = '#FF3B4E';
    // Laser schwenkt um den Eintrittspunkt
    const lx = x0 - 30 * Math.cos(al * DEG);
    const ly = y0 - 30 * Math.sin(al * DEG);
    laser(g, lx, ly, al, red, 18, 8);
    beam(g, [[lx, ly], [x0, y0]], red, 1.2);
    g.handle(lx - 9 * Math.cos(al * DEG), ly - 9 * Math.sin(al * DEG), 4, 'xy', (x, y) => ({ angleIncDeg: Math.atan2(y0 - y, x0 - x) / DEG }));
    const pts: Pt[] = [[x0, y0]];
    let [x, y, up] = [x0, y0, 1];
    let a = 1;
    const sn = (n1 / n2) * Math.sin(hit * DEG);
    let first: Pt | null = null;
    for (let i = 0; i < 30 && x < x1 && a > 0.03; i++) {
      const dx = (up > 0 ? y0 + r - y : y - (y0 - r)) / Math.max(Math.tan(be), 1e-3);
      const X = Math.min(x + dx, x1);
      const Y = y + up * (X - x) * Math.tan(be);
      beam(g, [[x, y], [X, Y]], red, 1.2, a);
      pts.push([X, Y]);
      if (X >= x1) break;
      first ??= [X, Y];
      if (!ok) {
        const th = Math.asin(clamp(sn, -1, 1));
        const l = (R - r) / Math.max(Math.cos(th), 0.05);
        ray(g, X, Y, X + Math.min(l, 50) * Math.sin(th), Y + up * Math.min(l, 50) * Math.cos(th), red, 0.9, a * 0.8);
        a *= 0.42;
      }
      [x, y, up] = [X, Y, -up];
    }
    if (first && first[0] < 150) {
      g.line(first[0], first[1] - 11, first[0], first[1] + 6, 'ink', 0.4, { dash: true });
      g.angle(first[0], first[1], 8, 180 + be / DEG, 270, '', ok ? 'motion' : 'lorentz');
    }
    if (ok) for (let i = 0; i < 5; i++) {
      const len = mod(g.clock * 30 + i * 26, 130);
      let left = len;
      for (let j = 1; j < pts.length; j++) {
        const q = Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]);
        if (left <= q) { g.glow(lerp(pts[j - 1][0], pts[j][0], left / q), lerp(pts[j - 1][1], pts[j][1], left / q), 3.4, '#FFFFFF', 0.95); break; }
        left -= q;
      }
    }
    g.text(150, y0 + 17, `Mantel ${g.n(n2, 2)}`, { size: 3.6, bold: true, align: 'right', halo: false });
    g.text(150, y0 - 17, `Kern ${g.n(n1, 2)}: optisch dichter`, { size: 3.6, bold: true, align: 'right', halo: false });
    g.text(80, 91, ok ? 'Totalreflexion: Alles Licht bleibt im Kern' : 'Zu steil: Licht entweicht', { size: 5.2, bold: true, c: ok ? 'motion' : 'lorentz' });
    g.text(80, 15, `Trifft mit ${g.n(hit, 0)}° auf die Wand`, { size: 4.6, bold: true });
    g.text(80, 8.6, critAngleDeg > 0 && critAngleDeg < 90 ? `ab ${g.n(critAngleDeg, 0)}° bleibt alles drin` : 'Der Mantel ist dichter als der Kern, das geht nie', { size: 4, c: 'soft' });
    return {
      look: ok ? 'Schwenk den Laser. Flaches Licht prallt an der Wand ab und kommt am anderen Ende an, so reist das Internet.' : 'Das Licht trifft zu steil auf die Wand. Bei jedem Aufprall geht ein Teil verloren.',
      calc: n2 < n1 ? `\\sin\\theta_g = \\frac{n_2}{n_1} = \\frac{${tx(n2, 2)}}{${tx(n1, 2)}} \\;\\Rightarrow\\; \\theta_g = ${tx(critAngleDeg)}^\\circ` : undefined,
    };
  },

  'wave-optical-instruments': (g, p, s) => {
    const { rayleighArcsec: ra = 1, resolved = 1, magnification = 30, abbeNm = 600 } = s.metrics;
    const mode = String(p.mode);
    const nm = num(p, 'lambdaNm', 550);
    const col = hexRgb(g.light(nm));
    const hi = toHex(col[0] * 0.55 + 115, col[1] * 0.55 + 115, col[2] * 0.55 + 115);
    if (mode === 'telescope') {
      const [fo, fe] = [num(p, 'fObjMm', 600), num(p, 'fEyeMm', 20)];
      const k = 104 / (fo + fe);
      const [x1, x2] = [16, 16 + (fo + fe) * k];
      const [y0, h] = [70, 9];
      const he = clamp((h * fe) / fo, 0.35, h);
      g.rect((x1 + x2) / 2, y0, x2 - x1 + 6, 26, { r: 2, fill: g.dark ? '#1B2127' : '#E4E8EC', c: 'soft', w: 0.5 });
      g.line(g.L, y0, g.R, y0, 'faint', 0.35);
      const xf = x1 + fo * k;
      for (const q of [-1, 0, 1]) {
        beam(g, [[g.L, y0 + q * h], [x1, y0 + q * h], [xf, y0], [x2, y0 - q * he]], 'electric', 0.8);
        beam(g, [[x2, y0 - q * he], [g.R + 4, y0 - q * he]], 'electric', 0.8);
      }
      lens(g, x1, y0, 24, 3.4, true);
      lens(g, x2, y0, 14, 3, true);
      g.circle(xf, y0, 1.1, { fill: 'lorentz' });
      g.text(x1 + 4, y0 + 17, `Objektiv ${g.n(fo, 0)} mm`, { size: 3.8, bold: true });
      g.text(clamp(x2 + 4, 60, 134), y0 - 17, `Okular ${g.n(fe, 0)} mm`, { size: 3.8, bold: true });
      const moon = (x: number, r: number) => {
        g.circle(x, 25, 17, { fill: '#05070B', c: 'soft', w: 0.6 });
        g.clipCircle(x, 25, 16.6, () => {
          g.circle(x, 25, r, { fill: g.radial(x, 25, r, ['#F7F3E6', '#C9C3B2']) });
          for (let i = 0; i < 9; i++) g.circle(x + (rnd(i, 3) - 0.5) * r * 1.4, 25 + (rnd(i, 7) - 0.5) * r * 1.4, r * (0.06 + rnd(i, 5) * 0.12), { fill: '#A8A190', a: 0.8 });
        });
      };
      moon(34, 0.7);
      moon(84, clamp(0.7 * magnification, 0.7, 60));
      g.text(34, 4, 'mit bloßem Auge', { size: 3.6, c: 'soft' });
      g.text(84, 4, 'durchs Fernrohr', { size: 3.6, c: 'soft' });
      g.text(130, 28, `${g.n(magnification, 0)}-fach`, { size: 8, bold: true, c: 'electric' });
      return { look: 'Das Objektiv holt ein kleines Bild ins Rohr, das Okular wirkt darauf wie eine Lupe. Der Mond erscheint viel größer.', calc: `V = \\frac{f_{Obj}}{f_{Ok}} = \\frac{${tx(fo, 0)}\\,mm}{${tx(fe, 0)}\\,mm} = ${tx(magnification, 0)}` };
    }
    const [cx, cy, R] = [46, 54, 36];
    if (mode === 'microscope') {
      const grid = 600;
      const c = clamp((grid / abbeNm - 1) * 1.6 + 0.02, 0, 1);
      g.circle(cx, cy, R + 2, { fill: '#22262B' });
      g.clipCircle(cx, cy, R, () => field(g, cx - R, cy - R, cx + R, cy + R, (x, y) => 0.45 + 0.5 * c * Math.cos((x + y * 0.3) * 0.62), '#05070B', '#0A1210', hi, 130));
      g.text(122, 82, c > 0.05 ? 'Rillen sichtbar' : 'nur ein grauer Fleck', { size: 6, bold: true, c: c > 0.05 ? 'motion' : 'lorentz' });
      g.text(122, 72, 'Rillen im Abstand von 600 nm', { size: 4, c: 'soft' });
      const X = (q: number) => 90 + ((q - 400) / 500) * 64;
      g.line(X(400), 52, X(900), 52, 'faint', 1);
      g.line(X(grid), 47, X(grid), 57, 'magnetic', 1);
      g.circle(X(clamp(abbeNm, 400, 900)), 52, 2.2, { fill: 'lorentz', c: 'paper', w: 0.5 });
      g.text(122, 41, `kleinstes Detail ${g.n(abbeNm, 0)} nm`, { size: 4.6, bold: true, c: 'lorentz' });
      g.text(122, 24, 'Kürzere Wellenlänge:', { size: 4, c: 'soft' });
      g.text(122, 18.4, 'feinere Einzelheiten', { size: 4, c: 'soft' });
      return { look: 'Was kleiner ist als etwa eine halbe Wellenlänge, kann ein Lichtmikroskop nicht zeigen, egal wie stark es vergrößert.', calc: `d = \\frac{\\lambda}{2\\,NA} = \\frac{${tx(nm, 0)}\\,nm}{2 \\cdot 0{,}45} = ${tx(abbeNm, 0)}\\,nm` };
    }
    const sep = num(p, 'starSepArcsec', 1.8);
    const k = 9;
    const at = (sep * k) / 2;
    const I = (x: number, y: number) => airy(Math.hypot(x - at, y) / (ra * k)) + airy(Math.hypot(x + at, y) / (ra * k));
    const peak = Math.max(I(at, 0), I(0, 0), 1e-6);
    g.circle(cx, cy, R + 2, { fill: '#22262B' });
    g.clipCircle(cx, cy, R, () => field(g, cx - R, cy - R, cx + R, cy + R, (x, y) => (I(x - cx, y - cy) / peak) ** 0.62, '#05070B', '#05070B', hi, 150));
    g.text(cx, 96, 'Blick durchs Fernrohr', { size: 3.8, c: 'soft' });
    const yes = resolved > 0.5;
    g.text(122, 88, yes ? 'zwei Sterne' : 'sieht aus wie einer', { size: 6.4, bold: true, c: yes ? 'motion' : 'lorentz' });
    const P = plot(g, 90, 48, 62, 28, { x: [-R, R], y: [0, 1.1], yt: 'Helligkeit' });
    graph(g, P, (x) => I(x, 0) / peak, -R, R, 'electric', { w: 1, n: 160, area: true });
    // Öffnung des Fernrohrs
    const D = num(p, 'apertureMm', 100);
    const w = 6 + D * 0.17;
    glass(g, 122, 25, w, 3.4, { r: 1.7 });
    for (const q of [-1, 1]) {
      block(g, 122 + q * (w / 2 + 4), 25, 8, 6, 'dark', { r: 0.6 });
    }
    g.handle(122 + w / 2 + 4, 25, 3.2, 'x', (x) => ({ apertureMm: ((x - 126) * 2 - 6) / 0.17 }));
    g.text(122, 34, `Öffnung ${g.n(D, 0)} mm`, { size: 4.2, bold: true });
    g.text(122, 14.6, `trennt ab ${g.n(ra, 2)}″, hier sind es ${g.n(sep, 2)}″`, { size: 3.8, c: 'soft' });
    return {
      look: 'Jeder Stern wird durch Beugung zu einem kleinen Fleck. Eine größere Öffnung macht die Flecken kleiner und trennt die Sterne.',
      calc: `\\alpha_{min} = 1{,}22\\,\\frac{\\lambda}{D} = 1{,}22 \\cdot \\frac{${tx(nm, 0)}\\,nm}{${tx(D, 0)}\\,mm} = ${tx(ra, 2)}''`,
    };
  },

  'wave-optics': (g, p, s) => {
    const { deg1 = 0 } = s.metrics;
    const mode = String(p.opticMode);
    const [d, b, n, inc] = [num(p, 'slitDistUm', 12), num(p, 'slitWidthUm', 3), num(p, 'mediumN', 1), num(p, 'incidentDeg', 0)];
    const nm = num(p, 'wavelengthNm', 532);
    const white = Boolean(p.whiteLight);
    const N = mode === 'single' ? 1 : mode === 'double' ? 2 : 8;
    const [xs, xw, y0, S] = [48, 120, 50, 205];
    const s0 = Math.sin(inc * DEG);
    const I = (sn: number, l: number) => {
      const um = l / 1000 / n;
      const q = sn - s0;
      const e = (Math.PI * b * q) / um;
      const env = Math.abs(e) < 1e-6 ? 1 : (Math.sin(e) / e) ** 2;
      if (N === 1) return env;
      const f = (Math.PI * d * q) / um;
      const sf = Math.sin(f);
      return env * (Math.abs(sf) < 1e-5 ? 1 : (Math.sin(N * f) / (N * sf)) ** 2);
    };
    const c = g.light(nm);
    laser(g, 22, y0, 0, white ? '#FFFFFF' : c, 20, 9);
    beam(g, [[22, y0], [xs, y0]], white ? (g.dark ? '#FFFFFF' : '#7A838C') : c, 1.6);
    // Licht fächert sich zu den Maxima auf
    const lam = nm / 1000 / n;
    for (let m = -6; m <= 6; m++) {
      const sn = s0 + (N === 1 ? (m === 0 ? 0 : (Math.sign(m) * (Math.abs(m) + 0.5) * lam) / b) : (m * lam) / d);
      const y = y0 + sn * S;
      if (Math.abs(y - y0) > 46) continue;
      const a = clamp(Math.sqrt(I(sn, nm)), 0, 1);
      g.path([[xs, y0 - 0.4], [xw, y - 1.2], [xw, y + 1.2], [xs, y0 + 0.4]], { fill: white ? (g.dark ? '#FFFFFF' : '#8D959E') : c, a: a * 0.5, close: true });
    }
    // Blende mit Spalten
    const slits = N === 1 ? [0] : N === 2 ? [-2.2, 2.2] : [-7, -5, -3, -1, 1, 3, 5, 7];
    block(g, xs, y0, 2.6, 66, 'dark', { r: 0.4, side: true });
    for (const q of slits) g.fillBox(xs - 1.5, y0 + q - (N === 1 ? 1.4 : 0.6), xs + 1.5, y0 + q + (N === 1 ? 1.4 : 0.6), white ? '#FFFFFF' : c);
    g.text(xs, 12, N === 1 ? 'ein Spalt' : N === 2 ? 'zwei Spalte' : 'Gitter', { size: 4.2, bold: true });
    g.text(xs, 6.4, `${g.n(N === 1 ? b : d, 1)} µm`, { size: 3.8, c: 'soft' });
    // Schirm: vorne das Bild, daneben die Helligkeit
    g.rect(xw + 6, y0, 12.6, 94.6, { r: 0.8, fill: '#0A0C0E', c: 'soft', w: 0.3 });
    if (N === 1) {
      const q = Math.min((lam / b) * S, 46);
      g.path([[xs, y0 - 1], [xw, y0 - q], [xw, y0 + q], [xs, y0 + 1]], { fill: g.grad(0, y0 + q, 0, y0 - q, [`${c}00`, c, `${c}00`]), a: 0.4, close: true });
    }
    const rows = 188;
    for (let i = 0; i < rows; i++) {
      const y = y0 - 46.5 + (93 * (i + 0.5)) / rows;
      const sn = (y - y0) / S;
      let col: Hex = c;
      let a = I(sn, nm) ** 0.55;
      if (white) {
        const sum = [0, 0, 0];
        for (let q = 0; q < 12; q++) {
          const l = 410 + q * 25;
          const v = I(sn, l) ** 0.7;
          const r = hexRgb(g.light(l));
          for (let j = 0; j < 3; j++) sum[j] += r[j] * v;
        }
        col = toHex(sum[0] / 3, sum[1] / 3, sum[2] / 3);
        a = 1;
      }
      g.fillBox(xw + 0.6, y - 0.28, xw + 11.4, y + 0.28, col, clamp(a, 0, 1));
    }
    g.path(curve((t) => { const y = lerp(y0 - 46.5, y0 + 46.5, t); return [136 + 19 * I((y - y0) / S, nm), y]; }, 400), { c: white ? 'ink' : c, w: 0.8 });
    g.line(136, y0 - 46.5, 136, y0 + 46.5, 'faint', 0.35);
    if (N > 1 && Math.abs(lam / d) * S < 44) {
      const y = y0 + (s0 + lam / d) * S;
      g.handle(xw + 6, y, 3, 'y', (_x, yy) => ({ slitDistUm: lam / Math.max((yy - y0) / S - s0, 0.005) }));
      g.angle(xs, y0, 30, inc, (Math.atan2(y - y0, xw - xs) / DEG), '', 'electric');
      g.text(86, y0 + (y - y0) * 0.55 + 7, `${g.n(deg1, 1)}°`, { size: 4.6, bold: true, c: 'electric' });
    }
    g.text(82, 95, white ? 'weißes Licht' : `Licht mit ${g.n(nm, 0)} nm`, { size: 4.2, bold: true });
    return {
      look: N === 1 ? 'Je enger der Spalt, desto breiter wird der helle Fleck. Licht läuft um die Ecke wie eine Welle.' : N === 2 ? 'Hinter zwei Spalten entstehen viele helle Streifen, nicht zwei. Das geht nur, weil Licht eine Welle ist.' : white ? 'Das Gitter lenkt jede Farbe unterschiedlich stark ab. So zerlegt man Sternenlicht.' : 'Viele Spalte machen die Streifen schmal und hell. So misst man Wellenlängen ganz genau.',
      calc: N === 1 ? `\\sin\\alpha_{min} = \\frac{\\lambda}{b} = \\frac{${tx(nm, 0)}\\,nm}{${tx(b)}\\,\\mu m} = ${tx(lam / b, 3)}` : `\\sin\\alpha_1 = \\frac{\\lambda}{d} = \\frac{${tx(nm / n, 0)}\\,nm}{${tx(d)}\\,\\mu m} \\;\\Rightarrow\\; \\alpha_1 = ${tx(Math.asin(clamp(lam / d, 0, 1)) / DEG, 2)}^\\circ`,
    };
  },

  'wave-michelson': (g, p, s) => {
    const { ringsShifted: N = 0 } = s.metrics;
    const nm = num(p, 'wavelengthNm', 532);
    const dx = num(p, 'mirrorShiftUm', 0.4);
    const nc = num(p, 'cuvetteN', 1);
    const c = g.light(nm);
    const [bx, by] = [42, 48];
    const mx = 76 + dx * 2.6;
    laser(g, 18, by, 0, c, 16, 8);
    beam(g, [[18, by], [mx, by]], c, 1);
    beam(g, [[bx, by], [bx, 84]], c, 1);
    beam(g, [[bx, by], [bx, 14]], c, 1.4);
    // Wellenzüge der beiden Wege
    const w = g.clock * 5;
    g.path(curve((t) => [lerp(bx + 4, mx, t), by + 5 + 1.8 * Math.sin(t * 34 - w)], 160), { c: 'magnetic', w: 0.6 });
    g.path(curve((t) => [bx - 5 + 1.8 * Math.sin(t * 34 - w), lerp(by + 5, 84, t)], 160), { c: 'lorentz', w: 0.6 });
    if (nc > 1.005) { glass(g, 60, by, 10, 11, { r: 1, tint: '#7FC8E8' }); g.text(60, by - 10, `$n$ = ${g.n(nc, 2)}`, { size: 3.6, bold: true }); }
    g.at(bx, by, 45, () => glass(g, 0, 0, 15, 1.8, { r: 0.4 }));
    mirror(g, bx - 8, 85, bx + 8, 85);
    mirror(g, mx + 1, by + 8, mx + 1, by - 8);
    g.handle(mx + 2, by, 3.4, 'x', (x) => ({ mirrorShiftUm: (x - 78) / 2.6 }));
    g.text(bx, 92, 'fester Spiegel', { size: 3.6, c: 'lorentz', bold: true });
    g.text(70, by - 14, `verschoben um ${g.n(dx, 2)} µm`, { size: 3.6, c: 'magnetic', bold: true });
    g.text(bx - 12, by - 12, 'Strahlteiler', { size: 3.4, c: 'soft' });
    block(g, bx, 11, 22, 3, 'white', { r: 0.4 });
    g.text(bx, 5.4, 'Schirm', { size: 3.4, c: 'soft' });
    const [cx, cy, R] = [124, 52, 30];
    g.circle(cx, cy, R + 2, { fill: '#22262B' });
    g.clipCircle(cx, cy, R, () => field(g, cx - R, cy - R, cx + R, cy + R, (x, y) => Math.cos(Math.PI * (N - 4.2 * (((x - cx) ** 2 + (y - cy) ** 2) / R ** 2))) ** 2, '#05070B', '#05070B', hexLight(c), 140));
    g.text(cx, 91, 'Das siehst du auf dem Schirm', { size: 3.8, c: 'soft' });
    g.text(cx, 13, `${g.n(N, 1)} Ringe gewandert`, { size: 5, bold: true, c: 'electric' });
    return {
      look: 'Verschieb den rechten Spiegel ein winziges Stück. Schon eine halbe Wellenlänge lässt einen ganzen Ring wandern.',
      calc: `N = \\frac{2\\,\\Delta x}{\\lambda} = \\frac{2 \\cdot ${tx(dx, 2)}\\,\\mu m}{${tx(nm / 1000, 3)}\\,\\mu m} = ${tx((2000 * dx) / nm, 2)}`,
    };
  },

  'wave-thin-film': (g, p) => {
    const [d, n, ns, al] = [num(p, 'thicknessNm', 240), num(p, 'nFilm', 1.33), num(p, 'nSub', 1), num(p, 'angleDeg', 25)];
    const nm = num(p, 'lambdaNm', 550);
    const be = Math.asin(Math.sin(al * DEG) / n);
    const r1 = (1 - n) / (1 + n);
    const r2 = (n - ns) / (n + ns);
    const Rf = (l: number, q = d) => { const de2 = (4 * Math.PI * n * q * Math.cos(be)) / l; return r1 * r1 + r2 * r2 + 2 * r1 * r2 * Math.cos(de2); };
    const max = (Math.abs(r1) + Math.abs(r2)) ** 2 || 1;
    const colour = (q: number): Hex => {
      const sum = [0, 0, 0];
      const all = [0, 0, 0];
      for (let l = 410; l <= 690; l += 14) {
        const c = hexRgb(g.light(l));
        for (let i = 0; i < 3; i++) { sum[i] += (c[i] * Rf(l, q)) / max; all[i] += c[i]; }
      }
      return toHex((sum[0] / all[0]) * 330, (sum[1] / all[1]) * 330, (sum[2] / all[2]) * 330);
    };
    const [y1, h] = [62, 12 + d * 0.062];
    const y2 = y1 - h;
    const film = colour(d);
    g.fillBox(g.L, y2, 104, y1, mix(film, g.dark ? '#22303C' : '#FFFFFF', 0.45));
    if (ns > 1.02) g.fillBox(g.L, g.B, 104, y2, g.dark ? '#28465F' : '#BFD9EC');
    g.line(g.L, y1, 104, y1, 'soft', 0.5);
    g.line(g.L, y2, 104, y2, 'soft', 0.5);
    const c = g.light(nm);
    const E: Pt = [40, y1];
    const [ta, tb] = [Math.tan(al * DEG), Math.tan(be)];
    const F: Pt = [E[0] + h * tb, y2];
    const G: Pt = [E[0] + 2 * h * tb, y1];
    const up = 32;
    ray(g, E[0] - up * ta, y1 + up, E[0], E[1], c, 1.1);
    ray(g, E[0], E[1], E[0] + up * ta, y1 + up, c, 0.9, 0.9);
    beam(g, [E, F, G], c, 0.9, 0.9);
    ray(g, G[0], G[1], G[0] + up * ta, y1 + up, c, 0.9, 0.9);
    ray(g, F[0], F[1], F[0] + (y2 - 8) * (ns > 1.02 ? Math.tan(Math.asin(clamp(Math.sin(al * DEG) / ns, -1, 1))) : ta), 8, c, 0.6, 0.5);
    g.handle(12, y2, 2.8, 'y', (_x, y) => ({ thicknessNm: (y1 - y - 12) / 0.062 }));
    g.dim(12, y2, 12, y1, `${g.n(d, 0)} nm`, -3);
    g.text(E[0] + up * ta - 3, y1 + up + 3, '1', { size: 4.4, bold: true });
    g.text(G[0] + up * ta + 3, y1 + up + 3, '2', { size: 4.4, bold: true });
    // Beide Anteile im Vergleich
    const path = 2 * n * d * Math.cos(be);
    const jump = (r1 < 0 ? 0.5 : 0) - (r2 < 0 ? 0.5 : 0);
    const ph = path / nm + jump;
    const rel = Math.cos(ph * TAU);
    const wv = (y: number, q: number, t: string) => { g.text(110, y, t, { size: 4, bold: true }); g.path(curve((u) => [114 + u * 38, y + 3 * Math.sin(u * TAU * 2.5 - g.clock * 3 - q * TAU)], 90), { c, w: 0.9 }); };
    wv(35, 0, '1');
    wv(26, ph, '2');
    g.text(131, 16, rel > 0.5 ? 'verstärken sich' : rel < -0.5 ? 'löschen sich aus' : 'teils, teils', { size: 4.8, bold: true, c: rel > 0.5 ? 'motion' : rel < -0.5 ? 'lorentz' : 'electric' });
    // Seifenblase im weißen Licht
    const [bx, by, R] = [132, 70, 21];
    for (let i = 16; i >= 1; i--) g.circle(bx, by, (R * i) / 16, { fill: colour(d * (1 + 0.75 * (i / 16) ** 3)), a: i === 16 ? 0.95 : 0.55 });
    g.ellipse(bx - 8, by + 9, 5, 3, { deg: 40, fill: '#FFFFFF', a: 0.75 });
    g.circle(bx, by, R, { c: g.dark ? '#DDE7EF' : '#7A92A5', w: 0.4 });
    g.text(bx, 95, 'so sieht es im Tageslicht aus', { size: 3.6, c: 'soft' });
    return {
      look: 'Das Licht wird oben und unten an der Haut gespiegelt. Je nach Dicke löschen sich andere Farben aus, darum schillert sie.',
      calc: `\\Delta s = 2\\,n\\,d\\,\\cos\\beta = 2 \\cdot ${tx(n, 2)} \\cdot ${tx(d, 0)}\\,nm \\cdot ${tx(Math.cos(be), 2)} = ${tx(path, 0)}\\,nm`,
    };
  },

  'wave-brewster': (g, p, s) => {
    const { brewsterDeg = 56, rPar = 0, rPerp = 0, atBrewster = 0 } = s.metrics;
    const [n, al] = [num(p, 'n2', 1.52), num(p, 'incDeg', 56)];
    const [cx, y0] = [66, 48];
    if (p.calcite) {
      // Kalkspat: ein Strahl wird zu zweien, Schrift erscheint doppelt
      g.path([[40, 22], [104, 22], [120, 66], [56, 66]], { fill: g.grad(40, 66, 120, 22, g.dark ? ['#4A6C88', '#2A4258'] : ['#F2F8FC', '#C3DAEA']), c: g.dark ? '#A9CBE4' : '#6A8FAB', w: 0.7, close: true, a: 0.92 });
      ray(g, 80, 96, 80, 66, 'electric', 1.4);
      beam(g, [[80, 66], [80, 22]], 'magnetic', 1.1);
      beam(g, [[80, 66], [68, 22]], 'lorentz', 1.1);
      ray(g, 80, 22, 80, 5, 'magnetic', 1);
      ray(g, 68, 22, 68, 5, 'lorentz', 1);
      for (let i = 0; i < 5; i++) { const y = 28 + i * 7.6; g.circle(80, y, 0.9, { fill: 'magnetic', c: 'paper', w: 0.2 }); const x = 68 + (12 * (y - 22)) / 44; g.line(x - 2, y, x + 2, y, 'lorentz', 0.7); }
      g.text(97, 12, 'ordentlich', { size: 3.8, bold: true, c: 'magnetic' });
      g.text(46, 12, 'außerordentlich', { size: 3.8, bold: true, c: 'lorentz' });
      g.text(140, 48, 'Licht', { size: 9, bold: true, a: 0.6 });
      g.text(143, 45, 'Licht', { size: 9, bold: true, a: 0.6 });
      g.text(140, 32, 'Schrift unter dem', { size: 3.6, c: 'soft' });
      g.text(140, 27, 'Kristall: doppelt', { size: 3.6, c: 'soft' });
      return { look: 'Kalkspat teilt Licht in zwei Strahlen, die senkrecht zueinander schwingen. Darum sieht man alles doppelt.' };
    }
    const be = Math.asin(Math.sin(al * DEG) / n);
    g.fillBox(g.L, g.B, g.R, y0, g.dark ? '#24435C' : '#BFD9EC');
    g.line(g.L, y0, g.R, y0, 'soft', 0.6);
    g.line(cx, 10, cx, 94, 'faint', 0.4, { dash: true });
    const l = 46;
    const inD: Pt = [Math.sin(al * DEG), -Math.cos(al * DEG)];
    const marks = (x: number, y: number, dx: number, dy: number, perp: number, par: number) => {
      for (let i = 0; i < 4; i++) {
        const t = 10 + i * 8;
        const [mx, my] = [x + dx * t, y + dy * t];
        if (i % 2 === 0 && perp > 0.01) g.circle(mx, my, 0.8 + perp, { fill: 'magnetic', c: 'paper', w: 0.3 });
        if (i % 2 === 1 && par > 0.01) for (const q of [-1, 1]) g.arrow(mx, my, -dy * q * (2 + 3 * par), dx * q * (2 + 3 * par), 'lorentz', '', { w: 0.6 });
      }
    };
    ray(g, cx - inD[0] * l, y0 - inD[1] * l, cx, y0, 'electric', 1.6);
    marks(cx - inD[0] * l, y0 - inD[1] * l, inD[0], inD[1], 1, 1);
    const k = Math.max(rPerp, rPar, 0.02);
    ray(g, cx, y0, cx + inD[0] * l, y0 - inD[1] * l, 'electric', 0.6 + Math.sqrt(k) * 1.4);
    marks(cx, y0, inD[0], -inD[1], Math.sqrt(rPerp / k), Math.sqrt(rPar / k) * 0.99);
    ray(g, cx, y0, cx + 40 * Math.sin(be), y0 - 40 * Math.cos(be), 'electric', 1.4);
    g.handle(cx - inD[0] * l, y0 - inD[1] * l, 3.2, 'xy', (x, y) => ({ incDeg: clamp(Math.atan2(cx - x, y - y0) / DEG, 10, 85) }));
    g.angle(cx, y0, 14, 90, 90 + al, `${g.n(al, 0)}°`, 'electric');
    const at = atBrewster > 0.5;
    if (at) { g.angle(cx, y0, 9, 90 - al, 90 - al - 90, '', 'motion'); }
    g.text(132, 90, at ? 'Brewster-Winkel!' : `Brewster-Winkel: ${g.n(brewsterDeg)}°`, { size: 4.8, bold: true, c: at ? 'motion' : 'ink' });
    // Spiegelung in beiden Schwingungsrichtungen
    for (const [y, t, v, c] of [[34, 'senkrecht', rPerp, 'magnetic'], [18, 'parallel', rPar, 'lorentz']] as const) {
      g.text(112, y + 5, t, { size: 3.8, bold: true, c, align: 'left' });
      g.rect(132, y, 40, 3.4, { r: 1.2, fill: 'paper', a: 0.7 });
      g.rect(112 + 20 * clamp(v, 0, 1), y, 40 * clamp(v, 0, 1), 3.4, { r: 1.2, fill: c });
      g.text(152, y + 5, `${g.n(v * 100, 1)} %`, { size: 3.8, bold: true, c, align: 'right' });
    }
    return {
      look: at ? 'Beim Brewster-Winkel spiegelt nur noch eine Schwingungsrichtung. Ein Polfilter löscht die Spiegelung ganz aus.' : 'Schwenk den Strahl. Bei einem bestimmten Winkel verschwindet eine Schwingungsrichtung aus der Spiegelung.',
      calc: `\\tan\\theta_B = n \\;\\Rightarrow\\; \\theta_B = \\arctan ${tx(n, 2)} = ${tx(brewsterDeg)}^\\circ`,
    };
  },

  'cap-ligo': (g, p, s) => {
    const v = (s.view2D as { capLigo?: { mergerFrac: number; chirpPts: Pt[]; strain1e21: number; freqHz: number } })?.capLigo;
    const { deltaLFm = 0, peakStrain1e21 = 1, freqHz = 35 } = s.metrics;
    const [m1, m2] = [num(p, 'm1Solar', 36), num(p, 'm2Solar', 29)];
    const f = clamp(v?.mergerFrac ?? 0, 0, 1);
    g.night('#04060C', '#0E1626');
    stars(g, 90, 8);
    // Zwei Schwarze Löcher und die Wellen, die von ihnen ausgehen
    const [bx, by] = [38, 70];
    const sep = lerp(17, 2.5, f ** 1.6);
    const th = phase('ligo', g.clock, 1.2 + f * 9);
    for (let i = 1; i < 11; i++) {
      const r = i * lerp(9, 5, f) + mod(g.clock * 7, lerp(9, 5, f));
      g.circle(bx, by, r, { c: '#8FB8FF', w: 0.5, a: clamp(0.5 - i * 0.045, 0, 1) * (0.35 + f) });
    }
    for (const [m, q] of [[m1, m2 / (m1 + m2)], [m2, -m1 / (m1 + m2)]] as const) {
      const [x, y] = [bx + sep * q * Math.cos(th), by + sep * q * Math.sin(th) * 0.55];
      const r = 2.2 + m * 0.055;
      g.glow(x, y, r * 2.3, '#FFB35C', 0.85);
      g.circle(x, y, r, { fill: '#000000', c: '#FFD9A0', w: 0.4 });
    }
    g.text(bx, 95, `${g.n(m1, 0)} und ${g.n(m2, 0)} Sonnenmassen`, { size: 3.8, bold: true, c: '#FFFFFF' });
    // Detektor von oben, Dehnung stark übertrieben
    const [cx, cy] = [98, 46];
    const st = Math.sin(th * 2) * clamp((v?.strain1e21 ?? 0) / Math.max(peakStrain1e21, 1e-6), -1, 1);
    const e = 2.6 * st;
    const [ax, ay] = [44 + e, 40 - e];
    g.line(cx, cy, cx + ax, cy, '#5E6B78', 3);
    g.line(cx, cy, cx, cy + ay, '#5E6B78', 3);
    laser(g, cx - 8, cy, 0, '#FF4D5E', 13, 6);
    beam(g, [[cx - 8, cy], [cx + ax, cy]], '#FF4D5E', 0.9);
    beam(g, [[cx, cy], [cx, cy + ay]], '#FF4D5E', 0.9);
    mirror(g, cx + ax, cy + 4, cx + ax, cy - 4);
    mirror(g, cx - 4, cy + ay, cx + 4, cy + ay);
    g.at(cx, cy, 45, () => glass(g, 0, 0, 9, 1.4, { r: 0.3 }));
    g.text(cx + 24, cy + 7, '4 km', { size: 3.8, bold: true, c: '#C9D6DF' });
    g.text(134, 80, 'Längenänderung', { size: 3.8, c: '#C9D6DF' });
    g.text(134, 72.6, `${g.n(Math.abs(deltaLFm) * 1000, 2)} · 10⁻¹⁸ m`, { size: 5, bold: true, c: '#FFFFFF' });
    g.text(134, 66, 'viel kleiner als ein Proton', { size: 3.4, c: '#C9D6DF' });
    // Zwitschern
    const pts = v?.chirpPts ?? [];
    g.rect(80, 17, 150, 26, { r: 2, fill: '#0A101B', a: 0.85 });
    if (pts.length > 1) {
      const x1 = pts[pts.length - 1][0] || 1;
      const m = Math.max(...pts.map((q) => Math.abs(q[1])), 1e-9);
      const P = (q: Pt): Pt => [10 + (140 * (q[0] - pts[0][0])) / (x1 - pts[0][0] || 1), 17 + (10 * q[1]) / m];
      g.path(pts.map(P), { c: '#7FE3B2', w: 0.8 });
      const x = 10 + 140 * f;
      g.line(x, 6, x, 28, '#FFD15C', 0.5);
    }
    g.text(12, 34, `Ton steigt an: ${g.n(freqHz, 0)} Hz`, { size: 4, bold: true, c: '#7FE3B2', align: 'left' });

    return {
      look: 'Zwei Schwarze Löcher verschmelzen und lassen den Raum zittern. Der eine Arm wird kurz länger, der andere kürzer.',
      calc: `h = \\frac{\\Delta L}{L} \\approx ${tx(peakStrain1e21, 2)} \\cdot 10^{-21}`,
    };
  },
};

/** Lichtfarbe leuchtend, unabhängig vom Design. */
function hexLight(c: Hex): Hex {
  const [r, g, b] = hexRgb(c);
  return toHex(r * 0.75 + 64, g * 0.75 + 64, b * 0.75 + 64);
}
