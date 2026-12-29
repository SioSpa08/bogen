import { ball, bars, block, ceiling, cloud, coil, dot, field, graph, hills, person, plot, pulley, rod, tree } from '../parts';
import { clamp, curve, de, type Ink, lerp, mod, num, type Pen, phase, type Pt, rnd, TAU } from '../pen';
import { type Scenes, tx } from './index';

type Hex = `#${string}`;
const water = (g: Pen): [Hex, Hex, Hex] => (g.dark ? ['#071C30', '#155783', '#A5E1FF'] : ['#2E80B8', '#8CC7E8', '#F4FCFF']);

export const SCENES: Scenes = {
  'wave-pendulum': (g, p, s) => {
    const v = (s.view2D as { pendulum?: { phaseRad: number; amp: number; yNorm: number } })?.pendulum;
    const { periodT = 1, eKin = 0, ePot = 0, eTot = 1 } = s.metrics;
    const yn = v?.yNorm ?? 0;
    const ph = v?.phaseRad ?? 0;
    const damp = num(p, 'damping', 0);
    const spring = p.pendulumKind !== 'string';
    const strip = (x0: number, w: number, y0: number, a: number, at: number) => {
      // Schreibstreifen: rechts läuft die Zeit davon
      g.line(x0, y0, x0 + w, y0, 'faint', 0.35, { dash: true });
      const n = 2.2;
      const f = (t: number): Pt => [x0 + t * w, y0 + a * Math.exp(damp * t * n * periodT * 0.5) * Math.sin(ph - t * n * TAU)];
      g.path(curve((t) => { const q = f(t); return [q[0], clamp(q[1], y0 - 38, y0 + 38)]; }, 120), { c: 'motion', w: 1 });
      g.circle(x0, at, 1.7, { fill: 'motion', c: 'paper', w: 0.4 });
      const t0 = mod((ph - Math.PI / 2) / TAU, 1) / n;
      const yt = y0 + a + 5;
      g.dim(x0 + t0 * w, yt, x0 + (t0 + 1 / n) * w, yt, '', 0);
      g.text(x0 + (t0 + 0.5 / n) * w, yt + 4.6, `$T$ = ${g.n(periodT, 2)} s`, { size: 5, bold: true, c: 'motion' });
    };
    const energy = (x: number, y: number, w: number) => bars(g, x, y, w, 15, Math.max(eTot, 1e-6), [{ t: 'Lage', v: ePot, c: 'electric' }, { t: 'Bewegung', v: eKin, c: 'motion' }]);
    if (spring) {
      const [cx, y0] = [30, 48];
      const a = num(p, 'amplitude', 0.2) * 42;
      const m = num(p, 'mass', 0.8);
      const h = 7 + Math.cbrt(m) * 5;
      const y = y0 + a * yn;
      ceiling(g, 10, 50, 94);
      coil(g, cx, 94, cx, y + h / 2 + 2, 11, 4, 0.5 + num(p, 'springD', 20) / 70, 'steel');
      block(g, cx, y, h * 1.15, h, 'red', { r: 1 });
      g.text(cx, y, `${de(m, 1)} kg`, { size: 3.6, bold: true, c: '#ffffff', halo: false });
      g.line(cx + h * 0.6, y, 58, y, 'motion', 0.4, { dash: true });
      g.dim(10, y0, 10, y0 + a, '', 0);
      g.handle(10, y0 + a, 2.4, 'y', (_x, yy) => ({ amplitude: (yy - y0) / 42 }));
      g.text(10, y0 - 5, `${g.n(num(p, 'amplitude', 0.2) * 100, 0)} cm`, { size: 3.4, c: 'soft' });
      strip(58, 94, y0, a, y);
      energy(66, 8, 44);
      g.text(134, 14, 'Schwere Masse: langsamer', { size: 3.4, c: 'soft' });
      g.text(134, 8.6, 'Harte Feder: schneller', { size: 3.4, c: 'soft' });
      return {
        look: 'Lage und Bewegung tauschen ständig Energie aus. Wie weit du ausziehst, ändert die Schwingungsdauer nicht.',
        calc: `T = 2\\pi\\sqrt{\\frac{m}{D}} = 2\\pi\\sqrt{\\frac{${tx(m)}\\,kg}{${tx(num(p, 'springD', 20), 0)}\\,N/m}} = ${tx(periodT, 2)}\\,s`,
      };
    }
    const [px, py] = [46, 94];
    const L = num(p, 'length', 1.4);
    const len = 14 + L * 17;
    const max = (num(p, 'angleDeg', 15) * Math.PI) / 180;
    const a = max * yn;
    const [bx, by] = [px + len * Math.sin(a), py - len * Math.cos(a)];
    ceiling(g, 28, 64, 94);
    g.path(curve((t) => [px + len * Math.sin(lerp(-max, max, t)), py - len * Math.cos(lerp(-max, max, t))], 40), { c: 'faint', w: 0.35, dash: true });
    g.line(px, py, px, py - len, 'faint', 0.3, { dash: true });
    g.angle(px, py, 13, -90, -90 + (a * 180) / Math.PI, '', 'electric');
    g.line(px, py, bx, by, 'soft', 0.6);
    // Schwere Kugel: größer und mit mehr Gewichtskraft, trotzdem gleich schnell
    const m = num(p, 'mass', 0.8);
    ball(g, bx, by, 2.6 + 2 * Math.cbrt(m), 'red');
    const fg = 7 + 8.5 * Math.sqrt(m);
    g.arrow(bx, by, 0, -fg, 'neutral', '$F_G$', { w: 1.1 });
    const fr = -fg * Math.sin(a);
    g.arrow(bx, by, fr * Math.cos(a), fr * Math.sin(a), 'lorentz', Math.abs(fr) > 2.4 ? '$F_R$' : '', { w: 1.3 });
    g.text(px - 6, py - len / 2, `${g.n(L, 2)} m`, { size: 4, bold: true, align: 'right' });
    g.handle(px, py - len, 2.6, 'y', (_x, y) => ({ length: (py - y - 14) / 17 }));
    strip(94, 60, 60, 13, 60 + 13 * yn);
    energy(100, 14, 44);
    return {
      look: 'Zieh am Ende des Fadens. Nur die Länge bestimmt, wie schnell das Pendel schwingt, nicht die Masse.',
      calc: `T = 2\\pi\\sqrt{\\frac{l}{g}} = 2\\pi\\sqrt{\\frac{${tx(L, 2)}\\,m}{9{,}81\\,m/s^2}} = ${tx(TAU * Math.sqrt(L / 9.81), 2)}\\,s`,
    };
  },

  'wave-pohl': (g, p, s) => {
    const v = (s.view2D as { pohl?: { drivePhaseRad: number; phaseLagRad: number; ampNorm: number; eta: number; damp: number } })?.pohl;
    const { etaNow: eta = 1, ampSteady = 1, phaseDeg = 0 } = s.metrics;
    const dl = num(p, 'damping', 0.25);
    const drive = v?.drivePhaseRad ?? 0;
    const lag = v?.phaseLagRad ?? 0;
    const A = (e: number) => 1 / Math.hypot(1 - e * e, 2 * dl * e);
    const amp = clamp(ampSteady / 4, 0.06, 1);
    const th = amp * 82 * Math.sin(drive - lag);
    const [cx, cy, R] = [48, 54, 30];
    // Ständer, Skala, Rad
    block(g, cx, 10, 74, 6, 'wood', { r: 1 });
    block(g, cx, 30, 6, 40, 'dark', { r: 0.6, side: true });
    g.circle(cx, cy, R + 7, { c: 'faint', w: 0.5 });
    for (let i = -8; i <= 8; i++) {
      const a = Math.PI / 2 - (i * 15 * Math.PI) / 180;
      const l = i % 2 ? 1.6 : 3;
      g.line(cx + (R + 7) * Math.cos(a), cy + (R + 7) * Math.sin(a), cx + (R + 7 - l) * Math.cos(a), cy + (R + 7 - l) * Math.sin(a), 'soft', 0.4);
    }
    g.at(cx, cy, th, () => {
      g.circle(0, 0, R - 2.4, { c: '#7A3B1D', w: 5.6 });
      g.circle(0, 0, R - 2.4, { c: '#C97B45', w: 4.8 });
      g.circle(0, 0, R - 3.4, { c: '#F2B187', w: 1 });
      for (let i = 0; i < 6; i++) g.line(0, 0, (R - 5) * Math.cos((i * TAU) / 6 + 0.52), (R - 5) * Math.sin((i * TAU) / 6 + 0.52), '#C97B45', 1.3);
      g.path([[-1.6, R - 1], [1.6, R - 1], [0, R + 5]], { fill: 'lorentz', close: true });
    });
    g.path(curve((t) => { const a = t * TAU * 3.2 + (th * Math.PI) / 180 * (1 - t); return [cx + (2 + t * 9) * Math.cos(a), cy + (2 + t * 9) * Math.sin(a)]; }, 120), { c: 'soft', w: 0.5 });
    g.circle(cx, cy, 2, { fill: '#59616A' });
    // Wirbelstrombremse unten
    block(g, cx, cy - R + 1, 10, 9, 'dark', { r: 0.6 });
    g.glow(cx, cy - R + 1, 9, 'magnetic', clamp(dl, 0, 1) * 0.8);
    // Antrieb
    const ex = 7;
    const [mx, my] = [ex, 34];
    g.circle(mx, my, 6, { fill: g.radial(mx, my, 6, ['#E6E9EC', '#8D959E']), c: '#3E454D', w: 0.3 });
    const [kx, ky] = [mx + 4 * Math.cos(drive), my + 4 * Math.sin(drive)];
    rod(g, kx, ky, mx + 4, cy + 14 + 4 * Math.sin(drive), 0.9, 'steel', 'round');
    rod(g, mx + 4, cy + 14 + 4 * Math.sin(drive), cx, cy, 0.7, 'steel', 'round');
    g.circle(kx, ky, 1.1, { fill: 'electric' });
    g.text(mx + 1, 24, 'Antrieb', { size: 3.4, c: 'soft' });
    // Resonanzkurve
    const top = Math.max(2.4, A(1) * 1.12);
    const P = plot(g, 100, 30, 52, 46, { x: [0, 2.1], y: [0, top], xn: [0, 1, 2], xt: 'Antrieb : Eigenfrequenz', yt: 'Ausschlag' });
    graph(g, P, A, 0.02, 2.1, 'electric', { w: 1, n: 160, area: true });
    g.line(...P(1, 0), ...P(1, top), 'motion', 0.4, { dash: true });
    dot(g, P(eta, A(eta)), 'lorentz', 1.8);
    g.handle(...P(eta, A(eta)), 2.4, 'x', (x) => ({ driveFreq: ((x - 100) / 52) * 2.1 * (num(p, 'driveFreq', 1) / Math.max(eta, 0.01)) }));
    g.text(126, 90, Math.abs(eta - 1) < 0.08 ? 'Resonanz!' : eta < 1 ? 'Antrieb zu langsam' : 'Antrieb zu schnell', { size: 5, bold: true, c: Math.abs(eta - 1) < 0.08 ? 'lorentz' : 'ink' });
    g.text(126, 17, `${g.n(ampSteady)}-facher Ausschlag`, { size: 4.2, bold: true, c: 'electric' });
    g.text(126, 10.6, `Das Rad hinkt ${g.n(phaseDeg, 0)}° hinterher`, { size: 3.8, c: 'soft' });
    return {
      look: 'Zieh den roten Punkt auf die gestrichelte Linie. Trifft der Antrieb die Eigenfrequenz, schaukelt sich das Rad auf.',
      calc: `\\frac{\\hat{x}}{\\hat{x}_0} = \\frac{1}{\\sqrt{(1-\\eta^2)^2 + (2\\delta\\,\\eta)^2}} = ${tx(A(eta), 2)} \\quad (\\eta = ${tx(eta, 2)})`,
    };
  },

  'wave-coupled': (g, p, s) => {
    const { w1 = 3, w2 = 3.3, tBeat = 16 } = s.metrics;
    const mode = String(p.initMode);
    const t = s.time;
    const [av, d] = [(w1 + w2) / 2, (w2 - w1) / 2];
    const f = (q: number): Pt => (mode === 'inPhase' ? [Math.cos(w1 * q), Math.cos(w1 * q)] : mode === 'antiPhase' ? [Math.cos(w2 * q), -Math.cos(w2 * q)] : [Math.cos(d * q) * Math.cos(av * q), Math.sin(d * q) * Math.sin(av * q)]);
    const [a, b] = f(t);
    const e1 = mode === 'beat' ? Math.cos(d * t) ** 2 : 0.5;
    const len = 26 + num(p, 'length', 1.2) * 15;
    ceiling(g, 12, 80, 94);
    const at = (x: number, q: number, l = len): Pt => [x + l * Math.sin(q * 0.42), 94 - l * Math.cos(q * 0.42)];
    const [A, B] = [at(26, a), at(66, b)];
    const [Am, Bm] = [at(26, a, len * 0.62), at(66, b, len * 0.62)];
    coil(g, Am[0], Am[1], Bm[0], Bm[1], 10, 2, 0.35 + num(p, 'coupling', 1.2) * 0.2, 'steel');
    for (const [x, q, c] of [[26, A, 'red'], [66, B, 'blue']] as const) {
      g.line(x, 94, q[0], q[1], 'soft', 0.7);
      ball(g, q[0], q[1], 5, c);
    }
    bars(g, 20, 9, 52, 17, 1, [{ t: 'Pendel 1', v: e1, c: 'lorentz', s: `${g.n(e1 * 100, 0)} %` }, { t: 'Pendel 2', v: 1 - e1, c: 'magnetic', s: `${g.n((1 - e1) * 100, 0)} %` }]);
    const span = tBeat * 1.15;
    const now = mod(t, tBeat);
    for (const [i, c, y] of [[0, 'lorentz', 74], [1, 'magnetic', 42]] as const) {
      g.line(98, y, 154, y, 'faint', 0.3);
      g.path(curve((q) => [98 + q * 56, y + f(q * span)[i] * 11], 420), { c, w: 0.7 });
      g.text(98, y + 15, `Pendel ${i + 1}`, { size: 3.6, bold: true, c, align: 'left' });
    }
    const x = 98 + (now / span) * 56;
    g.line(x, 28, x, 88, 'electric', 0.5);
    if (mode === 'beat') {
      g.dim(98, 24, 98 + 56 / 1.15, 24, '', 0);
      g.text(126, 18.4, `hin und zurück in ${g.n(tBeat)} s`, { size: 4.2, bold: true, c: 'electric' });
    } else g.text(126, 18.4, mode === 'inPhase' ? 'Die Feder bleibt entspannt' : 'Die Feder arbeitet mit: schneller', { size: 4, bold: true });
    return {
      look: mode === 'beat' ? 'Die Energie wandert durch die Feder komplett von einem Pendel zum anderen und wieder zurück.' : mode === 'inPhase' ? 'Beide schwingen im Gleichtakt. Die Feder wird nie gedehnt und merkt nichts davon.' : 'Beide schwingen gegeneinander. Die Feder zieht zusätzlich zurück, darum geht es schneller.',
      calc: `T_S = \\frac{2\\pi}{\\omega_2 - \\omega_1} = \\frac{2\\pi}{${tx(w2, 2)} - ${tx(w1, 2)}}\\,s = ${tx(tBeat)}\\,s`,
    };
  },

  'found-wave-basics': (g, p, s) => {
    const { cMs = 1 } = s.metrics;
    const [f, la, a] = [num(p, 'freqHz', 0.8), num(p, 'lambdaM', 2), num(p, 'ampM', 0.35)];
    const k = 36;
    const L = la * k;
    const w = phase('wb', g.clock, f * TAU);
    const u = (x: number) => Math.sin(((x - 14) / L) * TAU - w);
    const crest = (n: number) => 14 + (((w + Math.PI / 2) / TAU) % 1) * L + n * L;
    let i0 = 0;
    while (crest(i0) < 22) i0++;
    const [c1, c2] = [crest(i0), crest(i0 + 1)];
    if (p.waveType === 'longitudinal') {
      const y0 = 54;
      const d = L * 0.115 * clamp(a / 0.35, 0.3, 1.3);
      const sh = (x: number) => x + d * Math.cos(((x - 14) / L) * TAU - w);
      block(g, 3, y0, 10, 46, 'dark', { r: 1.4 });
      g.path([[8, y0 - 18], [sh(12) - 1, y0 - 7], [sh(12) - 1, y0 + 7], [8, y0 + 18]], { fill: '#59616A', close: true });
      for (let i = 0; i < 1050; i++) {
        const x = lerp(14, 172, rnd(i, 3));
        g.circle(sh(x), y0 - 21 + rnd(i, 7) * 42, 0.62, { fill: 'electron', a: 0.85 });
      }
      const mx = 86;
      g.line(mx - d, y0 - 26, mx + d, y0 - 26, 'lorentz', 0.5);
      g.circle(sh(mx), y0, 1.8, { fill: 'lorentz', c: 'paper', w: 0.4 });
      g.circle(sh(mx), y0 - 26, 1.2, { fill: 'lorentz' });
      // Verdichtungen liegen dort, wo die Verschiebung durch null fällt
      const dense = (n: number) => 14 + (mod(w - Math.PI / 2 + Math.PI, TAU) / TAU) * L + n * L;
      let j = 0;
      while (dense(j) < 20) j++;
      g.dim(dense(j), 82, dense(j + 1), 82, '', 0);
      g.text((dense(j) + dense(j + 1)) / 2, 87.4, `$λ$ = ${g.n(la, 2)} m`, { size: 5, bold: true, c: 'electric' });
      g.text(80, 16, 'Jedes Teilchen schwingt nur hin und her', { size: 4, c: 'soft' });
    } else {
      const y0 = 50;
      const h = a * k * 1.15;
      g.line(g.L, y0, g.R, y0, 'faint', 0.35, { dash: true });
      g.path(curve((t) => { const x = lerp(14, g.R + 4, t); return [x, y0 + h * u(x)]; }, 260), { c: 'magnetic', w: 1.1 });
      for (let x = 14; x < g.R + 3; x += 4) g.circle(x, y0 + h * u(x), 1.05, { fill: 'magnetic', c: 'paper', w: 0.25 });
      rod(g, 14, y0 + h * u(14), 2, y0 + h * u(14), 1.6, 'steel', 'round');
      const mx = 90;
      g.line(mx, y0 - h, mx, y0 + h, 'lorentz', 0.5);
      g.circle(mx, y0 + h * u(mx), 2.2, { fill: 'lorentz', c: 'paper', w: 0.5 });
      if (c2 < g.R + 30) {
        const yy = y0 + h + 5;
        g.dim(c1, yy, c2, yy, '', 0);
        g.text(clamp((c1 + c2) / 2, 24, 136), yy + 5, `$λ$ = ${g.n(la, 2)} m`, { size: 5, bold: true, c: 'electric' });
      }
      g.dim(6, y0, 6, y0 + h, '', 0);
      g.handle(6, y0 + h, 2.4, 'y', (_x, y) => ({ ampM: (y - y0) / (k * 1.15) }));
      g.text(mx + 4, y0 - h - 4, 'schwingt nur auf und ab', { size: 3.6, c: 'lorentz', align: 'left' });
    }
    g.arrow(112, 8, clamp(8 + cMs * 6, 10, 40), 0, 'motion', '', { w: 1.4 });
    g.text(108, 8, `$c$ = ${g.n(cMs, 2)} m/s`, { size: 5, bold: true, c: 'motion', align: 'right' });
    return {
      look: 'Der rote Punkt bleibt an seinem Platz. Nur das Muster wandert weiter: Eine Welle trägt Energie, keine Materie.',
      calc: `c = \\lambda \\cdot f = ${tx(la, 2)}\\,m \\cdot ${tx(f, 2)}\\,Hz = ${tx(cMs, 2)}\\,\\frac{m}{s}`,
    };
  },

  'wave-ripple': (g, p, s) => {
    const { nRef = 1.33, beta2Deg = 15, maxOrder = 1 } = s.metrics;
    const mode = String(p.waveMode);
    const [la, d] = [num(p, 'wavelength', 1.4) * 10, num(p, 'slitDist', 2.8) * 10];
    const k = TAU / la;
    const w = phase('rip', g.clock, num(p, 'freq', 1.5) * TAU * 0.55);
    const dp = (num(p, 'phaseDeg', 0) * Math.PI) / 180;
    const fade = num(p, 'damping', 0) * 0.0045;
    const [lo, mid, hi] = water(g);
    const hot: Hex = g.dark ? '#FFD15C' : '#A8283A';
    const lab: Ink = g.dark ? '#FFFFFF' : 'ink';
    const [L, R, B, T] = [g.L, g.R, g.B, g.T];
    const cy = 50;
    const ring = (r: number, q = 0) => (Math.sin(k * r - w + q) * Math.exp(-fade * r)) / Math.sqrt(1 + r * 0.05);
    let look = '';
    let calc: string | undefined;
    if (mode === 'twoSource') {
      const sx = 26;
      field(g, L, B, R, T, (x, y) => 0.62 * (ring(Math.hypot(x - sx, y - cy - d / 2)) + ring(Math.hypot(x - sx, y - cy + d / 2), dp)), lo, mid, hi);
      for (let m = -maxOrder; m <= maxOrder; m++) {
        const a = ((m - dp / TAU) * la) / 2;
        const c = d / 2;
        if (Math.abs(a) >= c) continue;
        const b = Math.sqrt(c * c - a * a);
        g.path(curve((t) => { const u = t * 4.2; return [sx + b * Math.sinh(u), cy + a * Math.cosh(u)]; }, 60).filter(([x, y]) => x < R + 5 && y > B - 5 && y < T + 5), { c: hot, w: 0.7, dash: true });
        const x = 140;
        const u = Math.asinh((x - sx) / b);
        const y = cy + a * Math.cosh(u);
        if (y > 6 && y < 94) g.text(150, clamp(y, 6, 94), `${m}`, { size: 4.4, bold: true, c: hot });
      }
      for (const q of [-1, 1]) {
        ball(g, sx, cy + (q * d) / 2, 2.6, 'yellow');
        g.handle(sx, cy + (q * d) / 2, 3.4, 'y', (_x, y) => ({ slitDist: (Math.abs(y - cy) * 2) / 10 }));
      }
      g.dim(12, cy - d / 2, 12, cy + d / 2, '', 0, lab);
      look = 'Auf den gelben Linien verstärken sich die Wellen. Dazwischen löschen sie sich aus, das Wasser bleibt ruhig.';
      calc = `\\sin\\alpha_1 = \\frac{\\lambda}{d} = \\frac{${tx(la / 10)}\\,cm}{${tx(d / 10)}\\,cm} = ${tx(la / d, 2)}`;
    } else if (mode === 'singleSlit' || mode === 'doubleSlit') {
      const sx = 52;
      const gaps = mode === 'singleSlit' ? [[cy - d / 2, cy + d / 2]] : [[cy - d / 2 - 3, cy - d / 2 + 3], [cy + d / 2 - 3, cy + d / 2 + 3]];
      const src = gaps.flatMap(([a, b]) => { const n = mode === 'singleSlit' ? 11 : 3; return Array.from({ length: n }, (_, i) => lerp(a, b, (i + 0.5) / n)); });
      const norm = mode === 'singleSlit' ? 2.6 / src.length : 1.5 / src.length;
      field(g, L, B, R, T, (x, y) => {
        if (x < sx) return 0.6 * Math.sin(k * (x - sx) - w);
        let v = 0;
        for (const q of src) v += ring(Math.hypot(x - sx, y - q));
        return v * norm;
      }, lo, mid, hi, 170);
      const edge = [B - 4, ...gaps.flat(), T + 4];
      for (let i = 0; i < edge.length; i += 2) block(g, sx, (edge[i] + edge[i + 1]) / 2, 3.4, edge[i + 1] - edge[i], 'dark', { r: 0.4, side: true });
      g.handle(sx, cy + d / 2, 2.8, 'y', (_x, y) => ({ slitDist: (Math.abs(y - cy) * 2) / 10 }));
      look = mode === 'singleSlit' ? 'Mach den Spalt enger. Je schmaler die Öffnung, desto stärker laufen die Wellen dahinter um die Ecke.' : 'Aus jedem Spalt kommt eine neue Welle. Hinter der Wand überlagern sie sich zu einem Muster aus Strahlen.';
      calc = mode === 'singleSlit' ? `\\sin\\alpha_{min} = \\frac{\\lambda}{b} = \\frac{${tx(la / 10)}}{${tx(d / 10)}} = ${tx(la / d, 2)}` : `\\sin\\alpha_1 = \\frac{\\lambda}{d} = \\frac{${tx(la / 10)}}{${tx(d / 10)}} = ${tx(la / d, 2)}`;
    } else if (mode === 'refraction') {
      const s2 = Math.sin((beta2Deg * Math.PI) / 180);
      const al = Math.asin(clamp(nRef * s2, -1, 1));
      const kx = k * Math.sin(al);
      const [k1, k2] = [k * Math.cos(al), Math.sqrt(Math.max(0, (k * nRef) ** 2 - kx * kx))];
      field(g, L, B, R, T, (x, y) => 0.7 * Math.sin(kx * (x - 80) - (y > cy ? k1 : k2) * (y - cy) - w), lo, mid, hi);
      g.fillBox(L, B, R, cy, g.dark ? '#0B2A22' : '#2F7D5B', 0.32);
      g.line(L, cy, R, cy, lab, 0.6);
      g.line(80, 14, 80, 88, lab, 0.4, { dash: true });
      const ad = (al * 180) / Math.PI;
      const l1 = 42;
      g.arrow(80 - l1 * Math.sin(al), cy + l1 * Math.cos(al), (l1 - 2) * Math.sin(al), -(l1 - 2) * Math.cos(al), hot, '', { w: 1.5 });
      const b2 = (beta2Deg * Math.PI) / 180;
      g.arrow(80, cy, 38 * Math.sin(b2), -38 * Math.cos(b2), hot, '', { w: 1.5 });
      g.angle(80, cy, 17, 90, 90 + ad, `${g.n(ad, 0)}°`, hot);
      g.angle(80, cy, 17, -90, -90 + beta2Deg, `${g.n(beta2Deg, 0)}°`, hot);
      g.text(140, 88, 'tief: schnell', { size: 4.4, bold: true, c: lab });
      g.text(140, 12, 'flach: langsam', { size: 4.4, bold: true, c: lab });
      look = 'Im neuen Bereich ist die Welle langsamer. Darum rücken die Wellenberge zusammen und die Richtung knickt ab.';
      calc = `\\frac{\\sin\\alpha}{\\sin\\beta} = \\frac{c_1}{c_2} = n = ${tx(nRef, 2)}`;
    } else {
      const [xv, fl] = [138, 42];
      const xf = xv - fl;
      const wall = (y: number) => xv - (y - cy) ** 2 / (4 * fl);
      // Jeder Punkt des Spiegels sendet die ankommende Welle neu aus
      const pts = Array.from({ length: 26 }, (_, i): Pt => { const y = lerp(-4, 104, i / 25); return [wall(y), y]; });
      field(g, L, B, R, T, (x, y) => {
        if (x > wall(y)) return 0;
        let v = 0;
        for (const [a, b] of pts) { const q = Math.hypot(x - a, y - b); v += Math.sin(k * (a + q) - w) / Math.sqrt(q + 4); }
        return 0.3 * Math.sin(k * x - w) + 0.26 * v;
      }, lo, mid, hi, 130);
      g.path(curve((t) => { const y = lerp(B - 2, T + 2, t); return [wall(y), y]; }, 60), { c: g.dark ? '#C6CCD2' : '#3E454D', w: 2 });
      g.glow(xf, cy, 10, hot, 0.7);
      g.circle(xf, cy, 1.6, { fill: hot });
      g.text(xf, cy - 9, 'Brennpunkt', { size: 4.2, bold: true, c: lab });
      look = 'Der gebogene Spiegel lenkt alle Wellen auf einen Punkt. So arbeiten Satellitenschüssel und Spiegelteleskop.';
    }
    return { look, calc };
  },

  'wave-standing-pol': (g, p, s) => {
    const n = Math.round(num(p, 'harmonic', 3));
    const { malus = 1 } = s.metrics;
    const [x1, x2, y0, a] = [18, 142, 66, 17];
    const c = Math.cos(phase('st', g.clock, 2.2 + n * 0.9));
    const f = (x: number) => Math.sin((n * Math.PI * (x - x1)) / (x2 - x1));
    for (const x of [x1 - 5, x2 + 5]) { block(g, x, y0, 8, 14, 'dark', { r: 1 }); }
    for (const q of [-1, 1]) g.path(curve((t) => { const x = lerp(x1, x2, t); return [x, y0 + q * a * f(x)]; }, 200), { c: 'faint', w: 0.4, dash: true });
    for (const h of [0.75, 0.4]) g.path(curve((t) => { const x = lerp(x1, x2, t); return [x, y0 + a * c * h * f(x)]; }, 160), { c: 'electric', w: 0.5, a: 0.25 });
    g.path(curve((t) => { const x = lerp(x1, x2, t); return [x, y0 + a * c * f(x)]; }, 220), { c: 'electric', w: 1.5 });
    for (let i = 0; i <= n; i++) g.circle(lerp(x1, x2, i / n), y0, 1.8, { fill: 'lorentz', c: 'paper', w: 0.4 });
    g.text(lerp(x1, x2, 1 / n), y0 - 6, 'Knoten', { size: 3.6, bold: true, c: 'lorentz' });
    g.text(lerp(x1, x2, 0.5 / n), y0 + a + 5, 'Bauch', { size: 3.6, bold: true, c: 'electric' });
    g.text(118, y0 + a + 8, `${n === 1 ? 'Grundton' : `${n - 1}. Oberschwingung`}: ${n} ${n === 1 ? 'Bauch' : 'Bäuche'}`, { size: 4.4, bold: true });
    // Polfilter
    const al = num(p, 'polAngle', 35);
    const y = 24;
    g.line(g.L, 41, g.R, 41, 'hair', 0.3);
    const beam = (xa: number, xb: number, b: number) => g.fillBox(xa, y - 3, xb, y + 3, '#FFD15C', 0.12 + b * 0.75);
    beam(14, 50, 1);
    beam(50, 96, 0.6);
    beam(96, 132, 0.6 * malus);
    for (const [x, deg] of [[50, 0], [96, al]] as const) {
      g.at(x, y, deg, () => {
        g.circle(0, 0, 11, { fill: g.dark ? '#22303C' : '#CBD8E2', a: 0.8, c: 'soft', w: 0.9 });
        for (let i = -4; i <= 4; i++) g.line(i * 2.2, -Math.sqrt(108 - (i * 2.2) ** 2), i * 2.2, Math.sqrt(108 - (i * 2.2) ** 2), 'ink', 0.35, { a: 0.7 });
      });
    }
    g.handle(96 + 11 * Math.sin((-al * Math.PI) / 180), y + 11 * Math.cos((al * Math.PI) / 180), 2.4, 'xy', (x, yy) => ({ polAngle: clamp((Math.atan2(-(x - 96), yy - y) * 180) / Math.PI, 0, 90) }));
    g.circle(140, y, 8, { fill: '#FFD15C', a: 0.08 + malus * 0.9, c: 'soft', w: 0.4 });
    g.text(140, y - 13, `${g.n(malus * 100, 0)} %`, { size: 4.4, bold: true });
    g.text(96, y - 15.4, `${g.n(al, 0)}° gedreht`, { size: 3.8, bold: true });
    g.text(50, y - 15.4, 'Polfilter', { size: 3.8, c: 'soft' });
    return {
      look: 'Oben: Nur ganze Bäuche passen auf die Saite. Unten: Dreh den zweiten Filter, bis kein Licht mehr durchkommt.',
      calc: `I = I_0 \\cdot \\cos^2\\alpha = I_0 \\cdot \\cos^2 ${tx(al, 0)}^\\circ = ${tx(malus * 100, 0)}\\,\\% \\;I_0`,
    };
  },

  'wave-doppler': (g, p, s) => {
    const { fApproach = 440, fRecede = 440, machAngleDeg = 90 } = s.metrics;
    const m = num(p, 'mach', 0.45);
    const rel = p.dopplerMode === 'relativistic';
    const [sx, sy] = [80, 50];
    if (rel) g.night('#04060C', '#0B1020');
    else {
      g.outdoors(m >= 0.9 ? 14 : 34, 'gras');
      if (m >= 0.9) { hills(g, 14, 12, 3); cloud(g, 30, 84, 22, 0.6); cloud(g, 128, 20, 18, 0.5); }
    }
    const gapT = 11;
    const t = phase('dop', g.clock, 15);
    const cap = Math.min(m, 2.2);
    for (let i = 0; i < 22; i++) {
      const age = mod(t, gapT) + i * gapT;
      const x = sx - cap * age;
      const a = clamp(1 - age / 190, 0, 1);
      if (rel) {
        g.ctx.save();
        g.ellipse(x, sy, age, age, { c: '#8FD0FF', w: 0.7, a: a * 0.9, from: -80, to: 80 });
        g.ellipse(x, sy, age, age, { c: '#FF6B5E', w: 0.7, a: a * 0.9, from: 100, to: 260 });
        g.ctx.restore();
      } else g.circle(x, sy, age, { c: g.dark ? '#BFE3FF' : '#1F5F9E', w: 0.6, a: a * 0.85 });
    }
    if (!rel && m > 1.01) {
      const mu = (machAngleDeg * Math.PI) / 180;
      const l = 150;
      for (const q of [-1, 1]) g.line(sx, sy, sx - l * Math.cos(mu), sy + q * l * Math.sin(mu), 'lorentz', 1.4);
      g.angle(sx, sy, 24, 180 - machAngleDeg, 180, `${g.n(machAngleDeg, 0)}°`, 'lorentz');
    }
    if (rel) { g.glow(sx, sy, 14, '#FFF3CF', 1); g.circle(sx, sy, 3.4, { fill: '#FFFFFF' }); }
    else if (m >= 0.9) {
      g.path([[sx - 15, sy], [sx - 13, sy + 6], [sx - 9, sy + 1.8], [sx + 6, sy + 1.8], [sx + 13, sy], [sx + 6, sy - 1.6], [sx - 14, sy - 1.6]], { fill: g.grad(0, sy + 6, 0, sy - 2, ['#F4F6F8', '#9AA5AF']), c: '#3E454D', w: 0.35, close: true });
      g.path([[sx - 5, sy - 0.4], [sx - 11, sy - 5], [sx - 8, sy - 5], [sx + 3, sy - 0.6]], { fill: '#7A838C', close: true });
    } else {
      g.at(sx, sy - 7, 0, () => {
        g.path([[-12, 2], [-12, 13], [5, 13], [10, 8], [13, 7], [13, 2]], { fill: g.grad(0, 13, 0, 2, ['#FFFFFF', '#D5DADF']), c: '#59616A', w: 0.35, close: true });
        g.fillBox(-12, 5.4, 13, 7.2, '#D43D49');
        g.path([[4, 12], [8.8, 7.8], [4, 7.8]], { fill: '#3B5A70', close: true });
        g.rect(-1, 14, 5, 1.8, { r: 0.6, fill: '#2E7BD6' });
        g.glow(-1, 14.4, 7, '#4FA3FF', 0.5 + 0.5 * Math.sin(g.clock * 9));
        for (const x of [-7, 7.4]) g.circle(x, 2, 2.6, { fill: '#22262B', c: '#9AA3AC', w: 0.6 });
      });
    }
    g.arrow(sx + 15, sy + 13, clamp(6 + m * 12, 0, 30), 0, 'motion', '', { w: 1.3 });
    if (!rel && m < 0.9) { person(g, 12, 34, 16, 'magnetic'); person(g, 148, 34, 16, 'lorentz'); tree(g, 33, 33, 14); }
    const u = rel ? 'THz' : 'Hz';
    if (m < 1) {
      g.text(148, 88, `${g.n(fApproach, 0)} ${u}`, { size: 6, bold: true, c: rel ? '#8FD0FF' : 'lorentz' });
      g.text(148, 81.4, rel ? 'blauer' : 'klingt höher', { size: 3.8, c: rel ? '#C9D6DF' : 'soft' });
      g.text(14, 88, `${g.n(fRecede, 0)} ${u}`, { size: 6, bold: true, c: rel ? '#FF8A7E' : 'magnetic' });
      g.text(14, 81.4, rel ? 'röter' : 'klingt tiefer', { size: 3.8, c: rel ? '#C9D6DF' : 'soft' });
    } else g.text(84, 90, m > 1.02 ? 'Überschall: Man hört erst nichts, dann den Knall' : 'Schallmauer: Alle Wellen stauen sich vorn', { size: 4, bold: true });
    g.text(80, 6, rel ? `${g.n(m * 100, 0)} % der Lichtgeschwindigkeit` : `Mach ${g.n(m, 2)}, das sind ${g.n(m * 1235, 0)} km/h`, { size: 4.4, bold: true, c: rel ? '#FFFFFF' : 'ink' });
    return {
      look: m >= 1 && !rel ? 'Die Quelle ist schneller als ihr eigener Schall. Die Wellen türmen sich zu einem Kegel auf.' : rel ? 'Kommt ein Stern auf uns zu, wird sein Licht blauer. Entfernt er sich, wird es röter.' : 'Vor dem Wagen werden die Wellen zusammengeschoben, dahinter gedehnt. Darum ändert sich der Ton beim Vorbeifahren.',
      calc: m < 1 && !rel ? `f = \\frac{f_0}{1 - v/c} = \\frac{${tx(num(p, 'fSource', 440), 0)}\\,Hz}{1 - ${tx(m, 2)}} = ${tx(num(p, 'fSource', 440) / (1 - m), 0)}\\,Hz` : m > 1.01 && !rel ? `\\sin\\alpha = \\frac{c}{v} = \\frac{1}{${tx(m, 2)}} \\Rightarrow \\alpha = ${tx(machAngleDeg, 0)}^\\circ` : undefined,
    };
  },

  'wave-fourier': (g, _p, s) => {
    const h = (s.view2D as { fourier?: { harmonics: number[] } })?.fourier?.harmonics ?? [];
    const { f0Hz = 220 } = s.metrics;
    const cs: Hex[] = g.dark ? ['#FFB454', '#5CC8FF', '#7BE495', '#FF7A8A', '#C39BFF', '#FFE27A', '#8FE3D6'] : ['#B25F00', '#0B6FA8', '#2F7D32', '#B3263A', '#6B3FA0', '#8A6D00', '#117A6D'];
    const sh = phase('fou', g.clock, 0.35);
    const one = (n: number, x: number) => Math.sin(n * TAU * (x - sh));
    const [x0, w] = [10, 88];
    const act = h.map((a, i) => [i + 1, a] as const).filter(([, a]) => Math.abs(a) > 0.01);
    const total = act.reduce((q, [, a]) => q + Math.abs(a), 0) || 1;
    const amp = 21 / Math.max(1, total * 0.72);
    g.line(x0, 68, x0 + w, 68, 'faint', 0.35);
    for (const [n, a] of act) g.path(curve((t) => [x0 + t * w, 68 + a * amp * one(n, t * 2)], 200), { c: cs[(n - 1) % 7], w: 0.4, a: 0.45 });
    g.path(curve((t) => [x0 + t * w, 68 + amp * act.reduce((q, [n, a]) => q + a * one(n, t * 2), 0)], 320), { c: 'ink', w: 1.4 });
    g.text(x0, 95, 'Summe: das hörst du', { size: 4.2, bold: true, align: 'left' });
    // Einzelne Töne darunter
    const row = Math.min(9, 34 / Math.max(act.length, 1));
    act.forEach(([n, a], i) => {
      const y = 36 - i * row;
      g.path(curve((t) => [x0 + 14 + t * (w - 14), y + (a * row * 0.42) * one(n, t * 2)], 200), { c: cs[(n - 1) % 7], w: 0.8 });
      g.text(x0 + 10, y, `${n}·$f$`, { size: 3.6, bold: true, c: cs[(n - 1) % 7], align: 'right' });
    });
    // Spektrum mit greifbaren Balken
    const [bx, by, bh] = [108, 24, 48];
    g.line(bx - 2, by, 156, by, 'soft', 0.5);
    for (let i = 0; i < 7; i++) {
      const [x, a] = [bx + 3 + i * 6.8, Math.abs(h[i] ?? 0)];
      g.rect(x, by + bh / 2, 4.6, bh, { r: 0.8, fill: 'hair' });
      if (a > 0.005) g.rect(x, by + (a * bh) / 2, 4.6, a * bh, { r: 0.8, fill: cs[i] });
      g.text(x, by - 4, `${i + 1}`, { size: 3.6, bold: true, c: cs[i] });
      if ([0, 1, 2, 4].includes(i)) g.handle(x, by + a * bh, 2.6, 'y', (_x, y) => ({ preset: 'custom', a1: Math.abs(h[0] ?? 0), a2: Math.abs(h[1] ?? 0), a3: Math.abs(h[2] ?? 0), a5: Math.abs(h[4] ?? 0), [`a${i + 1}`]: (y - by) / bh }));
    }
    g.text(132, 82, 'Zutaten', { size: 4.2, bold: true });
    g.text(132, 13, `Grundton ${g.n(f0Hz, 0)} Hz`, { size: 4, c: 'soft' });
    return {
      look: 'Zieh an den Balken. Jeder Klang ist eine Mischung aus einfachen Schwingungen, die Mischung macht das Instrument.',
      calc: `y(t) = ${act.slice(0, 4).map(([n, a]) => `${tx(Math.abs(a), 2)}\\sin(${n === 1 ? '' : n}\\omega t)`).join(' + ')}${act.length > 4 ? ' + \\dots' : ''}`,
    };
  },

  'app-anc-headphones': (g, p, s) => {
    const { reductionDb = 0, effPhaseDeg = 180, residualRatio = 1 } = s.metrics;
    const on = p.ancOn !== false;
    const f = num(p, 'freqHz', 180);
    const gain = on ? num(p, 'gain', 1) : 0;
    const n = lerp(1.6, 8, clamp(Math.log(f / 60) / Math.log(1600 / 60), 0, 1));
    const w = phase('anc', g.clock, 3.4);
    const [x0, x1] = [8, 100];
    const wave = (y: number, a: number, ph: number, c: Ink, name: string) => {
      g.line(x0, y, x1, y, 'faint', 0.3);
      g.path(curve((t) => [lerp(x0, x1, t), y + a * 6.2 * Math.sin(n * TAU * t - w + ph)], 260), { c, w: 1.2 });
      g.text(x0, y + 14.8, name, { size: 4, bold: true, c, align: 'left' });
    };
    const ph = (effPhaseDeg * Math.PI) / 180;
    wave(78, 1, 0, 'lorentz', 'Lärm von außen');
    wave(48, gain, ph, 'electric', on ? 'Gegenschall aus dem Hörer' : 'Gegenschall aus');
    const [re, im] = [1 + gain * Math.cos(ph), gain * Math.sin(ph)];
    wave(18, Math.hypot(re, im), Math.atan2(im, re), 'motion', 'Das kommt im Ohr an');
    // Kopf mit Hörer
    const [hx, hy] = [130, 52];
    g.path(curve((t) => { const a = t * TAU; return [hx + 17 * Math.cos(a), hy + 21 * Math.sin(a)]; }, 50), { fill: g.dark ? '#C99B7A' : '#E8BE9C', close: true });
    g.path([[hx - 7, hy - 18], [hx - 9, hy - 34], [hx + 13, hy - 34], [hx + 9, hy - 16]], { fill: g.dark ? '#C99B7A' : '#E8BE9C', close: true });
    g.path(curve((t) => { const a = lerp(0.15, Math.PI - 0.1, t); return [hx + 18.4 * Math.cos(a), hy + 4 + 19 * Math.sin(a)]; }, 40), { fill: '#4A3020', close: true });
    g.path(curve((t) => { const a = lerp(0.35, Math.PI - 0.35, t); return [hx + 19.6 * Math.cos(a), hy + 4 + 23 * Math.sin(a)]; }, 40), { c: '#22262B', w: 2.4 });
    block(g, hx - 3, hy, 15, 21, 'dark', { r: 6 });
    g.circle(hx - 3, hy, 4.6, { c: on ? 'motion' : 'faint', w: 1 });
    g.tap(hx - 3, hy, 9, { ancOn: !on });
    g.text(hx, 91, on ? `${g.n(Math.abs(reductionDb), 0)} dB ${reductionDb >= 0 ? 'leiser' : 'lauter'}` : 'ausgeschaltet', { size: 6, bold: true, c: on ? (reductionDb > 3 ? 'motion' : 'lorentz') : 'soft' });
    g.text(hx, 10, `Rest ${g.n(residualRatio * 100, 0)} %`, { size: 4.4, bold: true });
    return {
      look: !on ? 'Tippe auf den Kopfhörer und schalte die Lärmunterdrückung ein.' : reductionDb > 3 ? 'Der Hörer spielt den Lärm genau umgekehrt ab. Berg trifft auf Tal, und es wird leise.' : 'Der Gegenschall kommt im falschen Moment. Dann löscht er nicht aus, sondern macht es lauter.',
      calc: `\\Delta\\varphi = ${tx(effPhaseDeg, 0)}^\\circ \\;\\text{ (ideal: } 180^\\circ\\text{)}`,
    };
  },

  'elec-nyquist': (g, p, s) => {
    const { fAliasHz = 0, aliased = 0 } = s.metrics;
    const [f, fs] = [num(p, 'fSigHz', 7), num(p, 'fSampleHz', 10)];
    const bad = aliased > 0.5;
    const [x0, w, y0, a] = [8, 104, 60, 19];
    const sig = (t: number) => Math.sin(TAU * f * t + 0.6);
    const m = Math.round(f / fs);
    const fr = f - m * fs;
    g.line(x0, y0, x0 + w, y0, 'faint', 0.35);
    g.path(curve((t) => [x0 + t * w, y0 + a * sig(t)], 400), { c: 'magnetic', w: 0.7, a: 0.75 });
    g.path(curve((t) => [x0 + t * w, y0 + a * Math.sin(TAU * fr * t + 0.6)], 300), { c: bad ? 'lorentz' : 'motion', w: 1.4 });
    for (let i = 0; i <= fs; i++) {
      const t = i / fs;
      g.line(x0 + t * w, y0, x0 + t * w, y0 + a * sig(t), 'electric', 0.4);
      g.circle(x0 + t * w, y0 + a * sig(t), 1.6, { fill: 'electric', c: 'paper', w: 0.35 });
    }
    g.text(x0, 91, `echtes Signal ${g.n(f)} Hz`, { size: 4.2, bold: true, c: 'magnetic', align: 'left' });
    g.text(x0 + w, 91, bad ? `daraus wird ${g.n(Math.abs(fAliasHz))} Hz` : 'richtig erkannt', { size: 4.2, bold: true, c: bad ? 'lorentz' : 'motion', align: 'right' });
    g.text(x0 + w / 2, 31, `${g.n(fs, 0)} Messpunkte in einer Sekunde`, { size: 4, bold: true, c: 'electric' });
    // Grenze
    const X = (q: number) => x0 + (q / 40) * w;
    g.line(X(0), 16, X(40), 16, 'faint', 1);
    g.line(X(2 * f), 12.4, X(2 * f), 19.6, 'lorentz', 0.9);
    g.text(X(2 * f), 8.4, `mindestens ${g.n(2 * f, 0)}`, { size: 3.4, bold: true, c: 'lorentz' });
    g.circle(X(fs), 16, 2.4, { fill: 'electric', c: 'paper', w: 0.5 });
    g.handle(X(fs), 16, 3, 'x', (x) => ({ fSampleHz: ((x - x0) / w) * 40 }));
    // Rad in echt und im Film
    const wheel = (y: number, th: number, c: Ink, t: string) => {
      g.at(136, y, 0, () => pulley(g, 0, 0, 13, -th));
      g.line(136, y, 136 + 11.6 * Math.cos(-th), y + 11.6 * Math.sin(-th), c, 1.4);
      g.text(136, y - 17.6, t, { size: 3.6, bold: true, c });
    };
    const slow = 0.12;
    wheel(76, TAU * f * g.clock * slow, 'magnetic', 'Rad in echt');
    wheel(32, TAU * f * (Math.floor(g.clock * slow * fs) / fs), bad ? 'lorentz' : 'motion', 'Rad im Film');
    return {
      look: bad ? 'Zu wenige Messpunkte: Es kommt eine falsche, langsamere Schwingung heraus. Darum drehen sich Räder im Film manchmal rückwärts.' : 'Genug Messpunkte: Die Schwingung wird richtig erkannt. Man braucht mehr als doppelt so viele, wie sie Schwingungen hat.',
      calc: `f_{Abtast} = ${tx(fs, 0)}\\,Hz \\;${bad ? '<' : '>'}\\; 2 f = ${tx(2 * f, 0)}\\,Hz`,
    };
  },

  'elec-pid': (g, p, s) => {
    const v = (s.view2D as { pidLoop?: { value: number; output: number; history: Pt[] } })?.pidLoop;
    const { value = 0, error = 0, overshootPct = 0, settled = 0 } = s.metrics;
    const sp = num(p, 'setpoint', 10);
    const drone = p.plant !== 'thermal';
    const top = Math.max(sp * 1.55, 6);
    const Y = (q: number) => 14 + (clamp(q, -top * 0.05, top) / top) * 74;
    const out = clamp((v?.output ?? 0) / 12, -1, 1);
    if (drone) {
      g.outdoors(12, 'gras');
      hills(g, 12, 14, 4);
      tree(g, 10, 12, 12);
      cloud(g, 60, 90, 16, 0.5);
      const y = Y(value) + 3;
      g.shadow(38, 11.6, 10 * clamp(1.2 - value / top, 0.3, 1), 1);
      for (const q of [-1, 1]) {
        g.path([[38 + q * 11 - 4, y + 1], [38 + q * 11 + 4, y + 1], [38 + q * 11 + 2.4, y - 7 - out * 5], [38 + q * 11 - 2.4, y - 7 - out * 5]], { fill: '#BFE3FF', a: 0.25 + 0.3 * Math.max(0, out), close: true });
        rod(g, 38, y, 38 + q * 11, y + 1.4, 1.2, 'dark');
        const r = 6.4 * Math.abs(Math.cos(g.clock * 21 + q));
        g.line(38 + q * 11 - r, y + 3.2, 38 + q * 11 + r, y + 3.2, '#59616A', 0.8);
        g.ellipse(38 + q * 11, y + 3.2, 6.4, 0.9, { fill: '#9AA3AC', a: 0.35 });
      }
      block(g, 38, y, 11, 4.6, 'white', { r: 1.8 });
      g.circle(38, y - 1, 1.2, { fill: '#22262B' });
    } else {
      block(g, 38, 50, 40, 80, g.dark ? '#2B3239' : '#DADFE3', { r: 2 });
      glass(g, 38, 50);
      for (let i = 0; i < 4; i++) g.line(24 + i * 9.4, 15, 24 + i * 9.4, 22, out > 0 ? '#FF7A3C' : '#7A838C', 1.6);
      if (out > 0) g.glow(38, 18, 24, '#FF7A3C', out * 0.8);
      g.rect(38, 54, 6, 66, { r: 3, fill: g.dark ? '#14181C' : '#FFFFFF', c: 'soft', w: 0.4 });
      g.rect(38, (22 + Y(value)) / 2, 3.4, Math.max(1, Y(value) - 22), { r: 1.7, fill: '#D43D49' });
    }
    // Zielhöhe
    g.line(16, Y(sp) + 3, 62, Y(sp) + 3, 'motion', 0.7, { dash: true });
    g.text(14, Y(sp) + 8, `Ziel ${g.n(sp, 0)} ${drone ? 'm' : '°C'}`, { size: 4, bold: true, c: 'motion', align: 'left' });
    g.handle(62, Y(sp) + 3, 2.8, 'y', (_x, y) => ({ setpoint: ((y - 3 - 14) / 74) * top }));
    // Verlauf
    const hist = v?.history ?? [];
    const t1 = Math.max(6, hist.length ? hist[hist.length - 1][0] : 6);
    const t0 = hist.length ? Math.min(hist[0][0], t1 - 6) : 0;
    g.rect(115, 58, 84, 66, { r: 2, fill: 'paper', a: 0.82 });
    const P = plot(g, 80, 32, 72, 48, { x: [t0, t1], y: [0, top], yt: drone ? 'Höhe' : 'Temperatur', xt: 'Zeit' });
    g.line(...P(t0, sp), ...P(t1, sp), 'motion', 0.5, { dash: true });
    if (hist.length > 1) g.path(hist.map(([t, q]) => P(t, clamp(q, 0, top))), { c: 'electric', w: 1.1 });
    if (hist.length) dot(g, P(hist[hist.length - 1][0], clamp(value, 0, top)), 'lorentz', 1.5);
    g.rect(115, 12, 84, 11, { r: 2, fill: 'paper', a: 0.82 });
    g.text(78, 12, `Fehler ${g.n(error)} ${drone ? 'm' : '°C'}`, { size: 4.4, bold: true, align: 'left', halo: false });
    g.text(152, 12, settled > 0.5 ? 'eingeregelt' : overshootPct > 2 ? `${g.n(overshootPct, 0)} % zu weit` : 'regelt nach', { size: 4.4, bold: true, c: settled > 0.5 ? 'motion' : overshootPct > 2 ? 'lorentz' : 'electric', align: 'right', halo: false });
    return {
      look: 'Der Regler schaut dreimal hin: Wie groß ist der Fehler, wie lange schon, und wie schnell ändert er sich? Zieh am Ziel.',
      calc: `y = K_P\\, e + K_I \\!\\int\\! e\\,dt + K_D \\frac{de}{dt} \\qquad e = ${tx(error)}`,
    };
  },
};

/** Sichtfenster des Ofens. */
function glass(g: Pen, x: number, y: number): void {
  g.rect(x, y + 2, 32, 70, { r: 1.6, fill: g.dark ? '#1A1F24' : '#F7F9FA', c: 'soft', w: 0.4 });
}
