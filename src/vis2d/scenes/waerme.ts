import { ball, beam, block, dot, earth, flame, flow, graph, hills, meter, person, plot, rod, stars, sun, tag, tree, wire } from '../parts';
import { clamp, curve, de, lerp, mix, mod, num, type Pen, phase, type Pt, RAD, rnd, TAU } from '../pen';
import { type Scenes, tx, txn } from './index';

type Hex = `#${string}`;
/** Farbe für Temperatur: blau kalt, rot heiß. */
export function heat(q: number): Hex {
  const stops: Hex[] = ['#2D6CB5', '#5FA8DC', '#E8D9B8', '#F09A4A', '#D8392F'];
  const x = clamp(q, 0, 1) * 4;
  const i = Math.min(3, Math.floor(x));
  return mix(stops[i], stops[i + 1], x - i);
}
/** Glühfarbe eines heißen Körpers. */
function glowColor(K: number): Hex {
  const s: ReadonlyArray<readonly [number, Hex]> = [[1000, '#8E1B0B'], [1800, '#F0591F'], [2800, '#FFA64D'], [4000, '#FFD2A1'], [5800, '#FFF4E3'], [7500, '#DCE7FF'], [11000, '#A9C4FF']];
  for (let i = 1; i < s.length; i++) if (K <= s[i][0]) return mix(s[i - 1][1], s[i][1], (K - s[i - 1][0]) / (s[i][0] - s[i - 1][0]));
  return s[s.length - 1][1];
}
function thermometer(g: Pen, x: number, y: number, h: number, q: number, t: string, c: Hex): void {
  g.rect(x, y + h / 2 + 2, 4, h + 3, { r: 2, fill: g.dark ? '#23282D' : '#FFFFFF', c: '#8D959E', w: 0.35 });
  g.circle(x, y, 3.6, { fill: g.dark ? '#23282D' : '#FFFFFF', c: '#8D959E', w: 0.35 });
  g.circle(x, y, 2.7, { fill: c });
  g.rect(x, y + (h * clamp(q, 0.02, 1)) / 2, 1.8, h * clamp(q, 0.02, 1), { fill: c });
  for (let i = 1; i < 6; i++) g.line(x + 2, y + (h * i) / 6, x + 0.9, y + (h * i) / 6, '#8D959E', 0.25);
  g.text(x, y + h + 7.4, t, { size: 4.2, bold: true });
}
/** Zylinder mit beweglichem Kolben, Gas von y0 bis y0 + h. */
function cylinder(g: Pen, x: number, y0: number, w: number, full: number, h: number, tint: Hex): void {
  g.fillBox(x - w / 2, y0, x + w / 2, y0 + h, tint, 0.2);
  rod(g, x, y0 + h + 4, x, Math.max(y0 + full + 10, y0 + h + 14), 3, 'steel');
  block(g, x, y0 + h + 2.4, w - 0.6, 4.8, 'alu', { r: 0.4 });
  for (const q of [1.1, 3.4]) g.line(x - w / 2 + 0.6, y0 + h + q, x + w / 2 - 0.6, y0 + h + q, '#59616A', 0.35);
  const c = g.dark ? '#A9B6C2' : '#6E7F8E';
  g.path([[x - w / 2, y0 + full + 4], [x - w / 2, y0], [x + w / 2, y0], [x + w / 2, y0 + full + 4]], { c, w: 1.4 });
}
/** Eigene Gasteilchen: laufen im Kasten geradeaus und werden an den Wänden zurückgeworfen. */
function gas(g: Pen, key: string, x1: number, y1: number, x2: number, y2: number, n: number, speed: number, c: Hex, r = 1): void {
  const d = phase(key, g.clock, speed);
  const w = x2 - x1 - 2 * r;
  const h = y2 - y1 - 2 * r;
  const fold = (v: number, L: number) => { const q = mod(v, 2 * L); return q < L ? q : 2 * L - q; };
  for (let i = 0; i < n; i++) {
    const a = rnd(i, 3) * TAU;
    const v = 0.5 + rnd(i, 7);
    ball(g, x1 + r + fold(rnd(i, 11) * w + Math.cos(a) * v * d, w), y1 + r + fold(rnd(i, 13) * h + Math.sin(a) * v * d, h), r, c);
  }
}

export const SCENES: Scenes = {
  'th-car-brake': (g, p, s) => {
    const { discTempC = 45, eHeatKj = 0, eRegenKj = 0, fadingFrac = 0, vNowKmh = 0, sM = 0 } = s.metrics;
    const d = (s.view2D as { carBrake?: { fBrakeKn: number; aMs2: number } })?.carBrake;
    const [cx, cy] = [52, 50];
    // Großes Rad mit Bremsscheibe
    g.shadow(cx, 10, 36, 2.4, 0.5);
    if (!g.print) g.fillBox(g.L, g.B, g.R, 10, g.dark ? '#2A2D31' : '#B4B8BD');
    const turn = -phase('brake', s.time, vNowKmh * 0.12);
    g.circle(cx, cy, 40, { fill: g.radial(cx, cy, 40, ['#3A3D42', '#2A2C30', '#141517']), c: '#0B0C0D', w: 0.4 });
    for (let i = 0; i < 40; i++) {
      const a = turn + (i * TAU) / 40;
      g.line(cx + Math.cos(a) * 38.6, cy + Math.sin(a) * 38.6, cx + Math.cos(a) * 40, cy + Math.sin(a) * 40, '#5A5E65', 0.7);
    }
    g.circle(cx, cy, 30, { fill: g.dark ? '#17191C' : '#3A3F45' });
    const hot = clamp((discTempC - 120) / 550, 0, 1);
    const disc = mix('#A9B0B8', glowColor(900 + hot * 900), hot);
    if (hot > 0.05) g.glow(cx, cy, 38, glowColor(900 + hot * 900), hot * 0.8);
    g.circle(cx, cy, 25, { fill: g.radial(cx, cy, 25, [mix(disc, '#ffffff', 0.3), disc, mix(disc, '#000000', 0.25)]), c: '#3E454D', w: 0.4 });
    for (let i = 0; i < 24; i++) {
      const a = turn + (i * TAU) / 24;
      g.circle(cx + Math.cos(a) * (i % 2 ? 21 : 17), cy + Math.sin(a) * (i % 2 ? 21 : 17), 0.9, { fill: '#2B2E33' });
    }
    for (let i = 0; i < 5; i++) {
      const a = turn + (i * TAU) / 5;
      g.path([[cx + Math.cos(a - 0.22) * 7, cy + Math.sin(a - 0.22) * 7], [cx + Math.cos(a - 0.07) * 29.6, cy + Math.sin(a - 0.07) * 29.6], [cx + Math.cos(a + 0.07) * 29.6, cy + Math.sin(a + 0.07) * 29.6], [cx + Math.cos(a + 0.22) * 7, cy + Math.sin(a + 0.22) * 7]], { fill: g.radial(cx, cy, 30, ['#E9ECEF', '#A9B0B8', '#D5DADF']), c: '#59616A', w: 0.25, close: true, a: 0.96 });
    }
    g.circle(cx, cy, 7.6, { fill: g.radial(cx, cy, 7.6, ['#F1F3F5', '#8D959E']), c: '#59616A', w: 0.3 });
    // Sattel
    g.path(curve((t) => [cx + 27.6 * Math.cos((20 + t * 50) * RAD), cy + 27.6 * Math.sin((20 + t * 50) * RAD)], 20), { c: '#8F2A33', w: 8.6 });
    g.path(curve((t) => [cx + 27.6 * Math.cos((22 + t * 46) * RAD), cy + 27.6 * Math.sin((22 + t * 46) * RAD)], 20), { c: '#D44B52', w: 7 });
    const F = d?.fBrakeKn ?? 0;
    if (F > 0.05) g.arrow(cx - 12, 14, -clamp(F * 2.2, 4, 34), 0, 'lorentz', '$F_{Brems}$', { w: 1.4 });
    // Wohin geht die Energie?
    const e = eHeatKj + eRegenKj;
    g.text(126, 92, `${g.n(vNowKmh, 0)} km/h`, { size: 9, bold: true });
    thermometer(g, 112, 34, 36, (discTempC - 20) / 700, `${g.n(discTempC, 0)} °C`, heat((discTempC - 20) / 600));
    g.text(112, 25.6, 'Scheibe', { size: 3.3, c: 'soft' });
    if (p.regenMode) {
      block(g, 140, 53, 17, 34, 'dark', { r: 1.6 });
      block(g, 140, 71.4, 7, 2.6, 'steel', { r: 0.5 });
      const q = clamp(eRegenKj / 900, 0, 1);
      if (q > 0.01) g.rect(140, 38 + 15.4 * q, 13, 30.8 * q, { r: 0.8, fill: 'motion' });
      g.text(140, 25.6, `${g.n(eRegenKj, 0)} kJ in den Akku`, { size: 3.3, c: 'motion', bold: true });
    }
    if (e > 1) g.text(126, 17, `Aus Bewegung wurden ${g.n(eHeatKj, 0)} kJ Wärme`, { size: 3.5, bold: true, c: 'lorentz' });
    else g.text(126, 17, F > 0 ? '' : 'Tritt auf die Bremse', { size: 3.5, c: 'soft' });
    if (fadingFrac > 0.05) tag(g, cx, 95, 'Zu heiß: Die Bremse lässt nach!', 'lorentz');
    return {
      look: p.regenMode ? 'Der Motor bremst als Generator mit. Ein Teil der Bewegungsenergie landet im Akku statt in der Scheibe.' : 'Bremsen macht aus Bewegungsenergie Wärme. Deshalb glühen die Scheiben bei langen Bremsungen.',
      calc: `s = ${tx(sM, 0)}\\,m, \\quad Q = c \\cdot m \\cdot \\Delta T = ${tx(eHeatKj, 0)}\\,kJ`,
    };
  },

  'found-heat-conduction': (g, p, s) => {
    const d = (s.view2D as { foundHeatCond2d?: { tempsC: number[] } })?.foundHeatCond2d;
    const T = d?.tempsC ?? [150, 20];
    const [hot, cold] = [num(p, 'tHotC', 150), num(p, 'tColdC', 20)];
    const Q = (t: number) => clamp((t - 0) / 240, 0, 1);
    const [x1, x2, y] = [34, 126, 62];
    const at = (q: number) => { const i = q * (T.length - 1); const a = Math.floor(i); return lerp(T[a], T[Math.min(T.length - 1, a + 1)], i - a); };
    // Heizblock und Kühlblock
    block(g, x1 - 13, y, 24, 30, mix('#5B4A44', heat(Q(hot)), 0.75), { r: 1.4 });
    block(g, x2 + 13, y, 24, 30, mix('#4A5560', heat(Q(cold)), 0.7), { r: 1.4 });
    if (hot > 90) g.glow(x1 - 13, y, 26, heat(Q(hot)), 0.35);
    // Stab, Farbe folgt der Temperatur
    const grad = g.grad(x1, 0, x2, 0, Array.from({ length: 13 }, (_, i) => heat(Q(at(i / 12)))));
    g.rect((x1 + x2) / 2, y, x2 - x1, 19, { r: 0.6, fill: grad, c: '#2B2E33', w: 0.35 });
    // Teilchen im Gitter zittern umso stärker, je heißer es ist
    const free = p.material !== 'glass';
    for (let i = 0; i < 24; i++) {
      for (let j = 0; j < 5; j++) {
        const q = (i + 0.5) / 24;
        const amp = 0.12 + Q(at(q)) * 0.95;
        const w = 9 + rnd(i * 7 + j) * 6;
        ball(g, lerp(x1, x2, q) + amp * Math.sin(g.clock * w + i * 2.3 + j), y - 7.4 + j * 3.7 + amp * Math.cos(g.clock * w * 1.1 + i + j * 1.7), 1.05, free ? (p.material === 'copper' ? '#D98B5A' : '#9AA3AC') : '#B9D4E2');
      }
    }
    // Freie Elektronen tragen im Metall den Großteil der Wärme
    if (free) for (let i = 0; i < 18; i++) {
      const q = mod(rnd(i, 4) + g.clock * (0.1 + 0.16 * rnd(i, 6)) * (p.material === 'copper' ? 1.3 : 0.5), 1);
      g.circle(lerp(x1, x2, q), y - 8 + 16 * rnd(i, 9) + Math.sin(g.clock * 6 + i) * 0.8, 0.55, { fill: '#5FA8F5' });
    }
    const flux = s.metrics.fluxWm2 ?? 0;
    const L = clamp(Math.log10(Math.max(1, flux)) * 5.4, 2, 34);
    g.arrow(80 - L / 2, y + 17, L, 0, 'lorentz', '', { w: 0.8 + L * 0.05 });
    g.text(80, y + 22.6, `Wärmestrom ${g.n(flux / 1000, flux < 2000 ? 2 : 0)} kW/m²`, { size: 3.8, bold: true, c: 'lorentz' });
    g.text(x1 - 13, y - 20, `${g.n(hot, 0)} °C`, { size: 4.6, bold: true });
    g.text(x2 + 13, y - 20, `${g.n(cold, 0)} °C`, { size: 4.6, bold: true });
    // Temperaturverlauf genau unter dem Stab
    const P = plot(g, x1, 12, x2 - x1, 22, { x: [0, 1], y: [0, 240], yn: [0, 100, 200], xt: 'entlang des Stabs' });
    g.text(x1 + 3, 37.4, 'Temperatur in °C', { size: 3.1, c: 'soft', align: 'left' });
    g.path([P(0, hot), P(1, cold)], { c: 'faint', w: 0.4, dash: true });
    graph(g, P, at, 0, 1, 'lorentz', { w: 0.9, n: 40 });
    g.text(80, 95, { copper: 'Kupfer leitet sehr gut', iron: 'Eisen leitet mittelmäßig', glass: 'Glas leitet kaum' }[String(p.material)] ?? '', { size: 4.4, bold: true });
    return {
      look: 'Heiße Teilchen zittern stark und stoßen ihre Nachbarn an. So wandert die Wärme, ohne dass Stoff wandert.',
      calc: `q = \\lambda \\cdot \\frac{\\Delta T}{L} = ${tx(s.metrics.lambda ?? 0, 0)} \\cdot \\frac{${tx(hot - cold, 0)}\\,K}{L}`,
    };
  },

  'th-ideal-gas': (g, p, s) => {
    const { pKpa = 0, volL = 0, tempK = 300, vRmsMs = 0 } = s.metrics;
    const vf = num(p, 'volFrac', 0.65);
    const n = num(p, 'molN', 1);
    const [x, y0, w, full] = [52, 20, 52, 62];
    const h = full * vf;
    const q = (tempK - 120) / 780;
    // Brenner oder Eis unter dem Zylinder
    if (tempK > 320) for (let i = 0; i < 5; i++) flame(g, x - 18 + i * 9, 8, 4, 3 + q * 9, 90, g.clock + i);
    else if (tempK < 280) for (let i = 0; i < 6; i++) block(g, x - 20 + i * 8, 13 - (i % 2) * 1.6, 6.4, 5.4, '#BFE3F5', { r: 1, deg: (i * 37) % 20 });
    block(g, x, 5.6, 62, 3, 'dark');
    cylinder(g, x, y0, w, full, h, heat(q));
    gas(g, 'ideal', x - w / 2 + 0.8, y0 + 0.8, x + w / 2 - 0.8, y0 + h, Math.round(16 + n * 22), 7 + vRmsMs * 0.045, heat(q));
    // Druck als Kraft auf den Kolben
    const L = clamp(pKpa * 0.075, 1.5, 24);
    for (const dx of [-16, 0, 16]) g.arrow(x + dx, y0 + h - L - 0.4, 0, L, 'lorentz', '', { w: 0.9 });
    g.handle(x + w / 2 - 7, y0 + h + 2.4, 2.4, 'y', (_x, y) => ({ volFrac: (y - 2.4 - y0) / full }));
    meter(g, 118, 66, 15, pKpa, 0, Math.max(200, Math.ceil(pKpa / 200) * 200), 'kPa', 'Druck');
    g.text(118, 40, `${g.n(pKpa, 0)} kPa`, { size: 5.4, bold: true, c: 'lorentz' });
    g.text(118, 29, `$V$ = ${g.n(volL)} L`, { size: 4.4, c: 'magnetic', bold: true });
    g.text(118, 21, `$T$ = ${g.n(tempK, 0)} K = ${g.n(tempK - 273.15, 0)} °C`, { size: 4.4, bold: true });
    return {
      look: 'Druck entsteht, weil die Teilchen auf den Kolben prasseln. Weniger Platz oder mehr Tempo heißt mehr Druck.',
      calc: `p = \\frac{n\\,R\\,T}{V} = \\frac{${tx(n)} \\cdot 8{,}31 \\cdot ${tx(tempK, 0)}}{${tx(volL)}\\,L} = ${tx(pKpa, 0)}\\,kPa`,
    };
  },

  'th-phase-diagram': (g, p, s) => {
    const d = (s.view2D as { phaseDiagram?: { phase: string; tripleT: number; tripleP: number; critT: number; critP: number } })?.phaseDiagram;
    const co2 = p.substance === 'co2';
    const [t, pr] = [num(p, 'tempC', 25), num(p, 'pressBar', 1)];
    const { tripleT = 0, tripleP = 0.006, critT = 374, critP = 221, phase: ph = 'liquid' } = d ?? {};
    const [Lt, Lp] = [[-90, 400], [Math.log10(0.003), Math.log10(300)]];
    const [px, py, pw, phh] = [20, 16, 84, 74];
    const X = (c: number) => px + ((c - Lt[0]) / (Lt[1] - Lt[0])) * pw;
    const Y = (b: number) => py + ((Math.log10(Math.max(0.003, b)) - Lp[0]) / (Lp[1] - Lp[0])) * phh;
    // Clausius-Clapeyron zwischen Tripelpunkt und kritischem Punkt
    const K = 273.15;
    const line = (Ta: number, Pa: number, Tb: number, Pb: number) => (T: number) => Pa * Math.exp((Math.log(Pb / Pa) * (1 / (Ta + K) - 1 / (T + K))) / (1 / (Ta + K) - 1 / (Tb + K)));
    const boil = line(tripleT, tripleP, critT, critP);
    const sub = co2 ? line(-78.5, 1.013, tripleT, tripleP) : line(-40, 0.000128, tripleT, tripleP);
    const boilPts = curve((q) => [X(lerp(tripleT, critT, q)), Y(boil(lerp(tripleT, critT, q)))] as Pt, 40);
    const subPts = curve((q) => [X(lerp(Lt[0], tripleT, q)), Y(sub(lerp(Lt[0], tripleT, q)))] as Pt, 24);
    const melt = X(tripleT) + (co2 ? 3 : -1.2);
    g.clipRect(px, py, px + pw, py + phh, () => {
      g.fillBox(px, py, px + pw, py + phh, g.dark ? '#3A2C22' : '#FBEBD6');
      g.path([...subPts, [melt, py + phh], [px, py + phh]], { fill: g.dark ? '#33424F' : '#DCE9F3', close: true });
      g.path([[melt, py + phh], ...boilPts, [X(critT), py + phh]], { fill: g.dark ? '#1C4468' : '#A9D2EE', close: true });
      g.fillBox(X(critT), Y(critP), px + pw, py + phh, g.dark ? '#4A3550' : '#EADCEF');
      g.path(subPts, { c: 'ink', w: 0.6 });
      g.path(boilPts, { c: 'ink', w: 0.6 });
      g.line(X(tripleT), Y(tripleP), melt, py + phh, 'ink', 0.6);
    });
    g.rect(px + pw / 2, py + phh / 2, pw, phh, { c: 'soft', w: 0.4 });
    g.text(lerp(px, X(tripleT), 0.5), py + phh * 0.74, 'fest', { size: 4.2, bold: true, halo: false });
    g.text(co2 ? X(5) : X(140), co2 ? py + phh * 0.9 : py + phh * 0.84, 'flüssig', { size: co2 ? 3.4 : 4.6, bold: true, halo: false });
    g.text(X(270), py + phh * 0.3, 'gasförmig', { size: 4.6, bold: true, halo: false });
    for (const [b, tt] of [[0.01, '0,01'], [0.1, '0,1'], [1, '1'], [10, '10'], [100, '100']] as const) {
      g.line(px - 1.2, Y(b), px, Y(b), 'soft', 0.3);
      g.text(px - 2, Y(b), tt, { size: 2.9, c: 'soft', align: 'right' });
    }
    for (const c of [0, 100, 200, 300]) g.text(X(c), py - 3.4, `${c}`, { size: 2.9, c: 'soft' });
    g.text(px, py + phh + 4, 'Druck in bar', { size: 3.1, c: 'soft', align: 'left' });
    g.text(px + pw, py - 7.6, 'Temperatur in °C', { size: 3.1, c: 'soft', align: 'right' });
    dot(g, [X(tripleT), Y(tripleP)], 'electric', 1.1);
    const at: Pt = [X(t), Y(pr)];
    g.line(at[0], py, ...at, 'lorentz', 0.3, { dash: true });
    g.line(px, at[1], ...at, 'lorentz', 0.3, { dash: true });
    dot(g, at, 'lorentz', 1.8);
    g.handle(...at, 2.2, 'xy', (x, y) => ({ tempC: Lt[0] + ((x - px) / pw) * (Lt[1] - Lt[0]), pressBar: 10 ** (Lp[0] + ((y - py) / phh) * (Lp[1] - Lp[0])) }));
    // Wie sehen die Teilchen jetzt aus?
    const [cx, cy] = [132, 52];
    const kind = /solid|fest|ice/i.test(ph) ? 'solid' : /gas|vap|dampf/i.test(ph) ? 'gas' : /super|krit/i.test(ph) ? 'super' : 'liquid';
    g.rect(cx, cy, 40, 40, { r: 2, fill: g.dark ? '#191D21' : '#FFFFFF', c: 'soft', w: 0.4 });
    const c: Hex = co2 ? '#B7BDC4' : '#4E9BD8';
    if (kind === 'solid') for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) ball(g, cx - 15.6 + i * 5.2 + 0.35 * Math.sin(g.clock * 13 + i * 3 + j), cy - 16.4 + j * 5.2 + 0.35 * Math.cos(g.clock * 12 + j * 2), 2.4, c);
    else if (kind === 'liquid') for (let i = 0; i < 46; i++) {
      const col = i % 8;
      ball(g, cx - 16.6 + col * 4.7 + 1.1 * Math.sin(g.clock * 2 + i * 1.9), cy - 16.8 + Math.floor(i / 8) * 4.4 + 0.9 * Math.cos(g.clock * 2.4 + i), 2.4, c);
    } else gas(g, 'phase', cx - 20, cy - 20, cx + 20, cy + 20, kind === 'super' ? 34 : 11, 26, c, 2.2);
    g.text(cx, cy + 26, { solid: 'fest', liquid: 'flüssig', gas: 'gasförmig', super: 'überkritisch' }[kind], { size: 5.2, bold: true });
    g.text(cx, cy - 26, `${g.n(t, 0)} °C bei ${g.n(pr, pr < 1 ? 2 : 1)} bar`, { size: 3.6, c: 'soft' });
    const b = s.metrics.boilAtP ?? 0;
    return {
      look: 'Zieh den roten Punkt. Weniger Druck heißt: Wasser kocht schon früher, auf dem Everest bei etwa 71 °C.',
      calc: b > -200 && Number.isFinite(b) ? `T_{Siede}(${tx(pr, 2)}\\,bar) = ${tx(b, 0)}\\,^\\circ C` : undefined,
    };
  },

  'th-heat-transfer': (g, p, s) => {
    const { uValue = 0, heatFluxWm2 = 0, lossWatt100m2 = 0 } = s.metrics;
    const [ti, to, wall, ins] = [num(p, 'tInC', 21), num(p, 'tOutC', -5), num(p, 'wallCm', 24), num(p, 'insulCm', 12)];
    const y0 = 12;
    const Q = (t: number) => (t + 20) / 46;
    const x1 = 64;
    const x2 = x1 + wall * 0.62;
    const x3 = x2 + ins * 0.62;
    // Innen und außen
    if (!g.print) {
      g.fillBox(g.L, y0, x1, g.T, g.grad(g.L, 0, x1, 0, g.dark ? ['#3A2A20', '#33261F'] : ['#FFF3E2', '#FBE8D2']));
      g.fillBox(x3, y0, g.R, g.T, g.vgrad(g.T, y0, to < 5 ? (g.dark ? ['#0F1A28', '#24364A'] : ['#CFE1F0', '#EAF3FA']) : g.dark ? ['#13263A', '#27445E'] : ['#BFDCF0', '#E6F2FA']));
      g.fillBox(x3, g.B, g.R, y0, to < 2 ? (g.dark ? '#93A9BB' : '#FFFFFF') : g.dark ? '#26352A' : '#A7C191');
      g.fillBox(g.L, g.B, x1, y0, g.dark ? '#4B3A26' : '#C9A875');
    }
    if (!g.print) g.fillBox(x1, g.B, x3, y0, '#7C7A75');
    // Heizkörper, Mensch
    for (let i = 0; i < 6; i++) block(g, 14 + i * 4, 25, 3.4, 20, 'white', { r: 1, side: true });
    for (let i = 0; i < 3; i++) g.smooth(curve((t) => [17 + i * 7 + 1.4 * Math.sin(t * 7 + g.clock * 3 + i), 38 + t * 14], 14), { c: 'lorentz', w: 0.5, a: 0.55 });
    person(g, 50, y0, 40, 'soft');
    if (to < 2) for (let i = 0; i < 26; i++) g.circle(lerp(x3 + 4, g.R, rnd(i, 2)), mod(rnd(i, 5) * 90 - g.clock * (4 + 4 * rnd(i, 8)), 86) + y0, 0.5 + 0.4 * rnd(i, 3), { fill: '#ffffff', a: 0.9 });
    // Wandaufbau
    const wt = String(p.wallType);
    block(g, (x1 + x2) / 2, (y0 + 88) / 2, x2 - x1, 88 - y0, wt === 'concrete' ? '#9A9C9E' : wt === 'wood' ? '#B98A54' : '#B5603F', { r: 0, side: true });
    if (wt === 'brick') for (let y = y0 + 5; y < 88; y += 5) {
      g.line(x1, y, x2, y, '#E5D3C3', 0.35);
      for (let x = x1 + ((y / 5) % 2 ? 4 : 8); x < x2; x += 8) g.line(x, y, x, y - 5, '#E5D3C3', 0.35);
    }
    if (ins > 0.5) {
      block(g, (x2 + x3) / 2, (y0 + 88) / 2, x3 - x2, 88 - y0, '#F0E3A8', { r: 0, side: true });
      for (let y = y0 + 3; y < 87; y += 4) g.smooth(curve((t) => [lerp(x2 + 0.6, x3 - 0.6, t), y + Math.sin(t * 9 + y) * 1.1], 10), { c: '#C9B25A', w: 0.3 });
    }
    // Wärmepfeile
    const L = clamp(Math.sqrt(Math.max(0, heatFluxWm2)) * 3.6, 0, 40);
    if (ti > to) for (const y of [30, 50, 70]) g.arrow(x3 + 1.5, y, L, 0, 'lorentz', '', { w: 0.7 + L * 0.045, a: 0.9 });
    // Temperaturverlauf durch die Wand
    const ty = (t: number) => 34 + Q(t) * 46;
    const tb = s.readouts.length ? ((s.view2D as { heatTransfer?: { tInterfaceC: number } })?.heatTransfer?.tInterfaceC ?? ti) : ti;
    const rsi = heatFluxWm2 * 0.13;
    const rse = heatFluxWm2 * 0.04;
    const prof: Pt[] = [[x1 - 14, ty(ti)], [x1, ty(ti - rsi)], [x2, ty(ins > 0.5 ? tb : to + rse)], ...(ins > 0.5 ? [[x3, ty(to + rse)] as Pt] : []), [x3 + 12, ty(to)]];
    g.path(prof, { c: 'paper', w: 2.2 });
    g.path(prof, { c: 'electric', w: 1 });
    for (const q of prof) g.circle(q[0], q[1], 0.9, { fill: 'electric' });
    g.text(26, 93, `drinnen ${g.n(ti, 0)} °C`, { size: 4.6, bold: true });
    g.text(Math.max(x3 + 22, 132), 93, `draußen ${g.n(to, 0)} °C`, { size: 4.6, bold: true });
    if (ins > 0.5) g.dim(x2, 91, x3, 91, '', 0);
    if (ins > 0.5) g.text((x2 + x3) / 2, 95, `${de(ins, 0)} cm`, { size: 3.2, c: 'soft' });
    g.handle(x3, 20, 2.6, 'x', (x) => ({ insulCm: (x - x2) / 0.62 }));
    g.text(Math.max(x3 + 22, 132), 24, `${g.n(lossWatt100m2, 0)} Watt`, { size: 5.4, bold: true, c: 'lorentz' });
    g.text(Math.max(x3 + 22, 132), 18, 'gehen durch 100 m² verloren', { size: 3.1, c: 'soft' });
    if (p.thermalBridge) tag(g, x3 + 14, 82, 'Wärmebrücke!', 'lorentz');
    return {
      look: 'Zieh die Dämmung dicker. Die gelbe Linie fällt dort steil ab, wo der Wärme viel im Weg steht.',
      calc: `\\dot Q = U \\cdot A \\cdot \\Delta T = ${tx(uValue, 2)} \\cdot 100 \\cdot ${tx(ti - to, 0)} = ${tx(lossWatt100m2, 0)}\\,W`,
    };
  },

  'th-pv-process': (g, p, s) => {
    const d = (s.view2D as { pvProcess?: { p1Kpa: number; v1L: number; p2Kpa: number; v2L: number; t1K: number; t2K: number; curvePts: Pt[] } })?.pvProcess;
    const { workJ = 0, heatJ = 0, deltaUJ = 0 } = s.metrics;
    if (!d) return { look: '' };
    // Läuft hin und bleibt kurz stehen
    const cyc = mod(g.clock / 5, 1);
    const q = clamp(cyc * 1.5, 0, 1);
    const i = q * (d.curvePts.length - 1);
    const a = d.curvePts[Math.floor(i)];
    const b = d.curvePts[Math.min(d.curvePts.length - 1, Math.floor(i) + 1)];
    const V = lerp(a[0], b[0], i % 1);
    const pr = lerp(a[1], b[1], i % 1);
    const T = lerp(d.t1K, d.t2K, 0) * ((pr * V) / (d.p1Kpa * d.v1L));
    const x = 36;
    const h = 8 + (V / 50) * 46;
    cylinder(g, x, 24, 40, 56, h, heat((T - 150) / 700));
    gas(g, 'pv', x - 19.4, 24.6, x + 19.4, 24 + h, 34, 10 + Math.sqrt(T) * 1.4, heat((T - 150) / 700));
    // Wärme rein oder raus
    if (Math.abs(heatJ) > 30) {
      const inn = heatJ > 0;
      for (const dx of [-10, 0, 10]) g.arrow(x + dx, inn ? 9 : 21, 0, inn ? 12 : -12, 'lorentz', '', { w: 1 });
      g.text(x, 4.6, inn ? 'Wärme hinein' : 'Wärme hinaus', { size: 3.4, c: 'lorentz', bold: true });
    } else {
      block(g, x, 17, 46, 6, '#F0E3A8', { r: 1 });
      g.text(x, 8, 'gut isoliert', { size: 3.4, c: 'soft' });
    }
    const pMax = Math.max(d.p1Kpa, d.p2Kpa) * 1.18;
    const P = plot(g, 84, 22, 62, 62, { x: [0, 52], y: [0, pMax], xt: 'Volumen in L', yt: 'Druck in kPa', xn: [0, 10, 20, 30, 40, 50], yn: [0, Math.round(pMax / 2 / 10) * 10] });
    const upTo = [...d.curvePts.slice(0, Math.floor(i) + 1), [V, pr] as Pt];
    g.path([P(upTo[0][0], 0), ...upTo.map(([v, k]) => P(v, k)), P(V, 0)], { fill: 'magnetic', a: 0.28, close: true });
    g.path(d.curvePts.map(([v, k]) => P(v, k)), { c: 'electric', w: 0.8 });
    dot(g, P(V, pr), 'lorentz', 1.7);
    g.text(P(d.v1L, d.p1Kpa)[0] - 1.6, P(0, d.p1Kpa)[1] + 3.4, '1', { size: 3.8, bold: true });
    g.text(P(d.v2L, d.p2Kpa)[0] + 2.4, P(0, d.p2Kpa)[1] + 3.4, '2', { size: 3.8, bold: true });
    g.text(116, 9.6, `Fläche = Arbeit: ${g.n(Math.abs(workJ) / 1000, 2)} kJ`, { size: 4, bold: true, c: 'magnetic' });
    g.text(x, 95, `${g.n(T, 0)} K`, { size: 5, bold: true });
    return {
      look: { isotherm: 'Die Temperatur bleibt gleich. Alle Wärme, die hineingeht, kommt als Arbeit wieder heraus.', adiabat: 'Keine Wärme kann hinein oder hinaus. Wird das Gas gestaucht, wird es heiß, so zündet ein Dieselmotor.', isobar: 'Der Druck bleibt gleich. Das Gas dehnt sich aus und wird dabei wärmer.', isochor: 'Der Kolben steht still. Also wird keine Arbeit verrichtet, alle Wärme macht das Gas heißer.' }[String(p.process)] ?? '',
      calc: `\\Delta U = Q + W = ${tx(heatJ / 1000, 2)}\\,kJ + ${txn(workJ / 1000, 2)}\\,kJ = ${tx(deltaUJ / 1000, 2)}\\,kJ`,
    };
  },

  'th-heat-pump': (g, p, s) => {
    const { copReal = 1, copCarnot = 1, qOutKw = 0 } = s.metrics;
    const [tc, th, w] = [num(p, 'tColdC', 2), num(p, 'tHotC', 40), num(p, 'wElKw', 2)];
    const y0 = 20;
    if (!g.print) {
      g.outdoors(y0, 'gras');
      g.halo = g.dark ? '#182430' : '#EAF3F8';
    }
    // Haus
    g.path([[84, y0], [84, 66], [118, 88], [154, 66], [154, y0]], { fill: g.print ? '#ffffff' : g.dark ? '#3A2E26' : '#FFF6E9', c: '#8F6335', w: 0.6, close: true });
    g.path([[78, 63], [118, 90], [160, 63]], { c: '#A5483C', w: 2.6 });
    person(g, 146, y0, 24, 'soft');
    for (let i = 0; i < 5; i++) block(g, 122 + i * 4, y0 + 9, 3.4, 14, 'white', { r: 1, side: true });
    if (p.tHotC) for (let i = 0; i < 3; i++) g.smooth(curve((t) => [124 + i * 6 + Math.sin(t * 7 + g.clock * 3 + i), y0 + 18 + t * 9], 12), { c: 'lorentz', w: 0.5, a: 0.6 });
    // Außengerät
    block(g, 22, y0 + 11, 26, 22, 'white', { r: 1.6 });
    g.circle(22, y0 + 11, 8.6, { fill: '#2B2E33' });
    for (let i = 0; i < 5; i++) {
      const a = g.clock * 7 + (i * TAU) / 5;
      g.path([[22, y0 + 11], [22 + 8 * Math.cos(a), y0 + 11 + 8 * Math.sin(a)], [22 + 8 * Math.cos(a + 0.5), y0 + 11 + 8 * Math.sin(a + 0.5)]], { fill: '#8D959E', close: true });
    }
    // Kältekreis: kalt links, heiß rechts
    const loop: Pt[] = [[36, y0 + 16], [62, y0 + 16], [62, y0 + 34], [112, y0 + 34], [112, y0 + 9], [120, y0 + 9]];
    const back: Pt[] = [[120, y0 + 3.6], [76, y0 + 3.6], [36, y0 + 3.6]];
    wire(g, loop.slice(0, 3), 'magnetic', 1.6);
    wire(g, loop.slice(2), 'lorentz', 1.6);
    wire(g, back.slice(0, 2), 'lorentz', 1.3);
    wire(g, back.slice(1), 'magnetic', 1.3);
    flow(g, loop, g.clock * 12, { gap: 9, r: 0.62, c: '#FFFFFF', sign: '-' });
    flow(g, back, g.clock * 12, { gap: 9, r: 0.55, c: '#FFFFFF', sign: '-' });
    g.circle(62, y0 + 31, 7.4, { fill: g.radial(62, y0 + 31, 7.4, ['#F1F3F5', '#A9B0B8', '#6B737D']), c: '#3E454D', w: 0.4 });
    g.text(62, y0 + 31, 'M', { size: 5, bold: true, c: '#2B2E33', halo: false });
    g.path([[73, y0 + 6], [79, y0 + 1.2], [79, y0 + 6], [73, y0 + 1.2]], { fill: '#C6CCD2', c: '#3E454D', w: 0.3, close: true });
    g.text(62, y0 + 42.6, 'Verdichter', { size: 3.3, c: 'soft' });
    g.text(76, y0 + 11, 'Drossel', { size: 3.1, c: 'soft' });
    // Energie als Balken: 1 Teil Strom, viel Umweltwärme
    const kx = 46 / Math.max(4, qOutKw);
    const qIn = Math.max(0, qOutKw - w);
    g.rect(16 + (w * kx) / 2, 9, w * kx, 7, { fill: 'electric' });
    g.rect(16 + w * kx + (qIn * kx) / 2, 9, qIn * kx, 7, { fill: 'magnetic' });
    g.text(14, 9, 'hinein', { size: 3.4, align: 'right' });
    g.text(16 + (w * kx) / 2, 9, `${g.n(w)}`, { size: 3.2, bold: true, c: '#17130C', halo: false });
    if (qIn * kx > 14) g.text(16 + w * kx + (qIn * kx) / 2, 9, 'aus der Luft', { size: 3.2, bold: true, c: '#ffffff', halo: false });
    g.rect(98 + (qOutKw * kx) / 2, 9, qOutKw * kx, 7, { fill: 'lorentz' });
    g.text(96, 9, 'heraus', { size: 3.4, align: 'right' });
    g.text(98 + (qOutKw * kx) / 2, 9, `${g.n(qOutKw)} kW Wärme`, { size: 3.2, bold: true, c: '#ffffff', halo: false });
    g.text(22, y0 + 28, `${g.n(tc, 0)} °C`, { size: 4.8, bold: true, c: 'magnetic' });
    g.text(118, 74, `${g.n(th, 0)} °C`, { size: 4.8, bold: true, c: 'lorentz' });
    g.text(4, 92, `Aus 1 kWh Strom werden`, { size: 4, align: 'left' });
    g.text(4, 85, `${g.n(copReal)} kWh Wärme`, { size: 5.4, bold: true, align: 'left', c: 'lorentz' });
    return {
      look: 'Die Wärmepumpe erzeugt keine Wärme, sie pumpt sie von draußen herein. Je kleiner der Temperaturunterschied, desto leichter.',
      calc: `COP = \\frac{\\dot Q}{P_{el}} = \\frac{${tx(qOutKw)}\\,kW}{${tx(w)}\\,kW} = ${tx(copReal)} \\quad (\\text{höchstens } ${tx(copCarnot)})`,
    };
  },

  'th-entropy': (g, p, s) => {
    const d = (s.view2D as { entropy?: { particles: Array<{ x: number; y: number; hot: boolean }> } })?.entropy;
    const { nLeft = 0, nRight = 0, sKb = 0, sMaxKb = 1 } = s.metrics;
    const [x1, x2, y1, y2] = [14, 146, 30, 84];
    const cx = 80;
    g.rect(80, 57, x2 - x1, y2 - y1, { r: 1, fill: g.dark ? '#14181C' : '#FFFFFF', c: g.dark ? '#A9B6C2' : '#6E7F8E', w: 1.4 });
    const open = Boolean(p.gateOpen);
    for (const [a, b] of [[y1, 48], [66, y2]]) rod(g, cx, a + 0.6, cx, b, 1.6, 'steel');
    if (!open || p.demonActive) rod(g, cx, 48, cx, 66, 1.2, p.demonActive ? 'yellow' : 'red');
    for (const q of d?.particles ?? []) ball(g, lerp(x1 + 2.4, x2 - 2.4, q.x), lerp(y1 + 2.4, y2 - 2.4, q.y), 1.7, q.hot ? '#E0573F' : '#4E9BD8');
    if (p.demonActive) {
      g.circle(cx, 71.4, 3.4, { fill: '#D44B52', c: '#5E161D', w: 0.4 });
      for (const q of [-1, 1]) g.path([[cx + q * 1.4, 74.2], [cx + q * 3, 77.4], [cx + q * 3, 73]], { fill: '#5E161D', close: true });
      for (const q of [-1, 1]) g.circle(cx + q * 1.2, 72, 0.55, { fill: '#ffffff' });
    }
    g.text(47, 91, `links ${g.n(nLeft, 0)}`, { size: 4.6, bold: true });
    g.text(113, 91, `rechts ${g.n(nRight, 0)}`, { size: 4.6, bold: true });
    // Unordnung als Balken
    const q = clamp(sKb / (sMaxKb || 1), 0, 1);
    g.rect(80, 16, 100, 7, { r: 3.5, fill: 'hair', a: 0.6 });
    g.rect(30 + 50 * q, 16, 100 * q, 7, { r: 3.5, fill: 'electric' });
    g.text(26, 16, 'geordnet', { size: 3.4, c: 'soft', align: 'right' });
    g.text(134, 16, 'gemischt', { size: 3.4, c: 'soft', align: 'left' });
    g.text(80, 7, `Entropie: ${g.n(q * 100, 0)} % vom Höchstwert`, { size: 3.8, bold: true });
    return {
      look: p.demonActive ? 'Der gedachte Dämon sortiert schnelle und langsame Teilchen. In echt würde seine Arbeit mehr Unordnung machen, als er aufräumt.' : 'Von allein verteilen sich die Teilchen. Zurück geht es praktisch nie, weil es viel mehr gemischte als sortierte Möglichkeiten gibt.',
      calc: `S = k_B \\ln W = ${tx(sKb)}\\,k_B \\quad (\\text{höchstens } ${tx(sMaxKb)}\\,k_B)`,
    };
  },

  'th-blackbody': (g, p, s) => {
    const T = num(p, 'tempK', 5778);
    const { lambdaPeakNm = 500, powerMWm2 = 0 } = s.metrics;
    const c = glowColor(T);
    const bright = clamp(0.25 + (T - 1000) / 5000, 0.25, 1);
    // Glühender Körper
    g.glow(26, 60, 34, c, bright * 0.9);
    g.circle(26, 60, 13, { fill: g.radial(26, 60, 13, [mix(c, '#ffffff', 0.7), c, mix(c, '#000000', 0.12)]) });
    g.text(26, 34, `${g.n(T, 0)} K`, { size: 5.4, bold: true });
    g.text(26, 27.6, T < 2000 ? 'rot glühend' : T < 3400 ? 'wie eine Glühlampe' : T < 5000 ? 'wie ein oranger Stern' : T < 6600 ? 'wie die Sonne' : 'wie ein blauweißer Stern', { size: 3.4, c: 'soft' });
    const xm = 2200;
    const planck = (nm: number) => { const l = nm * 1e-9; return 1 / (l ** 5 * (Math.exp(Math.min(700, 0.0143878 / (l * T))) - 1)); };
    const top = planck(lambdaPeakNm);
    const [px, py, w, h] = [56, 18, 92, 66];
    const P = plot(g, px, py, w, h, { x: [0, xm], y: [0, 1.12], xt: 'Wellenlänge in nm', yt: 'Strahlung', xn: [0, 500, 1000, 1500, 2000] });
    // Sichtbarer Bereich in echten Farben
    for (let nm = 390; nm < 750; nm += 6) {
      const q = planck(nm + 3) / top;
      g.path([P(nm, 0), P(nm, planck(nm) / top), P(nm + 6.5, planck(nm + 6) / top), P(nm + 6.5, 0)], { fill: g.light(nm), a: 0.9, close: true });
      g.rect(P(nm + 3, 0)[0], py + h + 1, 0.4, 2, { fill: g.light(nm), a: 0.9 });
      void q;
    }
    g.text(P(570, 0)[0], py + h + 5.4, 'sichtbar', { size: 3.1, c: 'soft' });
    if (p.showClassical) g.clipRect(px, py, px + w, py + h, () => graph(g, P, (nm) => (nm < 60 ? 9 : (2 * 1.380649e-23 * T) / ((nm * 1e-9) ** 4 * 2 * 6.626e-34 * 299792458) / top), 100, xm, 'lorentz', { dash: true, w: 0.5, n: 160 }));
    graph(g, P, (nm) => (nm < 40 ? 0 : planck(nm) / top), 0, xm, 'ink', { w: 0.9, n: 180 });
    const pk = Math.min(xm, lambdaPeakNm);
    g.line(...P(pk, 0), ...P(pk, 1), 'electric', 0.45, { dash: true });
    dot(g, P(pk, 1), 'electric', 1.4);
    g.text(P(pk, 0)[0] + (P(pk, 0)[0] > 130 ? -4 : 7), py + h * 0.84, `${g.n(lambdaPeakNm, 0)} nm`, { size: 3.8, bold: true, c: 'electric', align: P(pk, 0)[0] > 130 ? 'right' : 'left' });
    if (p.showClassical) g.text(P(1500, 0)[0], py + h * 0.62, 'alte Theorie: falsch', { size: 3.4, c: 'lorentz' });
    g.handle(...P(pk, 1), 2.2, 'x', (x) => ({ tempK: 2.898e6 / Math.max(200, ((x - px) / w) * xm) }));
    return {
      look: 'Je heißer, desto weiter rutscht die Spitze zu kurzen Wellenlängen. Deshalb wird Glut erst rot, dann gelb, dann weiß.',
      calc: `\\lambda_{max} = \\frac{2{,}898\\,mm\\,K}{T} = ${tx(lambdaPeakNm, 0)}\\,nm, \\quad S = \\sigma T^4 = ${tx(powerMWm2)}\\,\\tfrac{MW}{m^2}`,
    };
  },

  'th-greenhouse': (g, p, s) => {
    const { tSurfC = 15, tNoAtmC = -18.6 } = s.metrics;
    const ppm = num(p, 'co2Ppm', 425);
    const alb = num(p, 'albedo', 0.3);
    const y0 = 20;
    g.outdoors(y0, 'gras');
    if (!g.print) g.fillBox(g.L, 74, g.R, g.T, g.vgrad(g.T, 74, g.dark ? ['#05080F', '#0F1824'] : ['#7FB4DE', '#CFE4F3']));
    hills(g, y0, 14, 6);
    for (const x of [8, 30, 118, 150]) tree(g, x, y0, 10 + (x % 5));
    sun(g, 12, 92, 6.5);
    // Sonnenstrahlen: hinein, ein Teil zurück
    const move = (a: Pt, b: Pt, c: Hex, w: number, seed: number) => {
      beam(g, [a, b], c, w * 0.4, 0.55);
      for (let i = 0; i < 4; i++) {
        const q = mod(g.clock * 0.35 + i / 4 + seed, 1);
        const [x, y] = [lerp(a[0], b[0], q), lerp(a[1], b[1], q)];
        g.circle(x, y, 0.9, { fill: mix(c, '#ffffff', 0.35) });
      }
    };
    move([18, 88], [52, y0 + 1], '#FFC24A', 2.4, 0);
    move([26, 90], [62, y0 + 1], '#FFC24A', 2.4, 0.13);
    move([54, y0 + 1], [78, 98], '#FFE6A8', 0.6 + alb * 4, 0.3);
    g.text(80, 93, `${g.n(alb * 100, 0)} % zurück ins All`, { size: 3.3, c: 'soft', align: 'left' });
    // Treibhausgase
    const n = Math.round(clamp(ppm / 14, 12, 72));
    for (let i = 0; i < n; i++) {
      const x = lerp(76, 156, rnd(i, 4)) + Math.sin(g.clock * 0.6 + i) * 1.4;
      const y = lerp(48, 72, rnd(i, 6)) + Math.cos(g.clock * 0.5 + i * 2) * 1;
      const a = rnd(i, 8) * 180;
      g.at(x, y, a, () => {
        for (const q of [-1.25, 1.25]) g.circle(q, 0, 0.8, { fill: '#D9515F' });
        g.circle(0, 0, 0.95, { fill: '#4A4F55' });
      });
    }
    g.text(116, 77, `CO₂: ${g.n(ppm, 0)} ppm`, { size: 3.6, bold: true });
    // Wärmestrahlung: teils durch, teils zurück
    const back = clamp((s.view2D as { greenhouse?: { absorbedIrFrac: number } })?.greenhouse?.absorbedIrFrac ?? 0.4, 0, 1);
    move([92, y0 + 1], [92, 58], '#E0573F', 2.6, 0.1);
    move([98, 58], [104, y0 + 1], '#E0573F', 0.4 + back * 4.4, 0.4);
    move([128, y0 + 1], [128, 97], '#E0573F', 0.4 + (1 - back) * 3, 0.2);
    g.text(108, 32, 'zurück zum Boden', { size: 3.3, c: 'lorentz', bold: true, align: 'left' });
    g.text(131, 88, 'ins All', { size: 3.3, c: 'lorentz', bold: true, align: 'left' });
    const Q = (t: number) => (t + 40) / 80;
    thermometer(g, 148, 26, 30, Q(tSurfC), `${g.n(tSurfC)} °C`, heat(Q(tSurfC)));
    g.text(40, 8, `Ohne Atmosphäre wären es ${g.n(tNoAtmC, 0)} °C`, { size: 3.8, bold: true, halo: false });
    return {
      look: 'Sonnenlicht kommt fast ungehindert herein. Die Wärmestrahlung des Bodens wird von CO₂ und Wasserdampf teilweise zurückgeworfen.',
      calc: `T = ${tx(tSurfC)}\\,^\\circ C \\;\\text{ statt }\\; ${tx(tNoAtmC)}\\,^\\circ C`,
    };
  },

  'cap-climate-albedo': (g, p, s) => {
    const d = (s.view2D as { capClimateAlbedo?: { iceFrac: number; year: number; tempHist: Pt[]; tippingActive: boolean } })?.capClimateAlbedo;
    g.night();
    stars(g, 80, 12);
    const { tempC = 15, deltaT = 0, albedo = 0.3 } = s.metrics;
    const ice = clamp(d?.iceFrac ?? 0.12, 0, 1);
    const [cx, cy, R] = [48, 50, 36];
    g.glow(cx, cy, R * 1.3, mix('#7CC4FF', '#FF8A5C', clamp(deltaT / 6, 0, 1)), 0.4);
    earth(g, cx, cy, R, g.clock * 4, 25);
    // Eiskappen wachsen und schrumpfen
    g.clipCircle(cx, cy, R, () => {
      const cap = clamp(Math.sqrt(ice) * 1.35, 0.03, 1.1);
      for (const q of [-1, 1]) {
        const pts = curve((t) => [cx - R + 2 * R * t, cy + q * R * (1 - cap * 0.72) + q * (Math.sin(t * 15 + q) + Math.sin(t * 37)) * 0.7 - q * Math.sin(t * Math.PI) * 3] as Pt, 40);
        g.path([...pts, [cx + R, cy + q * R * 1.2], [cx - R, cy + q * R * 1.2]], { fill: '#F4FAFD', a: 0.95, close: true });
      }
    });
    // Sonnenlicht wird an Eis stärker gespiegelt
    for (const [y, q] of [[cy + R * 0.86, albedo > 0.2 ? 0.9 : 0.5], [cy + 4, 0.25]] as const) {
      const hx = cx + Math.sqrt(Math.max(0, R * R - (y - cy) ** 2));
      beam(g, [[104, y + 5], [hx, y]], '#FFC24A', 0.7);
      beam(g, [[hx, y], [hx + 26, y + 16]], '#FFC24A', 0.9 * q, q);
    }
    g.text(cx, 7.4, `Eis bedeckt ${g.n(ice * 100, 0)} %`, { size: 4, bold: true });
    const P = plot(g, 104, 18, 46, 40, { x: [1850, 2150], y: [12, 24], xn: [1900, 2000, 2100], yn: [12, 16, 20, 24] });
    g.text(104, 63, 'Mitteltemperatur in °C', { size: 3.2, c: 'soft', align: 'left' });
    if ((d?.tempHist.length ?? 0) > 1) g.clipRect(104, 14, 154, 62, () => g.path(d!.tempHist.map(([y, t]) => P(y, t)), { c: 'lorentz', w: 0.9 }));
    const last = d?.tempHist[d.tempHist.length - 1];
    if (last) dot(g, P(clamp(last[0], 1850, 2150), clamp(last[1], 12, 24)), 'lorentz', 1.4);
    g.text(128, 88, `${g.n(tempC)} °C`, { size: 8, bold: true });
    g.text(128, 80, `${deltaT >= 0 ? '+' : ''}${g.n(deltaT)} °C seit 1850`, { size: 3.8, c: 'lorentz', bold: true });
    if (d?.tippingActive) tag(g, 128, 71, 'Kipppunkt überschritten', 'lorentz');
    return {
      look: p.iceFeedback ? 'Schmilzt Eis, wird die Erde dunkler und schluckt mehr Sonnenlicht. Dadurch schmilzt noch mehr Eis.' : 'Ohne diese Rückkopplung steigt die Temperatur deutlich langsamer.',
      calc: `\\text{Albedo } \\alpha = ${tx(albedo, 2)}: \\; ${tx(albedo * 100, 0)}\\,\\% \\text{ des Lichts werden zurückgeworfen}`,
    };
  },
};
