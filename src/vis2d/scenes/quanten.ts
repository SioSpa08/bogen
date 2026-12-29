import { ball, battery, beam, block, charge, dot, glass, graph, laser, mirror, person, photon, plot, pole, sun, supply, tag, wire } from '../parts';
import { clamp, curve, de, type Ink, lerp, mix, mod, num, type Pen, phase, type Pt, rnd } from '../pen';
import { type Scenes, tx } from './index';

type Hex = `#${string}`;
const DEG = Math.PI / 180;

/** Farbskala mit greifbarer Wellenlänge. */
function spectrum(g: Pen, x: number, y: number, w: number, from: number, to: number, nm: number, key: string): void {
  const n = 60;
  for (let i = 0; i < n; i++) {
    const l = lerp(from, to, (i + 0.5) / n);
    const vis = l > 385 && l < 760;
    g.fillBox(x + (w * i) / n, y - 1.8, x + (w * (i + 1.08)) / n, y + 1.8, vis ? g.light(l) : l < 385 ? '#6F5BA8' : '#6B3A3A', vis ? 1 : 0.55);
  }
  const X = x + (w * (nm - from)) / (to - from);
  g.circle(X, y, 2.8, { fill: 'paper', c: 'ink', w: 0.7 });
  g.handle(X, y, 3.4, 'x', (q) => ({ [key]: from + ((q - x) / w) * (to - from) }));
  g.text(X, y + 6, `${g.n(nm, 0)} nm`, { size: 4, bold: true });
}

/** Bänderschema mit Lücke. */
function bands(g: Pen, x1: number, x2: number, y0: number, gap: number): { v: number; c: number } {
  const [v, c] = [y0, y0 + gap];
  g.fillBox(x1, v - 13, x2, v, g.dark ? '#4A2530' : '#F3CBD3');
  g.fillBox(x1, c, x2, c + 13, g.dark ? '#1C3350' : '#CBDFF5');
  g.line(x1, v, x2, v, 'positive', 0.7);
  g.line(x1, c, x2, c, 'electron', 0.7);
  return { v, c };
}

type C = readonly [number, number];
const mul = (a: C, b: C): C => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
const add = (a: C, b: C): C => [a[0] + b[0], a[1] + b[1]];
const div = (a: C, b: C): C => { const n = b[0] ** 2 + b[1] ** 2; return [(a[0] * b[0] + a[1] * b[1]) / n, (a[1] * b[0] - a[0] * b[1]) / n]; };
const exp = (a: C): C => [Math.exp(a[0]) * Math.cos(a[1]), Math.exp(a[0]) * Math.sin(a[1])];

export const SCENES: Scenes = {
  'q-photo': (g, p, s) => {
    const { ePhEv = 0, eKinEv = 0, photocurrentMicroA = 0, fGrenze14 = 5 } = s.metrics;
    const [U, nm, inten] = [num(p, 'counterVoltage', 0.8), num(p, 'wavelengthNm', 360), num(p, 'intensity', 1)];
    const W = 0.41357 * fGrenze14;
    const out = ePhEv > W;
    const e = Math.max(0, eKinEv);
    const pass = out && e > U;
    // Röhre
    g.rect(48, 60, 78, 42, { r: 20, fill: g.dark ? '#141A20' : '#EEF4F8', c: g.dark ? '#7F9DB5' : '#7F9DB5', w: 0.7 });
    block(g, 20, 60, 3.4, 28, 'steel', { r: 0.6, side: true });
    block(g, 78, 60, 2, 26, 'brass', { r: 0.6, side: true });
    g.text(24, 43, String(p.cathode), { size: 4.6, bold: true, align: 'left' });
    // Licht
    const c = nm < 385 ? '#A98BFF' : g.light(nm);
    const n = Math.round(1 + inten * 3);
    for (let i = 0; i < n; i++) {
      const t = mod(g.clock * 0.7 + i / n, 1);
      const [x, y] = [lerp(62, 23, t), lerp(97, 54 + (i % 3) * 6, t)];
      photon(g, x, y, Math.atan2(54 + (i % 3) * 6 - 97, 23 - 62) / DEG, 11, clamp(nm / 130, 1.6, 5.4), c, 1.5, 0.95);
    }
    // Elektronen: kommen an oder kehren um
    const reach = out ? (U > 0 ? Math.min(1, e / U) : 1) : 0;
    if (out) for (let i = 0; i < n * 2; i++) {
      const u = mod(g.clock * (0.28 + 0.28 * Math.sqrt(e)) + i / (n * 2), 1);
      const y = 49 + rnd(i, 3) * 22;
      const d = 54 * reach;
      const x = 22 + (pass ? 54 * u : d * 4 * u * (1 - u));
      charge(g, x, y, 1.4, '-');
    }
    wire(g, [[20, 46], [20, 26], [38, 26]], 'soft', 0.8, 2);
    wire(g, [[78, 47], [78, 26], [58, 26]], 'soft', 0.8, 2);
    // Gegenspannung heißt: Der Auffänger rechts hängt am Minuspol und stößt die Elektronen ab
    battery(g, 48, 26, 18, '', U >= 0 ? 180 : 0);
    g.text(48, 34.4, `Gegenspannung ${g.n(U, 2)} V`, { size: 3.6, bold: true });
    spectrum(g, 8, 9, 82, 200, 700, nm, 'wavelengthNm');
    // Energiebilanz
    const k = 56 / 6.4;
    const [bx, by] = [99, 24];
    g.line(bx - 6, by, 154, by, 'soft', 0.5);
    g.rect(bx + 5, by + (ePhEv * k) / 2, 13, ePhEv * k, { r: 0.6, fill: c });
    g.text(bx + 5, by + ePhEv * k + 4, `${g.n(ePhEv, 2)} eV`, { size: 4, bold: true });
    g.text(bx + 5, by - 5, 'Lichtteilchen', { size: 3.4, c: 'soft' });
    const wx = bx + 32;
    g.rect(wx, by + (W * k) / 2, 13, W * k, { r: 0.6, fill: 'neutral' });
    g.text(wx, by + (W * k) / 2, `${g.n(W, 2)}`, { size: 3.6, bold: true, c: '#ffffff', halo: false });
    if (e > 0) {
      g.rect(wx, by + W * k + (e * k) / 2, 13, e * k, { r: 0.6, fill: 'motion' });
      g.text(wx + 8.4, by + W * k + (e * k) / 2, `${g.n(e, 2)} eV`, { size: 3.8, bold: true, c: 'motion', align: 'left' });
    }
    g.text(wx + 8.4, by + (W * k) / 2, 'Ablösen', { size: 3.4, c: 'soft', align: 'left' });
    if (e > 0) g.text(wx + 8.4, by + W * k + (e * k) / 2 + 4.6, 'Bewegung', { size: 3.4, c: 'soft', align: 'left' });
    g.text(wx, by - 5, 'Elektron', { size: 3.4, c: 'soft' });
    tag(g, 128, 92, !out ? 'Energie reicht nicht' : pass ? `Strom ${g.n(photocurrentMicroA)} µA` : 'Elektronen kehren um', pass ? 'motion' : 'lorentz');
    return {
      look: !out ? 'Dieses Licht löst kein einziges Elektron aus, egal wie hell es ist. Zieh die Farbe Richtung Violett.' : pass ? 'Jedes Lichtteilchen löst ein Elektron aus. Was nach dem Ablösen übrig bleibt, wird Bewegung.' : 'Die Gegenspannung bremst alle Elektronen ab. Genau so misst man ihre Energie.',
      calc: `E_{kin} = h f - W_A = ${tx(ePhEv, 2)}\\,eV - ${tx(W, 2)}\\,eV = ${tx(ePhEv - W, 2)}\\,eV`,
    };
  },

  'app-led-diode': (g, p, s) => {
    const { egEv = 2, thresholdV = 2, currentMa = 0, activeLambdaNm = 600 } = s.metrics;
    const U = num(p, 'forwardV', 3);
    const on = currentMa > 0.02;
    const b = on ? clamp(0.25 + currentMa / 14, 0, 1) : 0;
    const ir = activeLambdaNm > 760;
    const c: Hex = ir ? '#7A3B46' : g.light(activeLambdaNm);
    // Bauteil
    const [x, y] = [32, 62];
    if (on) g.glow(x, y + 6, 44, c, b * (ir ? 0.25 : 0.9));
    for (const q of [-1, 1]) { block(g, x + q * 5, 30, 1.6, 34, 'steel', { r: 0.2, side: true }); }
    const dome = [...curve((t) => { const a = t * Math.PI; return [x + 14 * Math.cos(a), y + 6 + 17 * Math.sin(a)] as Pt; }, 40), [x - 14, y - 14] as Pt, [x + 14, y - 14] as Pt];
    g.path(dome, { fill: g.grad(x - 14, 0, x + 14, 0, [mix(c, '#FFFFFF', 0.35), c, mix(c, '#000000', 0.25)]), a: on ? 0.75 : 0.35, close: true, c: 'soft', w: 0.4 });
    g.rect(x, y - 15, 32, 4, { r: 1, fill: c, a: on ? 0.9 : 0.5, c: 'soft', w: 0.3 });
    g.path([[x - 7, y - 13], [x - 7, y + 2], [x - 1, y + 4], [x - 1, y - 13]], { fill: '#A9B0B8', close: true });
    g.path([[x + 2, y - 13], [x + 2, y + 2], [x + 7, y + 2], [x + 7, y - 13]], { fill: '#A9B0B8', close: true });
    g.rect(x - 4, y + 4.4, 3.4, 1.8, { fill: '#F2C94C' });
    g.path(curve((t) => [lerp(x - 3, x + 4, t), y + 5 + 6 * Math.sin(t * Math.PI) - 3 * t], 16), { c: '#C9A227', w: 0.4 });
    supply(g, 32, 9.6, `${de(U, 2)} V`, { w: 28, h: 14 });
    g.text(62, 90, on ? (ir ? 'leuchtet infrarot, für uns unsichtbar' : 'leuchtet') : 'bleibt dunkel', { size: 4.4, bold: true, c: on ? 'motion' : 'lorentz', align: 'center' });
    // Bänder
    const k = 13;
    const { v, c: cb } = bands(g, 78, 150, 26, egEv * k);
    g.text(80, cb + 6.6, 'hier wandern Elektronen', { size: 3.4, align: 'left', halo: false });
    g.text(80, v - 6.6, 'hier fehlen Elektronen', { size: 3.4, align: 'left', halo: false });
    for (let i = 0; i < 7; i++) if (on) {
      const u = mod(g.clock * 0.55 + i / 7, 1);
      const xx = 84 + i * 9;
      const yy = u < 0.5 ? cb + 1.8 : lerp(cb + 1.8, v - 1.8, clamp((u - 0.5) * 6, 0, 1));
      if (u < 0.72) charge(g, xx, yy, 1.5, '-');
      g.circle(xx, v - 2, 1.5, { c: 'positive', w: 0.5 });
      if (u > 0.55) photon(g, xx + 3 + (u - 0.55) * 34, (cb + v) / 2 + (u - 0.55) * 22, 34, 10, clamp(activeLambdaNm / 150, 2.4, 5), c, 1.4, clamp((1 - u) * 4, 0, 1));
    } else { charge(g, 84 + i * 9, cb + 2, 1.5, '-'); g.circle(84 + i * 9, v - 2, 1.5, { c: 'positive', w: 0.5 }); }
    g.dim(154, v, 154, cb, '', 0);
    g.text(150, (v + cb) / 2, `${g.n(egEv, 2)} eV`, { size: 4.6, bold: true, c: 'electric', align: 'right' });
    g.text(114, 6, `leuchtet ab ${g.n(thresholdV, 2)} V, jetzt ${g.n(currentMa)} mA`, { size: 3.8, bold: true });
    return {
      look: on ? 'Ein Elektron fällt in ein Loch und gibt die Energie als Licht ab. Die Tiefe des Sprungs bestimmt die Farbe.' : 'Die Spannung reicht noch nicht. Erst ab einem festen Wert leuchtet die LED, und der verrät die Energie des Lichts.',
      calc: `e\\,U_S = \\frac{h c}{\\lambda} \\;\\Rightarrow\\; \\lambda = \\frac{1240\\,eV\\,nm}{${tx(egEv, 2)}\\,eV} = ${tx(1240 / Math.max(egEv, 0.1), 0)}\\,nm`,
    };
  },

  'q-xray': (g, p, s) => {
    const { lambdaMinPm = 35, uKv = 35, hasCharLines = 0 } = s.metrics;
    const an = String(p.anode);
    const LINES: Record<string, [number, number, Hex, string]> = { Mo: [71.1, 63.2, '#9AA3AC', 'Molybdän'], Cu: [154.1, 139.2, '#C97B45', 'Kupfer'], W: [20.9, 18.4, '#6B737D', 'Wolfram'] };
    const [ka, kb, metal, name] = LINES[an] ?? LINES.Mo;
    // Röhre
    g.rect(43, 66, 78, 34, { r: 15, fill: g.dark ? '#12171C' : '#EEF4F8', c: '#7F9DB5', w: 0.7 });
    g.path(curve((t) => [13 + 4 * Math.sin(t * Math.PI * 7), lerp(58, 74, t)], 60), { c: '#FF9A3C', w: 0.8 });
    g.glow(14, 66, 11, '#FF8A2B', 0.8);
    g.path([[60, 80], [82, 80], [82, 52], [70, 52]], { fill: g.grad(60, 80, 82, 52, [mix(metal, '#FFFFFF', 0.4), metal]), c: '#3E454D', w: 0.4, close: true });
    const v = 0.6 + Math.sqrt(uKv / 100) * 1.3;
    for (let i = 0; i < 9; i++) charge(g, lerp(18, 64, mod(g.clock * v + i / 9, 1)), 66 + (rnd(i, 3) - 0.5) * 5, 1.2, '-');
    g.glow(65, 66, 7, '#FFE27A', 0.9);
    for (let i = 0; i < 4; i++) {
      const u = mod(g.clock * 0.9 + i / 4, 1);
      photon(g, lerp(64, 44 + i * 5, u), lerp(62, 22, u), Math.atan2(-40, -20 + i * 5) / DEG, 9, 1.5, 'magnetic', 1.2, 0.95);
    }
    g.text(18, 87, 'glühender Draht', { size: 3.6, c: 'soft' });
    g.text(72, 87, name, { size: 3.8, bold: true });
    g.text(52, 16, 'Röntgenstrahlung', { size: 4, bold: true, c: 'magnetic' });
    g.text(42, 8, `beschleunigt mit ${g.n(uKv, 0)} kV`, { size: 4.2, bold: true, c: 'electric' });
    // Spektrum
    const xm = Math.max(120, ka * 1.25, lambdaMinPm * 2.6);
    const al = num(p, 'aluFilterMm', 0);
    const I = (l: number) => { if (l <= lambdaMinPm) return 0; const br = ((l / lambdaMinPm - 1) / (l * l)) * lambdaMinPm ** 2 * 1.5; const lines = hasCharLines > 0.5 ? 1.35 * Math.exp(-(((l - ka) / (xm * 0.007)) ** 2)) + 0.7 * Math.exp(-(((l - kb) / (xm * 0.007)) ** 2)) : 0; return (br + lines) * Math.exp(-al * 0.9 * (l / 71) ** 2.8); };
    const P = plot(g, 98, 24, 56, 54, { x: [0, xm], y: [0, 1.9], xt: 'Wellenlänge in pm', yt: 'Stärke', xn: [0, 50, 100, 150, 200].filter((q) => q < xm) });
    graph(g, P, I, 0, xm, 'magnetic', { w: 0.9, n: 420, area: true });
    g.line(...P(lambdaMinPm, 0), ...P(lambdaMinPm, 0.62), 'lorentz', 0.7, { dash: true });
    g.text(P(lambdaMinPm, 0)[0] - 1, P(0, 0.62)[1] + 3.4, `${g.n(lambdaMinPm)} pm`, { size: 4, bold: true, c: 'lorentz' });
    g.handle(...P(lambdaMinPm, 0), 2.4, 'x', (x) => ({ uAccelKv: 1239.8 / Math.max(((x - 98) / 56) * xm, 5) }));
    if (hasCharLines > 0.5) g.text(P(ka, 0)[0], P(0, clamp(I(ka), 0, 1.9))[1] + 4, `${an}: ${g.n(ka)}`, { size: 3.6, bold: true, c: 'electric' });
    g.text(126, 92, hasCharLines > 0.5 ? 'Spitzen: Fingerabdruck des Metalls' : 'Zu wenig Energie für die Spitzen', { size: 3.8, bold: true });
    return {
      look: 'Elektronen prallen auf Metall und werden schlagartig gebremst. Dabei entsteht Röntgenlicht, es gibt eine kürzeste Wellenlänge.',
      calc: `\\lambda_{min} = \\frac{h c}{e\\,U} = \\frac{1240\\,eV\\,nm}{${tx(uKv, 0)}\\,keV} = ${tx(lambdaMinPm)}\\,pm`,
    };
  },

  'q-compton': (g, p, s) => {
    const { lambdaInPm = 71, lambdaOutPm = 73, deltaLambdaPm = 0, eKinElecKeV = 0 } = s.metrics;
    const th = num(p, 'thetaDeg', 90);
    const phi = Math.atan2(1, (1 + 2.426 / lambdaInPm) * Math.tan(Math.max(th, 0.5) * DEG * 0.5)) / DEG;
    const [cx, cy] = [66, 52];
    const wl = (l: number) => clamp(2 + l / 22, 2, 9);
    const u = mod(g.clock * 0.42, 1);
    g.line(6, cy, 128, cy, 'faint', 0.35, { dash: true });
    const [ox, oy] = [Math.cos(th * DEG), Math.sin(th * DEG)];
    const [ex, ey] = [Math.cos(phi * DEG), -Math.sin(phi * DEG)];
    g.line(cx, cy, cx + 46 * ox, cy + 46 * oy, 'faint', 0.35, { dash: true });
    g.line(cx, cy, cx + 44 * ex, cy + 44 * ey, 'faint', 0.35, { dash: true });
    photon(g, lerp(12, cx - 14, clamp(u * 2, 0, 1)), cy, 0, 24, wl(lambdaInPm), 'magnetic', 3, u < 0.5 ? 1 : 0.25);
    const q = clamp(u * 2 - 1, 0, 1);
    if (u >= 0.5) {
      g.glow(cx, cy, 14 * (1 - q), '#FFE27A', 0.9 * (1 - q));
      charge(g, cx + 40 * q * ex, cy + 40 * q * ey, 3.6, '-');
    } else charge(g, cx, cy, 3.6, '-');
    photon(g, cx + lerp(15, 32, q) * ox, cy + lerp(15, 32, q) * oy, th, 24, wl(lambdaOutPm + deltaLambdaPm * 2), 'lorentz', 3, u >= 0.5 ? 1 : 0.3);
    g.handle(cx + 46 * ox, cy + 46 * oy, 3.2, 'xy', (x, y) => ({ thetaDeg: Math.abs(Math.atan2(y - cy, x - cx) / DEG) }));
    if (th > 3) g.angle(cx, cy, 13, 0, th, `${g.n(th, 0)}°`, 'lorentz');
    if (th > 3) g.angle(cx, cy, 11, -phi, 0, '', 'electron');
    g.text(22, cy - 9, `${g.n(lambdaInPm)} pm`, { size: 4.4, bold: true, c: 'magnetic' });
    g.text(clamp(cx + 44 * ex + 4, 60, 112), clamp(cy + 44 * ey - 6, 6, 60), `Elektron: ${g.n(eKinElecKeV, 2)} keV`, { size: 3.8, bold: true, c: 'electron' });
    // Verschiebung über den Winkel
    const P = plot(g, 118, 26, 36, 40, { x: [0, 180], y: [0, 5.4], xn: [0, 90, 180], yn: [0, 2, 4], xt: 'Winkel', yt: 'länger um pm' });
    graph(g, P, (a) => 2.426 * (1 - Math.cos(a * DEG)), 0, 180, 'electric', { w: 1 });
    dot(g, P(th, deltaLambdaPm), 'lorentz', 1.6);
    g.text(134, 90, `+ ${g.n(deltaLambdaPm, 2)} pm`, { size: 6.4, bold: true, c: 'lorentz' });
    g.text(134, 82.6, 'längere Wellenlänge', { size: 3.6, c: 'soft' });
    return {
      look: 'Das Lichtteilchen stößt ein Elektron an wie eine Billardkugel. Es verliert Energie, darum wird seine Wellenlänge länger.',
      calc: `\\Delta\\lambda = \\frac{h}{m_e c}(1 - \\cos\\theta) = 2{,}43\\,pm \\cdot (1 - \\cos ${tx(th, 0)}^\\circ) = ${tx(deltaLambdaPm, 2)}\\,pm`,
    };
  },

  'app-solar-led': (g, p, s) => {
    const { egEv = 1.1, photonEv = 2, currentMa = 0, efficiencyPct = 0 } = s.metrics;
    const nm = num(p, 'lambdaNm', 520);
    const ok = photonEv >= egEv;
    const c: Hex = nm > 760 ? '#A8505A' : nm < 385 ? '#A98BFF' : g.light(nm);
    // Zelle von der Seite
    sun(g, 14, 88, 6);
    g.path([[8, 40], [54, 40], [66, 52], [20, 52]], { fill: g.grad(8, 52, 66, 40, ['#6FA8DC', '#1F4470', '#14304F']), c: '#C6CCD2', w: 0.5, close: true });
    for (let i = 1; i < 6; i++) g.line(8 + i * 7.6, 40, 20 + i * 7.6, 52, '#D5DDE4', 0.3);
    g.path([[8, 40], [54, 40], [54, 36.6], [8, 36.6]], { fill: '#3B434B', close: true });
    g.path([[54, 40], [66, 52], [66, 48.6], [54, 36.6]], { fill: '#2A3037', close: true });
    for (let i = 0; i < 5; i++) { const t = mod(g.clock * 0.6 + i / 5, 1); photon(g, lerp(18, 26 + i * 6, t), lerp(84, ok ? 47 : 20, t), Math.atan2(-37, 8 + i * 6) / DEG, 11, clamp(nm / 150, 2.4, 6), c, 1.5, ok ? 1 : t > 0.6 ? 0.4 : 1); }
    wire(g, [[12, 36.6], [12, 20], [28, 20]], 'electric', 0.9, 2);
    wire(g, [[60, 42], [60, 20], [44, 20]], 'electric', 0.9, 2);
    block(g, 36, 20, 16, 9, 'dark', { r: 1 });
    g.text(36, 20, `${de(currentMa, 1)} mA`, { size: 3.6, bold: true, c: '#7FE3B2', halo: false });
    if (currentMa > 0) for (let i = 0; i < 4; i++) charge(g, 12, lerp(20, 36, mod(g.clock * 0.7 + i / 4, 1)), 1, '-');
    spectrum(g, 8, 7, 64, 350, 1150, nm, 'lambdaNm');
    // Bänder
    const k = 12.5;
    const { v, c: cb } = bands(g, 88, 150, 24, egEv * k);
    for (let i = 0; i < 4; i++) {
      const x = 96 + i * 13;
      const u = mod(g.clock * 0.5 + i / 4, 1);
      const top = v + photonEv * k;
      if (ok) {
        const y = u < 0.35 ? v - 2 : u < 0.5 ? lerp(v - 2, top, (u - 0.35) / 0.15) : u < 0.75 ? lerp(top, cb + 1.6, (u - 0.5) / 0.25) : cb + 1.6;
        g.circle(x, v - 2, 1.5, { c: 'positive', w: 0.5 });
        charge(g, x, y, 1.6, '-');
        if (u > 0.5 && u < 0.75 && top - cb > 3) g.glow(x, y, 5, '#FF7A3C', 0.8);
      } else charge(g, x, v - 2 + (u < 0.4 ? Math.sin(u * 8) * 1.4 : 0), 1.6, '-');
    }
    g.arrow(154, v, 0, photonEv * k, c, '', { w: 1.3 });
    g.text(151, v + photonEv * k + 4, `Licht ${g.n(photonEv, 2)} eV`, { size: 3.8, bold: true, align: 'right' });
    g.text(119, (v + cb) / 2, `Lücke ${g.n(egEv, 2)} eV`, { size: 4.2, bold: true, c: 'electric' });
    tag(g, 119, 7, ok ? `${g.n(efficiencyPct, 0)} % der Energie nutzbar` : 'geht einfach hindurch', ok ? 'motion' : 'lorentz');
    return {
      look: ok ? 'Das Licht hebt ein Elektron über die Lücke, das ergibt Strom. Was zu viel ist, wird nur Wärme.' : 'Dieses Licht hat zu wenig Energie für die Lücke. Die Zelle liefert keinen Strom, egal wie hell es ist.',
      calc: `E = \\frac{h c}{\\lambda} = \\frac{1240\\,eV\\,nm}{${tx(nm, 0)}\\,nm} = ${tx(photonEv, 2)}\\,eV \\;${ok ? '\\geq' : '<'}\\; E_g = ${tx(egEv, 2)}\\,eV`,
    };
  },

  'q-doubleslit': (g, p, s) => {
    const { totalHits = 0 } = s.metrics;
    const which = Boolean(p.whichWay);
    const [d, nm] = [num(p, 'slitDistUm', 16), num(p, 'wavelengthNm', 520)];
    const c = g.light(nm);
    // Verteilung quer zum Schirm: x in Einheiten der Bildbreite
    const T = (nm / 520) * (16 / d) * 9.5;
    const I = (x: number) => { const q = x / (24 * (nm / 520)); const e = Math.abs(q) < 1e-6 ? 1 : (Math.sin(Math.PI * q) / (Math.PI * q)) ** 2; return e * (which ? 0.5 : Math.cos((Math.PI * x) / T) ** 2); };
    const y0 = 50;
    laser(g, 20, y0, 0, c, 17, 9);
    g.text(14, y0 + 10, 'einzeln', { size: 3.6, c: 'soft' });
    const sx = 52;
    const h = 2.4 + d * 0.22;
    block(g, sx, y0, 2.6, 60, 'dark', { r: 0.4, side: true });
    for (const q of [-1, 1]) g.fillBox(sx - 1.6, y0 + q * h - 1, sx + 1.6, y0 + q * h + 1, 'paper');
    if (!which) for (let i = 0; i < 7; i++) for (const q of [-1, 1]) {
      const r = mod(g.clock * 9 + i * 6.4, 45);
      g.ellipse(sx, y0 + q * h, r, r, { c, w: 0.45, a: clamp(0.55 - r / 85, 0, 1), from: -62, to: 62 });
    } else for (const q of [-1, 1]) {
      g.ellipse(sx + 7, y0 + q * (h + 7), 3.6, 2.2, { fill: '#FFFFFF', c: 'soft', w: 0.4 });
      g.circle(sx + 7, y0 + q * (h + 7), 1.4, { fill: 'lorentz' });
    }
    const u = mod(g.clock * 1.1, 1);
    if (u < 0.6) g.glow(lerp(20, sx, u / 0.6), y0, 3.6, c, 1);
    g.tap(sx, y0, 9, { whichWay: !which });
    // Schirm von vorn mit den einzelnen Treffern
    const [x0, w] = [124, 56];
    g.rect(x0, y0 + 6, w, 74, { r: 1, fill: '#0A0C0E', c: 'soft', w: 0.5 });
    const n = Math.min(2400, Math.round(totalHits));
    let k = 0;
    for (let i = 0; k < n && i < 12000; i++) {
      const x = (rnd(i, 3) - 0.5) * w;
      if (rnd(i, 7) > I(x)) continue;
      k++;
      g.circle(x0 + x, y0 + 6 + (rnd(i, 11) - 0.5) * 70, 0.62, { fill: g.dark ? c : mix(c, '#FFFFFF', 0.35), a: 0.95 });
    }
    g.path(curve((t) => [x0 + (t - 0.5) * w, 4 + 11 * I((t - 0.5) * w)], 200), { c: 'electric', w: 0.8 });
    g.text(x0, 97, `${g.n(totalHits, 0)} Lichtteilchen angekommen`, { size: 4, bold: true });
    g.text(sx, 13, which ? 'Weg wird beobachtet' : 'Weg unbekannt', { size: 4.2, bold: true, c: which ? 'lorentz' : 'motion' });
    g.text(sx, 7.4, 'antippen zum Umschalten', { size: 3.2, c: 'soft' });
    return {
      look: which ? 'Sobald man nachschaut, durch welchen Spalt es fliegt, verschwinden die Streifen.' : 'Jedes Lichtteilchen landet an einem zufälligen Punkt. Warte ab: Aus vielen Punkten entstehen Streifen.',
      calc: `\\Delta x = \\frac{\\lambda \\cdot a}{d} \\qquad \\frac{\\lambda}{d} = \\frac{${tx(nm, 0)}\\,nm}{${tx(d, 0)}\\,\\mu m} = ${tx(nm / d / 1000, 3)}`,
    };
  },

  'q-machzehnder': (g, p, s) => {
    const { pD1 = 1, pD2 = 0 } = s.metrics;
    if (p.setupMode === 'heisenberg') {
      const w = num(p, 'slitWidthUm', 5);
      const y0 = 52;
      const gap = w * 1.05;
      const spread = clamp(74 / w, 3, 42);
      beam(g, [[4, y0], [52, y0]], 'electric', Math.min(gap, 9));
      block(g, 54, y0 + gap / 2 + 20, 3, 40, 'dark', { r: 0.4, side: true });
      block(g, 54, y0 - gap / 2 - 20, 3, 40, 'dark', { r: 0.4, side: true });
      g.path([[55, y0 - gap / 2], [128, y0 - spread], [128, y0 + spread], [55, y0 + gap / 2]], { fill: 'electric', a: 0.28, close: true });
      block(g, 130, y0, 3, 88, 'white', { r: 0.3, side: true });
      g.path(curve((t) => { const q = lerp(-1.8, 1.8, t); const e = Math.abs(q) < 1e-6 ? 1 : (Math.sin(Math.PI * q) / (Math.PI * q)) ** 2; return [133 + 20 * e, clamp(y0 + q * spread, 6, 98)]; }, 160), { c: 'electric', w: 1 });
      g.handle(54, y0 + gap / 2, 2.8, 'y', (_x, y) => ({ slitWidthUm: ((y - y0) * 2) / 1.05 }));
      g.text(34, 88, `Ort: auf ${g.n(w)} µm genau`, { size: 4.2, bold: true, c: 'magnetic' });
      g.text(96, 5.4, 'Richtung: wie weit es auffächert', { size: 3.8, bold: true, c: 'electric' });
      return { look: 'Zieh den Spalt enger. Je genauer der Ort feststeht, desto ungenauer wird die Richtung. Das ist kein Messfehler.', calc: `\\Delta x \\cdot \\Delta p \\geq \\frac{h}{4\\pi} \\;\\Rightarrow\\; \\Delta p \\geq \\frac{h}{4\\pi \\cdot ${tx(w)}\\,\\mu m} = ${tx(5.273e-35 / (w * 1e-6) / 1e-29, 2)} \\cdot 10^{-29}\\,Ns` };
    }
    const [x1, x2, y1, y2] = [40, 106, 28, 76];
    const bs2 = p.bs2Inserted !== false;
    const det = Boolean(p.pathDetector);
    const er = Boolean(p.quantumEraser);
    const c: Hex = '#FF4D5E';
    laser(g, 22, y1, 0, c, 17, 8);
    const seg = (a: Pt, b: Pt, v: number) => beam(g, [a, b], c, 0.6 + v * 0.7, 0.25 + 0.75 * v);
    seg([22, y1], [x1, y1], 1);
    seg([x1, y1], [x1, y2], 0.6);
    seg([x1, y2], [x2, y2], 0.6);
    seg([x1, y1], [x2, y1], 0.6);
    seg([x2, y1], [x2, y2], 0.6);
    seg([x2, y2], [136, y2], pD1);
    seg([x2, y2], [x2, 92], pD2);
    // Beide Wege gleichzeitig
    const u = mod(g.clock * 0.5, 1) * 3;
    const at = (path: Pt[], q: number): Pt => { const i = Math.min(path.length - 2, Math.floor(q)); return [lerp(path[i][0], path[i + 1][0], q - i), lerp(path[i][1], path[i + 1][1], q - i)]; };
    if (u < 1) g.glow(lerp(22, x1, u), y1, 4.4, '#FFFFFF', 1);
    else { const q = Math.min(1.999, u - 1); for (const path of [[[x1, y1], [x1, y2], [x2, y2]], [[x1, y1], [x2, y1], [x2, y2]]] as Pt[][]) { const [x, y] = at(path, q); g.glow(x, y, 3.6, '#FFFFFF', 0.75); } }
    const split = (x: number, y: number, on: boolean) => g.at(x, y, 45, () => { if (on) glass(g, 0, 0, 14, 1.8, { r: 0.4 }); else g.rect(0, 0, 14, 1.8, { r: 0.4, c: 'faint', w: 0.4 }); });
    split(x1, y1, true);
    split(x2, y2, bs2);
    g.tap(x2, y2, 7, { bs2Inserted: !bs2 });
    mirror(g, x1 - 5, y2 - 5, x1 + 5, y2 + 5);
    mirror(g, x2 + 5, y1 + 5, x2 - 5, y1 - 5);
    const ph = num(p, 'phaseShiftDeg', 0);
    glass(g, 72, y2, 10, 9, { r: 1, tint: '#7FC8E8' });
    g.text(72, y2 + 8.6, `verzögert um ${g.n(ph, 0)}°`, { size: 3.6, bold: true, c: 'magnetic' });
    if (det) { g.ellipse(72, y1 + 7, 4.4, 2.7, { fill: '#FFFFFF', c: 'soft', w: 0.4 }); g.circle(72, y1 + 7, 1.7, { fill: er ? 'motion' : 'lorentz' }); g.text(72, y1 - 7, er ? 'Weg gelöscht' : 'Weg wird gemessen', { size: 3.6, bold: true, c: er ? 'motion' : 'lorentz' }); }
    else g.text(72, y1 - 7, 'Weg unbekannt', { size: 3.6, c: 'soft' });
    for (const [x, y, v, t] of [[142, y2, pD1, 'A'], [x2, 95, pD2, 'B']] as const) {
      g.glow(x, y, 11, c, v * 0.9);
      block(g, x, y, 12, 8, 'dark', { r: 1.4 });
      g.text(x, y, t, { size: 4.4, bold: true, c: '#FFFFFF', halo: false });
    }
    g.text(142, 65, `${g.n(pD1 * 100, 0)} %`, { size: 6, bold: true });
    g.text(126, 95, `${g.n(pD2 * 100, 0)} %`, { size: 6, bold: true });
    g.text(136, 40, 'Zweiter Teiler:', { size: 3.4, c: 'soft' });
    g.text(136, 35, 'zum Umschalten antippen', { size: 3, c: 'soft' });
    return {
      look: det && !er ? 'Sobald der Weg gemessen wird, landet das Lichtteilchen zufällig bei A oder B.' : !bs2 ? 'Ohne den zweiten Teiler verrät jeder Detektor den Weg. Es bleibt purer Zufall: 50 zu 50.' : 'Jedes einzelne Lichtteilchen nimmt beide Wege zugleich. Verzögere einen Weg und es wechselt den Ausgang.',
      calc: bs2 && (!det || er) ? `P_A = \\cos^2\\frac{\\varphi}{2} = \\cos^2 ${tx(ph / 2, 0)}^\\circ = ${tx(pD1 * 100, 0)}\\,\\%` : 'P_A = P_B = 50\\,\\%',
    };
  },

  'q-tunnel': (g, p, s) => {
    const { T = 0 } = s.metrics;
    const [E, V, w] = [num(p, 'energyEv', 3.5), num(p, 'barrierEv', 5), num(p, 'widthNm', 0.22)];
    const [y0, k, xb, sx] = [18, 7.2, 66, 62];
    const W = w * sx;
    const K = 5.1232;
    const kk = K * Math.sqrt(E);
    // Wellenfunktion exakt: von rechts nach links aufgebaut
    const kap: C = V > E ? [K * Math.sqrt(V - E), 0] : [0, K * Math.sqrt(Math.max(E - V, 1e-6))];
    const one: C = [1, 0];
    const r = div([0, kk], kap);
    const A = mul([0.5, 0], add(one, r));
    const B = mul([0.5, 0], add(one, mul([-1, 0], r)));
    const ins = (x: number): C => add(mul(A, exp(mul(kap, [x - w, 0]))), mul(B, exp(mul(kap, [w - x, 0]))));
    const der = add(mul(mul(A, kap), exp(mul(kap, [-w, 0]))), mul(mul(mul([-1, 0], B), kap), exp(mul(kap, [w, 0]))));
    const p0 = ins(0);
    const q0 = div(der, [0, kk]);
    const In = mul([0.5, 0], add(p0, q0));
    const Re = mul([0.5, 0], add(p0, mul([-1, 0], q0)));
    const psi = (x: number): C => { const z = x < 0 ? add(mul(In, exp([0, kk * x])), mul(Re, exp([0, -kk * x]))) : x <= w ? ins(x) : exp([0, kk * (x - w)]); return div(z, In); };
    const tt = phase('tun', g.clock, 3.2);
    // Berg
    const Vy = y0 + V * k;
    g.line(g.L, y0, g.R, y0, 'soft', 0.5);
    g.path([[xb, y0], [xb, Vy], [xb + W, Vy], [xb + W, y0]], { fill: g.grad(0, Vy, 0, y0, g.dark ? ['#8A5A2B', '#4A2F16'] : ['#D9A76A', '#EBD3B0']), a: 0.85, c: '#7A4A1E', w: 0.6, close: true });
    const Ey = y0 + E * k;
    g.line(g.L, Ey, g.R, Ey, 'electric', 0.5, { dash: true });
    const pts = curve((t) => { const X = lerp(g.L, g.R, t); const z = mul(psi((X - xb) / sx), exp([0, -tt])); return [X, Ey + 7.5 * z[0]]; }, 420);
    g.path(pts, { c: 'magnetic', w: 1.3 });
    g.handle(12, Ey, 2.8, 'y', (_x, y) => ({ energyEv: (y - y0) / k }));
    g.handle(xb + W / 2, Vy, 2.8, 'y', (_x, y) => ({ barrierEv: (y - y0) / k }));
    g.handle(xb + W, y0 + (V * k) / 2, 2.6, 'x', (x) => ({ widthNm: (x - xb) / sx }));
    g.text(20, Ey + 11.6, `Energie ${g.n(E)} eV`, { size: 4, bold: true, c: 'electric' });
    g.text(xb + W / 2, Vy + 5, `Wall ${g.n(V)} eV`, { size: 4, bold: true });
    g.text(xb + W / 2, y0 - 5.4, `${g.n(w, 2)} nm breit`, { size: 3.8, c: 'soft' });
    g.text(130, 92, `${g.n(T * 100, T < 0.01 ? 3 : 1)} %`, { size: 8, bold: true, c: 'magnetic' });
    g.text(130, 84.4, 'kommen durch', { size: 4, c: 'soft' });
    return {
      look: E < V ? 'Eine Kugel würde hier abprallen. Ein Elektron ist auch eine Welle, und die reicht ein Stück durch den Wall hindurch.' : 'Das Elektron hat genug Energie. Trotzdem wird ein Teil der Welle zurückgeworfen.',
      calc: E < V ? `T \\sim e^{-2\\kappa d}, \\quad 2\\kappa d = 2 \\cdot ${tx(kap[0], 1)}\\,nm^{-1} \\cdot ${tx(w, 2)}\\,nm = ${tx(2 * kap[0] * w, 1)}` : undefined,
    };
  },

  'q-stm': (g, p, s) => {
    const v = (s.view2D as { stmScan?: { scanX: number; profile: Pt[]; constCurrent: boolean } })?.stmScan;
    const { currentNa = 0, gapNm = 0.4 } = s.metrics;
    const prof = v?.profile ?? [];
    const x1 = prof.length ? prof[prof.length - 1][0] : 1;
    const x0 = prof.length ? prof[0][0] : 0;
    const f = clamp(((v?.scanX ?? 0) - x0) / (x1 - x0 || 1), 0, 1);
    const cc = Boolean(p.constCurrent);
    const X = (q: number) => 14 + q * 132;
    const n = 7;
    const pitch = 132 / (n - 0.5);
    const ry = pitch * 0.5;
    const surf = 20;
    for (let j = 1; j >= 0; j--) for (let i = 0; i < n + 1; i++) ball(g, 14 + (i + (j ? 0.5 : 0)) * pitch - pitch * 0.25, surf - j * ry * 1.5, ry, j ? 'iron' : 'gold');
    const topo = (q: number) => { const m = mod((X(q) - 14 + pitch * 0.25) / pitch + 0.5, 1) - 0.5; return surf + Math.sqrt(Math.max(0, ry * ry - (m * pitch) ** 2)); };
    const gap = 3 + gapNm * 13;
    const tx0 = X(f);
    const ty = cc ? topo(f) + gap : surf + ry + num(p, 'tipHeightNm', 0.48) * 13;
    const d = ty - topo(f);
    const glow = clamp(Math.log10(1 + currentNa) / 2, 0.08, 1);
    g.fillBox(tx0 - 1.6, topo(f), tx0 + 1.6, ty, '#7FC8FF', glow);
    g.glow(tx0, topo(f) + d / 2, 5, '#7FC8FF', glow);
    for (let i = 0; i < 4; i++) charge(g, tx0, lerp(topo(f), ty, mod(g.clock * 1.4 + i / 4, 1)), 0.9, '-');
    // Spitze aus Atomen
    ball(g, tx0, ty + 3.4, 3.4, 'steel');
    for (const q of [-1, 1]) ball(g, tx0 + q * 3.6, ty + 8.6, 3.4, 'steel');
    for (const q of [-1, 0, 1]) ball(g, tx0 + q * 6.4, ty + 14, 3.6, 'steel');
    g.path([[tx0 - 10, ty + 16], [tx0 + 10, ty + 16], [tx0 + 14, ty + 27], [tx0 - 14, ty + 27]], { fill: g.grad(tx0 - 14, 0, tx0 + 14, 0, ['#E6E9EC', '#7A838C']), close: true });
    // Aufgezeichnete Linie
    if (prof.length > 2) {
      const ys = prof.map((q) => q[1]);
      const [lo, hi] = [Math.min(...ys), Math.max(...ys)];
      const Y = (q: number) => 80 + (12 * (q - lo)) / (hi - lo || 1);
      const line = prof.map(([x, y]) => [X((x - x0) / (x1 - x0 || 1)), Y(y)] as Pt);
      g.path(line, { c: 'faint', w: 0.4, dash: true });
      g.path(line.filter(([x]) => x <= tx0 + 0.6), { c: 'electric', w: 1.2 });
      g.circle(tx0, Y(prof[Math.round(f * (prof.length - 1))][1]), 1.6, { fill: 'electric', c: 'paper', w: 0.4 });
    }
    g.text(14, 97, cc ? 'gemessen: Höhe der Spitze' : 'gemessen: Strom', { size: 4, bold: true, c: 'electric', align: 'left' });
    g.text(146, 97, `${g.n(currentNa, 1)} nA`, { size: 5, bold: true, c: 'magnetic', align: 'right' });
    g.text(tx0 > 80 ? tx0 - 9 : tx0 + 9, topo(f) + d / 2 + 1, `${g.n(gapNm, 2)} nm`, { size: 4, bold: true, align: tx0 > 80 ? 'right' : 'left' });
    return {
      look: 'Die Spitze berührt nichts. Elektronen tunneln durch die Lücke, und schon ein Zehntel Nanometer mehr Abstand macht den Strom viel kleiner.',
      calc: `I \\sim U \\cdot e^{-2\\kappa d}, \\quad d = ${tx(gapNm, 2)}\\,nm \\;\\Rightarrow\\; I = ${tx(currentNa, 1)}\\,nA`,
    };
  },

  'q-stern-gerlach': (g, p, s) => {
    const { spreadMm = 10 } = s.metrics;
    const qu = p.spinModel !== 'classical';
    const y0 = 52;
    const sp = clamp(spreadMm * 0.95, 4, 30);
    block(g, 13, y0, 16, 22, 'dark', { r: 1.4 });
    g.glow(16, y0, 10, '#FF8A2B', 0.8);
    g.text(15, y0 - 16, 'Ofen mit Silber', { size: 3.6, c: 'soft', align: 'center' });
    block(g, 32, y0 + 11, 2, 20, 'steel', { r: 0.3, side: true });
    block(g, 32, y0 - 11, 2, 20, 'steel', { r: 0.3, side: true });
    // Magnet: Schneide oben, Rinne unten
    g.path([[44, 90], [92, 90], [92, 74], [84, 66], [52, 66], [44, 74]], { fill: '#D43D49', c: '#7A1F28', w: 0.5, close: true });
    g.text(68, 80, 'N', { size: 8, bold: true, c: '#ffffff', halo: false });
    pole(g, 68, 27, 48, 22, 'S');
    for (let i = 0; i < 7; i++) { const x = 54 + i * 4.7; g.line(x, 65, x + (x - 68) * 0.35, 39, 'magnetic', 0.5, { a: 0.75 }); }
    const path = (q: number): Pt[] => [[22, y0], [48, y0], ...curve((t) => [lerp(48, 92, t), y0 + q * sp * 0.22 * t * t] as Pt, 14), [132, y0 + (q * sp) / 2 + q * sp * 0.1]];
    const tgt = qu ? [-1, 1] : Array.from({ length: 9 }, (_, i) => -1 + i / 4);
    tgt.forEach((q, i) => { g.path(path(q), { c: qu ? (q > 0 ? 'lorentz' : 'magnetic') : 'neutral', w: qu ? 1 : 0.6, a: qu ? 0.9 : 0.5 }); const pts = path(q); const u = mod(g.clock * 0.5 + i * 0.37, 1) * 110; const x = 22 + u; let y = y0; for (let j = 1; j < pts.length; j++) if (x <= pts[j][0]) { y = lerp(pts[j - 1][1], pts[j][1], (x - pts[j - 1][0]) / (pts[j][0] - pts[j - 1][0] || 1)); break; } ball(g, x, y, 1.6, 'steel'); });
    // Schirm
    block(g, 134, y0, 3, 80, 'white', { r: 0.3, side: true });
    for (let i = 0; i < 260; i++) {
      const q = qu ? (rnd(i, 3) > 0.5 ? 1 : -1) : rnd(i, 3) * 2 - 1;
      const y = y0 + q * sp * 0.6 + (rnd(i, 5) + rnd(i, 9) - 1) * 2.2;
      g.circle(146 + (rnd(i, 7) - 0.5) * 14, y, 0.5, { fill: qu ? (q > 0 ? 'lorentz' : 'magnetic') : 'neutral', a: 0.8 });
    }
    g.rect(146, y0, 18, 78, { r: 1, c: 'soft', w: 0.4 });
    if (qu) { g.text(120, y0 + sp * 0.6 + 8, 'Spin auf', { size: 4, bold: true, c: 'lorentz', align: 'right' }); g.text(120, y0 - sp * 0.6 - 8, 'Spin ab', { size: 4, bold: true, c: 'magnetic', align: 'right' }); }
    g.text(112, 96, qu ? `zwei Flecken, ${g.n(spreadMm)} mm auseinander` : 'ein breiter Streifen', { size: 4.2, bold: true });
    g.text(68, 9, `Feld ändert sich um ${g.n(num(p, 'bGrad', 350), 0)} T pro Meter`, { size: 3.8, c: 'soft' });
    return {
      look: qu ? 'Es gibt nur zwei Flecken und nichts dazwischen. Der Spin kennt nur zwei Richtungen: auf oder ab.' : 'So hätte man es ohne Quantenphysik erwartet: Alle Richtungen kommen vor, ein durchgehender Streifen.',
      calc: qu ? 'S_z = \\pm\\tfrac{1}{2}\\hbar, \\quad F_z = \\pm\\mu_B \\cdot \\frac{dB}{dz}' : undefined,
    };
  },

  'q-bb84': (g, p, s) => {
    const v = (s.view2D as { bb84?: { bits: { aBit: number; aBasis: string; eBasis?: string; bBasis: string; bBit: number; matchBasis: boolean; error: boolean }[] } })?.bb84;
    const { qberPct = 0, sifted = 0, compromised = 0 } = s.metrics;
    const eve = Boolean(p.eveActive);
    const bits = v?.bits ?? [];
    person(g, 14, 62, 24, 'magnetic');
    person(g, 146, 62, 24, 'motion');
    g.text(14, 58, 'Alice', { size: 4, bold: true, c: 'magnetic' });
    g.text(146, 58, 'Bob', { size: 4, bold: true, c: 'motion' });
    const arrow = (x: number, y: number, basis: string, bit: number, c: Ink, r = 3) => { const a = (basis === '+' ? (bit ? 90 : 0) : bit ? 135 : 45) * DEG; g.line(x - r * Math.cos(a), y - r * Math.sin(a), x + r * Math.cos(a), y + r * Math.sin(a), c, 1); };
    g.line(24, 74, 136, 74, 'faint', 0.5, { dash: true });
    for (let i = 0; i < 5; i++) {
      const u = mod(g.clock * 0.22 + i / 5, 1);
      const x = lerp(26, 134, u);
      const b = bits[(i + Math.floor(g.clock * 0.22 + i / 5) * 3) % Math.max(1, bits.length)];
      if (!b) continue;
      const hit = eve && x > 80;
      g.glow(x, 74, 6, '#FFD15C', 0.7);
      arrow(x, 74, hit && b.eBasis && b.eBasis !== '-' ? b.eBasis : b.aBasis, b.aBit, hit ? 'lorentz' : 'electric');
    }
    if (eve) { person(g, 80, 80, 18, 'lorentz'); g.text(92, 90, 'Eva hört mit', { size: 4, bold: true, c: 'lorentz', align: 'left' }); }
    else g.text(80, 95, 'Eva ist nicht da (antippen)', { size: 3.6, c: 'soft' });
    g.tap(80, 82, 9, { eveActive: !eve });
    const nb = Math.min(12, bits.length);
    const cw = 9.6;
    const X = (i: number) => 36 + i * cw;
    [['Alice sendet', 44], ['Bob misst mit', 34], ['Schlüssel', 23]].forEach(([t, y]) => {
      g.text(29, y as number, t as string, { size: 3.4, c: 'soft', align: 'right' });
    });
    for (let i = 0; i < nb; i++) {
      const b = bits[i];
      const x = X(i);
      if (b.matchBasis) g.rect(x, 34, cw - 1, 31, { r: 1.4, fill: b.error ? 'lorentz' : 'motion', a: 0.16 });
      arrow(x, 44, b.aBasis, b.aBit, 'magnetic', 2.8);
      g.text(x, 34, b.bBasis === '+' ? '+' : '×', { size: 5.4, bold: true, c: b.matchBasis ? 'ink' : 'faint' });
      if (b.matchBasis) g.text(x, 23, `${b.bBit}`, { size: 5, bold: true, c: b.error ? 'lorentz' : 'motion' });
      else g.text(x, 23, '–', { size: 4, c: 'faint' });
    }
    g.text(80, 11, compromised > 0.5 || (eve && qberPct > 0) ? `${g.n(qberPct, 0)} % Fehler: Jemand hört mit!` : `${g.n(sifted, 0)} geheime Zeichen, keine Fehler`, { size: 5.2, bold: true, c: compromised > 0.5 || (eve && qberPct > 0) ? 'lorentz' : 'motion' });
    return {
      look: eve ? 'Eva muss messen, um zu lauschen. Dabei verändert sie die Lichtteilchen, und genau das fällt auf.' : 'Nur wenn Bob zufällig die gleiche Richtung wählt, zählt das Zeichen. So entsteht ein Schlüssel, den niemand kennt.',
      calc: eve ? `\\text{Fehler} = \\tfrac{1}{2} \\cdot \\tfrac{1}{2} \\cdot ${tx(num(p, 'eveRatePct', 100), 0)}\\,\\% = ${tx(num(p, 'eveRatePct', 100) / 4, 0)}\\,\\%` : undefined,
    };
  },
};
