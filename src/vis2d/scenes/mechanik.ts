import { ball, bars, bench, block, car, cart, coil, glass, liquid, person, pulley, rod, ruler, stand, tag, tree, weight, wheel } from '../parts';
import { clamp, curve, de, lerp, num, type Pt, RAD } from '../pen';
import { bodyPos, type Scenes, tx, txn } from './index';

/** Schrittweite, die runde Zahlen an der Skala ergibt. */
export function niceStep(span: number, count = 5): number {
  const raw = span / count;
  const p = 10 ** Math.floor(Math.log10(raw));
  return p * ([1, 2, 5, 10].find((q) => q * p >= raw) ?? 10);
}

/** Pfeil vom Grund einer Linie: F in Newton auf Zeichenlänge, gut lesbar begrenzt. */
const len = (v: number, k: number, max = 26): number => clamp(v * k, 0, max);

/** Halfpipe: Höhe über dem tiefsten Punkt wie in der Rechnung (y = 0,42 x²). */
const pipeY = (x: number): number => 0.42 * x * x;

// Spur des freien Falls in gleichen Zeitabständen, damit auch gebremster Fall stimmt
const fallTrace: { t: number; next: number; y: number[] } = { t: 0, next: 0, y: [] };

export const SCENES: Scenes = {
  'found-uniform-motion': (g, p, s) => {
    const [v1, v2, lead] = [num(p, 'v1', 5), num(p, 'v2', 3), num(p, 'lead', 30)];
    const { s1 = 0, s2 = lead, tMeet = -1, sMeet = 0 } = s.metrics;
    const X = (m: number) => 16 + m * 1.26;
    g.outdoors(68, 'gras');
    for (const [x, h] of [[-14, 15], [9, 12], [52, 16], [98, 13], [140, 17], [174, 14]]) tree(g, x, 67.5, h);
    // Straße mit zwei Spuren
    if (!g.print) g.fillBox(g.L, 13, g.R, 62, g.vgrad(62, 13, g.dark ? ['#3A3D42', '#2A2C30'] : ['#B4B8BD', '#9FA4AA']));
    for (const y of [13, 62]) g.line(g.L, y, g.R, y, g.dark ? '#D9D6CC' : '#FFFFFF', 0.5);
    g.line(g.L, 38.5, g.R, 38.5, g.dark ? '#D9D6CC' : '#FFFFFF', 0.5, { dash: [5, 4] });
    for (let m = 0; m <= 100; m += 10) {
      const x = X(m);
      if (x > g.R - 2) break;
      g.line(x, 13, x, m % 20 === 0 ? 10 : 11.4, 'soft', 0.3);
      if (m % 20 === 0) g.text(x, 7.4, `${m} m`, { size: 3.2, c: 'soft' });
    }
    if (tMeet > 0 && X(sMeet) < g.R - 4) {
      g.line(X(sMeet), 13, X(sMeet), 72, 'motion', 0.45, { dash: true });
      tag(g, X(sMeet), 75, `Treffpunkt nach ${g.n(tMeet, 0)} s`, 'motion');
    }
    const lane = (y: number, start: number, now: number, v: number, c: 'red' | 'blue', name: string, key: string) => {
      const ink = c === 'red' ? 'positive' : 'magnetic';
      // Bodenmarken im Zwei-Sekunden-Takt
      for (let k = 0; k * 2 <= s.time + 1e-6 && start + v * k * 2 <= now + 0.01 && v > 0; k++) g.circle(X(start + v * k * 2) - 7, y - 2.6, 0.9, { fill: ink });
      const x = X(now);
      if (x - 8 > g.R) return;
      car(g, x - 7, y, 15, c, { s: now * 1.26 });
      g.text(x - 7, y + 8.6, name, { size: 3.6, bold: true });
      const L = v * 2.3;
      if (v > 0.1) g.arrow(x + 1.6, y + 2.6, L, 0, ink, '', { w: 1.1 });
      g.text(x + 6.4 + L, y + 2.6, `$v$ = ${g.n(v)} m/s`, { size: 3.4, c: ink, align: 'left', bold: true });
      g.handle(x + 1.6 + L, y + 2.6, 1.8, 'x', (hx) => ({ [key]: (hx - x - 1.6) / 2.3 }));
    };
    lane(45, 0, s1, v1, 'red', 'A', 'v1');
    lane(20.5, lead, s2, v2, 'blue', 'B', 'v2');
    return {
      look: 'Alle 2 Sekunden fällt ein Punkt auf die Straße. Gleiche Abstände heißen: gleiches Tempo.',
      calc: `s_A = v_A \\cdot t = ${tx(v1)}\\,\\tfrac{m}{s} \\cdot ${tx(s.time)}\\,s = ${tx(s1)}\\,m`,
    };
  },

  'ef-track': (g, p, s) => {
    const [mh, mc, mu] = [num(p, 'hangMass', 0.25), num(p, 'mass', 1), num(p, 'mu')];
    const { a = 0, vx = 0, s: way = 0, fTension = 0 } = s.metrics;
    const y0 = 60;
    const d = clamp(way * 21, 0, 58);
    const x = 40 + d;
    bench(g, 5, 'boden');
    // Tisch
    block(g, 24, 30, 3.4, 50, 'wood', { side: true });
    block(g, 116, 30, 3.4, 50, 'wood', { side: true });
    block(g, (g.L + 122) / 2 - 2, y0 - 7, 126 - g.L, 4, 'wood');
    // Fahrbahn mit Luftlöchern
    block(g, 70, y0 - 2.2, 100, 5, 'alu', { r: 0.6 });
    for (let q = 24; q < 118; q += 4) g.circle(q, y0 - 1.6, 0.35, { fill: '#59616A' });
    if (mu < 0.005) for (let q = 0; q < 6; q++) g.line(x - 9 + q * 3.6, y0 + 0.7, x - 9.6 + q * 3.6, y0 + 1.9, 'magnetic', 0.25, { a: 0.7 });
    ruler(g, 40, y0 - 4.9, 63, 'right', { to: 3, step: 1, minor: 0.25, unit: 'm', w: 4 });
    // Seil, Rolle, Gewicht
    rod(g, 119, y0 - 2, 126, y0 + 2.6, 1.2, 'dark');
    const wy = y0 - 6 - d;
    g.line(x + 11, y0 + 6.1, 126, y0 + 6.1, 'soft', 0.4);
    g.line(129.4, y0 + 2.6, 129.4, wy + 1, 'soft', 0.4);
    pulley(g, 126, y0 + 2.7, 3.4, -d / 3.4);
    if (mh > 0) weight(g, 129.4, wy + 1, 7 + mh * 3, '', 'brass');
    // Gleiter
    block(g, x, y0 + 4.4, 22, 6, 'red', { r: 1 });
    g.text(x, y0 + 4.4, `${de(mc, 2)} kg`, { size: 3.4, bold: true, c: '#ffffff', halo: false });
    block(g, x, y0 + 9.4, 1.6, 4, 'dark', { r: 0.2 });
    if (mh > 0) g.text(136, wy - 6, `${de(mh, 2)} kg`, { size: 3.6, bold: true, align: 'left' });
    // Pfeile
    g.arrow(129.4, wy - 9 - mh * 2.4, 0, -len(mh * 9.81, 3.2, 20), 'neutral', '$F_G$', { at: [137, wy - 14 - mh * 3] });
    g.arrow(x + 11.5, y0 + 13, len(fTension, 5, 26), 0, 'forceEl', '$F_{Seil}$');
    if (vx > 0.02) g.arrow(x - 6, y0 + 20, len(vx, 7, 30), 0, 'motion', '$v$');
    // Was zieht, was wird bewegt
    if (!g.hide) {
      g.text(70, 40, 'Es zieht nur das kleine Gewicht.', { size: 3.8, c: 'soft' });
      g.text(70, 33, `Bewegt werden aber beide: ${de(mc + mh, 2)} kg`, { size: 3.8, bold: true });
      g.text(70, 25, `$a$ = ${de(a, 2)} m/s²`, { size: 5, bold: true, c: 'motion' });
    }
    return {
      look: 'Das Gewicht zieht am Seil. Je schwerer der Gleiter, desto träger kommt alles in Fahrt.',
      calc: mu > 0.001 ? `a = \\frac{(m_G - \\mu\\, m_W)\\, g}{m_W + m_G} = ${tx(a, 2)}\\,\\tfrac{m}{s^2}` : `a = \\frac{m_G \\cdot g}{m_W + m_G} = \\frac{${tx(mh, 2)} \\cdot 9{,}81}{${tx(mc + mh, 2)}} = ${tx(a, 2)}\\,\\tfrac{m}{s^2}`,
    };
  },

  'ef-fall': (g, p, s) => {
    const h0 = Math.max(0.5, num(p, 'height', 5));
    const grav = num(p, 'gravity', 9.81);
    const medium = String(p.medium);
    const { y = h0, v = 0, aNow = grav, fallen = 0, floats = 0 } = s.metrics;
    const [B, T] = [10, 90];
    const Y = (m: number) => B + (m / h0) * (T - B - 8) + 3.4;
    bench(g, B - 1.5, 'tisch');
    // Fallrohr
    const tint = { vacuum: '#9CC7E6', helium: '#F3D9A0', air: '#BFD7E6', co2: '#C9C6BD', water: '#3E8EC9' }[medium] ?? '#9CC7E6';
    if (medium === 'water') liquid(g, 57, B - 1, 83, T, '#3E8EC9');
    glass(g, 70, (B + T) / 2, 26, T - B + 2, { tint: tint as `#${string}`, r: 2 });
    block(g, 70, B - 0.2, 30, 3, 'dark');
    block(g, 70, T + 1.4, 30, 3.4, 'dark');
    ruler(g, 47, Y(0) - 3.4, Y(h0) - Y(0), 'up', { to: h0, step: niceStep(h0, 5), unit: 'm', digits: h0 < 4 ? 1 : 0, w: 6 });
    // Stroboskop: Bilder in gleichen Zeitabständen
    const dt = Math.sqrt((2 * h0) / grav) / 7;
    if (s.time < fallTrace.t) Object.assign(fallTrace, { next: 0, y: [] });
    fallTrace.t = s.time;
    if (s.time >= fallTrace.next) {
      fallTrace.y.push(y);
      fallTrace.next = s.time + dt;
      if (fallTrace.y.length > 14) fallTrace.y.shift();
    }
    const ghosts = fallTrace.y.length > 2 ? fallTrace.y : Array.from({ length: 8 }, (_, k) => h0 - 0.5 * grav * (dt * k) ** 2).filter((q) => q > y);
    const mat = ({ steel: 'steel', alu: 'alu', wood: 'wood', cork: 'yellow' } as const)[String(p.bodyMaterial) as 'steel'] ?? 'steel';
    for (const q of ghosts) if (Math.abs(q - y) * 14 > 1.5) ball(g, 70, Y(q), 3.2, mat, 0.28);
    ball(g, 70, Y(y), 3.4, mat);
    if (v > 0.05) g.arrow(77, Y(y), 0, -len(v, 2.4, Y(y) - B), 'motion', '$v$', { at: [81, Y(y) - len(v, 2.4, Y(y) - B) / 2] });
    // Weg neben dem Rohr
    g.line(84, Y(h0), 104, Y(h0), 'faint', 0.25, { dash: true });
    g.line(84, Y(y), 104, Y(y), 'faint', 0.25, { dash: true });
    g.dim(98, Y(y), 98, Y(h0), `$s$ = ${g.n(fallen, 2)} m`, -4);
    g.text(118, 34, `$v$ = ${g.n(v)} m/s`, { size: 5, bold: true, c: 'motion', align: 'left' });
    g.text(118, 26, `$a$ = ${g.n(aNow, 2)} m/s²`, { size: 4.2, c: 'neutral', align: 'left' });
    g.text(30, 52, { vacuum: 'Vakuum', helium: 'Helium', air: 'Luft', co2: 'CO₂', water: 'Wasser' }[medium] ?? '', { size: 4.6, bold: true, c: 'soft' });
    return {
      look: floats > 0.5 ? 'Der Auftrieb ist größer als die Gewichtskraft: Der Körper steigt oder schwimmt.' : medium === 'vacuum' ? 'Die blassen Kugeln haben gleiche Zeitabstände. Die Lücken wachsen, also wird die Kugel immer schneller.' : 'Hier bremst das Medium mit. Vergleiche mit Vakuum: Dort fallen alle Körper gleich.',
      calc: medium === 'vacuum' ? `v = g \\cdot t = ${tx(grav, 2)} \\cdot ${tx(s.time, 2)} = ${tx(grav * s.time)}\\,\\tfrac{m}{s}` : `a = ${tx(aNow, 2)}\\,\\tfrac{m}{s^2} \\;<\\; g = ${tx(grav, 2)}\\,\\tfrac{m}{s^2}`,
    };
  },

  'ef-throw': (g, p, s) => {
    const d = (s.view2D as { throwData?: { points: Pt[]; xNow: number; yNow: number; vx: number; vy: number } })?.throwData;
    const [v0, ang, h0, grav, drag] = [num(p, 'v0', 12), num(p, 'angleDeg', 35), num(p, 'height', 2.5), num(p, 'gravity', 9.81), num(p, 'dragCoeff')];
    const { range = 0, vacRange = 0, maxH = h0 } = s.metrics;
    const x0 = 24;
    const y0 = 16;
    const k = Math.min(118 / Math.max(vacRange, range, 6), 62 / Math.max(maxH, h0, 2.5));
    const P = (x: number, y: number): Pt => [x0 + x * k, y0 + y * k];
    g.outdoors(y0, 'gras');
    for (const [x, h] of [[-10, 16], [150, 14], [172, 18]]) tree(g, x, y0, h);
    const st = niceStep(118 / k, 6);
    for (let m = 0; x0 + m * k < g.R - 6; m += st) {
      g.line(x0 + m * k, y0, x0 + m * k, y0 - 1.6, 'ink', 0.3);
      g.text(x0 + m * k, y0 - 4.6, `${de(m, st < 1 ? 1 : 0)}${m === 0 ? ' m' : ''}`, { size: 3.1, c: 'soft' });
    }
    // Turm und Abschussrohr
    if (h0 * k > 1.5) {
      block(g, x0 - 4, y0 + (h0 * k) / 2 - 1.6, 9, Math.max(0.2, h0 * k - 3), g.dark ? '#6B6459' : '#B9B2A3', { side: true, r: 0.3 });
    }
    const c = Math.cos(ang * RAD);
    const sn = Math.sin(ang * RAD);
    // Ideale Bahn ohne Luft
    const t0 = (v0 * sn + Math.sqrt((v0 * sn) ** 2 + 2 * grav * h0)) / grav;
    const ideal = curve((t) => P(v0 * c * t * t0, h0 + v0 * sn * t * t0 - 0.5 * grav * (t * t0) ** 2), 60);
    g.path(ideal, { c: drag > 0 ? 'faint' : 'electric', w: 0.5, dash: drag > 0 ? true : [2.4, 1.6] });
    if (drag > 0) {
      const real: Pt[] = [P(0, h0)];
      let [x, y, ux, uy] = [0, h0, v0 * c, v0 * sn];
      const dt = t0 / 240;
      const [q, wind] = [drag / num(p, 'mass', 1), num(p, 'wind')];
      for (let i = 0; i < 700 && y >= 0; i++) {
        const rel = Math.hypot(ux - wind, uy);
        ux -= q * rel * (ux - wind) * dt;
        uy -= (grav + q * rel * uy) * dt;
        x += ux * dt;
        y += uy * dt;
        if (i % 6 === 0 || y < 0) real.push(P(x, Math.max(0, y)));
      }
      g.path(real, { c: 'electric', w: 0.65 });
      if (vacRange > range * 1.06) g.text(P(vacRange, 0)[0] + 2, y0 + 8, 'ohne Luft', { size: 3.2, c: 'soft', align: 'left' });
    }
    const [mx, my] = P(0, h0);
    g.at(mx, my, ang, () => {
      block(g, 1, 0, 11, 4.4, 'dark', { r: 1 });
      block(g, 6, 0, 1.6, 5.4, 'steel', { r: 0.4 });
    });
    g.circle(mx - 2.6, my, 2.1, { fill: '#6B737D', c: '#3E454D', w: 0.3 });
    if (d) {
      const [bx, by] = P(d.xNow, Math.max(0, d.yNow));
      const kv = 17 / Math.max(6, v0);
      ball(g, bx, by, 1.9, 'yellow');
      g.arrow(bx, by, d.vx * kv, 0, 'magnetic', '$v_x$', { w: 0.7 });
      if (Math.abs(d.vy) > 0.2) g.arrow(bx, by, 0, d.vy * kv, 'forceEl', '$v_y$', { w: 0.7 });
      g.arrow(bx, by, d.vx * kv, d.vy * kv, 'motion', '', { w: 1 });
    }
    g.dim(x0, y0 - 9.5, x0 + range * k, y0 - 9.5, `Wurfweite ${g.n(range)} m`, -3.4);
    // Ziehen am Rohr: Richtung und Tempo
    const L = 9 + 20 * Math.sqrt(v0 / 100);
    if (Math.abs(ang) < 86) g.angle(mx, my, 9, 0, ang, `${de(ang, 0)}°`);
    g.arrow(mx + c * 7, my + sn * 7, c * (L - 7), sn * (L - 7), 'electric', '', { w: 0.8 });
    g.handle(mx + c * L, my + sn * L, 2, 'xy', (x, y) => ({
      angleDeg: Math.atan2(y - my, Math.max(0.1, x - mx)) / RAD,
      v0: clamp((Math.hypot(x - mx, y - my) - 9) / 20, 0.1, 1) ** 2 * 100,
    }));
    return {
      look: 'Waagerecht bleibt das Tempo gleich, senkrecht zieht die Schwerkraft. Zusammen ergibt das den Bogen.',
      calc: `v_x = v_0 \\cdot \\cos\\alpha = ${tx(v0)} \\cdot \\cos ${tx(ang, 0)}^\\circ = ${tx(v0 * c)}\\,\\tfrac{m}{s}`,
    };
  },

  'found-forces-3d': (g, p, s) => {
    const [f1, a1, f2, a2] = [num(p, 'f1N', 10), num(p, 'ang1Deg', 25), num(p, 'f2N', 8), num(p, 'ang2Deg', 110)];
    const { fResN = 0, resDeg = 0 } = s.metrics;
    const [cx, cy, R] = [62, 50, 44];
    const k = 31 / clamp(Math.max(f1, f2, fResN), 13, 40);
    const at = (f: number, a: number): Pt => [cx + f * k * Math.cos(a * RAD), cy + f * k * Math.sin(a * RAD)];
    // Runder Krafttisch mit Gradskala, von oben
    g.shadow(cx, cy - 3, R * 1.12, R * 1.06, 0.4);
    g.circle(cx, cy, R, { fill: g.radial(cx, cy, R, g.print ? ['#ffffff', '#f4f4f1'] : g.dark ? ['#3B3833', '#312E2A', '#26241F'] : ['#FFFFFF', '#F1EFE9', '#DEDBD2'], cx - 14, cy + 16), c: '#8D959E', w: 1.3 });
    for (let a = 0; a < 360; a += 10) {
      const [q, r] = [Math.cos(a * RAD), Math.sin(a * RAD)];
      const l = a % 30 === 0 ? 3 : 1.6;
      g.line(cx + q * (R - 1.4), cy + r * (R - 1.4), cx + q * (R - 1.4 - l), cy + r * (R - 1.4 - l), 'faint', 0.25);
      if (a % 90 === 0) g.text(cx + q * (R - 6.6), cy + r * (R - 6.6), `${a}°`, { size: 2.8, c: 'faint', halo: false });
    }
    // Seile über Rollen am Rand
    const rope = (a: number, f: number, t: string, c: 'electric' | 'magnetic' | 'neutral') => {
      const [q, r] = [Math.cos(a * RAD), Math.sin(a * RAD)];
      g.line(cx, cy, cx + q * (R + 1), cy + r * (R + 1), 'soft', 0.4);
      g.at(cx + q * (R + 1.4), cy + r * (R + 1.4), a, () => block(g, 0.6, 0, 3.6, 5, 'steel', { r: 0.8 }));
      g.text(cx + q * (R + 9.5), cy + r * (R + 6.4), t, { size: 3.3, c, bold: true });
      void f;
    };
    rope(a1, f1, `${g.n(f1)} N`, 'electric');
    rope(a2, f2, `${g.n(f2)} N`, 'magnetic');
    if (p.showEquilibrant) rope(resDeg + 180, fResN, `${g.n(fResN)} N`, 'neutral');
    const [A, B, C] = [at(f1, a1), at(f2, a2), at(fResN, resDeg)];
    g.path([[cx, cy], A, C, B], { fill: 'lorentz', a: 0.09, close: true });
    g.line(...A, ...C, 'magnetic', 0.4, { dash: true });
    g.line(...B, ...C, 'electric', 0.4, { dash: true });
    if (p.showEquilibrant) g.arrow(cx, cy, cx - C[0], cy - C[1], 'neutral', '', { w: 1, a: 0.8 });
    g.arrow(cx, cy, A[0] - cx, A[1] - cy, 'electric', '$F_1$', { w: 1.3, gap: 4.4 });
    g.arrow(cx, cy, B[0] - cx, B[1] - cy, 'magnetic', '$F_2$', { w: 1.3, gap: 4.4 });
    if (fResN > 0.1) g.arrow(cx, cy, C[0] - cx, C[1] - cy, 'lorentz', '$F_{ges}$', { w: 1.6 });
    g.circle(cx, cy, 2, { c: '#C6CCD2', w: 1 });
    const set = (key: string, ang: string) => (x: number, y: number) => ({ [key]: Math.hypot(x - cx, y - cy) / k, [ang]: Math.atan2(y - cy, x - cx) / RAD });
    g.handle(...A, 2.2, 'xy', set('f1N', 'ang1Deg'));
    g.handle(...B, 2.2, 'xy', set('f2N', 'ang2Deg'));
    // Merksatz als Vergleich
    const x = 126;
    g.text(x, 74, `$F_1$ = ${g.n(f1)} N`, { size: 4.4, c: 'electric', align: 'left', bold: true });
    g.text(x, 66, `$F_2$ = ${g.n(f2)} N`, { size: 4.4, c: 'magnetic', align: 'left', bold: true });
    g.line(x, 60.5, x + 32, 60.5, 'soft', 0.4);
    g.text(x, 54.6, `$F_{ges}$ = ${g.n(fResN)} N`, { size: 5, c: 'lorentz', align: 'left', bold: true });
    if (!g.hide && f1 + f2 - fResN > 0.15) g.text(x, 46.5, `und nicht ${de(f1 + f2)} N`, { size: 3.5, c: 'soft', align: 'left' });
    return {
      look: 'Zieh an den Pfeilspitzen. Kräfte addiert man mit Pfeilen, nicht nur mit Zahlen.',
      calc: `F_{ges} = \\sqrt{F_x^2 + F_y^2} = \\sqrt{${tx(fResN * Math.cos(resDeg * RAD))}^2 + ${tx(fResN * Math.sin(resDeg * RAD))}^2} = ${tx(fResN)}\\,N`,
    };
  },

  'found-hooke': (g, p, s) => {
    const [mG, D] = [num(p, 'massG', 200), num(p, 'springD', 40)];
    const { F = 0, sEq = 0, sNow = 0, elastic = 1 } = s.metrics;
    const top = 88;
    const free = top - 20; // Ende der unbelasteten Feder; 1 Einheit = 1 cm
    bench(g, 7);
    stand(g, 22, 7, 86, 26);
    rod(g, 20, top + 2, 108, top + 2, 2, 'steel', 'round');
    block(g, 22, top + 2, 4.4, 4.4, 'dark');
    const wire = 0.55 + D * 0.006;
    const hang = (x: number, ext: number, m: number, a: number) => {
      g.ctx.globalAlpha = a;
      coil(g, x, top + 1, x, free - ext, 13, 3.4, wire, elastic < 0.5 && ext > 30 ? 'red' : 'steel');
      if (m > 0) weight(g, x, free - ext, 6.4 + m / 90, `${de(m, 0)} g`, 'brass');
      g.ctx.globalAlpha = 1;
    };
    hang(40, 0, 0, 0.75);
    hang(64, (sEq * 100) / 2, mG / 2, 0.6);
    const y = free - sNow * 100;
    hang(96, sNow * 100, mG, 1);
    g.line(33, free, 118, free, 'soft', 0.3, { dash: true });
    if (mG > 0) g.line(40, free, 96, free - sEq * 100, 'electric', 0.45, { dash: [2.2, 1.4] });
    ruler(g, 112, free, Math.max(20, Math.min(56, free - 10)), 'down', { to: Math.max(20, Math.min(56, free - 10)), step: 10, unit: 'cm', w: 5.6 });
    g.line(99, y, 112, y, 'electric', 0.4);
    // Kräfte in Ruhe gleich groß
    const L = len(F, 3.6, 18);
    if (F > 0.05) {
      g.arrow(96, y - 11 - mG / 110, 0, -L, 'neutral', '$F_G$', { at: [103, y - 12 - mG / 110 - L * 0.7] });
      g.arrow(88.4, y - 6, 0, L, 'forceEl', '$F_{Feder}$', { at: [86, y - 6 + L * 0.5], align: 'right' });
    }
    g.text(124, 56, `$F$ = ${g.n(F, 2)} N`, { size: 4.8, bold: true, c: 'neutral', align: 'left' });
    g.text(124, 47.5, `$s$ = ${g.n(sEq * 100)} cm`, { size: 4.8, bold: true, c: 'electric', align: 'left' });
    if (mG > 0) {
      g.text(40, free - 5, 'leer', { size: 3.2, c: 'soft' });
      g.text(64, free - (sEq * 100) / 2 - 15, 'halbe Last', { size: 3.2, c: 'soft' });
    }
    g.handle(96, y - 7.4, 4.6, 'y', (_x, hy) => ({ massG: (((free - hy - 7.4) / 100) * D * 1000) / 9.81 }));
    return {
      look: elastic < 0.5 ? 'Überdehnt! Diese Feder kommt nicht mehr ganz zurück, das Gesetz gilt nicht mehr.' : 'Doppelte Last, doppelte Dehnung: Die Federenden liegen auf einer geraden Linie.',
      calc: `s = \\frac{F}{D} = \\frac{${tx(F, 2)}\\,N}{${tx(D, 0)}\\,N/m} = ${tx(sEq * 100)}\\,cm`,
    };
  },

  'found-lever-torque': (g, p, s) => {
    const [m1, r1, m2, r2] = [num(p, 'm1Kg', 4), num(p, 'r1M', 1.2), num(p, 'm2Kg', 6), num(p, 'r2M', 0.8)];
    const { tau1Nm = 0, tau2Nm = 0 } = s.metrics;
    const diff = tau1Nm - tau2Nm;
    const eq = Math.abs(diff) < 0.6;
    const tilt = eq ? 0 : clamp(diff / 90, -1, 1) * 10 + Math.sign(diff) * 1.5;
    const [cx, cy, k] = [80, 48, 27];
    bench(g, 7);
    g.shadow(cx, 7, 24, 1.8);
    g.path([[cx, cy + 1], [cx - 9, 8], [cx + 9, 8]], { fill: g.grad(cx - 9, 0, cx + 9, 0, ['#8D959E', '#C6CCD2', '#6B737D']), c: '#3E454D', w: 0.3, close: true });
    block(g, cx, 8, 26, 2.4, 'dark');
    // Kraft mal Hebelarm als Fläche über dem Balken
    const kf = 2.9;
    const area = (x: number, w: number, m: number, c: 'electric' | 'magnetic', t: string) => {
      const h = m * kf;
      g.rect(x + w / 2, cy + 7 + h / 2, Math.abs(w), h, { fill: c, a: 0.2, c, w: 0.35, r: 0.4 });
      g.text(x + w / 2, cy + 7 + h / 2, t, { size: 4, bold: true, c, halo: false });
    };
    area(cx, -r1 * k, m1, 'electric', `${g.n(tau1Nm)} N·m`);
    area(cx, r2 * k, m2, 'magnetic', `${g.n(tau2Nm)} N·m`);
    g.text(cx, 95, eq ? 'Gleiche Fläche: im Gleichgewicht' : diff > 0 ? 'Links ist die Fläche größer: kippt nach links' : 'Rechts ist die Fläche größer: kippt nach rechts', { size: 4.2, bold: true, c: eq ? 'motion' : 'lorentz' });
    // Balken mit Löchern
    g.at(cx, cy, tilt, () => {
      block(g, 0, 0, 116, 3.4, 'wood', { r: 0.8 });
      for (let i = -10; i <= 10; i++) if (i) g.circle(i * 0.2 * k, 0, 0.6, { fill: '#5E3E1D' });
    });
    g.circle(cx, cy, 1.9, { fill: '#C6CCD2', c: '#3E454D', w: 0.4 });
    const load = (r: number, m: number, c: 'electric' | 'magnetic', t: string, key: string) => {
      const x = cx + r * k * Math.cos(tilt * RAD);
      const y = cy + r * k * Math.sin(tilt * RAD);
      const size = 7 + Math.sqrt(m) * 2.1;
      g.line(x, y, x, y - 5, 'soft', 0.5);
      weight(g, x, y - 4, size, `${de(m)} kg`, 'brass');
      const top = y - 8.4 - size * 0.84;
      g.arrow(x, top, 0, -clamp(m * 1.25, 2.6, top - 8.5), c, t, { at: [x + (r < 0 ? -8.4 : 8.4), top - 3], w: 1.1 });
      g.handle(x, y - 8 - size * 0.42, size * 0.55, 'x', (hx) => ({ [key]: Math.abs(hx - cx) / k }));
    };
    load(-r1, m1, 'electric', '$F_1$', 'r1M');
    load(r2, m2, 'magnetic', '$F_2$', 'r2M');
    g.dim(cx - r1 * k, cy + 4.6, cx, cy + 4.6, '', 0);
    g.dim(cx, cy + 4.6, cx + r2 * k, cy + 4.6, '', 0);
    return {
      look: 'Zieh die Gewichte am Balken hin und her. Es zählt immer Kraft mal Hebelarm.',
      calc: `F_1 \\cdot r_1 = ${tx(tau1Nm)}\\,N\\,m \\;${eq ? '=' : diff > 0 ? '>' : '<'}\\; F_2 \\cdot r_2 = ${tx(tau2Nm)}\\,N\\,m`,
    };
  },

  'ef-incline': (g, p, s) => {
    const [deg, m, pull] = [num(p, 'angle', 28), num(p, 'mass', 2), num(p, 'pullForce')];
    const { fh = 0, fn = 0, fr = 0, a = 0, sticks = 0 } = s.metrics;
    const c = Math.cos(deg * RAD);
    const sn = Math.sin(deg * RAD);
    const Lr = Math.min(104 / c, 74 / sn);
    const [x0, y0] = [142, 11];
    bench(g, y0 - 1);
    const top: Pt = [x0 - Lr * c, y0 + Lr * sn];
    g.shadow((x0 + top[0]) / 2, y0 - 1, (Lr * c) / 1.8, 2);
    g.path([[x0, y0], top, [top[0], y0]], { fill: g.print ? '#F0EEE8' : g.grad(top[0], y0 + 20, x0, y0, g.dark ? ['#6F5636', '#4B3A26'] : ['#E5CDA3', '#C9A875']), c: '#5E3E1D', w: 0.4, close: true });
    g.line(...top, x0, y0, g.dark ? '#D9B27C' : '#8F6335', 0.9);
    g.angle(x0, y0, 17, 180 - deg, 180, `${de(deg, 0)}°`);
    const [bx] = bodyPos(s, 'block');
    const u = clamp((bx / Math.max(0.3, c) + 1.35) / 3.1, 0, 1);
    const q = lerp(0.2, 0.74, u);
    const size = 11 + Math.sqrt(m) * 1.6;
    const [px, py] = [lerp(top[0], x0, q), lerp(top[1], y0, q)];
    const [mx, my] = [px + sn * size * 0.36, py + c * size * 0.36];
    g.at(px, py, -deg, () => {
      block(g, 0, size * 0.36, size, size * 0.72, 'red', { r: 0.9 });
    });
    // Alle Kräfte im gleichen Maßstab
    const fg = m * 9.81;
    const k = 30 / Math.max(14, fg, fr, pull);
    const down: Pt = [c, -sn];
    const nrm: Pt = [sn, c];
    // Zerlegung der Gewichtskraft
    g.line(mx, my - fg * k, mx + down[0] * fh * k, my + down[1] * fh * k, 'faint', 0.3, { dash: true });
    g.line(mx, my - fg * k, mx - nrm[0] * fn * k, my - nrm[1] * fn * k, 'faint', 0.3, { dash: true });
    g.arrow(mx, my, -nrm[0] * fn * k, -nrm[1] * fn * k, 'neutral', '', { w: 0.6, a: 0.55 });
    g.arrow(mx, my, 0, -fg * k, 'neutral', '$F_G$', { w: 1.1 });
    g.arrow(mx, my, down[0] * fh * k, down[1] * fh * k, 'lorentz', '$F_H$', { w: 1.3 });
    g.arrow(px + nrm[0] * size * 0.74, py + nrm[1] * size * 0.74, nrm[0] * fn * k * 0.62, nrm[1] * fn * k * 0.62, 'magnetic', '$F_N$', { w: 1 });
    if (fr > 0.05) g.arrow(px - (c * size) / 2, py + (sn * size) / 2 + 1, -down[0] * fr * k, -down[1] * fr * k, 'electric', '$F_R$', { w: 1.2 });
    if (pull > 0.1) {
      const pa = (180 - deg - num(p, 'pullAngle')) * RAD;
      g.arrow(mx, my, Math.cos(pa) * pull * k, Math.sin(pa) * pull * k, 'forceEl', '$F_{Zug}$', { w: 1.1 });
    }
    const still = sticks > 0.5;
    tag(g, 124, 88, still ? 'haftet' : a >= 0 ? 'rutscht' : 'wird hochgezogen', still ? 'motion' : 'lorentz');
    if (!g.hide) g.text(124, 79, still ? 'Reibung hält die Kiste fest' : `$a$ = ${de(a, 2)} m/s²`, { size: 4.2, bold: !still, c: still ? 'soft' : 'ink' });
    g.handle(...top, 2, 'y', (_x, hy) => ({ angle: Math.atan2(hy - y0, 104) / RAD }));
    return {
      look: still ? 'Die Haftreibung ist noch so groß wie der Hangabtrieb. Mach die Rampe steiler, bis die Kiste rutscht.' : 'Nur ein Teil der Gewichtskraft zeigt den Hang hinunter: der Hangabtrieb.',
      calc: `F_H = m\\, g \\cdot \\sin\\alpha = ${tx(m)} \\cdot 9{,}81 \\cdot \\sin ${tx(deg, 0)}^\\circ = ${tx(fh)}\\,N`,
    };
  },

  'found-energy-skate': (g, p, s) => {
    const { ePotJ = 0, eKinJ = 0, eThermJ = 0, eTotJ = 1, vNow = 0 } = s.metrics;
    const d = (s.view2D as { foundEnergySkate2d?: { xPos: number } })?.foundEnergySkate2d;
    const x = d?.xPos ?? 0;
    const start = num(p, 'startX', 2.2);
    const kx = 18.4;
    const [cx, y0] = [58, 14];
    const P = (q: number): Pt => [cx + q * kx, y0 + pipeY(q) * kx];
    bench(g, y0 - 4, 'boden');
    const sky = String(p.planet);
    if (sky !== 'earth') g.text(cx, 93, sky === 'moon' ? 'auf dem Mond' : 'auf dem Jupiter', { size: 4, c: 'soft', bold: true });
    // Halfpipe als massive Bahn
    const track = curve((t) => P(lerp(-2.62, 2.62, t)), 48);
    g.path([...track, [cx + 2.62 * kx, y0 - 4], [cx - 2.62 * kx, y0 - 4]], { fill: g.print ? '#F0EEE8' : g.vgrad(74, y0, g.dark ? ['#5B4B38', '#33291E'] : ['#E8D3AC', '#CBAE7E']), c: '#5E3E1D', w: 0.3, close: true });
    g.path(track, { c: g.dark ? '#E2BE8E' : '#8F6335', w: 1 });
    // Starthöhe
    const [, sy] = P(start);
    g.line(cx - 2.6 * kx, sy, cx + 2.6 * kx, sy, 'electric', 0.35, { dash: true });
    g.text(cx, sy + 3.2, 'Starthöhe', { size: 3.2, c: 'electric' });
    // Skater
    const [sx, py] = P(x);
    const slope = Math.atan(0.84 * x) / RAD;
    g.dim(cx - 2.86 * kx, y0, cx - 2.86 * kx, py, '$h$', 3);
    g.line(cx - 2.86 * kx, py, sx, py, 'faint', 0.22, { dash: true });
    g.at(sx, py, slope, () => {
      for (const w of [-2.6, 2.6]) wheel(g, w, 1.3, 1, 0, 0.5);
      block(g, 0, 2.7, 9, 0.9, 'red', { r: 0.4 });
      person(g, 0, 3, clamp(13 * Math.cbrt(num(p, 'massKg', 25) / 25), 9, 19), 'ink', 38);
    });
    if (vNow > 0.15) {
      const dir = skateDir(s.time, x);
      const [ux, uy] = [Math.cos(slope * RAD), Math.sin(slope * RAD)];
      g.arrow(sx - uy * 9 + ux * 5 * dir, py + ux * 9 + uy * 5 * dir, ux * vNow * 2.4 * dir, uy * vNow * 2.4 * dir, 'motion', '$v$');
    }
    bars(g, 112, 18, 44, 58, eTotJ, [
      { t: '$E_{pot}$', v: ePotJ, c: 'electric', s: `${g.n(ePotJ, 0)} J` },
      { t: '$E_{kin}$', v: eKinJ, c: 'motion', s: `${g.n(eKinJ, 0)} J` },
      { t: 'Wärme', v: eThermJ, c: 'lorentz', s: `${g.n(eThermJ, 0)} J` },
    ]);
    g.text(137, 88, `Summe: ${g.n(eTotJ, 0)} J`, { size: 4, bold: true });
    const [hx] = P(-start);
    g.handle(hx, sy + 1.4, 2.4, 'x', (q) => ({ startX: Math.abs(q - cx) / kx }));
    return {
      look: num(p, 'friction') > 0 ? 'Reibung macht aus Bewegung Wärme. Die Summe bleibt, aber die Starthöhe wird nicht mehr erreicht.' : 'Höhe wird zu Tempo und wieder zu Höhe. Ohne Reibung kommt der Skater genau auf Starthöhe zurück.',
      calc: `E_{Lage} + E_{Bew} + W = ${tx(ePotJ, 0)} + ${tx(eKinJ, 0)} + ${tx(eThermJ, 0)} = ${tx(ePotJ + eKinJ + eThermJ, 0)}\\,J`,
    };
  },

  'ef-collision': (g, p, s) => {
    const [m1, m2, u1, u2, e] = [num(p, 'm1', 1.5), num(p, 'm2', 2), num(p, 'v1', 3.2), num(p, 'v2', -1), num(p, 'restitution', 1)];
    const hit = (s.metrics.collided ?? 0) > 0.5;
    const [x1] = bodyPos(s, 'cart-1');
    const [x2] = bodyPos(s, 'cart-2');
    const X = (q: number) => 80 + q * 19;
    const vs = (m1 * u1 + m2 * u2) / (m1 + m2);
    const v1 = hit ? vs - (e * m2 * (u1 - u2)) / (m1 + m2) : u1;
    const v2 = hit ? vs + (e * m1 * (u1 - u2)) / (m1 + m2) : u2;
    const y = 56;
    // Schiene
    block(g, 80, y - 1.6, g.R - g.L, 3.2, 'alu', { r: 0 });
    block(g, 80, y - 4.4, g.R - g.L, 2.4, 'dark', { r: 0 });
    const w1 = 13 + m1 * 2.2;
    const w2 = 13 + m2 * 2.2;
    const gap = Math.max(0, (w1 + w2) / 2 - (X(x2) - X(x1)));
    const [c1, c2] = [X(x1) - gap / 2, X(x2) + gap / 2];
    cart(g, c1, y, w1, 'yellow', '', c1);
    cart(g, c2, y, w2, 'blue', '', c2);
    // Puffer: Feder bei elastisch, Knete bei unelastisch
    if (e > 0.5) coil(g, c2 - w2 / 2, y + 5.4, c2 - w2 / 2 - 3.4, y + 5.4, 3, 1.2, 0.35, 'steel', { ends: false });
    else g.ellipse(c2 - w2 / 2 - 0.9, y + 5.4, 1.4, 2, { fill: '#D9669B' });
    g.text(c1, y + 5.6, `${de(m1)} kg`, { size: 3.4, bold: true, c: '#2A1D08', halo: false });
    g.text(c2, y + 5.6, `${de(m2)} kg`, { size: 3.4, bold: true, c: '#ffffff', halo: false });
    const kv = 6;
    g.arrow(c1, y + 14, v1 * kv, 0, 'electric', `$v_1$ = ${g.n(v1)}`, { at: [c1, y + 19], w: 1.2, size: 3.6 });
    g.arrow(c2, y + 14, v2 * kv, 0, 'magnetic', `$v_2$ = ${g.n(v2)}`, { at: [c2, y + 19], w: 1.2, size: 3.6 });
    g.text(80, 90, hit ? 'nach dem Stoß' : 'vor dem Stoß', { size: 4.8, bold: true, c: hit ? 'motion' : 'soft' });
    // Impulspfeile aneinandergehängt
    const all = [0, m1 * u1, m1 * u1 + m2 * u2, ...(hit ? [m1 * v1] : [])];
    const lo = Math.min(...all);
    const k = Math.min(8, 96 / Math.max(1, Math.max(...all) - lo));
    const ox = 54 - lo * k;
    const row = (yy: number, a: number, b: number, t: string) => {
      g.text(46, yy, t, { size: 3.8, align: 'right', bold: true });
      g.arrow(ox, yy + 1.7, a * k, 0, 'electric', '', { w: 1.4 });
      g.arrow(ox + a * k, yy - 1.9, b * k, 0, 'magnetic', '', { w: 1.4 });
    };
    g.line(ox, 40, ox, 12, 'faint', 0.3);
    row(33, m1 * u1, m2 * u2, 'Impuls vorher');
    if (hit) row(18, m1 * v1, m2 * v2, 'Impuls nachher');
    else g.text(46, 18, 'Impuls nachher', { size: 3.8, align: 'right', c: 'faint' });
    const end = ox + (m1 * u1 + m2 * u2) * k;
    g.line(end, 41, end, 11, 'lorentz', 0.5, { dash: true });
    g.text(end, 7.6, `$p_{ges}$ = ${g.n(s.metrics.pTot ?? 0, 2)} N·s`, { size: 3.8, c: 'lorentz', bold: true });
    return {
      look: 'Hänge die beiden Impulspfeile aneinander: Vorher und nachher enden sie an derselben Stelle.',
      calc: `p_{ges} = m_1 v_1 + m_2 v_2 = ${tx(m1)} \\cdot ${txn(v1)} + ${tx(m2)} \\cdot ${txn(v2)} = ${tx(m1 * v1 + m2 * v2, 2)}\\,N\\,s`,
    };
  },

  'ef-looping': (g, p, s) => {
    const d = (s.view2D as { looping?: { thetaRad: number; carX: number; carY: number; vMs: number; fNormalN: number; fGravityN: number; detached: boolean } })?.looping;
    const [hR, R] = [num(p, 'startHeightR', 2.65), num(p, 'radiusM', 10)];
    const { loopOk = 1, hMinR = 2.5 } = s.metrics;
    const y0 = 11;
    const k = 19.4; // eine Bahnbreite = Radius
    const cx = 92;
    const X = (r: number) => cx + r * k;
    const Y = (r: number) => y0 + r * k;
    g.outdoors(y0 - 1.6, 'gras');
    for (const [x, h] of [[136, 13], [154, 17], [176, 14], [-12, 15]]) tree(g, x, y0 - 1.6, h);
    const rampY = (u: number) => hR * (1 - u) ** 1.8;
    const ramp = curve((u) => [X(-2.4 + 2.4 * u), Y(rampY(u))], 40);
    // Stützen
    for (const u of [0, 0.12, 0.26, 0.42]) rod(g, X(-2.4 + 2.4 * u), y0 - 1.6, X(-2.4 + 2.4 * u), Y(rampY(u)), 1, 'steel');
    for (const q of [-1, 1]) rod(g, X(q), y0 - 1.6, X(q), Y(1), 1, 'steel');
    const rail = (pts: readonly Pt[], close = false) => {
      g.path(pts, { c: '#5E161D', w: 1.9, close });
      g.path(pts, { c: '#D44B52', w: 1.2, close });
      g.path(pts, { c: '#F7B9B4', w: 0.3, close });
    };
    rail([...ramp, [g.R + 2, y0]]);
    rail(curve((t) => [X(Math.sin(t * 2 * Math.PI)), Y(1 - Math.cos(t * 2 * Math.PI))], 60), true);
    // nötige Starthöhe
    g.line(X(-2.4) - 12, Y(hMinR), X(0.3), Y(hMinR), loopOk > 0.5 ? 'motion' : 'lorentz', 0.45, { dash: true });
    g.text(X(-1.25), Y(hMinR) + 3.6, `nötig: 2,5 · $R$${hMinR > 2.52 ? ' + Reibung' : ''}`, { size: 3.5, c: loopOk > 0.5 ? 'motion' : 'lorentz', bold: true });
    g.dim(X(-2.4) - 8, y0, X(-2.4) - 8, Y(hR), `${g.n(hR * R)} m`, 2.4);
    g.line(X(0), Y(1), X(0.71), Y(1.71), 'faint', 0.3);
    g.text(X(0.24), Y(1.52), `$R$ = ${de(R, 0)} m`, { size: 3.4, c: 'soft' });
    if (d) {
      const [px, py] = [X(d.carX / R), Y(d.carY / R)];
      const inLoop = d.thetaRad > 0.001 && !d.detached;
      const deg = d.detached ? 0 : inLoop ? d.thetaRad / RAD : d.carX < 0 ? Math.atan2(-hR * 1.8 * (1 - (d.carX / R + 2.4) / 2.4) ** 0.8, 2.4) / RAD : 0;
      g.at(px, py, deg, () => {
        block(g, 0, 3.2, 8.6, 3, 'blue', { r: 1 });
        for (const q of [-2.4, 2.4]) wheel(g, q, 1.3, 1.1);
        for (const q of [-1.8, 1.8]) g.circle(q, 5.6, 1, { fill: '#E9C9A6', c: '#5E3E1D', w: 0.2 });
      }, 1.15);
      const n: Pt = [-Math.sin(deg * RAD), Math.cos(deg * RAD)];
      const [ox, oy] = [px + n[0] * 3.4, py + n[1] * 3.4];
      const kf = 8 / Math.max(1, d.fGravityN);
      g.arrow(ox, oy, 0, -8, 'neutral', '$F_G$', { w: 1 });
      const fn = clamp(d.fNormalN * kf, 0, 34);
      if (fn > 0.5) g.arrow(ox, oy, n[0] * fn, n[1] * fn, 'magnetic', '$F_N$', { w: 1 });
      tag(g, X(0), Y(1) - 8, `${g.n(d.vMs * 3.6, 0)} km/h`, 'motion');
      if (d.detached) tag(g, X(0), 93, 'Der Wagen fällt aus der Bahn!', 'lorentz');
    }
    g.handle(X(-2.4), Y(hR) + 1, 2.2, 'y', (_x, y) => ({ startHeightR: (y - 1 - y0) / k }));
    return {
      look: loopOk > 0.5 ? 'Ganz oben drückt der Wagen noch gegen die Schiene. Zieh den Start tiefer und schau, wann er abstürzt.' : 'Zu tief gestartet: Oben reicht das Tempo nicht, die Schiene kann nicht ziehen, der Wagen fällt.',
      calc: `h_{min} = \\tfrac{5}{2} R = 2{,}5 \\cdot ${tx(R, 0)}\\,m = ${tx(2.5 * R)}\\,m \\quad (h = ${tx(hR * R)}\\,m)`,
    };
  },
};

// Bewegungsrichtung aus zwei aufeinanderfolgenden Bildern
const skate = { t: -1, x: 0, dir: 1 };
function skateDir(t: number, x: number): number {
  if (t !== skate.t) {
    if (Math.abs(x - skate.x) > 1e-4) skate.dir = x > skate.x ? 1 : -1;
    skate.t = t;
    skate.x = x;
  }
  return skate.dir;
}
