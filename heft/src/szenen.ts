import { bField, block, charge, dot, graph, meter, nucleus, plot, pole, rod, tag } from '../../src/vis2d/parts';
import { clamp, curve, type Ink, lerp, mod, num, type Pen, type Pt, RAD, TAU } from '../../src/vis2d/pen';
import { loadScene, type Scene, type Scenes } from '../../src/vis2d/scenes';
import { DIAGRAMM, diagrammSzene } from './diagramm';
import { matheSzene } from './mathe';

/**
 * Sieben Pflichtversuche zeigt das Physik Lab in 3D. Fürs Heft gibt es sie hier flach, so wie man sie
 * auch von Hand zeichnen würde. Gerechnet wird mit denselben Werten wie in der Simulation.
 */

const E_M = 1.75882e11;

/** Strom oder Feld senkrecht zum Papier: Punkt kommt auf dich zu, Kreuz geht von dir weg. */
function senkrecht(g: Pen, x: number, y: number, r: number, heraus: boolean): void {
  g.circle(x, y, r, { fill: 'paper', c: 'electric', w: 0.5 });
  if (heraus) g.circle(x, y, r * 0.26, { fill: 'electric' });
  else for (const s of [-1, 1]) g.line(x - r * 0.62, y - s * r * 0.62, x + r * 0.62, y + s * r * 0.62, 'electric', 0.45);
}
/** Glühdraht und Lochanode; der Strahl startet bei (x|y) nach rechts. */
function kanone(g: Pen, x: number, y: number, an: boolean, spannung: string): void {
  g.rect(x - 9, y, 18, 11, { r: 1.5, c: 'soft', w: 0.4 });
  g.path([[x - 18, y + 2.4], [x - 14.5, y + 2.4], [x - 13, y + 1], [x - 14.5, y], [x - 13, y - 1], [x - 14.5, y - 2.4], [x - 18, y - 2.4]], { c: 'soft', w: 0.45 });
  if (an) g.glow(x - 14, y, 5.5, 'electric', 0.6);
  for (const s of [-1, 1]) block(g, x - 1, y + s * 3.4, 1.6, 4.4, 'steel', { r: 0.2 });
  g.text(x - 9, y - 9, spannung, { size: 3.4, c: 'soft' });
}

/** Nächste glatte Zahl nach oben: Damit wird die Kurve bei mehr Spannung wirklich höher, und an der Achse steht, wie viel es ist. */
const glatt = (v: number): number => {
  const z = 10 ** Math.floor(Math.log10(Math.max(v, 1e-9)));
  return ([1, 2, 5, 10].find((q) => q * z >= v * 0.999) ?? 10) * z;
};
/** Kleine Spannungen stehen in Millivolt da, sonst liest man nur 0,00. */
const volt = (bis: number): [number, string] => (bis < 0.1 ? [1000, 'mV'] : [1, 'V']);
const zahl = (v: number): string => {
  const [mal, e] = volt(Math.abs(v));
  return `${String(+(v * mal).toPrecision(2)).replace('.', ',')} ${e}`;
};

const EIGENE: Scenes = {
  'em-leiterschaukel': (g, p, s) => {
    const { fL = 0, fG = 0.08, phiDeg = 0 } = s.metrics;
    const I = num(p, 'current', 4);
    const B = num(p, 'bField', 120) / 1000;
    const l = num(p, 'wireLenCm', 8) / 100;
    const hoch = p.polarity !== 'down';
    const [px, py, L] = [44, 90, 46];
    const [x, y] = [px + L * Math.sin(phiDeg * RAD), py - L * Math.cos(phiDeg * RAD)];
    pole(g, px, 66, 40, 11, hoch ? 'S' : 'N');
    pole(g, px, 20, 40, 11, hoch ? 'N' : 'S');
    g.tap(px, 20, 6, { polarity: hoch ? 'down' : 'up' });
    for (const q of [-16, -8, 0, 8, 16]) g.arrow(px + q, hoch ? 27 : 59, 0, hoch ? 31 : -31, 'magnetic', q === 16 ? '$\\vec{B}$' : '', { w: 0.35, a: 0.75, at: [px + q + 5, 32] });
    rod(g, px - 22, py + 1, px + 22, py + 1, 2, 'steel');
    g.line(px, py, px, py - 20, 'faint', 0.25, { dash: true });
    g.line(px, py, x, y, 'soft', 0.45);
    if (Math.abs(phiDeg) > 2) g.angle(px, py, 15, -90, -90 + phiDeg, `${g.n(Math.abs(phiDeg), 0)}°`, 'electric');
    const k = 22 / Math.max(fG, Math.abs(fL), 0.05);
    g.arrow(x, y, 0, -fG * k, 'soft', '$\\vec{F}_G$', { w: 0.7 });
    if (Math.abs(fL) > 1e-4) g.arrow(x, y, fL * k, 0, 'lorentz', '$\\vec{F}_L$', { w: 1.1 });
    if (Math.abs(I) > 0.01) senkrecht(g, x, y, 3, I > 0);
    else g.circle(x, y, 3, { fill: 'paper', c: 'soft', w: 0.5 });
    g.handle(x, y, 3.6, 'x', (q) => ({ current: ((hoch ? -1 : 1) * fG * ((q - px) / Math.max(12, py - y))) / (B * l) }));
    const X = 114;
    g.text(X, 82, `$F_L = I \\cdot l \\cdot B$`, { size: 4.6, align: 'left' });
    g.text(X, 73, `$F_L$ = ${g.n(Math.abs(fL) * 1000)} mN`, { size: 5, bold: true, c: 'lorentz', align: 'left' });
    g.text(X, 60, `$I$ = ${g.n(Math.abs(I))} A`, { size: 4, align: 'left' });
    g.text(X, 53, I > 0 ? 'Strom kommt auf dich zu' : I < 0 ? 'Strom geht von dir weg' : 'kein Strom, keine Kraft', { size: 3.4, c: 'soft', align: 'left' });
    g.text(X, 40, 'Die Kraft steht senkrecht', { size: 3.4, c: 'soft', align: 'left' });
    g.text(X, 34.5, 'auf Strom und Magnetfeld.', { size: 3.4, c: 'soft', align: 'left' });
    return { look: 'Strom und Magnetfeld zusammen drücken den Leiter zur Seite.' };
  },

  'em-braun': (g, p, s) => {
    const { v0 = 0, uHeater = 6 } = s.metrics;
    const an = uHeater >= 2.2;
    const [UB, U] = [num(p, 'uAccel', 1500), num(p, 'uDeflect', 220)];
    const [d, l] = [num(p, 'plateD', 4.5), num(p, 'plateLen', 8.5)];
    const K = 3.9;
    const [xa, y0] = [38, 50];
    const xe = xa + l * K;
    const schirm = xe + 14 * K;
    // Im Querfeld gilt y = U·x² / (4·d·U_B), danach fliegt das Elektron geradeaus weiter
    const y = (q: number): number => (U * q * q) / (4 * d * UB);
    const xAuf = U ? Math.sqrt((2 * d * d * UB) / Math.abs(U)) : Infinity;
    const trifft = xAuf < l;
    const steigung = (U * l) / (2 * d * UB);
    const yS = y(l) + steigung * 14;
    const h = (d * K) / 2;
    kanone(g, 24, y0, an, `$U_B$ = ${g.n(UB, 0)} V`);
    for (const o of [1, -1]) {
      block(g, (xa + xe) / 2, y0 + o * (h + 1), xe - xa, 2, 'alu', { r: 0.3 });
      if (U) for (let i = 0; i < 6; i++) charge(g, lerp(xa + 3, xe - 3, i / 5), y0 + o * (h + 4), 1.3, o * U > 0 ? '+' : '-');
    }
    const r = Math.sign(U);
    if (U) for (let i = 0; i < 5; i++) g.arrow(lerp(xa + 5, xe - 5, i / 4), y0 + r * (h - 0.6), 0, -r * (2 * h - 1.2), 'forceEl', '', { w: 0.3, a: 0.6 });
    g.line(24, y0, schirm, y0, 'faint', 0.25, { dash: true });
    block(g, schirm + 1, y0, 2, 72, 'white', { r: 0.4 });
    g.text(schirm - 1, 9, 'Leuchtschirm', { size: 3.4, c: 'soft' });
    if (an) {
      const ende = Math.min(l, xAuf);
      const bahn: Pt[] = [[24, y0], ...curve((t): Pt => [xa + ende * t * K, y0 + y(ende * t) * K], 24)];
      const hoch = clamp(yS, -36 / K, 36 / K);
      const teil = trifft ? 0 : Math.abs(yS) > 36 / K ? (hoch - y(l)) / steigung : 14;
      if (!trifft) bahn.push([xe + teil * K, y0 + (y(l) + steigung * teil) * K]);
      g.path(bahn, { c: 'electron', w: 0.95 });
      const lang = bahn.map((q, i) => (i ? Math.hypot(q[0] - bahn[i - 1][0], q[1] - bahn[i - 1][1]) : 0));
      const ganz = lang.reduce((a, b) => a + b, 0);
      for (let j = 0; j < 4; j++) {
        let rest = mod(g.clock * 34 + (j * ganz) / 4, ganz);
        const i = lang.findIndex((q) => (rest -= q) <= 0);
        if (i < 1) continue;
        const t = 1 + rest / (lang[i] || 1);
        charge(g, lerp(bahn[i - 1][0], bahn[i][0], t), lerp(bahn[i - 1][1], bahn[i][1], t), 1.5, '-');
      }
      if (!trifft) {
        const m = xa + (l * K) / 2;
        if (Math.abs(yS) > 0.4) g.line(m, y0, xe, y0 + y(l) * K, 'faint', 0.3, { dash: true });
        if (teil === 14) {
          dot(g, [schirm, y0 + yS * K], 'electron', 1.4);
          if (Math.abs(yS) > 0.8) g.dim(schirm - 5, y0, schirm - 5, y0 + yS * K, `$y$ = ${g.n(Math.abs(yS))} cm`, 2.4 * Math.sign(yS), 'soft');
        }
      }
    }
    g.handle(xe, y0 + clamp(y(l), -d / 2, d / 2) * K, 2.6, 'y', (_x, q) => ({ uDeflect: (((q - y0) / K) * 4 * d * UB) / (l * l) }));
    g.text((xa + xe) / 2, y0 + h + 12, `$U_y$ = ${g.n(U, 0)} V`, { size: 4.2, bold: true, c: 'forceEl' });
    g.text(4, 92, `$v_0$ = ${g.n(v0 / 1e6)} · $10^6$ m/s`, { size: 4, align: 'left', bold: true, c: 'motion' });
    if (!an) tag(g, 104, 88, 'Heizung zu schwach', 'ink');
    else if (!trifft && Math.abs(yS) > 36 / K) tag(g, 104, 88, 'fliegt am Schirm vorbei', 'lorentz');
    else if (trifft) tag(g, 104, 88, 'trifft die Platte', 'lorentz');
    else g.text(104, 90, 'zwischen den Platten: Parabel', { size: 3.4, c: 'soft' });
    if (an && !trifft && Math.abs(yS) <= 36 / K) g.text(104, 84.5, 'danach geradeaus', { size: 3.4, c: 'soft' });
    return { look: 'Zwischen den Platten wird der Strahl zur positiven Seite gezogen.' };
  },

  'em-fadenstrahl': (g, p, s) => {
    const { rCm = 3.6, v0 = 0, vWien = 0, uHeater = 6 } = s.metrics;
    const an = uHeater >= 2.2;
    const B = num(p, 'bField', 1.4);
    if (p.beamMode === 'wien') {
      const E = num(p, 'eWien', 12000);
      const [xa, xe, y0, h] = [40, 120, 52, 15];
      const a = E_M * (v0 * B * 1e-3 - E);
      const K = (xe - xa) / 0.08;
      const y = (x: number): number => 0.5 * a * (x / Math.max(1e5, v0)) ** 2;
      const xAuf = a ? Math.min(0.08, Math.sqrt((2 * h) / K / Math.abs(a)) * v0) : 0.08;
      const durch = xAuf >= 0.08;
      kanone(g, 27, y0, an, `$U_B$ = ${g.n(num(p, 'uAccel'), 0)} V`);
      bField(g, xa, y0 - h, xe, y0 + h, false, 0.6, 13);
      for (const o of [1, -1]) {
        block(g, (xa + xe) / 2, y0 + o * (h + 1.2), xe - xa, 2.4, 'alu', { r: 0.3 });
        for (let i = 0; i < 8; i++) charge(g, lerp(xa + 4, xe - 4, i / 7), y0 + o * (h + 4.4), 1.3, o > 0 ? '-' : '+');
      }
      for (const o of [1, -1]) block(g, 138, y0 + o * 14, 2, 23, 'steel', { r: 0.3 });
      if (an) {
        const pts: Pt[] = [[27, y0], ...curve((t): Pt => [xa + xAuf * t * K, y0 + y(xAuf * t) * K], 24)];
        if (durch) {
          const m = (a * 0.08) / Math.max(1e5, v0) ** 2;
          const ende = y0 + y(0.08) * K + m * (137 - xe);
          const passt = Math.abs(ende - y0) < 2.5;
          pts.push(passt ? [157, y0 + (ende - y0) * 1.4] : [137, ende]);
        }
        g.path(pts, { c: 'electron', w: 0.95 });
      }
      const [fm, fe] = [v0 * B * 1e-3, E];
      const k = 11 / Math.max(fm, fe, 1);
      if (an) {
        g.arrow(62, y0, 0, fm * k, 'lorentz', '$F_L$', { w: 0.9, at: [68, y0 + fm * k - 1] });
        g.arrow(62, y0, 0, -fe * k, 'forceEl', '$F_{el}$', { w: 0.9, at: [68.5, y0 - fe * k + 1] });
        charge(g, 62, y0, 2.4, '-');
      }
      g.text(80, 88, `nur $v = E / B$ = ${g.n(vWien / 1e6, 2)} · $10^6$ m/s kommt durch`, { size: 4, bold: true });
      g.text(80, 16, `Elektronen: $v$ = ${g.n(v0 / 1e6, 2)} · $10^6$ m/s`, { size: 4.2, bold: true, c: 'motion' });
      return { look: 'Nur bei einem Tempo heben sich die beiden Kräfte auf.' };
    }
    const [cx, cy, R] = [58, 50, 43];
    const K = 4.1;
    const [sx, sy] = [cx, 21];
    const r = rCm * K;
    bField(g, cx - 36, cy - 36, cx + 36, cy + 36, false, 0.45, 12);
    g.circle(cx, cy, R, { c: 'soft', w: 0.5 });
    for (const o of [-1, 1]) g.line(cx + o * 5, cy - R + 0.2, cx + o * 5, cy - R - 6, 'soft', 0.5);
    const M: Pt = [sx, sy + r];
    // Trifft die Bahn das Glas, endet sie dort
    let bis = 1;
    for (let i = 1; i <= 120 && bis === 1; i++) {
      const t = (i / 120) * TAU;
      if (Math.hypot(M[0] + r * Math.sin(t) - cx, M[1] - r * Math.cos(t) - cy) > R - 1) bis = i / 120;
    }
    const ort = (t: number): Pt => [M[0] + r * Math.sin(t * TAU), M[1] - r * Math.cos(t * TAU)];
    if (an) {
      g.path(curve((t) => ort(t * bis), 70), { c: 'electron', w: 1 });
      for (let j = 0; j < 3; j++) charge(g, ...ort(mod(g.clock * 0.16 + j / 3, 1) * bis), 1.5, '-');
      const t = bis === 1 ? 0.3 : bis * 0.55;
      const [x, y] = ort(t);
      const [ux, uy] = [Math.cos(t * TAU), Math.sin(t * TAU)];
      g.arrow(x, y, ux * 13, uy * 13, 'motion', '$\\vec{v}$', { w: 0.9 });
      g.arrow(x, y, -uy * 11, ux * 11, 'lorentz', '$\\vec{F}_L$', { w: 0.9, at: [x - uy * 7 - ux * 5, y + ux * 7 - uy * 5] });
      charge(g, x, y, 2.3, '-');
      if (bis === 1 && r > 7) {
        const q = ort(0.72);
        g.line(...M, ...q, 'faint', 0.35, { dash: true });
        g.circle(...M, 0.6, { fill: 'soft' });
        g.text((M[0] + q[0]) / 2, (M[1] + q[1]) / 2 + 3, '$r$', { size: 4.2, bold: true });
      }
    }
    kanone(g, sx, sy, an, '');
    if (an && bis === 1) g.handle(...ort(0.5), 2.6, 'y', (_x, y) => ({ bField: (rCm * B) / Math.max(1, (y - sy) / 2 / K) }));
    const X = 112;
    g.text(X, 84, `$r$ = ${g.n(rCm)} cm`, { size: 5.4, bold: true, c: 'electron', align: 'left' });
    g.text(X, 73, `$U_B$ = ${g.n(num(p, 'uAccel'), 0)} V`, { size: 4, align: 'left' });
    g.text(X, 65.5, `$B$ = ${g.n(B, 2)} mT`, { size: 4, align: 'left' });
    g.text(X, 58, `$v$ = ${g.n(v0 / 1e6)} · $10^6$ m/s`, { size: 4, align: 'left' });
    g.text(X, 43, '$F_L$ zeigt immer zur Mitte', { size: 3.4, c: 'soft', align: 'left' });
    g.text(X, 37.5, 'und hält die Elektronen', { size: 3.4, c: 'soft', align: 'left' });
    g.text(X, 32, 'auf der Kreisbahn.', { size: 3.4, c: 'soft', align: 'left' });
    if (!an) tag(g, cx, 78, 'Heizung zu schwach', 'ink');
    else if (bis < 1) tag(g, 130, 20, 'trifft das Glas', 'lorentz');
    return { look: 'Das Magnetfeld zieht die Elektronen immer genau zur Seite. So fliegen sie im Kreis.' };
  },

  'em-induction': (g, p, s) => {
    const { uMax = 0.4, omega = 5, uNow = 0 } = s.metrics;
    const t = s.time;
    const [B, N, A] = [num(p, 'bField', 200), num(p, 'turns', 50), num(p, 'areaCm2', 80)];
    const flaeche = (B / 1000) * (A / 1e4) * 1000;
    // Starkes Feld: Linien dicht beieinander. Große Fläche: große Schleife. Viele Windungen: dickes Bündel
    const dicht = (B - 50) / 450;
    const gross = Math.sqrt(A / 200);
    const lagen = 1 + Math.round((N / 200) * 3);
    if (p.indMode === 'pullLoop') {
      const dauer = 4.5 / Math.max(0.2, num(p, 'freq', 0.8));
      const q = mod(t, dauer) / dauer;
      const K = 13;
      const X = (v: number): number => 62 + v * K;
      const xm = -3.4 + q * 6.8;
      const [y1, y2] = [68 - 15 * gross, 68 + 15 * gross];
      const uPull = N * (B / 1000) * (A / 1e4 / 1.7) * (6.8 / dauer);
      const S = glatt(uPull);
      const hoch = uPull / S;
      const [mal, e] = volt(uPull);
      bField(g, X(-1.5), 49, X(1.5), 87, true, 0.6, lerp(12, 5.4, dicht));
      g.rect(62, 68, 3 * K, 38, { c: 'magnetic', w: 0.35, dash: true });
      g.text(X(1.5) - 1, 91, '$B$', { size: 4.4, bold: true, c: 'magnetic', align: 'right' });
      for (let i = 0; i < lagen; i++) g.rect(X(xm), 68, 1.7 * K - i * 1.5, y2 - y1 - i * 1.5, { r: 1, c: 'soft', w: i ? 0.5 : 1 });
      g.text(18, 91, `$N$ = ${N}`, { size: 3.6, c: 'soft', align: 'left' });
      g.arrow(X(xm + 0.85), (y1 + y2) / 2, 11, 0, 'motion', '$\\vec{v}$', { w: 0.9 });
      const drin = (v: number): number => clamp((Math.min(v + 0.85, 1.5) - Math.max(v - 0.85, -1.5)) / 1.7, 0, 1);
      const spannung = (v: number): number => (v > -2.35 && v < -0.65 ? -1 : v > 0.65 && v < 2.35 ? 1 : 0);
      if (spannung(xm)) {
        // Feld ins Papier: Beim Hineinfahren läuft der Strom gegen den Uhrzeigersinn, beim Herausfahren andersherum (Lenz)
        const o = -spannung(xm);
        g.arrow(X(xm) + o * 7, y2, -o * 14, 0, 'electric', '', { w: 0.9 });
        g.arrow(X(xm) - o * 7, y1, o * 14, 0, 'electric', '$I$', { w: 0.9, at: [X(xm), y1 - 4.5] });
      }
      const P = plot(g, 18, 8, 88, 26, { x: [-3.4, 3.4], y: [-1.15, 1.15], zero: true });
      g.text(110, 17.5, '$t$', { size: 4, c: 'soft' });
      graph(g, P, drin, -3.4, 3.4, 'soft', { dash: true, w: 0.45, n: 160 });
      g.path(([[-3.4, 0], [-2.35, 0], [-2.35, -1], [-0.65, -1], [-0.65, 0], [0.65, 0], [0.65, 1], [2.35, 1], [2.35, 0], [3.4, 0]] as const).map(([a, b]) => P(a, b * hoch)), { c: 'electric', w: 0.8 });
      dot(g, P(xm, spannung(xm) * hoch), 'electric', 1.3);
      for (const q of [-1, 1]) g.text(16.4, P(0, q)[1], zahl(q * S), { size: 3.2, c: 'soft', align: 'right' });
      g.text(118, 34, 'Fluss $\\Phi$', { size: 3.6, c: 'soft', align: 'left' });
      g.text(118, 27, 'Spannung $U$', { size: 3.6, c: 'electric', bold: true, align: 'left' });
      meter(g, 138, 68, 10, spannung(xm) * hoch, -1, 1, 'V');
      g.text(138, 49, `$U$ = ${g.n(uNow * mal, mal > 1 ? 1 : 2)} ${e}`, { size: 4.4, bold: true, c: 'electric' });
      g.text(138, 92, spannung(xm) ? 'Fluss ändert sich' : 'Fluss bleibt gleich', { size: 3.6, c: 'soft' });
      return { look: 'Spannung entsteht nur, solange sich der Fluss durch die Schleife ändert.' };
    }
    const [cx, cy, R] = [42, 54, 19 * (0.5 + 0.5 * gross)];
    const S = glatt(uMax);
    const F = glatt(flaeche);
    const w = omega * t;
    pole(g, 8, cy, 12, 34, 'N');
    pole(g, 76, cy, 12, 34, 'S');
    const linien = 3 + Math.round(6 * dicht);
    for (let i = 0; i < linien; i++) g.arrow(15.5, cy + lerp(-14, 14, i / (linien - 1)), 53, 0, 'magnetic', '', { w: 0.35, a: 0.6 });
    g.text(42, 79, '$\\vec{B}$', { size: 4.4, bold: true, c: 'magnetic' });
    g.circle(cx, cy, R, { c: 'faint', w: 0.25, dash: true });
    const [ux, uy] = [-Math.sin(w), Math.cos(w)];
    rod(g, cx - ux * R, cy - uy * R, cx + ux * R, cy + uy * R, 0.7 + lagen * 0.8, 'copper', 'round');
    g.text(42, 23.4, `$N$ = ${N}`, { size: 3.6, c: 'soft' });
    const heraus = Math.sin(w) > 0;
    const strom = Math.abs(Math.sin(w)) > 0.08;
    for (const o of [1, -1]) {
      const [x, y] = [cx + o * ux * R, cy + o * uy * R];
      if (strom) senkrecht(g, x, y, 2.7, o > 0 === heraus);
      else g.circle(x, y, 2.7, { fill: 'paper', c: 'soft', w: 0.5 });
    }
    g.arrow(cx, cy, Math.cos(w) * 12, Math.sin(w) * 12, 'soft', '$\\vec{A}$', { w: 0.6 });
    g.circle(cx, cy, 1.1, { fill: 'soft' });
    g.ellipse(cx, cy, R + 5, R + 5, { c: 'motion', w: 0.5, from: 50, to: 80 });
    const e = (80 * Math.PI) / 180;
    g.path([[cx + (R + 5) * Math.cos(e) + 2.4, cy + (R + 5) * Math.sin(e) + 1.4], [cx + (R + 5) * Math.cos(e), cy + (R + 5) * Math.sin(e)], [cx + (R + 5) * Math.cos(e) + 2.8, cy + (R + 5) * Math.sin(e) - 2]], { c: 'motion', w: 0.5 });
    const P = plot(g, 99, 34, 51, 40, { x: [0, TAU], y: [-1.1, 1.1], zero: true });
    g.text(155, 50.5, '$t$', { size: 4, c: 'soft' });
    const phi = (q: number): number => (flaeche / F) * Math.cos(q);
    const u = (q: number): number => (uMax / S) * Math.sin(q);
    for (const q of [-1, 1]) g.text(97.4, P(0, q)[1], zahl(q * S), { size: 3.2, c: 'electric', align: 'right' });
    graph(g, P, phi, 0, TAU, 'soft', { dash: true, w: 0.45 });
    graph(g, P, u, 0, TAU, 'electric', { w: 0.8 });
    const jetzt = mod(w, TAU);
    g.line(...P(jetzt, -1.1), ...P(jetzt, 1.1), 'faint', 0.25, { dash: true });
    dot(g, P(jetzt, phi(jetzt)), 'soft', 1.1);
    dot(g, P(jetzt, u(jetzt)), 'electric', 1.4);
    g.text(99, 86, `Fluss $\\Phi$ = ${g.n(flaeche * Math.cos(w), 2)} mWb`, { size: 3.8, c: 'soft', align: 'left' });
    const [mal, ein] = volt(uMax);
    g.text(99, 25, `$U$ = ${g.n(uNow * mal, mal > 1 ? 1 : 2)} ${ein}`, { size: 5, bold: true, c: 'electric', align: 'left' });
    g.text(99, 17, `höchstens ${g.n(uMax * mal, mal > 1 ? 1 : 2)} ${ein}`, { size: 3.6, c: 'soft', align: 'left' });
    g.text(42, 17, 'Schleife von vorn gesehen', { size: 3.4, c: 'soft' });
    g.text(42, 11, Math.abs(Math.sin(w)) > 0.92 ? 'Fluss 0, Spannung am größten' : Math.abs(Math.cos(w)) > 0.92 ? 'Fluss am größten, Spannung 0' : '', { size: 3.6, bold: true });
    return { look: 'Die Schleife dreht sich im Magnetfeld. Dadurch ändert sich der Fluss, und das erzeugt die Spannung.' };
  },
  'q-bragg': (g, p, s) => {
    const { lambdaPm = 20, r1Cm = 1.3, r2Cm = 2.27, uKv = 3.6 } = s.metrics;
    if (p.viewMode === 'bragg') {
      const th = num(p, 'angleDeg', 15);
      const d = num(p, 'latticePm', 213);
      const k = (2 * d * Math.sin(th * RAD)) / lambdaPm;
      const [mx, y0, D] = [46, 58, 15];
      for (let j = 0; j < 4; j++) {
        g.line(6, y0 - j * D, 86, y0 - j * D, 'hair', 0.25);
        for (let i = 0; i < 6; i++) g.circle(6 + i * 16, y0 - j * D, 2.1, { fill: j ? '#8C96A3' : '#5B6470', c: 'soft', w: 0.35 });
      }
      const [c, si] = [Math.cos(th * RAD), Math.sin(th * RAD)];
      const L = 40;
      for (const j of [0, 1]) {
        const y = y0 - j * D;
        g.path([[mx - L * c, y + L * si], [mx, y], [mx + L * c, y + L * si]], { c: 'electron', w: 0.8 });
        g.arrow(mx - L * c * 0.6, y + L * si * 0.6, c * 4, -si * 4, 'electron', '', { w: 0.8 });
        g.arrow(mx + L * c * 0.6, y + L * si * 0.6, c * 4, si * 4, 'electron', '', { w: 0.8 });
      }
      // Der Umweg des unteren Strahls: zweimal d mal Sinus
      for (const q of [-1, 1]) {
        const [ux, uy] = [q * D * si * c, D * si * si];
        g.path([[mx, y0 - D - 1.6], [mx + ux, y0 - D + uy - 1.6], [mx + ux, y0 - D + uy + 1.6], [mx, y0 - D + 1.6]], { fill: 'electric', close: true });
        g.line(mx, y0, mx + q * D * si * c, y0 - D + D * si * si, 'soft', 0.35, { dash: true });
      }
      g.dim(91, y0 - D, 91, y0, '', 0);
      g.text(95, y0 - D / 2, '$d$', { size: 4, align: 'left' });
      g.angle(mx, y0, 17, 180 - th, 180, '', 'electric');
      g.text(mx - 25, y0 + 2.6, '$\\theta$', { size: 4, c: 'electric' });
      g.handle(mx + L * c, y0 + L * si, 4, 'y', (_x, y) => ({ angleDeg: clamp(Math.asin(clamp((y - y0) / L, 0.05, 0.72)) / RAD, 5, 45) }));
      const hell = (w: number): number => {
        const f = Math.PI * ((2 * d * Math.sin(w * RAD)) / lambdaPm);
        const n = Math.sin(f);
        return Math.abs(n) < 1e-4 ? 1 : (Math.sin(6 * f) / (6 * n)) ** 2;
      };
      const P = plot(g, 108, 22, 44, 26, { x: [5, 25], y: [0, 1.1], xt: 'Winkel in Grad', yt: 'Stärke', xn: [5, 10, 15, 20, 25] });
      graph(g, P, hell, 5, 25, 'electron', { n: 260, w: 0.55 });
      if (th <= 25) dot(g, P(th, hell(th)), 'electric', 1.4);
      g.text(108, 90, '$2 \\cdot d \\cdot \\sin\\theta = k \\cdot \\lambda$', { size: 4.6, align: 'left' });
      g.text(108, 80, `$k$ = ${g.n(k, 2)}`, { size: 5.4, bold: true, c: 'electric', align: 'left' });
      g.text(108, 73, hell(th) > 0.4 ? 'ganze Zahl: Reflex' : 'keine ganze Zahl: dunkel', { size: 3.6, c: 'soft', align: 'left' });
      g.text(46, 6, `$\\lambda$ = ${g.n(lambdaPm)} pm bei ${g.n(uKv)} kV`, { size: 3.6, c: 'soft' });
      return { look: 'Nur wenn der Umweg eine ganze Zahl von Wellenlängen ist, kommt ein starker Reflex.' };
    }
    const [y0, xF, xS] = [54, 38, 84];
    kanone(g, 24, y0, true, `$U_B$ = ${g.n(uKv)} kV`);
    g.smooth([[30, y0 + 7], [40, y0 + 9], [52, y0 + 22], [66, y0 + 27], [78, y0 + 24], [xS, y0 + 15], [xS, y0 - 15], [78, y0 - 24], [66, y0 - 27], [52, y0 - 22], [40, y0 - 9], [30, y0 - 7]], { c: 'soft', w: 0.4 });
    block(g, xF, y0, 1.2, 9, 'dark', { r: 0.2 });
    g.text(xF + 1, y0 - 13, 'Graphit', { size: 3.4, c: 'soft' });
    const K = 4.8;
    g.line(24, y0, xF, y0, 'electron', 0.9);
    for (const q of [0, r1Cm, -r1Cm, r2Cm, -r2Cm]) g.line(xF, y0, xS, y0 + q * K, 'electron', q ? 0.45 : 0.7, { a: q ? 0.6 : 0.9 });
    const gruen = g.light(530);
    const [sx, R] = [124, 25];
    g.circle(sx, y0, R, { fill: 'paper', c: 'soft', w: 0.45 });
    g.text(sx, y0 + R + 4.5, 'Schirm von vorn', { size: 3.4, c: 'soft' });
    for (const [r, a] of [[r1Cm, 0.95], [r2Cm, 0.7]] as const) for (const [o, w] of [[0, 1.3], [-0.9, 0.7], [0.9, 0.7]] as const) g.circle(sx, y0, r * K + o, { c: gruen, w, a: a * (o ? 0.45 : 1) });
    g.circle(sx, y0, 1.6, { fill: gruen });
    g.line(sx, y0, sx + r1Cm * K * 0.8, y0 - r1Cm * K * 0.6, 'soft', 0.4);
    g.text(sx + r1Cm * K * 0.8 + 3, y0 - r1Cm * K * 0.6 - 2, '$r_1$', { size: 3.6 });
    g.handle(sx + r2Cm * K, y0, 3.6, 'x', (x) => ({ uAccelKv: clamp(uKv * (r2Cm / clamp((x - sx) / K, 1.4, 4)) ** 2, 2, 6) }));
    g.text(6, 92, `$\\lambda$ = ${g.n(lambdaPm)} pm`, { size: 5.4, bold: true, c: 'electric', align: 'left' });
    g.text(62, 92, '$\\lambda = h / (m \\cdot v)$', { size: 4.2, align: 'left' });
    g.text(sx, y0 - R - 6, `$r_1$ = ${g.n(r1Cm)} cm,  $r_2$ = ${g.n(r2Cm)} cm`, { size: 3.8 });
    g.text(sx, y0 - R - 13, 'Mehr Spannung: kleinere Ringe', { size: 3.4, c: 'soft' });
    return { look: 'Ringe gibt es nur bei Wellen. Also verhalten sich Elektronen hier wie eine Welle.' };
  },

  'nuc-fusion': (g, p, s) => {
    const { qValueMeV = 17.6, deltaMU = 0.0189 } = s.metrics;
    const T = num(p, 'tempMK', 150);
    const kev = (m: number): number => m * 0.08617;
    // Reaktionsrate D-T, übliche Näherung für kleine Temperaturen
    const rate = (m: number): number => kev(m) ** (-2 / 3) * Math.exp(-19.94 * kev(m) ** (-1 / 3));
    const max = rate(280);
    const phase = mod(g.clock * (0.28 + T / 700), 1);
    const y = 72;
    const nah = clamp(phase / 0.42, 0, 1);
    const weg = clamp((phase - 0.5) / 0.5, 0, 1);
    const m = 56;
    if (phase < 0.5) {
      const a = 34 * (1 - nah) ** 0.8 + 4.5;
      nucleus(g, m - a, y, 1, 1, 2.6, nah > 0.95 ? 0.4 : 0);
      nucleus(g, m + a, y, 1, 2, 2.6, nah > 0.95 ? 0.4 : 0);
      if (nah < 0.8) {
        g.arrow(m - a + 7, y, 7, 0, 'motion', '', { w: 0.8 });
        g.arrow(m + a - 7, y, -7, 0, 'motion', '', { w: 0.8 });
      }
      if (nah < 0.75) {
        g.text(m - a, y - 10, 'Deuterium', { size: 3.6, c: 'soft' });
        g.text(m + a, y - 10, 'Tritium', { size: 3.6, c: 'soft' });
      }
    } else {
      if (weg < 0.25) g.glow(m, y, 12, 'electric', 0.75);
      nucleus(g, m - weg * 13, y, 2, 2, 2.6);
      nucleus(g, m + weg * 46, y, 0, 1, 2.6);
      if (weg > 0.12) {
        g.text(m - weg * 13, y - 11, 'Helium, 3,5 MeV', { size: 3.6, c: 'soft' });
        g.text(m + weg * 46, y - 8, weg > 0.35 ? 'Neutron, 14,1 MeV' : '', { size: 3.6, c: 'soft' });
      }
    }
    g.text(m, 93, '²H + ³H → ⁴He + n', { size: 5, bold: true });
    // Waage: vorher und nachher
    const [vor, nach] = [5.030151, 5.030151 - deltaMU];
    const mm = (v: number): number => ((v - 5.005) / 0.028) * 38;
    for (const [x, v, t] of [[12, vor, 'vorher'], [34, nach, 'nachher']] as const) {
      g.rect(x + 7, 12 + mm(v) / 2, 14, mm(v), { fill: '#8C96A3', c: 'soft', w: 0.4 });
      g.text(x + 7, 8, t, { size: 3.4, c: 'soft' });
    }
    g.rect(41, 12 + (mm(vor) + mm(nach)) / 2, 14, mm(vor) - mm(nach), { fill: 'electric', c: 'electric', w: 0.4 });
    g.text(52, 12 + (mm(vor) + mm(nach)) / 2 + 3.4, `$\\Delta m$ = ${g.n(deltaMU, 4)} u`, { size: 3.8, bold: true, align: 'left' });
    g.text(52, 12 + (mm(vor) + mm(nach)) / 2 - 3.4, `$E$ = ${g.n(qValueMeV)} MeV`, { size: 4.6, bold: true, c: 'electric', align: 'left' });
    g.text(24, 3.4, 'Masse (Ausschnitt)', { size: 3.2, c: 'soft' });
    const P = plot(g, 112, 16, 40, 34, { x: [0, 280], y: [0, max * 1.05], xt: 'Millionen Grad', yt: 'Fusionen', xn: [0, 100, 200] });
    graph(g, P, (q) => (q < 8 ? 0 : rate(q)), 1, 280, 'electron', { area: true });
    dot(g, P(T, rate(T)), 'electric', 1.5);
    g.handle(...P(T, rate(T)), 3.6, 'x', (x) => ({ tempMK: clamp(((x - 112) / 40) * 280, 15, 280) }));
    g.text(132, 61, `${g.n(T, 0)} Mio. Grad`, { size: 4.2, bold: true });
    return { look: 'Nur schnelle Kerne kommen sich trotz Abstoßung nah genug. Darum braucht Fusion so viel Hitze.' };
  },

  'app-em-wave-3d': (g, p) => {
    const nm = num(p, 'lambdaNm', 532);
    const pol = num(p, 'polAngleDeg', 0);
    const mit = p.hasPolarizer === true;
    const f = num(p, 'polarizerAngleDeg', 0);
    const [x0, x1, y0, xF] = [10, 146, 54, 92];
    const L = 16 + ((nm - 380) / 370) * 22;
    // Die Ebene quer zur Ausbreitung schräg von der Seite gesehen
    const quer = (w: number, a: number): Pt => [-0.5 * a * Math.sin(w * RAD), a * Math.cos(w * RAD) - 0.42 * a * Math.sin(w * RAD)];
    const durch = Math.cos((f - pol) * RAD);
    const farbe = g.light(nm);
    g.arrow(x0 - 4, y0, x1 - x0 + 12, 0, 'soft', '', { w: 0.4 });
    g.text(x1 + 7, y0 - 5, '$c$', { size: 4.4, c: 'soft' });
    for (const [art, dreh] of [['B', 90], ['E', 0]] as const) {
      const c: Ink = art === 'E' ? 'electron' : 'soft';
      const A = art === 'E' ? 24 : 20;
      for (const [von, bis, w, a] of mit ? ([[x0, xF, pol, A], [xF, x1, f, A * durch]] as const) : ([[x0, x1, pol, A]] as const)) {
        if (Math.abs(a) < 0.4) continue;
        const wert = (x: number): number => a * Math.sin((TAU * (x - x0)) / L - g.clock * 3.2);
        const punkt = (x: number): Pt => {
          const q = quer(w + dreh, wert(x));
          return [x + q[0], y0 + q[1]];
        };
        for (let x = Math.ceil(von / 2.6) * 2.6; x < bis; x += 2.6) g.line(x, y0, ...punkt(x), c, 0.28, { a: 0.55 });
        g.path(curve((t) => punkt(lerp(von, bis, t)), 150), { c, w: 0.85 });
      }
    }
    if (mit) {
      g.ellipse(xF, y0, 13, 27, { fill: 'paper', a: 0.55, c: 'soft', w: 0.5 });
      for (let i = -3; i <= 3; i++) {
        const [ax, ay] = quer(f + 90, i * 6);
        const [bx, by] = quer(f, Math.sqrt(Math.max(0, 24 ** 2 - (i * 6) ** 2)));
        g.line(xF + ax - bx, y0 + ay - by, xF + ax + bx, y0 + ay + by, 'soft', 0.35);
      }
      g.text(xF, 18, 'Polfilter', { size: 3.6, c: 'soft' });
      g.text(xF + 32, 12, `${g.n(durch * durch * 100, 0)} % kommen durch`, { size: 4.2, bold: true });
    }
    g.text(14, 92, '$\\vec{E}$ und $\\vec{B}$ schwingen im Gleichtakt', { size: 4.2, bold: true, align: 'left' });
    g.text(14, 85, 'senkrecht zueinander und zur Richtung', { size: 3.4, c: 'soft', align: 'left' });
    g.dim(x0 + 4, 14, x0 + 4 + L, 14, '', 0);
    g.text(x0 + 4 + L / 2, 9.5, `$\\lambda$ = ${g.n(nm, 0)} nm`, { size: 4 });
    g.rect(x0 + 24 + L, 9.5, 8, 4.4, { fill: farbe, r: 1 });
    g.text(152, 92, `$f$ = ${g.n(299792.458 / nm, 0)} THz`, { size: 4.6, bold: true, c: 'electric', align: 'right' });
    return { look: 'Ein wechselndes elektrisches Feld erzeugt ein magnetisches und umgekehrt. So trägt sich die Welle selbst.' };
  },
};

export const ladeSzene = async (id: string): Promise<Scene | null> => (id === DIAGRAMM ? diagrammSzene : (matheSzene(id) ?? EIGENE[id] ?? loadScene(id)));
