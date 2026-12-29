import { along, ball, bars, battery, block, bulb, car, charge, cloud, coil, display, dot, flow, glass, graph, hills, knife, liquid, meter, plates, plot, rod, resistor, sun, tag, tree, wire } from '../parts';
import { clamp, curve, de, lerp, mix, mod, num, type Pen, phase, type Pt, rnd, TAU } from '../pen';
import { type Scenes, tx } from './index';

type Hex = `#${string}`;
/** Elektronen laufen vom Minus- zum Pluspol, also gegen die technische Stromrichtung. */
const speed = (iA: number): number => clamp(3 + Math.abs(iA) * 11, 0, 44) * Math.sign(iA);

function electrons(g: Pen, key: string, pts: readonly Pt[], iA: number, gap = 7, r = 1.05, ohne?: (x: number, y: number) => boolean): void {
  if (Math.abs(iA) < 1e-4) {
    flow(g, pts, 0, { gap, r, ohne });
    return;
  }
  flow(g, [...pts].reverse(), phase(key, g.clock, speed(iA)), { gap, r, ohne });
}
/** Pfeil mit Stromstärke neben einer Leitung. */
function amp(g: Pen, x: number, y: number, dx: number, dy: number, t: string, at: Pt, align: 'left' | 'center' | 'right' = 'center'): void {
  g.arrow(x, y, dx, dy, 'electric', '', { w: 0.8 });
  g.text(at[0], at[1], t, { size: 3.6, bold: true, c: 'electric', align });
}

export const SCENES: Scenes = {
  'found-ohm-water': (g, p, s) => {
    const [U, R] = [num(p, 'voltageV', 12), num(p, 'resistanceOhm', 12)];
    const { currentA: I = 0, powerW = 0 } = s.metrics;
    // Links: Wasserkreislauf
    const top = 32 + U * 1.95;
    const W: Hex = '#3E8EC9';
    glass(g, 20, 58, 20, 50, { r: 1 });
    liquid(g, 10.5, 33.5, 29.5, top, W, 0.5, g.clock);
    const pipe = 26;
    const throat = clamp(6.4 - Math.sqrt(R) * 0.68, 1.1, 5.6);
    const tube = (x1: number, x2: number, h: number) => {
      g.fillBox(x1, pipe - h / 2, x2, pipe + h / 2, W, 0.75);
      for (const q of [-1, 1]) g.line(x1, pipe + (q * h) / 2, x2, pipe + (q * h) / 2, g.dark ? '#A9C6D9' : '#54788F', 0.7);
    };
    g.fillBox(17, pipe, 23, 34, W, 0.75);
    tube(17, 38, 6.4);
    g.path([[38, pipe + 3.2], [42, pipe + throat / 2], [54, pipe + throat / 2], [58, pipe + 3.2], [58, pipe - 3.2], [54, pipe - throat / 2], [42, pipe - throat / 2], [38, pipe - 3.2]], { fill: W, a: 0.75, close: true });
    for (const q of [-1, 1]) g.path([[38, pipe + q * 3.2], [42, pipe + (q * throat) / 2], [54, pipe + (q * throat) / 2], [58, pipe + q * 3.2]], { c: g.dark ? '#A9C6D9' : '#54788F', w: 0.7 });
    tube(58, 74, 6.4);
    const v = speed(I) * 0.9;
    const run = phase('ohmw', g.clock, v);
    for (let i = 0; i < 16; i++) {
      const x = 18 + mod(i * 3.6 + run, 56);
      const n = x > 40 && x < 56 ? throat / 2 : 3.2;
      g.circle(x, pipe + (rnd(i, 3) - 0.5) * n * 1.3, 0.55, { fill: '#E8F6FF' });
    }
    // Pumpe hebt das Wasser zurück nach oben
    wire(g, [[74, pipe], [78, pipe], [78, 90], [24, 90], [24, top + 2]], W, 2.4, 3);
    flow(g, [[78, pipe], [78, 90], [24, 90], [24, top + 2]], run, { gap: 9, r: 0.6, c: '#E8F6FF', sign: '-' });
    g.circle(78, 56, 6.4, { fill: g.radial(78, 56, 6.4, ['#F1F3F5', '#A9B0B8', '#6B737D']), c: '#3E454D', w: 0.4 });
    for (let i = 0; i < 4; i++) {
      const a = -run * 0.4 + (i * TAU) / 4;
      g.line(78, 56, 78 + 5 * Math.cos(a), 56 + 5 * Math.sin(a), '#3E454D', 1.1);
    }
    g.dim(6, 32, 6, top, '', 0);
    g.text(20, 95.4, 'Höhe = Spannung', { size: 3.6, bold: true, c: 'lorentz' });
    g.text(48, pipe - 8, 'Engstelle = Widerstand', { size: 3.6, bold: true, c: 'neutral' });
    g.handle(29.5, top, 2.4, 'y', (_x, y) => ({ voltageV: (y - 32) / 1.95 }));
    g.handle(48, pipe + throat / 2 + 2.2, 2, 'y', (_x, y) => ({ resistanceOhm: ((6.4 - Math.max(0.4, (y - pipe - 2.2) * 2)) / 0.68) ** 2 }));
    g.line(86, 8, 86, 94, 'hair', 0.3);
    // Rechts: derselbe Kreis mit Strom
    const loop: Pt[] = [[98, 78], [150, 78], [150, 34], [98, 34], [98, 78]];
    wire(g, loop, g.dark ? '#B07A52' : '#B0623A', 1, 3);
    electrons(g, 'ohme', loop, I, 8);
    battery(g, 98, 57, 20, '', 90);
    g.text(104, 57, `${g.n(U, 0)} V`, { size: 4.6, bold: true, c: 'lorentz', align: 'left' });
    resistor(g, 124, 34, 20, '', { hot: clamp(powerW / 90, 0, 1) });
    g.text(124, 25.4, `${g.n(R, 0)} Ω`, { size: 4.6, bold: true, c: 'neutral' });
    bulb(g, 150, 58, 5.4, clamp(I / 3.2, 0, 1));
    g.text(124, 90, `$I$ = ${g.n(I, 2)} A`, { size: 6, bold: true, c: 'electric' });
    g.text(124, 13, 'Mehr Spannung: mehr Strom', { size: 3.6, c: 'soft' });
    g.text(124, 7.6, 'Mehr Widerstand: weniger Strom', { size: 3.6, c: 'soft' });
    return {
      look: 'Zieh den Wasserstand hoch oder die Engstelle zu. Strom verhält sich genauso wie das Wasser.',
      calc: `I = \\frac{U}{R} = \\frac{${tx(U)}\\,V}{${tx(R, 0)}\\,\\Omega} = ${tx(I, 2)}\\,A`,
    };
  },

  'found-current': (g, p, s) => {
    const c = (s.view2D as { current?: { i1A: number; i2A: number; iTotalA: number; fuseBlown: boolean; wireTempC: number } })?.current;
    const { i1A = 0, i2A = 0, iTotalA = 0, fuseBlown = false, wireTempC = 20 } = c ?? {};
    const [U, r1, r2] = [num(p, 'voltageV', 12), num(p, 'r1Ohm', 6), num(p, 'r2Ohm', 12)];
    const top = p.topology;
    const short = Boolean(p.shortCircuit);
    const hot = clamp((wireTempC - 60) / 500, 0, 1);
    const cu = mix(g.dark ? '#B07A52' : '#B0623A', '#FF5A2B', hot);
    const lamp = (x: number, y: number, i: number, r: number, name: string, side = false) => {
      bulb(g, x, y, 6.4, fuseBlown || short ? 0 : clamp((i * i * r) / 16, 0, 1));
      if (side) {
        g.text(x + 9, y + 1, name, { size: 3.6, bold: true, align: 'left' });
        g.text(x + 9, y - 4.4, `${de(r, 0)} Ω`, { size: 3.6, c: 'soft', align: 'left' });
      } else g.text(x, y - 13.4, `${name}: ${de(r, 0)} Ω`, { size: 3.5, bold: true });
    };
    const [L, R, T, B] = [26, 134, 80, 24];
    battery(g, L, 50, 24, '', 90);
    g.text(L - 7, 50, `${g.n(U, 0)} V`, { size: 5, bold: true, align: 'right' });
    if (hot > 0.05) g.glow(80, 52, 60, '#FF5A2B', hot * 0.35);
    if (top === 'parallel') {
      const main: Pt[] = [[L, 62], [L, T], [70, T]];
      const back: Pt[] = [[70, B], [L, B], [L, 38]];
      const a: Pt[] = [[70, T], [70, B]];
      const b: Pt[] = [[70, T], [116, T], [116, B], [70, B]];
      for (const w of [main, back, a, b]) wire(g, w, cu, 1, 3);
      electrons(g, 'c0', main, iTotalA);
      electrons(g, 'c0b', back, iTotalA);
      electrons(g, 'c1', a, i1A);
      electrons(g, 'c2', b, i2A);
      lamp(70, 54, i1A, r1, 'Lampe 1', true);
      lamp(116, 54, i2A, r2, 'Lampe 2', true);
      for (const y of [T, B]) g.circle(70, y, 1.5, { fill: 'electric' });
      amp(g, 40, T + 4.4, 12, 0, `${g.n(iTotalA, 2)} A`, [46, T + 9.4]);
      amp(g, 64, 70, 0, -8, `${g.n(i1A, 2)} A`, [61, 66], 'right');
      amp(g, 122, 70, 0, -8, `${g.n(i2A, 2)} A`, [125, 66], 'left');
    } else {
      const loop: Pt[] = top === 'single' ? [[L, 62], [L, T], [R - 20, T], [R - 20, B], [L, B], [L, 38]] : [[L, 62], [L, T], [R - 14, T], [R - 14, B], [L, B], [L, 38]];
      wire(g, loop, cu, 1, 3);
      electrons(g, 'c0', loop, iTotalA);
      if (top === 'single') lamp(R - 20, 54, iTotalA, r1, 'Lampe', true);
      else {
        lamp(80, T, iTotalA, r1, 'Lampe 1');
        lamp(R - 14, 54, iTotalA, r2, 'Lampe 2', true);
        const u = (c as { uMidV?: number } | undefined)?.uMidV;
        if (u !== undefined && !short) {
          g.text(80, 93, `${g.n(U - u)} V`, { size: 4, bold: true, c: 'magnetic' });
          g.text(R - 5, 62, `${g.n(u)} V`, { size: 4, bold: true, c: 'magnetic', align: 'left' });
        }
      }
      amp(g, 40, T + 4.4, 12, 0, `${g.n(iTotalA, 2)} A`, [46, T + 9.4]);
    }
    // Sicherung
    const fx = 44;
    if (!g.print) g.fillBox(fx - 8, B - 2, fx + 8, B + 2, 'paper');
    glass(g, fx, B, 16, 5.4, { r: 1.6 });
    for (const q of [-1, 1]) block(g, fx + q * 7.6, B, 3, 6.2, 'steel', { r: 0.6, side: true });
    if (fuseBlown) for (const q of [-1, 1]) g.line(fx + q * 6, B, fx + q * 2.2, B + q * 1.4, '#59616A', 0.5);
    else g.line(fx - 6.4, B, fx + 6.4, B, mix('#8D959E', '#FF5A2B', hot), 0.5);
    g.text(fx, B - 7.6, fuseBlown ? 'Sicherung durchgebrannt' : 'Sicherung 10 A', { size: 3.4, bold: fuseBlown, c: fuseBlown ? 'lorentz' : 'soft' });
    if (short) {
      wire(g, [[60, T], [60, B]], '#D44B52', 1.6);
      tag(g, 60, 52, 'Kurzschluss', 'lorentz');
      if (!fuseBlown) electrons(g, 'short', [[60, T], [60, B]], iTotalA, 5);
    }
    return {
      look: short ? 'Der Strom nimmt den Weg ohne Widerstand. Er wird riesig, der Draht glüht und die Sicherung schaltet ab.' : top === 'parallel' ? 'Am Knoten teilt sich der Strom auf. Der Zweig mit weniger Widerstand bekommt mehr davon.' : top === 'single' ? 'Die blauen Punkte sind Elektronen. Sie laufen alle gleich schnell, überall im Kreis.' : 'In Reihe ist der Strom überall gleich. Dafür teilt sich die Spannung auf die Lampen auf.',
      calc: `I = \\frac{U}{R_{ges}} = \\frac{${tx(U)}\\,V}{${tx(s.metrics.rEq ?? 1, 1)}\\,\\Omega} = ${tx(iTotalA, 2)}\\,A`,
    };
  },

  'found-circuit-2d': (g, p, s) => {
    const d = (s.view2D as { circuit2d?: { fuseBlown: boolean; iCircuitA: number; uLoadV: number; faultKind: string } })?.circuit2d;
    const { fuseBlown = false, iCircuitA: I = 0, uLoadV = 0 } = d ?? {};
    const kind = String(p.preset);
    const on = Boolean(p.switchClosed);
    const U = num(p, 'voltageV', 12);
    const cu: Hex = g.dark ? '#B07A52' : '#B0623A';
    const [L, R, T, B] = [22, 118, 78, 22];
    const loop: Pt[] = [[L, 60], [L, T], [R, T], [R, B], [L, B], [L, 40]];
    wire(g, loop, cu, 1, 3);
    electrons(g, 'c2', loop, I);
    battery(g, L, 50, 22, '', 90);
    g.text(L - 6.4, 50, `${g.n(U, 0)} V`, { size: 4.6, bold: true, align: 'right' });
    knife(g, 46, T, 12, on);
    g.tap(46, T + 2, 7, { switchClosed: !on });
    const bright = clamp((uLoadV * uLoadV) / num(p, 'rLoadOhm', 20) / 8, 0, 1);
    const lampY = 50;
    if (kind === 'voltmeterWrong') meter(g, 80, T, 8, on ? U : 0, 0, 24, 'V');
    else if (kind !== 'ammeterWrong') meter(g, 80, T, 8, I, 0, Math.max(1, Math.ceil(I * 1.3)), 'A');
    if (kind === 'divider') {
      resistor(g, R, 64, 15, `${de(num(p, 'rAuxOhm', 20), 0)} Ω`, { deg: 90 });
      resistor(g, R, 38, 15, `${de(num(p, 'rLoadOhm', 20), 0)} Ω`, { deg: 90 });
    } else {
      bulb(g, R, lampY, 6.6, bright);
      g.text(R + 9, lampY - 7, `${de(num(p, 'rLoadOhm', 20), 0)} Ω`, { size: 3.6, bold: true, align: 'left' });
    }
    // Zweites Messgerät neben dem Verbraucher
    if (kind !== 'voltmeterWrong') {
      const [y1, y2] = kind === 'divider' ? [51, 27] : [62, 38];
      const wrong = kind === 'ammeterWrong';
      wire(g, [[R, y1], [90, y1], [90, y2], [R, y2]], wrong ? '#D44B52' : 'magnetic', 0.8, 2);
      if (wrong) electrons(g, 'wrong', [[R, y1], [90, y1], [90, y2], [R, y2]], fuseBlown ? 0 : 3, 5);
      meter(g, 90, (y1 + y2) / 2, 7.4, wrong ? (fuseBlown ? 0 : 10) : uLoadV, 0, wrong ? 10 : 24, wrong ? 'A' : 'V');
    }
    const ok = kind === 'lamp' || kind === 'divider';
    if (kind === 'ammeterWrong') g.text(80, 91, fuseBlown ? 'Kurzschluss: Das Amperemeter hat fast keinen Widerstand' : 'So angeschlossen wird es ein Kurzschluss', { size: 3.8, bold: true, c: 'lorentz' });
    else if (kind === 'voltmeterWrong') g.text(80, 92, 'Lampe aus: Das Voltmeter lässt fast keinen Strom durch', { size: 3.8, bold: true, c: 'lorentz' });
    else {
      g.text(80, T + 13, 'Amperemeter: im Kreis', { size: 3.6, c: 'electric', bold: true });
      g.text(78, (kind === 'divider' ? 39 : 50) + 2.4, 'Voltmeter:', { size: 3.6, c: 'magnetic', bold: true, align: 'right' });
      g.text(78, (kind === 'divider' ? 39 : 50) - 2.8, 'daneben', { size: 3.6, c: 'magnetic', bold: true, align: 'right' });
    }
    tag(g, 80, 10, ok ? (on ? 'richtig gemessen' : 'Schalter offen') : 'falsch angeschlossen', ok ? (on ? 'motion' : 'neutral') : 'lorentz');
    return {
      look: ok ? 'Strom misst man, indem er durch das Gerät fließt. Spannung misst man zwischen zwei Punkten.' : 'So geht es schief. Tausche die Geräte: Amperemeter in Reihe, Voltmeter parallel.',
      calc: ok ? `R = \\frac{U}{I} = \\frac{${tx(uLoadV)}\\,V}{${tx(I, 2)}\\,A} = ${I > 0.001 ? tx(uLoadV / I, 0) : '\\infty'}\\,\\Omega` : undefined,
    };
  },

  'em-kirchhoff': (g, p, s) => {
    const d = (s.view2D as { kirchhoff?: { iBranch1Ma: number; iBranch2Ma: number } })?.kirchhoff;
    const { uOutV = 0, uBridgeV = 0, iTotalMa = 0, balanced = 0 } = s.metrics;
    const [i1, i2] = [d?.iBranch1Ma ?? 0, d?.iBranch2Ma ?? 0];
    const U = num(p, 'u0V', 12);
    const cu: Hex = g.dark ? '#B07A52' : '#B0623A';
    const flowI = (k: string, pts: readonly Pt[], mA: number) => electrons(g, k, pts, mA / 26, 7, 1);
    battery(g, 24, 50, 22, '', 90);
    g.text(17.6, 50, `${g.n(U, 0)} V`, { size: 4.6, bold: true, align: 'right' });
    if (p.mode === 'wheatstone') {
      const [T, B, L, R, M] = [84, 16, 62, 118, 50];
      const left: Pt[] = [[90, T], [L, T], [L, B], [90, B]];
      const right: Pt[] = [[90, T], [R, T], [R, B], [90, B]];
      const main: Pt[] = [[24, 61], [24, 92], [90, 92], [90, T]];
      const back: Pt[] = [[90, B], [90, 8], [24, 8], [24, 39]];
      for (const w of [main, back, left, right]) wire(g, w, cu, 1, 3);
      wire(g, [[L, M], [R, M]], 'magnetic', 0.8);
      flowI('k0', main, iTotalMa);
      flowI('k0b', back, iTotalMa);
      flowI('k1', left, i1);
      flowI('k2', right, i2);
      resistor(g, L, 67, 13, `${de(num(p, 'r1'), 0)} Ω`, { deg: 90 });
      resistor(g, L, 33, 13, `${de(num(p, 'r2'), 0)} Ω`, { deg: 90 });
      resistor(g, R, 67, 13, `${de(num(p, 'r3'), 0)} Ω`, { deg: 90 });
      resistor(g, R, 33, 13, `${de(num(p, 'r4'), 0)} Ω`, { deg: 90 });
      meter(g, 90, M, 9, uBridgeV, -3, 3, 'V');
      for (const [x, y] of [[90, T], [90, B], [L, M], [R, M]]) g.circle(x, y, 1.5, { fill: 'electric' });
      g.text(142, 56, `${g.n(uBridgeV, 2)} V`, { size: 5.4, bold: true, c: 'magnetic' });
      g.text(142, 49, 'in der Brücke', { size: 3.4, c: 'soft' });
      if (balanced > 0.5) tag(g, 142, 40, 'abgeglichen', 'motion');
      return {
        look: 'Sind die Verhältnisse links und rechts gleich, fließt über die Brücke kein Strom. So misst man Widerstände sehr genau.',
        calc: `\\frac{R_1}{R_2} = ${tx(num(p, 'r1') / num(p, 'r2', 1), 2)} \\;${balanced > 0.5 ? '=' : '\\neq'}\\; \\frac{R_3}{R_4} = ${tx(num(p, 'r3') / num(p, 'r4', 1), 2)}`,
      };
    }
    const [T, B, X, Y] = [82, 18, 74, 118];
    const load = Boolean(p.loadConnected);
    const main: Pt[] = [[24, 61], [24, T], [X, T], [X, 50]];
    const low: Pt[] = [[X, 50], [X, B]];
    const side: Pt[] = [[X, 50], [Y, 50], [Y, B], [X, B]];
    const back: Pt[] = [[X, B], [24, B], [24, 39]];
    for (const w of [main, low, back]) wire(g, w, cu, 1, 3);
    wire(g, load ? side : [[X, 50], [94, 50]], cu, 1, 3);
    if (!load) wire(g, [[106, 50], [Y, 50], [Y, B], [X, B]], cu, 1, 3);
    flowI('k0', main, iTotalMa);
    flowI('k0b', back, iTotalMa);
    flowI('k1', low, i1);
    if (load) flowI('k2', side, i2);
    resistor(g, X, 67, 15, '', { deg: 90 });
    resistor(g, X, 33, 15, '', { deg: 90 });
    g.text(X - 5, 67, `$R_1$ = ${de(num(p, 'r1'), 0)} Ω`, { size: 3.6, bold: true, align: 'right' });
    g.text(X - 5, 33, `$R_2$ = ${de(num(p, 'r2'), 0)} Ω`, { size: 3.6, bold: true, align: 'right' });
    bulb(g, Y, 34, 5.4, load ? clamp((uOutV * uOutV) / num(p, 'rLoad', 300) / 0.12, 0, 1) : 0);
    g.text(Y + 8, 30, `${de(num(p, 'rLoad', 300), 0)} Ω`, { size: 3.6, bold: true, align: 'left' });
    knife(g, 100, 50, 11, load);
    g.tap(100, 52, 6.4, { loadConnected: !load });
    g.circle(X, 50, 2, { fill: 'electric', c: 'paper', w: 0.5 });
    amp(g, 40, T + 4.4, 14, 0, `${g.n(iTotalMa)} mA`, [47, T + 9.4]);
    amp(g, X + 4.6, 44, 0, -10, `${g.n(i1)} mA`, [X + 8, 38], 'left');
    if (load) amp(g, 84, 56, 12, 0, `${g.n(i2)} mA`, [90, 61]);
    g.text(132, 90, 'Am Knoten', { size: 3.8, c: 'soft' });
    g.text(132, 83.6, `${g.n(iTotalMa)} = ${g.n(i1)} + ${g.n(load ? i2 : 0)}`, { size: 4.4, bold: true, c: 'electric' });
    g.text(132, 72, 'Spannung unten', { size: 3.8, c: 'soft' });
    g.text(132, 65.6, `${g.n(uOutV, 2)} V`, { size: 5.4, bold: true, c: 'magnetic' });
    return {
      look: 'Was in den Knoten hineinfließt, fließt auch wieder heraus. Schließe die Lampe an und schau, wie die Spannung einbricht.',
      calc: `I_{ges} = I_1 + I_2 = ${tx(i1)}\\,mA + ${tx(load ? i2 : 0)}\\,mA = ${tx(iTotalMa)}\\,mA`,
    };
  },

  'em-rc-rl': (g, p, s) => {
    const { uNow = 0, iNow = 0, tau = 1 } = s.metrics;
    const rc = p.circuitType !== 'RL';
    const on = Boolean(p.switchClosed);
    const src = String(p.sourceModel);
    const U0 = Math.max(0.1, rc ? (src === 'liion' ? 4.2 : src === 'flash' ? Math.max(uNow, num(p, 'voltage', 12)) : num(p, 'voltage', 12)) : num(p, 'voltage', 12));
    const cu: Hex = g.dark ? '#B07A52' : '#B0623A';
    const [L, R, T, B] = [18, 74, 82, 20];
    const loop: Pt[] = [[L, 61], [L, T], [R, T], [R, B], [L, B], [L, 41]];
    const halb = rc ? 3.5 : 14;
    wire(g, [[L, 61], [L, T], [R, T], [R, 50 + halb]], cu, 1, 3);
    wire(g, [[R, 50 - halb], [R, B], [L, B], [L, 41]], cu, 1, 3);
    electrons(g, 'rc', loop, clamp(iNow * 14, -3.4, 3.4), 7.5, 1.05, (x, y) => x > R - 1 && Math.abs(y - 50) < halb + 1.6);
    battery(g, L, 51, 20, '', 90);
    g.text(L - 5.6, 51, `${g.n(num(p, 'voltage', 12), 0)} V`, { size: 4, bold: true, align: 'right' });
    resistor(g, 46, T, 16, `${de(num(p, 'resistance', 100), 0)} Ω`);
    knife(g, 40, B, 11, on);
    g.tap(40, B + 2, 6.4, { switchClosed: !on });
    if (rc) {
      if (!g.print) g.fillBox(R - 3, 47, R + 3, 53, 'paper');
      g.at(R, 50, -90, () => plates(g, 0, 0, 7, 24, clamp(uNow / U0, -1, 1), 6));
    } else {
      if (!g.print) g.fillBox(R - 2, 36, R + 2, 64, 'paper');
      const b = clamp(iNow / (num(p, 'voltage', 12) / num(p, 'resistance', 100)), 0, 1);
      for (let i = 1; i <= 3; i++) g.ellipse(R, 50, 6 + i * 4.4, 19 + i * 2.4, { c: 'magnetic', w: 0.45, a: b * (1 - i * 0.22) });
      coil(g, R, 36, R, 64, 9, 5.4, 1, 'copper', { ends: false });
    }
    // Zeitverlauf mit aktueller Stelle
    const y = rc ? uNow / U0 : iNow / (num(p, 'voltage', 12) / num(p, 'resistance', 100));
    const P = plot(g, 98, 22, 52, 52, { x: [0, 5], y: [0, 1.15], xt: 'Zeit in $\\tau$', yt: rc ? 'Spannung am Kondensator' : 'Strom durch die Spule', xn: [0, 1, 2, 3, 4, 5] });
    const up = on;
    const f = (t: number) => (up ? 1 - Math.exp(-t) : Math.exp(-t));
    g.line(...P(0, 1), ...P(5, 1), 'faint', 0.35, { dash: true });
    graph(g, P, f, 0, 5, 'electric', { w: 0.9 });
    const mark = up ? 0.632 : 0.368;
    g.line(...P(1, 0), ...P(1, mark), 'motion', 0.4, { dash: true });
    g.line(...P(0, mark), ...P(1, mark), 'motion', 0.4, { dash: true });
    g.text(P(1, mark)[0] + 2, P(1, mark)[1] - (up ? 3 : -3), up ? '63 %' : '37 %', { size: 3.6, bold: true, c: 'motion', align: 'left' });
    const q = clamp(y, 0.002, 0.998);
    const tn = clamp(up ? -Math.log(1 - q) : -Math.log(q), 0, 5);
    dot(g, P(tn, f(tn)), 'lorentz', 1.6);
    g.text(124, 9, rc ? `${g.n(uNow, 2)} V` : `${g.n(iNow * 1000, 0)} mA`, { size: 5.4, bold: true, c: 'lorentz' });
    return {
      look: rc ? 'Erst lädt der Kondensator schnell, dann immer langsamer. Nach einer Zeitkonstante sind es 63 Prozent.' : 'Die Spule bremst jede Änderung des Stroms. Darum steigt er langsam an und klingt langsam ab.',
      calc: rc ? `\\tau = R \\cdot C = ${tx(num(p, 'resistance', 100), 0)}\\,\\Omega \\cdot ${tx(num(p, 'capacitanceMf', 10), 0)}\\,mF = ${tx(tau, 2)}\\,s` : `\\tau = \\frac{L}{R} = \\frac{${tx(num(p, 'inductanceH', 2))}\\,H}{${tx(num(p, 'resistance', 100), 0)}\\,\\Omega} = ${tx(tau * 1000, 0)}\\,ms`,
    };
  },

  'em-rlc-ac': (g, p, s) => {
    const [f, R, L, C, U] = [num(p, 'freqHz', 320), num(p, 'rOhm', 40), num(p, 'lMh', 25) / 1000, num(p, 'cUf', 10) / 1e6, num(p, 'u0V', 10)];
    const { fResHz = 318, xL = 0, xC = 0, i0Ma = 0, zOhm = 1, phiDeg = 0 } = s.metrics;
    const cu: Hex = g.dark ? '#B07A52' : '#B0623A';
    // Schaltung oben
    const y = 84;
    wire(g, [[12, y], [148, y], [148, y - 17], [12, y - 17], [12, y]], cu, 1, 3);
    const sway = Math.sin(g.clock * 6) * clamp(i0Ma / 60, 0.4, 3.4);
    flow(g, [[12, y], [148, y], [148, y - 17], [12, y - 17], [12, y]], sway + 100, { gap: 8, r: 0.9 });
    g.circle(12, y - 8.5, 6, { fill: 'paper', c: 'ink', w: 0.5 });
    g.path(curve((t) => [8.4 + 7.2 * t, y - 8.5 + 2.4 * Math.sin(t * TAU)], 24), { c: 'electric', w: 0.6 });
    resistor(g, 44, y, 16);
    if (!g.print) g.fillBox(74, y - 2, 98, y + 2, 'paper');
    coil(g, 74, y, 98, y, 8, 3.4, 0.9, 'copper', { ends: false });
    if (!g.print) g.fillBox(122, y - 2, 128, y + 2, 'paper');
    for (const q of [-1, 1]) block(g, 125 + q * 2.4, y, 1.3, 11, 'alu', { r: 0.3, side: true });
    g.text(44, y + 7.6, `${de(R, 0)} Ω`, { size: 3.4, bold: true });
    g.text(86, y + 8.6, `Spule ${g.n(xL, 0)} Ω`, { size: 3.4, bold: true, c: 'magnetic' });
    g.text(125, y + 10.4, `Kondensator ${g.n(xC, 0)} Ω`, { size: 3.4, bold: true, c: 'forceEl' });
    // Resonanzkurve
    const [a, b] = [Math.log10(20), Math.log10(2000)];
    const P = plot(g, 16, 14, 86, 38, { x: [a, b], y: [0, 1.1], yt: 'Stromstärke' });
    g.text(59, 5.4, 'Frequenz in Hz', { size: 3.2, c: 'soft' });
    for (const q of [20, 50, 100, 200, 500, 1000, 2000]) g.text(P(Math.log10(q), 0)[0], 10.6, `${q}`, { size: 2.8, c: 'soft' });
    const I = (lf: number) => { const w = TAU * 10 ** lf; return R / Math.hypot(R, w * L - 1 / (w * C)); };
    graph(g, P, I, a, b, 'electric', { w: 0.9, n: 160, area: true });
    const lr = Math.log10(clamp(fResHz, 20, 2000));
    g.line(...P(lr, 0), ...P(lr, 1), 'motion', 0.4, { dash: true });
    g.text(P(lr, 0)[0], P(0, 1.08)[1] + 2.4, `Resonanz ${g.n(fResHz, 0)} Hz`, { size: 3.4, bold: true, c: 'motion' });
    const lf = Math.log10(f);
    dot(g, P(lf, I(lf)), 'lorentz', 1.7);
    g.handle(...P(lf, I(lf)), 2.2, 'x', (x) => ({ freqHz: 10 ** (a + ((x - 16) / 86) * (b - a)) }));
    // Zeigerbild
    const [cx, cy] = [128, 34];
    const kz = 19 / Math.max(zOhm, R, Math.abs(xL - xC), 20);
    g.arrow(cx - 12, cy, R * kz, 0, 'neutral', '$R$', { w: 0.9 });
    g.arrow(cx - 12 + R * kz, cy, 0, (xL - xC) * kz, xL > xC ? 'magnetic' : 'forceEl', '', { w: 0.9 });
    g.arrow(cx - 12, cy, R * kz, (xL - xC) * kz, 'lorentz', Math.abs(phiDeg) > 6 ? '$Z$' : '', { w: 1.1 });
    g.text(cx + 2, 60, `$Z$ = ${g.n(zOhm, 0)} Ω`, { size: 4.2, bold: true, c: 'lorentz' });
    g.text(cx + 2, 5.6, Math.abs(phiDeg) < 3 ? 'Strom und Spannung im Takt' : phiDeg > 0 ? 'Strom hinkt hinterher' : 'Strom eilt voraus', { size: 3.4, c: 'soft' });
    return {
      look: 'Zieh den roten Punkt. Bei der Resonanz heben sich Spule und Kondensator auf, dann fließt am meisten Strom.',
      calc: `Z = \\sqrt{R^2 + (X_L - X_C)^2} = ${tx(zOhm, 0)}\\,\\Omega, \\quad I = \\frac{U}{Z} = \\frac{${tx(U)}\\,V}{${tx(zOhm, 0)}\\,\\Omega} = ${tx(i0Ma, 0)}\\,mA`,
    };
  },

  'wave-oscillator': (g, p, s) => {
    const v = s.view2D as { uCap?: number } | undefined;
    // Der Strom wechselt die Richtung: `strom` läuft von −1 bis 1
    const { eEl = 0, eMag = 0, periodMs = 20, strom = 0 } = s.metrics;
    const tot = Math.max(eEl + eMag, 1e-6);
    const max = Math.max(1, eEl + eMag);
    const u = clamp((v?.uCap ?? 0) / 10, -1, 1);
    const i = clamp(strom, -1.2, 1.2);
    const cu: Hex = g.dark ? '#B07A52' : '#B0623A';
    const [L, R, T, B] = [24, 84, 82, 30];
    const loop: Pt[] = [[L, T], [R, T], [R, B], [L, B], [L, T]];
    wire(g, [[L, 59.7], [L, T], [R, T], [R, 70]], cu, 1.1, 3);
    wire(g, [[R, 42], [R, B], [L, B], [L, 52.3]], cu, 1.1, 3);
    flow(g, loop, phase('lc', g.clock, i * 16) + 200, { gap: 7.4, r: 1.05, ohne: (x, y) => (x < L + 1 && Math.abs(y - 56) < 5.3) || (x > R - 1 && Math.abs(y - 56) < 15) });
    if (!g.print) g.fillBox(L - 4, 52, L + 4, 60, 'paper');
    g.at(L, 56, -90, () => plates(g, 0, 0, 7.4, 26, u, 7));
    if (!g.print) g.fillBox(R - 2, 42, R + 2, 70, 'paper');
    const b = Math.abs(i);
    for (let q = 1; q <= 4; q++) g.ellipse(R, 56, 5.4 + q * 4, 17 + q * 2.6, { c: 'magnetic', w: 0.5, a: clamp(b * (1.05 - q * 0.17), 0, 1) });
    coil(g, R, 42, R, 70, 9, 5.4, 1, 'copper', { ends: false });
    g.text(L, 91, 'Kondensator', { size: 3.6, bold: true, c: 'forceEl' });
    g.text(R, 91, 'Spule', { size: 3.6, bold: true, c: 'magnetic' });
    // Vergleich: Pendel mit derselben Schwingung
    const [px, py, len] = [130, 90, 34];
    block(g, px, py + 1.6, 22, 3, 'dark', { r: 0.6 });
    const a = u * 0.62;
    const [bx, by] = [px + len * Math.sin(a), py - len * Math.cos(a)];
    g.path(curve((t) => [px + len * Math.sin(lerp(-0.62, 0.62, t)), py - len * Math.cos(lerp(-0.62, 0.62, t))], 24), { c: 'faint', w: 0.3, dash: true });
    g.line(px, py, bx, by, 'soft', 0.5);
    ball(g, bx, by, 3.6, 'red');
    g.text(px, 46.6, 'Ein Pendel macht dasselbe', { size: 3.4, c: 'soft' });
    bars(g, 104, 14, 52, 24, max, [
      { t: 'elektrisch', v: eEl, c: 'forceEl', s: `${g.n((eEl / tot) * 100, 0)} %` },
      { t: 'magnetisch', v: eMag, c: 'magnetic', s: `${g.n((eMag / tot) * 100, 0)} %` },
    ]);
    g.text(54, 14, `Eine Schwingung dauert ${g.n(periodMs)} ms`, { size: 4, bold: true });
    g.text(54, 8, 'hier stark verlangsamt', { size: 3.2, c: 'soft' });
    return {
      look: 'Die Energie pendelt zwischen Kondensator und Spule hin und her, wie Höhe und Tempo beim Pendel.',
      calc: `T = 2\\pi \\sqrt{L \\cdot C} = 2\\pi \\sqrt{${tx(num(p, 'inductance', 50), 0)}\\,mH \\cdot ${tx(num(p, 'capacitance', 200), 0)}\\,\\mu F} = ${tx(periodMs)}\\,ms`,
    };
  },

  'elec-pn-diode': (g, p, s) => {
    const { currentMa = 0, depletionNm = 60, rippleV = 0, conducting = 0 } = s.metrics;
    const V = num(p, 'biasV', 0.7);
    if (p.mode === 'rectifier') {
      const P1 = plot(g, 12, 56, 48, 30, { x: [0, 4], y: [-1.1, 1.1], zero: true, yt: 'Wechselspannung hinein' });
      const sh = g.clock * 0.5;
      graph(g, P1, (x) => Math.sin((x + sh) * TAU * 0.75), 0, 4, 'electric', { w: 0.8, n: 140 });
      const P2 = plot(g, 104, 56, 48, 30, { x: [0, 4], y: [0, 1.25], yt: 'Gleichspannung heraus' });
      const rip = clamp(rippleV / 12, 0, 0.95);
      graph(g, P2, (x) => Math.abs(Math.sin((x + sh) * TAU * 0.75)), 0, 4, 'faint', { w: 0.5, dash: true, n: 160 });
      graph(g, P2, (x) => { const q = mod((x + sh) * 1.5 - 0.5, 1); const dec = 1 - rip * q; const sine = Math.abs(Math.sin((x + sh) * TAU * 0.75)); return Math.max(dec, sine); }, 0, 4, 'motion', { w: 1, n: 160 });
      // Brücke aus vier Dioden
      const [cx, cy] = [82, 34];
      const pts: Pt[] = [[cx - 18, cy], [cx, cy + 18], [cx + 18, cy], [cx, cy - 18]];
      const pos = Math.sin(sh * TAU * 0.75) > 0;
      const dio = (a: Pt, b: Pt, on: boolean) => {
        wire(g, [a, b], on ? 'electric' : 'faint', on ? 1.2 : 0.6);
        const [mx, my] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        g.at(mx, my, Math.atan2(b[1] - a[1], b[0] - a[0]) * (180 / Math.PI), () => {
          block(g, 0, 0, 7, 4, on ? 'red' : 'dark', { r: 0.6 });
          g.rect(2.2, 0, 1, 4, { fill: '#E9E7E1' });
        });
      };
      dio(pts[0], pts[1], pos);
      dio(pts[2], pts[1], !pos);
      dio(pts[3], pts[2], pos);
      dio(pts[3], pts[0], !pos);
      wire(g, [[36, 56], [36, cy], [cx - 18, cy]], 'soft', 0.7);
      wire(g, [[cx, cy + 18], [128, cy + 18], [128, 42]], 'soft', 0.7);
      wire(g, [[cx, cy - 18], [128, cy - 18], [128, 26]], 'soft', 0.7);
      g.at(128, 34, -90, () => plates(g, 0, 0, 5, 16, 1 - rip * 0.5, 4));
      g.text(140, 30, `${de(num(p, 'capUf', 470), 0)} µF`, { size: 3.4, bold: true, align: 'left' });
      g.text(82, 6.4, `Restwelligkeit ${g.n(rippleV, 2)} V`, { size: 4, bold: true });
      return {
        look: 'Vier Dioden klappen jede zweite Halbwelle um. Der Kondensator füllt die Täler auf, so entsteht Gleichspannung.',
        calc: `\\Delta U \\approx \\frac{I}{2 f C} = ${tx(rippleV, 2)}\\,V`,
      };
    }
    const on = conducting > 0.5;
    const [x1, x2, y, h] = [30, 130, 58, 34];
    const cx = 80;
    const w = clamp(depletionNm / 6, 3, 40);
    g.fillBox(x1, y - h / 2, cx, y + h / 2, g.dark ? '#4A2530' : '#F8DCE2');
    g.fillBox(cx, y - h / 2, x2, y + h / 2, g.dark ? '#1C3350' : '#D9E7F8');
    g.fillBox(cx - w / 2, y - h / 2, cx + w / 2, y + h / 2, g.dark ? '#22252A' : '#F2F1EC');
    g.rect(80, y, x2 - x1, h, { r: 0.6, c: 'soft', w: 0.5 });
    for (const q of [x1 - 2, x2 + 2]) block(g, q, y, 4, h + 2, 'steel', { r: 0.6, side: true });
    // Feste Ionen in der Sperrschicht
    for (let j = 0; j < 4; j++) for (const q of [-1, 1]) if (w > 5) g.text(cx + (q * w) / 4, y - 12 + j * 8, q < 0 ? '−' : '+', { size: 4, bold: true, c: 'faint', halo: false });
    // Löcher links, Elektronen rechts
    const drift = on ? phase('pn', g.clock, clamp(2 + currentMa * 0.35, 2, 26)) : 0;
    for (let i = 0; i < 26; i++) {
      const ly = y - h / 2 + 2.4 + rnd(i, 3) * (h - 5);
      const half = (x2 - x1) / 2 - w / 2 - 2;
      const jig = Math.sin(g.clock * 3 + i * 2) * 0.6;
      const q = mod(rnd(i, 7) * half + drift, half + (on ? w : 0));
      const e = mod(rnd(i, 9) * half + drift, half + (on ? w : 0));
      g.circle(x1 + 1.4 + q + jig, ly, 1.15, { c: 'positive', w: 0.45 });
      charge(g, x2 - 1.4 - e + jig, y - h / 2 + 2.4 + rnd(i, 5) * (h - 5), 1.1, '-');
      if (on && i % 4 === 0) g.glow(cx + (rnd(i, 11) - 0.5) * w, ly, 3, 'electric', 0.35 * Math.abs(Math.sin(g.clock * 5 + i)));
    }
    g.text(x1 + 14, y + h / 2 + 4, 'p: Löcher', { size: 3.8, bold: true, c: 'positive' });
    g.text(x2 - 16, y + h / 2 + 4, 'n: Elektronen', { size: 3.8, bold: true, c: 'electron' });
    g.dim(cx - w / 2, y - h / 2 - 4, cx + w / 2, y - h / 2 - 4, `Sperrschicht ${g.n(depletionNm, 0)} nm`, -3.6);
    // Außenkreis
    wire(g, [[x1 - 4, y], [14, y], [14, 14], [70, 14]], 'soft', 0.8, 3);
    wire(g, [[x2 + 4, y], [146, y], [146, 14], [92, 14]], 'soft', 0.8, 3);
    battery(g, 80, 14, 18, '', V >= 0 ? 180 : 0);
    g.text(80, 22.6, `${g.n(V, 2)} V`, { size: 4.2, bold: true });
    tag(g, 80, 93, on ? 'Durchlass: Strom fließt' : V < 0 ? 'gesperrt' : 'noch zu wenig Spannung', on ? 'motion' : 'lorentz');
    if (on) g.text(118, 22.6, `${g.n(currentMa)} mA`, { size: 4.2, bold: true, c: 'electric' });
    return {
      look: on ? 'Löcher und Elektronen treffen sich an der Grenze und füllen sich gegenseitig auf. Der Strom fließt.' : 'Die Ladungen werden auseinandergezogen, die Grenze wird leer. Hier kommt kein Strom durch.',
      calc: `U = ${tx(V, 2)}\\,V \\;${V > 0.65 ? '>' : '<'}\\; 0{,}7\\,V \\;\\Rightarrow\\; I = ${tx(currentMa)}\\,mA`,
    };
  },

  'elec-transistor': (g, p, s) => {
    const { vOutV = 0, iDrainMa = 0, gain = 0, nandOut = 0 } = s.metrics;
    if (p.mode === 'nand') {
      const [a, b] = [Boolean(p.vInA), Boolean(p.vInB)];
      const out = nandOut > 0.5;
      // Zwei Transistoren in Reihe nach unten, Ausgang oben
      wire(g, [[70, 92], [70, 12]], out ? 'faint' : 'electric', 1.2);
      resistor(g, 70, 84, 13, '', { deg: 90 });
      g.text(75, 93, '+5 V', { size: 3.6, bold: true, align: 'left' });
      g.line(65, 11, 75, 11, 'soft', 0.8);
      g.text(78, 11, 'Masse', { size: 3.4, c: 'soft', align: 'left' });
      wire(g, [[70, 72], [112, 72]], out ? 'electric' : 'faint', 1.2);
      bulb(g, 119, 72, 6.6, out ? 1 : 0);
      g.text(119, 84, out ? 'an' : 'aus', { size: 5, bold: true, c: out ? 'motion' : 'soft' });
      const t = (y: number, on: boolean, name: string, key: string) => {
        g.circle(70, y, 8.4, { fill: g.dark ? '#23282D' : '#FFFFFF', c: on ? 'motion' : 'soft', w: 0.8 });
        g.line(66, y - 4.6, 66, y + 4.6, 'ink', 0.8);
        rod(g, 70, y - 6, on ? 70 : 74, y + 6, 1, on ? 'yellow' : 'steel', 'round');
        wire(g, [[40, y], [65, y]], on ? 'motion' : 'faint', 1);
        block(g, 32, y, 16, 9, on ? 'green' : 'dark', { r: 1.6 });
        g.text(32, y, `${name} = ${on ? 1 : 0}`, { size: 3.8, bold: true, c: '#ffffff', halo: false });
        g.tap(32, y, 8.4, { [key]: !on });
      };
      t(54, a, 'A', 'vInA');
      t(30, b, 'B', 'vInB');
      if (a && b) flow(g, [[70, 90], [70, 12]], g.clock * 14, { gap: 7, r: 0.9 });
      // Wahrheitstafel
      const x = 134;
      g.text(x + 7, 56, 'A  B  Lampe', { size: 3.6, c: 'soft' });
      [[0, 0, 1], [0, 1, 1], [1, 0, 1], [1, 1, 0]].forEach(([q, r, o], i) => {
        const now = Number(a) === q && Number(b) === r;
        if (now) g.rect(x + 7, 49.4 - i * 7, 30, 6.4, { r: 1.4, fill: 'electric', a: 0.25 });
        g.text(x + 7, 49.4 - i * 7, `${q}   ${r}      ${o}`, { size: 3.9, bold: now });
      });
      return { look: 'Tippe auf A und B. Nur wenn beide an sind, wird der Strom nach unten abgeleitet und die Lampe geht aus.', calc: 'Y = \\overline{A \\cdot B}' };
    }
    const vg = num(p, 'vGateV', 2.6);
    const open = clamp((vg - 1.1) / 2.6, 0, 1);
    // Querschnitt: Kanal unter dem Tor
    const y = 46;
    block(g, 58, y - 13, 92, 26, g.dark ? '#4A2530' : '#EBC9D0', { r: 0.8 });
    for (const [x, t] of [[24, 'Source'], [92, 'Drain']] as const) {
      block(g, x, y - 5, 22, 10, g.dark ? '#27517F' : '#9CC3EC', { r: 1.2 });
      block(g, x, y + 2, 12, 4, 'steel', { r: 0.4 });
      wire(g, [[x, y + 4], [x, 82]], 'soft', 0.9);
      g.text(x, 86, t, { size: 3.6, bold: true });
    }
    g.fillBox(35, y - 0.4, 81, y + 1.6, g.dark ? '#D9D3B8' : '#EDE6C8');
    block(g, 58, y + 4.6, 44, 6, 'yellow', { r: 0.5 });
    wire(g, [[58, y + 7], [58, 70]], 'electric', 0.9);
    g.text(58, 74.4, `Gate ${g.n(vg, 1)} V`, { size: 4, bold: true, c: 'electric' });
    if (open > 0.01) {
      g.fillBox(35, y - 0.8 - open * 4.4, 81, y - 0.4, 'electron', 0.45);
      flow(g, [[26, y - 3.4], [36, y - 1 - open * 2], [80, y - 1 - open * 2], [90, y - 3.4]], phase('fet', g.clock, 4 + open * 24), { gap: 9 - open * 4.6, r: 0.95 });
    }
    g.text(58, y - 18, open > 0.01 ? 'Kanal offen' : 'Kanal zu', { size: 3.8, bold: true, c: open > 0.01 ? 'electron' : 'soft', halo: false });
    // Kennlinie Eingang/Ausgang
    const P = plot(g, 118, 26, 34, 40, { x: [0, 5], y: [0, 5.4], xn: [0, 5], yn: [0, 5], xt: 'Gate in V', yt: 'Ausgang in V' });
    const rl = num(p, 'rLoadOhm', 500);
    const out = (x: number) => { if (x < 1.1) return 5; const k = iDrainMa > 0.01 && vg > 1.1 ? 1 : 1; const id = 3.85 * (x - 1.1) ** 2 * k; return Math.max(0.12, 5 - (id * rl) / 1000); };
    const scale = (() => { const o = out(vg); return Math.abs(o - vOutV) < 0.6 ? 1 : 0; })();
    if (scale) graph(g, P, out, 0, 5, 'magnetic', { w: 0.8 });
    dot(g, P(vg, vOutV), 'lorentz', 1.6);
    g.handle(...P(vg, vOutV), 2, 'x', (x) => ({ vGateV: ((x - 118) / 34) * 5 }));
    g.text(135, 88, `${g.n(iDrainMa)} mA`, { size: 5.4, bold: true, c: 'electric' });
    g.text(135, 81, 'fließen durch den Kanal', { size: 3.2, c: 'soft' });
    if (gain > 0.5) g.text(135, 10, `Verstärkung ${g.n(gain)}-fach`, { size: 3.8, bold: true, c: 'motion' });
    return {
      look: 'Eine kleine Spannung am Gate öffnet den Kanal wie ein Wasserhahn. So steuert wenig Spannung viel Strom.',
      calc: `U_{aus} = 5\\,V - I \\cdot R = 5\\,V - ${tx(iDrainMa)}\\,mA \\cdot ${tx(rl, 0)}\\,\\Omega = ${tx(vOutV, 2)}\\,V`,
    };
  },

  'cap-ev-powertrain': (g, p, s) => {
    const d = (s.view2D as { capEvPowertrain?: Record<string, number> & { mode: string } })?.capEvPowertrain;
    const n = (k: string) => Number(d?.[k] ?? 0);
    const { rangeKm = 0, socPct = 0 } = s.metrics;
    const mode = String(p.mode);
    const road = 34;
    const way = mode === 'charge' ? 0 : phase('ev', g.clock, num(p, 'speedKmh', 100) * 0.45);
    g.outdoors(road + 6, 'gras');
    hills(g, road + 6, 18, 5, way * 0.1);
    for (let i = 0; i < 6; i++) tree(g, mod(i * 47 - way * 0.6, 282) - 60, road + 5.6, 12 + (i % 3) * 3);
    if (!g.print) g.fillBox(g.L, road - 7, g.R, road + 4, g.dark ? '#33363B' : '#A2A6AC');
    if (mode === 'dynamic') for (let i = 0; i < 9; i++) {
      const x = mod(i * 24 - way, 216) - 28;
      coil(g, x, road - 3.4, x + 12, road - 3.4, 5, 1.5, 0.6, 'copper', { ends: false });
      if (Math.abs(x + 6 - 62) < 22) g.glow(x + 6, road, 9, 'magnetic', 0.6);
    } else for (let i = 0; i < 8; i++) g.line(mod(i * 28 - way, 224) - 34, road - 3.4, mod(i * 28 - way, 224) - 22, road - 3.4, '#ffffff', 0.6, { a: 0.8 });
    const x = 62;
    car(g, x, road, 74, 'white', { s: way, brake: n('pRegenKw') > 0.5 });
    // Akku im Boden, Motor hinten
    g.rect(x - 1, road + 7.4, 32, 5.6, { r: 1, fill: '#1D2A22', c: 'motion', w: 0.5 });
    const cells = 10;
    for (let i = 0; i < cells; i++) g.rect(x - 15.2 + i * 3.16, road + 7.4, 2.5, 4, { r: 0.4, fill: i / cells < socPct / 100 ? 'motion' : '#3A4047' });
    g.circle(x - 22, road + 6.4, 3.6, { fill: g.radial(x - 22, road + 6.4, 3.6, ['#F1F3F5', '#8D959E']), c: 'electric', w: 0.6 });
    g.text(x - 22, road + 6.4, 'M', { size: 3.4, bold: true, c: '#2B2E33', halo: false });
    if (mode === 'charge') {
      block(g, 122, road + 17, 12, 30, 'dark', { r: 1.4 });
      display(g, 122, road + 25, 7, `${g.n(n('pChargeKw'), 0)}`, { h: 5 });
      wire(g, [[116, road + 14], [106, road + 6], [98, road + 12], [94, road + 13]], 'electric', 1.4, 4);
      flow(g, [[116, road + 14], [106, road + 6], [98, road + 12], [94, road + 13]], g.clock * 14, { gap: 5, r: 0.7, c: '#FFFFFF', sign: '-' });
      g.text(118, 86, `lädt mit ${g.n(n('pChargeKw'), 0)} kW`, { size: 5.4, bold: true, c: 'motion' });
      g.text(118, 78, `bis 80 %: ${g.n(n('timeTo80Min'), 0)} Minuten`, { size: 4, c: 'soft' });
    } else {
      bars(g, 104, 62, 52, 24, Math.max(10, n('pAeroKw') + n('pRollKw') + Math.max(0, n('pClimbKw'))), [
        { t: 'Luft', v: n('pAeroKw'), c: 'magnetic', s: `${g.n(n('pAeroKw'))}` },
        { t: 'Rollen', v: n('pRollKw'), c: 'neutral', s: `${g.n(n('pRollKw'))}` },
        { t: 'Berg', v: Math.max(0, n('pClimbKw')), c: 'electric', s: `${g.n(Math.max(0, n('pClimbKw')))}` },
        { t: 'Wärme', v: n('pLossRintKw') + n('pLossInvMotKw'), c: 'lorentz', s: `${g.n(n('pLossRintKw') + n('pLossInvMotKw'))}` },
      ]);
      g.text(130, 93, 'Wohin geht die Leistung? (kW)', { size: 3.4, c: 'soft' });
      if (n('pRegenKw') > 0.5) tag(g, x, 88, `gewinnt ${g.n(n('pRegenKw'), 0)} kW zurück`, 'motion');
      else if (n('pRoadIndKw') > 0.5) tag(g, x, 88, `Straße lädt mit ${g.n(n('pRoadIndKw'), 0)} kW`, 'magnetic');
    }
    g.rect(80, 13, 152, 13, { r: 2, fill: 'paper', a: 0.9 });
    g.text(12, 13, `${g.n(num(p, 'speedKmh', 100), 0)} km/h`, { size: 5.4, bold: true, align: 'left', halo: false });
    g.text(80, 13, `Akku ${g.n(socPct, 0)} %`, { size: 5.4, bold: true, c: 'motion', halo: false });
    g.text(148, 13, `${g.n(rangeKm, 0)} km weit`, { size: 5.4, bold: true, align: 'right', halo: false });
    return {
      look: mode === 'charge' ? 'Zum Schluss lädt der Akku langsamer, damit er nicht zu heiß wird. Kälte bremst ihn auch aus.' : 'Bei hohem Tempo schluckt die Luft das meiste. Doppelt so schnell heißt achtmal so viel Leistung gegen die Luft.',
      calc: mode === 'charge' ? `P = U \\cdot I = ${tx(n('uPackV'), 0)}\\,V \\cdot ${tx(n('iChargeA'), 0)}\\,A = ${tx(n('pChargeKw'), 0)}\\,kW` : `P_{Luft} = \\tfrac{1}{2}\\,\\rho\\, c_w A\\, v^3 = ${tx(n('pAeroKw'))}\\,kW`,
    };
  },

  'cap-powergrid': (g, p, s) => {
    const { freqHz = 50, pLossMw = 0, reservoirPct = 50, storageActionMw = 0, blackout = 0 } = s.metrics;
    const [so, wi, lo] = [num(p, 'solarMw', 240), num(p, 'windMw', 320), num(p, 'loadMw', 480)];
    const dark = blackout > 0.5;
    const y0 = 30;
    g.outdoors(y0, 'gras');
    hills(g, y0, 30, 1);
    sun(g, 16, 88, 3 + so / 140);
    cloud(g, 52, 90, 16, 0.6);
    // Solarfeld
    for (let i = 0; i < 4; i++) g.at(8 + i * 8.6, y0 - 3 - (i % 2) * 3, 0, () => {
      g.path([[0, 0], [7, 0], [9, 5.4], [2, 5.4]], { fill: g.grad(0, 5, 8, 0, ['#5E9BD6', '#1D3F6B']), c: '#C6CCD2', w: 0.3, close: true });
      g.line(3.5, 0, 5.5, 5.4, '#C6CCD2', 0.2);
    });
    // Windräder
    for (const [x, h] of [[50, 30], [62, 36], [74, 28]] as const) {
      rod(g, x, y0, x, y0 + h, 0.9, 'white');
      for (let i = 0; i < 3; i++) {
        const a = -phase(`w${x}`, g.clock, 0.4 + wi / 160) + (i * TAU) / 3;
        g.path([[x, y0 + h], [x + Math.cos(a + 0.12) * 4, y0 + h + Math.sin(a + 0.12) * 4], [x + Math.cos(a) * 12, y0 + h + Math.sin(a) * 12]], { fill: '#FFFFFF', c: '#9AA3AC', w: 0.2, close: true });
      }
      g.circle(x, y0 + h, 1, { fill: '#C6CCD2' });
    }
    // Pumpspeicher am Berg
    g.path([[108, y0], [118, 62], [136, 62], [146, y0]], { fill: g.dark ? '#24332D' : '#8FB089', close: true });
    g.path([[117, 62], [119, 56], [135, 56], [137, 62]], { fill: g.dark ? '#101820' : '#D9E6EC', close: true });
    const lvl = 56 + (reservoirPct / 100) * 5.6;
    g.path([[119, 56], [135, 56], [135 + (lvl - 56) * 0.33, lvl], [119 - (lvl - 56) * 0.33, lvl]], { fill: '#3E8EC9', close: true });
    wire(g, [[127, 56], [127, y0 + 2]], '#3E8EC9', 1.4);
    if (Math.abs(storageActionMw) > 2) flow(g, storageActionMw > 0 ? [[127, y0 + 2], [127, 56]] : [[127, 56], [127, y0 + 2]], g.clock * 9, { gap: 5, r: 0.6, c: '#E8F6FF', sign: '-' });
    g.text(127, 67, `Speicher ${g.n(reservoirPct, 0)} %`, { size: 3.6, bold: true });
    g.text(127, 73, storageActionMw > 2 ? 'pumpt Wasser hoch' : storageActionMw < -2 ? 'liefert Strom' : 'wartet', { size: 3.3, c: 'soft' });
    // Leitung mit Masten
    const wireY = (x: number, a: number, b: number) => 47 - 5 * Math.sin((Math.PI * (x - a)) / (b - a));
    const masts = [34, 66, 98, 150];
    for (const x of masts) {
      g.path([[x - 3, y0], [x, 50], [x + 3, y0]], { c: '#8D959E', w: 0.45 });
      g.line(x - 4.4, 46.6, x + 4.4, 46.6, '#8D959E', 0.5);
    }
    for (let i = 1; i < masts.length; i++) {
      const pts = curve((t) => { const x = lerp(masts[i - 1], masts[i], t); return [x, wireY(x, masts[i - 1], masts[i])]; }, 14);
      g.path(pts, { c: g.dark ? '#D8D3C5' : '#3E454D', w: 0.35 });
      if (!dark) for (let q = 0; q < 3; q++) {
        const at = along(pts, mod(g.clock * 16 + q * 11, 32));
        g.glow(at[0], at[1], 2.4, 'electric', 0.9);
      }
    }
    // Stadt
    for (let i = 0; i < 9; i++) {
      const x = 84 + i * 4.6;
      const h = 7 + rnd(i, 3) * 13;
      if (x > 108 && x < 112) continue;
      block(g, x, 12 + h / 2, 4.2, h, g.dark ? '#2C343C' : '#C2C9CF', { r: 0.2 });
      for (let j = 0; j < Math.floor(h / 3); j++) for (const q of [-1, 1]) g.rect(x + q, 14 + j * 3, 0.9, 1.3, { fill: dark ? '#15191D' : rnd(i * 9 + j, q + 4) > 0.35 ? '#FFD877' : '#5A636C' });
    }
    g.text(20, 21, `Sonne ${g.n(so, 0)} MW`, { size: 3.4, bold: true, c: 'electric' });
    g.text(62, 24, `Wind ${g.n(wi, 0)} MW`, { size: 3.4, bold: true, c: 'magnetic' });
    g.text(104, 8, `Stadt braucht ${g.n(lo, 0)} MW`, { size: 3.6, bold: true });
    meter(g, 24, 58, 10, freqHz, 49, 51, 'Hz');
    g.text(24, 43.4, `${g.n(freqHz, 2)} Hz`, { size: 4, bold: true, c: Math.abs(freqHz - 50) < 0.2 ? 'motion' : 'lorentz' });
    if (dark) tag(g, 86, 90, 'Stromausfall', 'lorentz');
    else g.text(94, 92, `Leitungsverlust ${g.n(pLossMw)} MW bei ${de(num(p, 'gridKv', 380), 0)} kV`, { size: 3.5, c: 'soft' });
    return {
      look: 'Es muss immer genau so viel Strom erzeugt werden, wie gerade gebraucht wird. Die 50 Hertz zeigen, ob das klappt.',
      calc: `P_V = I^2 \\cdot R: \\; ${tx(pLossMw)}\\,MW \\;\\text{ (doppelte Spannung, nur ein Viertel Verlust)}`,
    };
  },
};
