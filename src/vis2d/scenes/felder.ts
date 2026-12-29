import { along, bField, block, bulb, charge, coil, display, magnetBar, meter, plot, rod, stars, supply, tag, tree, wire } from '../parts';
import { clamp, curve, de, type Ink, lerp, mix, mod, num, type Pen, phase, type Pt, rnd, TAU } from '../pen';
import { bodyPos, type Scenes, tx } from './index';

type Hex = `#${string}`;
type Q = readonly [number, number, number];

const fieldAt = (qs: readonly Q[], x: number, y: number): Pt => {
  let [ex, ey] = [0, 0];
  for (const [a, b, q] of qs) {
    const [dx, dy] = [x - a, y - b];
    const r3 = (dx * dx + dy * dy + 0.4) ** 1.5;
    ex += (q * dx) / r3;
    ey += (q * dy) / r3;
  }
  return [ex, ey];
};
/** Feldlinie ab einem Startpunkt, bis sie eine Gegenladung trifft oder das Bild verlässt. */
function trace(g: Pen, qs: readonly Q[], x: number, y: number, dir: number, hit: number): Pt[] {
  const out: Pt[] = [[x, y]];
  for (let i = 0; i < 900; i++) {
    const [ax, ay] = fieldAt(qs, x, y);
    const m = Math.hypot(ax, ay) || 1;
    const [mx, my] = [x + ((ax / m) * dir * 0.45), y + ((ay / m) * dir * 0.45)];
    const [bx, by] = fieldAt(qs, mx, my);
    const n = Math.hypot(bx, by) || 1;
    x += (bx / n) * dir * 0.9;
    y += (by / n) * dir * 0.9;
    out.push([x, y]);
    if (x < g.L - 14 || x > g.R + 14 || y < g.B - 14 || y > g.T + 14) break;
    if (i > 6 && qs.some(([a, b, q]) => q * dir < 0 && Math.hypot(x - a, y - b) < hit)) break;
  }
  return out;
}
/** Kleine Pfeilspitze auf einer Linie. */
function tip(g: Pen, a: Pt, b: Pt, c: Ink, s = 1.5): void {
  const t = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const p = (d: number, w: number): Pt => [b[0] + d * Math.cos(t) - w * Math.sin(t), b[1] + d * Math.sin(t) + w * Math.cos(t)];
  g.path([p(s, 0), p(-s * 0.7, s * 0.75), p(-s * 0.7, -s * 0.75)], { fill: c, close: true });
}
function lines(g: Pen, qs: readonly Q[], start: readonly Q[], c: Ink, hit: number, w = 0.45, a = 0.9, free?: readonly [number, number, number, number]): void {
  for (const [x, y, dir] of start) {
    const pts = trace(g, qs, x, y, dir, hit);
    // Wo eine Beschriftung steht, setzt die Linie kurz aus
    const open = ([px, py]: Pt): boolean => !free || px < free[0] || px > free[2] || py < free[1] || py > free[3];
    let piece: Pt[] = [];
    for (const q of [...pts, null]) {
      if (q && open(q)) piece.push(q);
      else {
        if (piece.length > 1) g.path(piece, { c, w, a });
        piece = [];
      }
    }
    const seen = pts.filter(([px, py]) => px > g.L && px < g.R && py > g.B && py < g.T && open([px, py]));
    const m = Math.floor(seen.length * 0.5);
    if (seen.length > 14) tip(g, dir > 0 ? seen[m - 1] : seen[m + 1], seen[m], c);
  }
}
/** Eisenspäne oder Grießkörner richten sich im Feld aus. */
function grains(g: Pen, qs: readonly Q[], c: Ink, skip: (x: number, y: number) => boolean, n = 620): void {
  for (let i = 0; i < n; i++) {
    const [x, y] = [lerp(g.L, g.R, rnd(i, 3)), lerp(g.B, g.T, rnd(i, 7))];
    if (skip(x, y)) continue;
    const [ex, ey] = fieldAt(qs, x, y);
    const m = Math.hypot(ex, ey) || 1;
    const l = 1.1 + rnd(i, 9) * 0.8;
    g.line(x - (ex / m) * l, y - (ey / m) * l, x + (ex / m) * l, y + (ey / m) * l, c, 0.42, { a: 0.35 + clamp(m * 60, 0, 0.6) });
  }
}

export const SCENES: Scenes = {
  'em-coulomb': (g, p, s) => {
    const [q1, q2, d] = [num(p, 'q1', 4), num(p, 'q2', -4), num(p, 'distance', 3.2)];
    const { forceMicroN: F = 0, epsR = 1 } = s.metrics;
    const med = String(p.medium);
    const cm = 17;
    const [x1, x2, y] = [80 - (d * cm) / 2, 80 + (d * cm) / 2, 50];
    if (med !== 'vacuum' && !g.print) g.fillBox(g.L, g.B, g.R, g.T, med === 'oil' ? '#C9A227' : '#3E8EC9', 0.1);
    const qs: Q[] = [[x1, y, q1], [x2, y, q2]];
    const r = (q: number) => 4.4 + Math.abs(q) * 0.22;
    const start: Q[] = [];
    const from = (x: number, q: number): Q[] => {
      const n = 2 * Math.max(3, Math.round(Math.abs(q) * 1.3));
      return Array.from({ length: n }, (_, i) => {
        const a = ((i + 0.5) / n) * TAU;
        return [x + r(q) * Math.cos(a), y + r(q) * Math.sin(a), Math.sign(q)] as const;
      });
    };
    if (q1 * q2 < 0) {
      const [strong, weak] = Math.abs(q1) >= Math.abs(q2) ? ([[x1, q1], [x2, q2]] as const) : ([[x2, q2], [x1, q1]] as const);
      start.push(...from(...strong));
      // Manche Linien machen einen Bogen außerhalb des Bildes und kommen auf der anderen Seite wieder herein
      start.push(
        ...from(...weak).filter(([sx, sy, dir]) => {
          const [ex, ey] = trace(g, qs, sx, sy, dir, 4.6).at(-1)!;
          return ex < g.L || ex > g.R || ey < g.B || ey > g.T;
        })
      );
    } else {
      if (q1) start.push(...from(x1, q1));
      if (q2) start.push(...from(x2, q2));
    }
    if (med === 'oil') grains(g, qs, g.dark ? '#E4D9A8' : '#6B5A1E', (x, yy) => Math.hypot(x - x1, yy - y) < 7 || Math.hypot(x - x2, yy - y) < 7);
    else lines(g, qs, start, 'forceEl', 4.6, 0.45, 0.9, [58, 82, 102, 98]);
    for (const [x, q] of [[x1, q1], [x2, q2]] as const) {
      g.glow(x, y, 15, q > 0 ? 'positive' : 'electron', q ? 0.45 : 0);
      charge(g, x, y, r(q), q > 0 ? '+' : q < 0 ? '-' : '0');
      g.text(x, y - r(q) - 4.6, `${de(q, 0)} nC`, { size: 4, bold: true });
    }
    const len = F > 0 ? clamp(5 + Math.log10(1 + F) * 5.4, 5, 24) : 0;
    const out = q1 * q2 > 0 ? -1 : 1;
    if (len) {
      const room = out > 0 ? Math.min(len, (x2 - x1) / 2 - r(q1) - 2) : len;
      g.arrow(x1 + out * r(q1), y, out * room, 0, 'lorentz', '', { w: 1.5 });
      g.arrow(x2 - out * r(q2), y, -out * room, 0, 'lorentz', '', { w: 1.5 });
    }
    g.text(80, 93, `$F$ = ${g.n(F, F < 10 ? 1 : 0)} µN`, { size: 6, bold: true, c: 'lorentz' });
    g.text(80, 86, q1 * q2 > 0 ? 'Sie stoßen sich ab' : q1 * q2 < 0 ? 'Sie ziehen sich an' : 'Ohne Ladung keine Kraft', { size: 3.8, c: 'soft' });
    g.dim(x1, 14, x2, 14, `${g.n(d)} cm`, -4);
    g.handle(x1, y, r(q1) + 1.4, 'x', (x) => ({ distance: (2 * (80 - x)) / cm }));
    g.handle(x2, y, r(q2) + 1.4, 'x', (x) => ({ distance: (2 * (x - 80)) / cm }));
    return {
      look: med === 'oil' ? 'Grießkörner in Öl stellen sich im Feld auf wie Eisenspäne beim Magneten. So wird das Feld sichtbar.' : med === 'water' ? 'Wasser schirmt die Ladungen ab. Die Kraft ist achtzigmal kleiner als in Luft.' : 'Zieh an einer Kugel. Bei halbem Abstand wird die Kraft viermal so groß.',
      calc: `F = \\frac{1}{4\\pi\\varepsilon_0 ${epsR > 1.01 ? '\\varepsilon_r' : ''}} \\cdot \\frac{|Q_1 Q_2|}{r^2} = 8{,}99\\cdot 10^{9}\\,\\frac{Nm^2}{C^2} \\cdot \\frac{${tx(Math.abs(q1), 0)}\\,nC \\cdot ${tx(Math.abs(q2), 0)}\\,nC}{${epsR > 1.01 ? `${tx(epsR, 1)} \\cdot ` : ''}(${tx(d)}\\,cm)^2} = ${tx(F, F < 10 ? 1 : 0)}\\,\\mu N`,
    };
  },

  'em-capacitor': (g, p, s) => {
    const { C_pF = 0, U = 0, Q_nC = 0 } = s.metrics;
    const [d, A, ins] = [num(p, 'spacingMm', 12), num(p, 'areaCm2', 400), num(p, 'insertFrac', 0.65)];
    const [cx, mid] = [86, 54];
    const gap = 6 + d * 1.5;
    const y0 = mid - gap / 2;
    const w = 26 + Math.sqrt(A) * 1.55;
    const [xa, xb, top] = [cx - w / 2, cx + w / 2, y0 + gap];
    const E = U / (d / 1000);
    const layer = Boolean(p.seriesLayer);
    const M: Record<string, [Hex, string]> = { air: ['#C9D6DF', 'Luft'], paper: ['#E3D9BE', 'Papier'], glass: ['#9CCFD6', 'Glas'], ceramic: ['#D9BFA8', 'Keramik'], water: ['#5E9BD6', 'Wasser'] };
    const [tint, name] = M[String(p.dielectric)] ?? M.air;
    const solid = p.dielectric !== 'air' && (ins > 0.01 || layer);
    g.fillBox(xa, y0, xb, top, 'forceEl', 0.05 + clamp(E / 90000, 0, 0.16));
    // Feldpfeile
    const n = clamp(Math.round(3 + (Q_nC / A) * 60), 3, 16);
    for (let i = 0; i < n; i++) {
      const x = xa + (w * (i + 0.5)) / n;
      g.line(x, top, x, y0 + 1, 'forceEl', 0.5, { a: 0.85 });
      tip(g, [x, top], [x, y0 + gap * 0.52], 'forceEl', 1.5);
    }
    if (solid) {
      const xL = layer ? xa : xb - w * ins;
      const over = layer ? 0 : (1 - ins) * 14;
      const h = layer ? gap / 2 : gap - 1;
      g.rect((xL + xb + over) / 2, y0 + 0.5 + h / 2, xb + over - xL, h, { r: 0.8, fill: tint, a: 0.72, c: mix(tint, '#1F2A33', 0.4), w: 0.4 });
      const nx = Math.max(1, Math.floor((xb - xL) / 9));
      const ny = Math.max(1, Math.floor(h / 8));
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
        const [x, y] = [xL + ((i + 0.5) * (xb - xL)) / nx, y0 + 0.5 + ((j + 0.5) * h) / ny];
        g.ellipse(x, y, 1.7, 2.8, { fill: '#FFFFFF', a: 0.5 });
        g.text(x, y + 1.2, '−', { size: 2.6, bold: true, c: '#1F5F9E', halo: false });
        g.text(x, y - 1.2, '+', { size: 2.6, bold: true, c: '#A8323C', halo: false });
      }
      g.text(xb + (layer ? 3 : over + 3), y0 + h / 2, name, { size: 4, bold: true, align: 'left' });
      if (!layer) g.handle(xL, y0 + gap / 2, 2.4, 'x', (x) => ({ insertFrac: (xb - x) / w }));
    }
    // Platten und Ladungen
    const k = clamp(Math.round(2 + Q_nC * 0.24), 2, 22);
    for (const [y, sign] of [[top + 1, '+'], [y0 - 1, '-']] as const) {
      block(g, cx, y, w + 2, 2.6, 'alu', { r: 0.4 });
      for (let i = 0; i < k; i++) charge(g, xa + (w * (i + 0.5)) / k, y + (sign === '+' ? 3 : -3), 1.35, sign);
    }
    g.handle(cx, top + 1, 2.6, 'y', (_x, y) => ({ spacingMm: ((y - 1 - mid) * 2 - 6) / 1.5 }));
    // Quelle
    const on = p.lockMode !== 'Q';
    if (on) wire(g, [[27, mid + 2.4], [33, mid + 2.4], [33, top + 1], [xa, top + 1]], 'lorentz', 0.9, 1);
    else {
      wire(g, [[27, mid + 2.4], [33, mid + 2.4], [33, mid + 5]], 'lorentz', 0.9, 1);
      wire(g, [[33, top + 1], [xa, top + 1]], 'lorentz', 0.9);
    }
    wire(g, [[27, mid - 2.4], [33, mid - 2.4], [33, y0 - 1], [xa, y0 - 1]], 'electric', 0.9, 1);
    display(g, 16, mid, 22, `${g.n(U, 0)} V`, { label: on ? 'Netzgerät' : 'abgeklemmt', h: 10 });
    g.dim(38, y0, 38, top, '', 0);
    g.text(cx, 91, `Plattenabstand ${g.n(d, 0)} mm`, { size: 4, c: 'soft' });
    g.text(cx, 11, `$C$ = ${g.n(C_pF, 0)} pF`, { size: 5.4, bold: true });
    g.text(cx - 40, 11, `$Q$ = ${g.n(Q_nC)} nC`, { size: 4.4, bold: true, c: 'lorentz' });
    g.text(cx + 42, 11, `$E$ = ${g.n(E / 1000, 1)} kV/m`, { size: 4.4, bold: true, c: 'forceEl' });
    return {
      look: on ? 'Zieh die obere Platte oder schieb das Material hinein. Je enger die Platten, desto mehr Ladung passt darauf.' : 'Die Quelle ist ab, die Ladung bleibt gefangen. Ziehst du die Platten auseinander, steigt die Spannung.',
      calc: `Q = C \\cdot U = ${tx(C_pF, 0)}\\,pF \\cdot ${tx(U, 0)}\\,V = ${tx(Q_nC)}\\,nC`,
    };
  },

  'em-millikan': (g, p, s) => {
    const { nCharge: n = 1, uHover = 1, uEff = 0, absVy = 0 } = s.metrics;
    const hover = Math.abs(uEff - uHover) < uHover * 0.03 || absVy < 0.004;
    const up = uEff > uHover;
    const [xa, xb, y0, y1] = [44, 112, 24, 80];
    const by = bodyPos(s, 'droplet')[1];
    const y = clamp(52 + (by - 0.9) * 17, y0 + 7, y1 - 7);
    // Kammer mit Platten
    if (!g.print) g.fillBox(xa, y0, xb, y1, g.dark ? '#14171B' : '#E9ECEF');
    const Ef = clamp(Math.abs(uEff) / 600, 0, 1);
    for (let i = 0; i < 9 && uEff; i++) {
      const x = xa + 4 + i * 7.5;
      g.line(x, y0 + 2, x, y1 - 2, 'forceEl', 0.35, { a: 0.2 + Ef * 0.6 });
      tip(g, uEff > 0 ? [x, y1] : [x, y0], [x, 40], 'forceEl', 1.2);
    }
    for (const [yy, sg] of [[y1 + 1.6, uEff >= 0 ? '+' : '-'], [y0 - 1.6, uEff >= 0 ? '-' : '+']] as const) {
      block(g, (xa + xb) / 2, yy, xb - xa + 6, 3.4, 'brass', { r: 0.5 });
      if (uEff) for (let i = 0; i < 9; i++) charge(g, xa + 4 + i * 7.5, yy, 1.2, sg);
    }
    g.fillBox(76.6, y1 - 0.2, 79.4, y1 + 3.4, g.dark ? '#14171B' : '#E9ECEF');
    // Zerstäuber
    for (let i = 0; i < 14; i++) g.circle(78 + (rnd(i, 3) - 0.5) * 16, 88 + rnd(i, 5) * 9 - mod(g.clock * 1.2 + i, 3), 0.45, { fill: '#E4B64A', a: 0.7 });
    g.text(92, 93, 'Öltröpfchen', { size: 3.4, c: 'soft', align: 'left' });
    // Tröpfchen
    g.glow(78, y, 12, '#E4B64A', 0.5);
    g.circle(78, y, 4.6, { fill: g.radial(78, y, 4.6, ['#FFF3CF', '#E4B64A', '#9C6E12']), c: '#7A560D', w: 0.3 });
    for (let i = 0; i < n; i++) charge(g, 78 + 2.6 * Math.cos((i / n) * TAU + 0.6) * (n > 1 ? 1 : 0), y + 2.6 * Math.sin((i / n) * TAU + 0.6) * (n > 1 ? 1 : 0), 0.95, '-');
    g.arrow(78, y - 4.6, 0, -13, 'neutral', '', { w: 1.3 });
    g.text(74.6, y - 12, '$F_G$', { size: 5, c: 'neutral', align: 'right' });
    const fe = clamp((uEff / uHover) * 13, -20, 20);
    if (Math.abs(fe) > 1) {
      g.arrow(fe > 0 ? 78 : 81, y + (fe > 0 ? 4.6 : -4.6), 0, fe, 'forceEl', '', { w: 1.3 });
      g.text(fe > 0 ? 74.6 : 84.4, y + (fe > 0 ? 10 : -12), '$F_{el}$', { size: 5, c: 'forceEl', align: fe > 0 ? 'right' : 'left' });
    }
    tag(g, 98, y, hover ? 'schwebt' : up ? 'steigt' : 'sinkt', hover ? 'motion' : 'lorentz');
    // Spannungsregler
    const ry = (u: number) => 52 + (u / 600) * 27;
    g.line(20, ry(-600), 20, ry(600), 'faint', 1.4);
    for (const u of [-600, 0, 600]) g.text(14.6, ry(u), `${u}`, { size: 3, c: 'soft', align: 'right' });
    if (!g.hide) g.line(16.6, ry(uHover), 23.4, ry(uHover), 'motion', 0.8);
    g.circle(20, ry(num(p, 'voltage', 240)), 2.8, { fill: 'electric', c: 'paper', w: 0.6 });
    g.handle(20, ry(num(p, 'voltage', 240)), 3.4, 'y', (_x, yy) => ({ voltage: ((yy - 52) / 27) * 600 }));
    g.text(20, 88, `${g.n(uEff, 0)} V`, { size: 5, bold: true, c: 'electric' });
    g.text(20, 17, 'Spannung', { size: 3.6, c: 'soft' });
    // Ergebnis: nur ganze Vielfache
    g.text(138, 84, 'Ladung in $e$', { size: 3.8, c: 'soft' });
    for (let i = 1; i <= 6; i++) {
      const yy = 22 + i * 8.6;
      const hit = hover && i === n;
      g.line(128, yy, 142, yy, hit ? 'motion' : 'faint', hit ? 1.4 : 0.5);
      g.text(146, yy, `${i} e`, { size: 3.8, bold: hit, c: hit ? 'motion' : 'soft', align: 'left' });
    }
    if (hover) g.circle(135, 22 + n * 8.6, 2, { fill: 'motion', c: 'paper', w: 0.4 });
    else g.text(135, 21, 'erst schweben lassen', { size: 3.2, c: 'soft' });
    return {
      look: hover ? 'Jetzt halten sich beide Kräfte die Waage. Heraus kommt immer ein ganzes Vielfaches von e.' : 'Zieh den Regler, bis das Tröpfchen schwebt. Dann ist die elektrische Kraft genau so groß wie das Gewicht.',
      calc: hover ? `Q = \\frac{F_G \\cdot d}{U} = ${n} \\cdot 1{,}602 \\cdot 10^{-19}\\,C` : 'Q \\cdot \\frac{U}{d} = F_G \\;\\Rightarrow\\; Q = \\frac{F_G \\cdot d}{U}',
    };
  },

  'found-magnet': (g, p, s) => {
    const kind = String(p.setup);
    const sep = num(p, 'sepFrac', 0.45);
    const str = num(p, 'strength', 1);
    const { bProbeMt = 0 } = s.metrics;
    const y = 50;
    const qs: Q[] = [];
    const face = (x: number, q: number, h = 8, yy = y) => { for (let i = 0; i < 5; i++) qs.push([x, yy - h / 2 + (h * i) / 4, q / 5]); };
    const boxes: [number, number, number, number][] = [];
    const starts: Q[] = [];
    const fan = (x: number, yy: number, a1: number, a2: number, n: number, dir: number, r = 5.5) => { for (let i = 0; i < n; i++) { const a = lerp(a1, a2, (i + 0.5) / n) * (Math.PI / 180); starts.push([x + r * Math.cos(a), yy + r * Math.sin(a), dir]); } };
    const nl = Math.round(12 + str * 5);
    let draw = () => {};
    if (kind === 'bar') {
      face(58, 1);
      face(102, -1);
      boxes.push([80, y, 46, 11]);
      fan(58, y, 72, 288, nl, 1);
      fan(102, y, -108, 108, nl, -1);
      draw = () => magnetBar(g, 80, y, 46, 11, 0);
    } else if (kind === 'horseshoe') {
      const h = 16 + sep * 24;
      const [yt, yb] = [y + h / 2, y - h / 2];
      for (let i = 0; i < 6; i++) {
        qs.push([84 + i * 6, yt, 1 / 6]);
        qs.push([84 + i * 6, yb, -1 / 6]);
      }
      for (let i = 0; i < nl; i++) starts.push([lerp(78, 122, i / (nl - 1)), yt - 0.5, 1]);
      draw = () => {
        const t = 12;
        const r = (yt - yb + t) / 2;
        const u: Pt[] = [[100, yt + t / 2], ...curve((q) => { const a = lerp(Math.PI / 2, (Math.PI * 3) / 2, q); return [58 + r * Math.cos(a), y + r * Math.sin(a)]; }, 30), [100, yb - t / 2]];
        g.path(u, { c: '#2B3036', w: t + 0.8 });
        g.path(u, { c: '#59616A', w: t });
        g.path(u, { c: '#8D959E', w: t * 0.36, a: 0.55 });
        block(g, 100, yt + t / 2, 38, t, 'red', { r: 0.6 });
        block(g, 100, yb - t / 2, 38, t, 'green', { r: 0.6 });
        g.text(100, yt + t / 2, 'N', { size: 7, bold: true, c: '#ffffff', halo: false });
        g.text(100, yb - t / 2, 'S', { size: 7, bold: true, c: '#ffffff', halo: false });
      };
    } else {
      const gap = 10 + sep * 40;
      const att = kind === 'attract';
      const [a, b] = [80 - gap / 2, 80 + gap / 2];
      face(a - 34, -1);
      face(a, 1);
      face(b, att ? -1 : 1);
      face(b + 34, att ? 1 : -1);
      fan(a, y, -100, 100, nl, 1);
      const m = Math.round(nl * 0.6);
      if (att) fan(b + 34, y, -90, 90, m, 1);
      else {
        fan(b, y, 80, 280, nl, 1);
        fan(b + 34, y, -90, 90, m, -1);
      }
      fan(a - 34, y, 90, 270, m, -1);
      draw = () => {
        magnetBar(g, a - 17, y, 36, 11, 180);
        magnetBar(g, b + 17, y, 36, 11, att ? 180 : 0);
        const f = clamp(16 * str * (0.35 / (sep + 0.1)), 5, 18);
        for (const q of [-1, 1]) g.arrow(80 + q * (gap / 2 + 17), y + 11, (att ? -q : q) * f, 0, 'lorentz', '', { w: 1.5 });
        g.handle(b, y, 3, 'x', (x) => ({ sepFrac: ((x - 80) * 2 - 10) / 40 }));
      };
    }
    const inside = (x: number, yy: number) => boxes.some(([bx, bb, w, h]) => Math.abs(x - bx) < w / 2 + 1 && Math.abs(yy - bb) < h / 2 + 1);
    if (p.showFilings) grains(g, qs, g.dark ? '#C6CCD2' : '#3E454D', inside, 900);
    if (p.showFieldLines !== false) lines(g, qs, starts, 'magnetic', 4, 0.5, p.showFilings ? 0.5 : 0.9);
    if (p.showCompass !== false) for (const [x, yy] of [[22, 82], [50, 84], [80, 84], [110, 84], [138, 82], [22, 18], [50, 16], [80, 16], [110, 16], [138, 18]] as const) {
      if (kind === 'horseshoe' && x < 124) continue;
      const [bx, by] = fieldAt(qs, x, yy);
      g.shadow(x, yy - 4.4, 4.6, 0.8);
      g.circle(x, yy, 4.8, { fill: '#F4F2EC', c: '#8A6A2B', w: 0.8 });
      g.at(x, yy, Math.atan2(by, bx) * (180 / Math.PI), () => {
        g.path([[4, 0], [0, 1.1], [0, -1.1]], { fill: '#D43D49', close: true });
        g.path([[-4, 0], [0, 1.1], [0, -1.1]], { fill: '#59616A', close: true });
      });
    }
    draw();
    if (kind === 'bar' || kind === 'horseshoe') {
      const px = kind === 'bar' ? 58 - 8 - sep * 26 : 134;
      rod(g, px, y - 20, px, y, 1.6, 'green', 'round');
      g.circle(px, y, 1.6, { fill: 'electric', c: 'paper', w: 0.4 });
      g.text(px, y - 25, `${g.n(bProbeMt, 0)} mT`, { size: 5, bold: true, c: 'electric' });
      if (kind === 'bar') g.handle(px, y, 2.8, 'x', (x) => ({ sepFrac: (50 - x) / 26 }));
    }
    return {
      look: kind === 'repel' ? 'Gleiche Pole stoßen sich ab. Die Feldlinien weichen einander aus.' : kind === 'attract' ? 'Nordpol und Südpol ziehen sich an. Die Feldlinien laufen direkt hinüber.' : kind === 'horseshoe' ? 'Zwischen den Polen verlaufen die Feldlinien fast gerade. Dort ist das Feld überall gleich stark.' : 'Feldlinien laufen außen vom Nordpol zum Südpol. Jede Kompassnadel zeigt ihre Richtung an.',
    };
  },

  'em-hall-coil': (g, p, s) => {
    const { uH_mV = 0, bLocalMt = 0 } = s.metrics;
    const hole = p.carrier === 'hole';
    const pos = num(p, 'probePos', 0);
    const I = num(p, 'current', 3);
    // Oben: Spule mit Sonde
    const cy = 84;
    const b = clamp(bLocalMt / 400, 0.12, 1);
    if (p.coreMaterial !== 'air') block(g, 80, cy, 78, 6, p.coreMaterial === 'iron' ? 'iron' : 'dark', { r: 0.8 });
    for (const q of [-1, 0, 1]) g.line(38, cy + q * 2.4, 122, cy + q * 2.4, 'magnetic', 0.6, { a: 0.4 + b * 0.6 });
    for (const q of [-1, 1]) for (const k of [1, 2]) {
      g.path(curve((t) => [122 + t * 12, cy + q * (2.4 + k * t * t * 5)], 12), { c: 'magnetic', w: 0.45, a: 0.7 });
      g.path(curve((t) => [38 - t * 12, cy + q * (2.4 + k * t * t * 5)], 12), { c: 'magnetic', w: 0.45, a: 0.7 });
    }
    coil(g, 42, cy, 118, cy, 20, 6.4, 0.9, 'copper');
    const px = 80 + pos * 48;
    rod(g, px, cy, px, cy - 14, 1.4, 'green');
    block(g, px, cy, 3.4, 4.4, 'dark', { r: 0.4 });
    g.handle(px, cy, 3.4, 'x', (x) => ({ probePos: (x - 80) / 48 }));
    g.text(146, cy, `${g.n(bLocalMt, 0)} mT`, { size: 4.6, bold: true, c: 'magnetic' });
    g.path([[px - 2, cy - 14], [28, 63], [132, 63], [px + 2, cy - 14]], { fill: 'soft', a: 0.1, close: true });
    // Unten: das Plättchen vergrößert
    const [x1, x2, y1, y2] = [28, 132, 22, 62];
    if (!g.print) g.rect(80, 42, x2 - x1, y2 - y1, { r: 1, fill: g.dark ? '#24303A' : '#DCE6EE' });
    g.rect(80, 42, x2 - x1, y2 - y1, { r: 1, c: 'soft', w: 0.5 });
    bField(g, x1 + 5, y1 + 5, x2 - 5, y2 - 5, true, 0.35, 13);
    const v = phase('hall', g.clock, I * 5);
    const bend = clamp(Math.abs(uH_mV) / 900, 0.1, 1);
    for (let i = 0; i < 22; i++) {
      const u = mod(rnd(i, 3) * 104 + v, 104);
      const x = hole ? x1 + u : x2 - u;
      const y = lerp(y1 + 3, y2 - 3, rnd(i, 7)) + bend * 5 * (u / 104) ** 2;
      charge(g, x, Math.min(y, y2 - 2), 1.4, hole ? '+' : '-');
    }
    const k = Math.round(3 + bend * 12);
    for (let i = 0; i < k; i++) {
      const x = x1 + 5 + ((x2 - x1 - 10) * (i + 0.5)) / k;
      charge(g, x, y2 - 1, 1.3, hole ? '+' : '-');
      charge(g, x, y1 + 1, 1.3, hole ? '-' : '+');
    }
    const cx = 80;
    charge(g, cx, 42, 2.8, hole ? '+' : '-');
    g.arrow(cx, 44.8, 0, 10, 'lorentz', '$F_L$', { w: 1.3 });
    g.arrow(cx, 39.2, 0, -10, 'forceEl', '$F_{el}$', { w: 1.3 });
    g.arrow(cx + (hole ? 2.8 : -2.8), 42, hole ? 15 : -15, 0, 'motion', '$v$', { w: 1.2 });
    wire(g, [[132, 60], [146, 60], [146, 50]], 'soft', 0.7);
    wire(g, [[132, 24], [146, 24], [146, 34]], 'soft', 0.7);
    meter(g, 146, 42, 8, uH_mV, -900, 900, 'mV');
    g.text(80, 11, `Hall-Spannung ${g.n(uH_mV, 0)} mV`, { size: 5.4, bold: true });
    g.arrow(6, 42, 17, 0, 'electric', '', { w: 1.2 });
    g.text(13, 48, `$I$ = ${g.n(I)} A`, { size: 3.8, bold: true, c: 'electric' });
    return {
      look: hole ? 'Hier wandern Löcher statt Elektronen. Das Vorzeichen der Spannung dreht sich um, so erkennt man die Ladungsträger.' : 'Das Magnetfeld drängt die Elektronen an den Rand. Zwischen den Rändern entsteht dadurch eine Spannung.',
      calc: 'F_L = F_{el} \\;\\Rightarrow\\; e\\,v\\,B = e\\,\\frac{U_H}{b} \\;\\Rightarrow\\; U_H = v \\cdot B \\cdot b',
    };
  },

  'em-mass-spec': (g, p, s) => {
    const iso = (s.view2D as { massSpec?: { isotopes: { label: string; rM: number }[] } })?.massSpec?.isotopes ?? [];
    const { vWien = 0, deltaDCm = 0 } = s.metrics;
    const rMax = Math.max(...iso.map((q) => q.rM), 0.01);
    // Fester Maßstab in glatten Schritten: Mehr Feld macht die Bahnen im Bild wirklich enger
    const zehn = 10 ** Math.floor(Math.log10(rMax));
    const S = ([1, 2, 5, 10].find((q) => q * zehn >= rMax * 0.999) ?? 10) * zehn;
    const k = 34 / S;
    const y0 = 6;
    const xs = 68;
    const cs: Ink[] = ['electric', 'lorentz', 'magnetic'];
    // Analysator
    if (!g.print) g.fillBox(xs, y0 + 3, 154, 97, 'magnetic', 0.09);
    bField(g, xs + 5, y0 + 8, 152, 94, false, 0.4, 14);
    g.text(132, 92, `$B_2$ = ${g.n(num(p, 'bAnalyzer', 350), 0)} mT`, { size: 4, bold: true, c: 'magnetic' });
    // Quelle und Filter: Strahl steigt nach oben in den Analysator
    const fy = 24;
    block(g, 13, fy, 18, 14, 'dark', { r: 1.4 });
    g.text(13, fy, 'Quelle', { size: 3.4, bold: true, c: '#FFFFFF', halo: false });
    block(g, 43, fy + 9, 32, 2.4, 'brass', { r: 0.4 });
    block(g, 43, fy - 9, 32, 2.4, 'brass', { r: 0.4 });
    for (let i = 0; i < 6; i++) {
      charge(g, 30 + i * 5.2, fy + 9, 1, '+');
      charge(g, 30 + i * 5.2, fy - 9, 1, '-');
      g.line(30 + i * 5.2, fy + 7, 30 + i * 5.2, fy - 7, 'forceEl', 0.35, { a: 0.7 });
    }
    bField(g, 31, fy - 5, 57, fy + 6, true, 0.35, 9);
    g.text(34, fy + 21, 'Geschwindigkeitsfilter:', { size: 3.6, bold: true });
    g.text(34, fy + 15.6, 'nur ein Tempo kommt durch', { size: 3.4, c: 'soft' });
    // Wand mit Spalt, Bahnen als Halbkreise nach unten geöffnet
    const top = fy;
    block(g, xs, (top + 2 + 97) / 2, 2, 97 - top - 2, 'steel', { r: 0.3, side: true });
    block(g, xs, (y0 - 6 + top - 2) / 2, 2, top - 2 - y0 + 6, 'steel', { r: 0.3, side: true });
    g.line(22, top, xs, top, 'electric', 0.8);
    const ty = iso.map((q) => top + 2 * q.rM * k);
    for (let n = 0; n < 12; n++) for (let i = 1; i < ty.length; i++) if (ty[i] - ty[i - 1] < 5.4) { ty[i] += 0.3; ty[i - 1] -= 0.3; }
    iso.forEach((q, i) => {
      const r = q.rM * k;
      const arc = (t: number): Pt => [xs + r * Math.sin(t * Math.PI), top + r - r * Math.cos(t * Math.PI)];
      g.path(curve(arc, 40), { c: cs[i], w: 0.9 });
      for (let j = 0; j < 4; j++) {
        const t = mod(g.clock * 0.35 + j / 4, 1);
        const at = arc(t);
        charge(g, at[0], at[1], 1.5, '+', cs[i]);
      }
      g.circle(xs - 1.2, top + 2 * r, 1.5, { fill: cs[i], c: 'paper', w: 0.3 });
      g.text(xs - 5, ty[i], `${q.label}   $r$ = ${g.n(q.rM * 100)} cm`, { size: 4, bold: true, c: cs[i], align: 'right' });
    });
    for (let j = 0; j < 4; j++) charge(g, 22 + mod(g.clock * 14 + j * 11, 44), top, 1.3, '+', 'electric');
    g.dim(114, 19, 114 + (S / 2) * k, 19, `${de((S / 2) * 100, S < 0.02 ? 1 : 0)} cm`, 3);
    g.text(118, 10, `Abstand der Flecken ${g.n(deltaDCm, 2)} cm`, { size: 4, bold: true });
    g.text(34, 8, `$v$ = ${g.n(vWien / 1000, 0)} km/s`, { size: 4.4, bold: true, c: 'motion' });
    return {
      look: 'Schwere Ionen lassen sich schlechter umlenken. Sie fliegen einen größeren Bogen und landen weiter weg.',
      calc: `r = \\frac{m \\cdot v}{q \\cdot B} \\;\\Rightarrow\\; r_1 = ${tx((iso[0]?.rM ?? 0) * 100)}\\,cm, \\; r_2 = ${tx((iso[1]?.rM ?? 0) * 100)}\\,cm`,
    };
  },

  'em-cyclotron': (g, _p, s) => {
    const { rNow = 0, rBahn = 0, eKinMeV = 0, beta = 0, dephased = 0, f0MHz = 0 } = s.metrics;
    const [cx, cy, R] = [66, 50, 40];
    const rOut = Math.max(1, rNow);
    const r = clamp((rNow / Math.max(rOut, 1)) * (R - 3), 0, R - 3);
    if (!g.print) g.circle(cx, cy, R + 4, { fill: g.dark ? '#1A1E23' : '#DDE2E7', c: 'soft', w: 0.4 });
    const swap = Math.sin(g.clock * 5) > 0;
    for (const q of [-1, 1]) {
      const pts = curve((t) => { const a = lerp(-Math.PI / 2, Math.PI / 2, t); return [cx + q * (2.2 + R * Math.cos(a) * 0.96), cy + R * Math.sin(a)]; }, 50);
      g.path(pts, { fill: g.grad(cx, cy + R, cx, cy - R, ['#E8C08C', '#B87A3E']), c: '#7A4A1E', w: 0.5, close: true });
      const plus = (q > 0) === swap;
      g.text(cx + q * 20, cy + R - 11, plus ? '+' : '−', { size: 9, bold: true, c: plus ? '#A8323C' : '#1F5F9E', halo: false });
    }
    bField(g, cx - 32, cy - 30, cx + 32, cy + 30, true, 0.3, 13);
    const k = 0.028;
    const th = k * r * r;
    g.path(curve((t) => { const a = t * th; const q = Math.sqrt(a / k); return [cx + q * Math.cos(a), cy + q * Math.sin(a)]; }, 500), { c: '#17324F', w: 0.55 });
    const ion: Pt = [cx + r * Math.cos(th), cy + r * Math.sin(th)];
    g.glow(ion[0], ion[1], 6, 'electric', 0.8);
    charge(g, ion[0], ion[1], 2, '+');
    g.circle(cx, cy, 1.4, { fill: '#2B2E33' });
    const x = 134;
    g.text(x, 86, 'Energie', { size: 3.8, c: 'soft' });
    g.text(x, 79, `${g.n(eKinMeV)} MeV`, { size: 7, bold: true, c: 'electric' });
    g.text(x, 66, 'Tempo', { size: 3.8, c: 'soft' });
    g.text(x, 60, `${g.n(beta * 100, 0)} % von c`, { size: 5, bold: true, c: 'motion' });
    g.text(x, 48, 'Bahnradius', { size: 3.8, c: 'soft' });
    g.text(x, 42, `${g.n(rBahn * 100, 0)} cm`, { size: 5, bold: true });
    g.text(x, 30, 'Umpolen', { size: 3.8, c: 'soft' });
    g.text(x, 24, `${g.n(f0MHz)} MHz`, { size: 5, bold: true });
    if (dephased > 0.5) tag(g, x, 11, 'aus dem Takt', 'lorentz');
    return {
      look: dephased > 0.5 ? 'Das Teilchen ist so schnell, dass es träger wird. Es kommt zu spät am Spalt an und wird nicht mehr beschleunigt.' : 'Bei jedem Sprung über den Spalt gibt es einen Schubs. Das Magnetfeld lenkt das Teilchen immer wieder zurück.',
      calc: `f = \\frac{q \\cdot B}{2\\pi\\, m} = ${tx(f0MHz)}\\,MHz \\quad\\text{(unabhängig vom Radius)}`,
    };
  },

  'em-electron-microscope': (g, _p, s) => {
    const { lambdaPm = 0, resolutionNm = 1, focalMm = 35, focused = 0 } = s.metrics;
    const cx = 38;
    block(g, cx, 50, 46, 96, 'steel', { r: 2, side: true });
    g.rect(cx, 50, 30, 92, { r: 1.4, fill: '#101418' });
    // Kanone, Linse, Probe, Objektiv, Schirm
    g.path([[cx - 5, 95], [cx + 5, 95], [cx + 1, 88], [cx - 1, 88]], { fill: '#C6CCD2', close: true });
    g.glow(cx, 88, 7, '#FFD27A', 0.9);
    const mag = (y: number) => { for (const q of [-1, 1]) { block(g, cx + q * 17.6, y, 9, 13, 'iron', { r: 0.6 }); block(g, cx + q * 17, y, 5.4, 8, 'copper', { r: 0.4 }); for (let i = 0; i < 6; i++) g.circle(cx + q * 17 + ((i % 3) - 1) * 1.6, y + (i < 3 ? 1.7 : -1.7), 0.7, { fill: '#7A3B1D' }); } };
    const miss = clamp((focalMm - 35.3) / 35, -0.8, 1.4);
    const sy = 47;
    const w = Math.abs(miss) * 5 + 0.3;
    const env = (q: number): Pt[] => [[cx, 88], [cx + q * 6, 70], [cx + q * w, sy], [cx + q * 7.4, 28], [cx + q * 9, 8]];
    g.path([...env(-1), ...env(1).reverse()], { fill: g.grad(cx, 90, cx, 8, ['#9BE8B9', '#3FA873']), a: 0.55, close: true });
    for (let i = 0; i < 9; i++) {
      const t = mod(g.clock * 0.5 + i / 9, 1);
      const at = along(env((i % 3) - 1), t * 82);
      g.circle(at[0], at[1], 0.7, { fill: '#D6FFE6' });
    }
    mag(70);
    mag(30);
    g.fillBox(cx - 11, sy - 0.6, cx + 11, sy + 0.4, '#7FC8E8');
    g.text(cx + 26, 88, 'Elektronenquelle', { size: 3.4, align: 'left' });
    g.text(cx + 26, 70, 'Magnetlinse', { size: 3.4, align: 'left', bold: true, c: 'magnetic' });
    g.text(cx + 26, sy, 'Probe', { size: 3.4, align: 'left' });
    g.text(cx + 26, 30, 'Objektiv', { size: 3.4, align: 'left' });
    // Bild am Schirm
    const [bx, by, br] = [124, 56, 25];
    g.circle(bx, by, br + 2, { fill: '#2B3036' });
    g.circle(bx, by, br, { fill: '#0E1B14' });
    const blur = clamp(resolutionNm / 0.12, 0.7, 6);
    g.clipCircle(bx, by, br, () => {
      for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) {
        const [x, y] = [bx + (i + (j % 2) * 0.5) * 6, by + j * 5.2];
        g.glow(x, y, 1.6 + blur * 1.5, '#8FF0B4', clamp(1.15 / blur, 0.12, 1));
      }
    });
    g.text(bx, 90, focused > 0.5 ? 'scharf: einzelne Atome' : 'unscharf', { size: 4.4, bold: true, c: focused > 0.5 ? 'motion' : 'lorentz' });
    g.text(bx, 23, `kleinstes Detail ${g.n(resolutionNm, 2)} nm`, { size: 4, bold: true });
    g.text(bx, 16.4, `Wellenlänge ${g.n(lambdaPm, 1)} pm`, { size: 3.8, c: 'soft' });
    g.text(bx, 9.6, `Licht ist rund ${(Math.round(550000 / Math.max(lambdaPm, 0.1) / 1e4) * 1e4).toLocaleString('de-DE')}-mal gröber`, { size: 3.4, c: 'soft' });
    return {
      look: focused > 0.5 ? 'Schnelle Elektronen haben eine winzige Wellenlänge. Darum sieht man damit sogar Atome.' : 'Verändere den Spulenstrom, bis der Strahl genau auf der Probe zusammenläuft.',
      calc: `\\lambda = \\frac{h}{p} = ${tx(lambdaPm, 2)}\\,pm`,
    };
  },

  'em-thomson-ring': (g, p, s) => {
    const { hCm = 0, iIndA = 0 } = s.metrics;
    const on = p.coilPower !== 'off';
    const kind = String(p.ringKind);
    const cx = 62;
    const base = 14;
    block(g, cx, base - 3, 70, 6, 'wood', { r: 0.8 });
    // Eisenkern
    block(g, cx, base + 38, 9, 76, 'iron', { r: 0.8, side: true });
    if (on) for (const q of [-1, 1]) for (const k of [1, 2, 3]) g.path(curve((t) => [cx + q * (4 + k * 11 * Math.sin(t * Math.PI)), lerp(base + 76 - k * 2, base + 4 + k * 3, t)], 30), { c: 'magnetic', w: 0.45, a: 0.6 - k * 0.1 });
    coil(g, cx, base + 3, cx, base + 25, 10, 10.5, 1.5, 'copper', { ends: false });
    const y = base + 29 + clamp(hCm, 0, 16) * 3;
    const col: Hex = kind === 'cold' ? '#A9DDF0' : '#C6CCD2';
    // Ring hinten und vorn
    for (const back of [true, false]) {
      const pts = curve((t) => { const a = lerp(back ? 0 : Math.PI, back ? Math.PI : TAU, t); return [cx + 14 * Math.cos(a), y + 3.4 * Math.sin(a)]; }, 30);
      if (back) { g.path(pts, { c: '#59616A', w: 4.4 }); g.path(pts, { c: mix(col, '#59616A', 0.35), w: 3.6 }); block(g, cx, y + 3, 9, 8, 'iron', { r: 0, side: true }); }
      else { g.path(pts, { c: '#59616A', w: 4.6 }); g.path(pts, { c: col, w: 3.8 }); }
    }
    if (kind === 'slotted') g.rect(cx + 6, y - 3.2, 2, 5.4, { fill: 'paper' });
    if (iIndA > 1) {
      g.arrow(cx - 7, y - 9, 13, 0, 'lorentz', `${g.n(iIndA, 0)} A`, { w: 1.3 });
      g.arrow(cx, y + 5, 0, 13, 'motion', '$F$', { w: 1.5 });
    }
    if (kind === 'cold') for (let i = 0; i < 6; i++) g.circle(cx - 16 + i * 6.4, y - 6 - mod(g.clock * 4 + i * 2, 8), 1.6, { fill: '#D6EEF7', a: 0.35 });
    g.dim(cx + 24, base + 29, cx + 24, y, '', 0);
    g.text(cx + 27, (base + 29 + y) / 2, `${g.n(hCm)} cm`, { size: 4, bold: true, align: 'left' });
    const src = supply(g, 134, 24, on ? `${g.n(num(p, 'coilCurrent', 8), 0)} A ~` : 'aus', { w: 30, h: 18 });
    wire(g, [src.minus, [src.minus[0], 9], [96, 9], [96, base + 6], [cx + 10, base + 6]], 'soft', 0.8, 2);
    g.tap(134, 24, 12, { coilPower: on ? 'off' : 'on' });
    g.text(131, 66, kind === 'slotted' ? 'Ring mit Schlitz' : kind === 'cold' ? 'Ring bei −196 °C' : 'geschlossener Ring', { size: 4.4, bold: true });
    g.text(131, 59, kind === 'slotted' ? 'Der Strom kann nicht' : kind === 'cold' ? 'leitet viel besser,' : 'Der Strom läuft im Kreis', { size: 3.6, c: 'soft' });
    g.text(131, 54, kind === 'slotted' ? 'im Kreis fließen' : kind === 'cold' ? 'springt darum höher' : 'und wird selbst zum Magneten', { size: 3.6, c: 'soft' });
    return {
      look: !on ? 'Tippe auf das Netzgerät und schalte den Strom ein.' : kind === 'slotted' ? 'Der Ring bleibt liegen. Durch den Schlitz kann kein Kreisstrom fließen, also gibt es keine Kraft.' : 'Das wechselnde Magnetfeld erzeugt im Ring einen Strom. Der wehrt sich gegen das Feld und drückt den Ring nach oben.',
      calc: 'U_{ind} = -\\frac{d\\Phi}{dt} \\quad\\text{(Minus: Regel von Lenz)}',
    };
  },

  'em-transformer': (g, p, s) => {
    const { u1Eff = 0, u2Eff = 0, i1Eff = 0, i2Eff = 0, pLoss = 0, effPct = 0 } = s.metrics;
    const [n1, n2] = [num(p, 'n1', 200), num(p, 'n2', 1000)];
    const dc = Boolean(p.isDC);
    const closed = p.coreClosed !== false;
    const [xa, xb, y0, y1, t] = [46, 90, 26, 74, 11];
    const lift = closed ? 0 : 7;
    const flux = dc ? 0.4 : Math.abs(Math.sin(g.clock * 2.4));
    // Kern aus Blechen
    const legs = () => { for (const x of [xa, xb]) block(g, x, (y0 + y1) / 2, t, y1 - y0, 'iron', { r: 0, side: true }); };
    legs();
    block(g, (xa + xb) / 2, y0 - t / 2 + 2, xb - xa + t, t, 'iron', { r: 0.6 });
    block(g, (xa + xb) / 2, y1 + t / 2 - 2 + lift, xb - xa + t, t, 'iron', { r: 0.6 });
    for (let i = 1; i < 4; i++) {
      g.rect((xa + xb) / 2, 50 + lift / 2, xb - xa + t - i * 5.4, y1 - y0 + 2 * t - 4 + lift - i * 5.4, { r: 1.4, c: '#2B3036', w: 0.2, a: 0.5 });
    }
    const loop: Pt[] = [[xa, y0 - 3.5], [xa, y1 + 3.5 + lift], [xb, y1 + 3.5 + lift], [xb, y0 - 3.5], [xa, y0 - 3.5]];
    const dir = dc || Math.sin(g.clock * 2.4) > 0 ? 1 : -1;
    for (let i = 0; i < 10; i++) {
      const at = (i + 0.5) * 20.4;
      tip(g, along(loop, at - dir), along(loop, at), 'magnetic', 1 + flux * 1.6);
    }
    g.path(loop, { c: 'magnetic', w: 0.5 + flux * 0.9, a: 0.25 + flux * 0.5 });
    const turns = (n: number) => clamp(Math.round(4 + n / 62), 5, 34);
    coil(g, xa, y0 + 4, xa, y1 - 4, turns(n1), 8.6, clamp(26 / turns(n1), 0.7, 2.6), 'copper', { ends: false });
    coil(g, xb, y0 + 4, xb, y1 - 4, turns(n2), 8.6, clamp(26 / turns(n2), 0.7, 2.6), 'copper', { ends: false });
    g.text(xa, 12.6, `${de(n1, 0)} Windungen`, { size: 3.8, bold: true });
    g.text(xb, 12.6, `${de(n2, 0)} Windungen`, { size: 3.8, bold: true });
    // Eingang
    wire(g, [[xa - 9, y1 - 6], [16, y1 - 6], [16, 58]], 'soft', 0.8, 2);
    wire(g, [[xa - 9, y0 + 6], [16, y0 + 6], [16, 42]], 'soft', 0.8, 2);
    display(g, 16, 50, 24, `${g.n(u1Eff, 0)} V`, { label: dc ? 'Gleichspannung' : 'Eingang', h: 9 });
    // Ausgang mit Leitung und Lampe
    wire(g, [[xb + 9, y1 - 6], [128, y1 - 6], [128, 58]], 'soft', 0.8, 2);
    wire(g, [[xb + 9, y0 + 6], [128, y0 + 6], [128, 42]], 'soft', 0.8, 2);
    bulb(g, 128, 52, 7, clamp((u2Eff * i2Eff) / 3000, 0, 1) || (u2Eff > 1 ? 0.15 : 0));
    g.text(140, 70, `${g.n(u2Eff, 0)} V`, { size: 6, bold: true, c: 'electric' });
    g.text(140, 33, `${g.n(i2Eff, 2)} A`, { size: 4.4, bold: true, c: 'motion' });
    g.text(24, 78, `${g.n(i1Eff, 2)} A`, { size: 4.4, bold: true, c: 'motion' });
    if (dc) tag(g, 68, 93, 'Gleichspannung: kein Wechsel, keine Spannung', 'lorentz');
    else if (!closed) tag(g, 68, 95, 'Kern offen: Das Feld geht verloren', 'lorentz');
    else g.text(68, 92, n2 > n1 ? 'spannt hoch, der Strom wird kleiner' : 'spannt herunter, der Strom wird größer', { size: 4, bold: true });
    if (!dc) g.text(130, 12.6, `${g.n(effPct, 0)} % kommen an`, { size: 3.8, bold: true });
    if (!dc) g.text(130, 7.4, `Verlust ${g.n(pLoss, 0)} W`, { size: 3.4, c: 'soft' });
    return {
      look: dc ? 'Bei Gleichspannung ändert sich das Magnetfeld nicht. Dann kommt drüben nichts an.' : 'Das Magnetfeld im Eisen wechselt ständig die Richtung. Mehr Windungen rechts heißt mehr Spannung.',
      calc: `\\frac{U_2}{U_1} = \\frac{N_2}{N_1} \\;\\Rightarrow\\; U_2 = ${tx(u1Eff, 0)}\\,V \\cdot \\frac{${tx(n2, 0)}}{${tx(n1, 0)}} = ${tx((u1Eff * n2) / n1, 0)}\\,V`,
    };
  },

  'em-bldc-motor': (g, p, s) => {
    const m = (s.view2D as { bldcPhasor?: Record<string, number> })?.bldcPhasor ?? {};
    const { rpmSync = 0, rpmRotor = 0, torqueNm = 0 } = s.metrics;
    const [cx, cy] = [52, 52];
    const tf = m.thetaFieldRad ?? 0;
    const tr = m.thetaRotorRad ?? 0;
    const cs: Ink[] = ['lorentz', 'electric', 'magnetic'];
    const i3 = [m.iA ?? 0, m.iB ?? 0, m.iC ?? 0];
    const peak = Math.max(1, num(p, 'iPeakA', 12));
    g.circle(cx, cy, 42, { fill: g.radial(cx, cy, 42, ['#A9B0B8', '#6B737D']), c: '#2B3036', w: 0.6 });
    g.circle(cx, cy, 34, { fill: g.dark ? '#15191D' : '#EEF0F2' });
    for (let k = 0; k < 6; k++) {
      const a = (k * TAU) / 6 + Math.PI / 2;
      const ph = k % 3;
      const sg = k < 3 ? 1 : -1;
      const on = (i3[ph] / peak) * sg;
      g.at(cx, cy, (a * 180) / Math.PI, () => {
        block(g, 28, 0, 14, 9, 'iron', { r: 0.6 });
        for (let q = 0; q < 4; q++) for (const z of [-1, 1]) g.circle(24.6 + q * 2.6, z * 6, 1.2, { fill: cs[ph], c: '#1F2328', w: 0.2, a: 0.35 + 0.65 * Math.abs(on) });
        if (Math.abs(on) > 0.1) g.glow(21, 0, 9 * Math.abs(on), on > 0 ? '#E5484D' : '#3E8EC9', 0.75);
      });
    }
    const bl = p.motorType === 'bldc';
    g.at(cx, cy, (tr * 180) / Math.PI, () => {
      g.circle(0, 0, 19, { fill: g.radial(0, 0, 19, ['#C6CCD2', '#7A838C']), c: '#2B3036', w: 0.4 });
      if (bl) {
        g.path(curve((t) => { const a = lerp(-1.1, 1.1, t); return [18.4 * Math.cos(a), 18.4 * Math.sin(a)]; }, 24), { fill: '#D43D49', close: true });
        g.path(curve((t) => { const a = lerp(Math.PI - 1.1, Math.PI + 1.1, t); return [18.4 * Math.cos(a), 18.4 * Math.sin(a)]; }, 24), { fill: '#2F9A63', close: true });
        g.text(12, 0, 'N', { size: 6, bold: true, c: '#ffffff', halo: false });
        g.text(-12, 0, 'S', { size: 6, bold: true, c: '#ffffff', halo: false });
      } else for (let i = 0; i < 14; i++) g.circle(16 * Math.cos((i * TAU) / 14), 16 * Math.sin((i * TAU) / 14), 1.5, { fill: i ? '#C97B45' : '#FFD877', c: '#5B2F14', w: 0.2 });
      g.circle(0, 0, 4, { fill: '#59616A', c: '#2B3036', w: 0.3 });
    });
    g.arrow(cx, cy, 30 * Math.cos(tf), 30 * Math.sin(tf), 'electric', '', { w: 2 });
    // Drei Phasen
    const P = plot(g, 104, 50, 48, 32, { x: [0, 1], y: [-1.1, 1.1], zero: true, yt: 'Strom in den Spulen' });
    const now = mod(tf * num(p, 'polePairs', 1), TAU) / TAU;
    for (let k = 0; k < 3; k++) g.path(curve((t) => P(t, Math.cos((t + now - 0.5) * TAU - (k * TAU) / 3)), 60), { c: cs[k], w: 0.8 });
    g.line(...P(0.5, -1.1), ...P(0.5, 1.1), 'soft', 0.4, { dash: true });
    g.text(128, 38, `Feld ${g.n(rpmSync, 0)} U/min`, { size: 4.2, bold: true, c: 'electric' });
    g.text(128, 31, `Läufer ${g.n(rpmRotor, 0)} U/min`, { size: 4.2, bold: true });
    g.text(128, 21, `Drehmoment ${g.n(torqueNm)} N·m`, { size: 4.2, bold: true, c: 'motion' });
    return {
      look: bl ? 'Drei Spulenpaare schalten nacheinander. Das Magnetfeld dreht sich und nimmt den Magneten in der Mitte mit.' : 'Das Drehfeld läuft dem Läufer immer etwas voraus. Genau dieser Schlupf erzeugt den Strom, der ihn antreibt.',
      calc: `n = \\frac{f}{p} = \\frac{${tx(num(p, 'freqHz', 25), 0)}\\,Hz}{${tx(num(p, 'polePairs', 1), 0)}} = ${tx(rpmSync, 0)}\\,\\text{min}^{-1}`,
    };
  },

  'app-induction-cooktop': (g, p, s) => {
    const { powerW = 0, tempC = 20 } = s.metrics;
    const mat = String(p.material);
    const heat = clamp((tempC - 25) / 200, 0, 1);
    const pw = clamp(powerW / 3000, 0, 1);
    const cx = 64;
    const M: Record<string, [Hex, string]> = { ferriteSteel: ['#B8C0C8', 'Stahltopf'], castIron: ['#3E454D', 'Gusseisen'], aluminum: ['#D8DDE2', 'Aluminium'], copper: ['#C97B45', 'Kupfer'], glass: ['#BFE3EA', 'Glastopf'] };
    const [c, name] = M[mat] ?? M.ferriteSteel;
    // Kochfeld
    block(g, cx, 27, 124, 4, '#1B1F24', { r: 0.6 });
    block(g, cx, 14, 118, 20, 'dark', { r: 1 });
    // Spule im Schnitt
    const osc = Math.sin(g.clock * 9);
    for (let i = 0; i < 7; i++) for (const q of [-1, 1]) {
      const x = cx + q * (8 + i * 5);
      g.circle(x, 19, 2, { fill: g.radial(x, 19, 2, ['#F2B187', '#C97B45', '#7A3B1D']), c: '#5B2F14', w: 0.2 });
      g.text(x, 19, q * osc > 0 ? '×' : '•', { size: 2.8, bold: true, c: '#2A1408', halo: false });
    }
    for (const q of [-1, 1]) for (let k = 1; k <= 3; k++) g.path(curve((t) => { const a = t * Math.PI; return [cx + q * (22 + Math.cos(a) * k * 6), 21 + Math.sin(a) * (6 + k * 3.4)]; }, 26), { c: 'magnetic', w: 0.6, a: 0.25 + 0.6 * Math.abs(osc) });
    // Topf
    const [w, y0, h] = [80, 29.6, 42];
    g.path([[cx - w / 2 + 4, y0 + 5], [cx - w / 2 + 4, y0 + 30], [cx + w / 2 - 4, y0 + 30], [cx + w / 2 - 4, y0 + 5]], { fill: '#5AA7D6', a: 0.7, close: true });
    const boil = tempC > 80;
    for (let i = 0; i < (boil ? 34 : Math.round(heat * 16)); i++) {
      const t = mod(g.clock * (0.4 + rnd(i, 3) * 0.6) + rnd(i, 5), 1);
      g.circle(cx - w / 2 + 8 + rnd(i, 7) * (w - 16), y0 + 6 + t * 23, 0.5 + rnd(i, 9) * 1.1, { c: '#E8F6FF', w: 0.3 });
    }
    for (const q of [-1, 1]) block(g, cx + (q * (w - 3)) / 2, y0 + h / 2, 3, h, c, { r: 0.8, side: true });
    block(g, cx, y0 + 2.6, w, 5.2, mix(c, '#FF5A2B', clamp(pw * 0.5 + heat * 0.4, 0, 0.85)), { r: 1 });
    if (pw > 0.02) {
      g.glow(cx, y0 + 2, 44, '#FF6A2B', pw * 0.45);
      for (let i = 0; i < 4; i++) for (const q of [-1, 1]) g.ellipse(cx + q * (12 + i * 7), y0 + 2.6, 2.6, 1.5, { c: '#FFE3C2', w: 0.5 });
    }
    if (boil) for (let i = 0; i < 5; i++) g.path(curve((t) => [cx - 22 + i * 11 + Math.sin(t * 5 + g.clock * 2 + i) * 2, y0 + 34 + t * 16], 16), { c: '#C9D6DF', w: 1.4, a: 0.35 });
    g.text(cx, y0 + 58, name, { size: 5, bold: true });
    g.text(138, 78, `${g.n(powerW, 0)} W`, { size: 6.4, bold: true, c: 'lorentz' });
    g.text(138, 71, 'heizen den Topfboden', { size: 3.4, c: 'soft' });
    g.text(138, 56, `${g.n(tempC, 0)} °C`, { size: 6.4, bold: true, c: 'electric' });
    if (powerW < 5) tag(g, 138, 45, 'bleibt kalt', 'magnetic');
    return {
      look: powerW < 5 ? 'Glas leitet nicht, also entstehen keine Ströme. Der Topf bleibt kalt, die Platte auch.' : mat === 'aluminum' || mat === 'copper' ? 'Aluminium und Kupfer leiten zu gut. Die Ströme heizen kaum, darum taugt so ein Topf nicht.' : 'Die Platte selbst bleibt kühl. Das wechselnde Magnetfeld treibt Ströme im Topfboden an, und die machen ihn heiß.',
      calc: `P = I^2 \\cdot R = ${tx(powerW, 0)}\\,W`,
    };
  },

  'app-ice-brake': (g, p, s) => {
    const { vNowKmh = 0, sM = 0, tBrakeS = 0, fEddyKn = 0, railTempC = 20 } = s.metrics;
    const v0 = num(p, 'v0Kmh', 280);
    const y0 = 28;
    const way = phase('ice', g.clock, vNowKmh * 0.35);
    g.outdoors(y0 - 2, 'gras');
    for (let i = 0; i < 6; i++) tree(g, mod(i * 44 - way * 0.4, 264) - 50, y0 - 3, 13 + (i % 3) * 4);
    if (!g.print) g.fillBox(g.L, y0 - 10, g.R, y0 - 3, g.dark ? '#3A3732' : '#A79F92');
    for (let i = 0; i < 40; i++) block(g, mod(i * 7 - way, 280) - 60, y0 - 4.6, 3.4, 2, '#B4A995', { r: 0.2 });
    block(g, 80, y0 - 2.2, g.R - g.L + 10, 2.2, mix('#8D959E', '#FF5A2B', clamp((railTempC - 25) / 260, 0, 0.8)), { r: 0 });
    // Triebkopf
    g.path([[-60, y0 + 6], [-60, y0 + 40], [78, y0 + 40], [104, y0 + 34], [124, y0 + 20], [130, y0 + 10], [127, y0 + 6]], { fill: g.grad(0, y0 + 40, 0, y0 + 6, ['#FFFFFF', '#EDEFF1', '#C6CCD2']), c: '#7A838C', w: 0.4, close: true });
    g.path([[-60, y0 + 12], [-60, y0 + 15.4], [127, y0 + 15.4], [129, y0 + 12]], { fill: '#D43D49', close: true });
    g.path([[88, y0 + 36], [104, y0 + 31.6], [114, y0 + 25], [96, y0 + 25], [86, y0 + 30]], { fill: '#24303A', close: true });
    for (let i = 0; i < 6; i++) g.rect(-6 + i * 14, y0 + 28, 10, 7, { r: 1.2, fill: '#24303A' });
    for (const x of [10, 26, 86, 102]) {
      g.circle(x, y0 + 3.6, 4.6, { fill: g.radial(x, y0 + 3.6, 4.6, ['#E6E9EC', '#8D959E', '#4A5259']), c: '#2B3036', w: 0.3 });
      g.line(x, y0 + 3.6, x + 4 * Math.cos(-way * 0.24), y0 + 3.6 + 4 * Math.sin(-way * 0.24), '#2B3036', 0.5);
    }
    // Bremsmagnet über der Schiene
    const gap = num(p, 'airGapMm', 7) * 0.14;
    for (let i = 0; i < 6; i++) block(g, 42 + i * 5.6, y0 + 1.6 + gap, 5, 4, i % 2 ? 'red' : 'green', { r: 0.3 });
    if (fEddyKn > 1) for (let i = 0; i < 6; i++) g.ellipse(42 + i * 5.6, y0 - 2.2, 2.4, 0.9, { c: '#FFE27A', w: 0.5 });
    if (fEddyKn > 1) {
      g.arrow(56, y0 + 20.6, -clamp(fEddyKn * 0.12, 5, 44), 0, 'lorentz', '', { w: 1.8 });
      g.text(60, y0 + 20.6, `Bremskraft ${g.n(fEddyKn, 0)} kN`, { size: 4, bold: true, c: '#B3263A', align: 'left', halo: false });
    }
    g.text(56, y0 - 14, 'Magnete schweben über der Schiene', { size: 3.4, bold: true });
    g.text(24, 90, `${g.n(vNowKmh, 0)} km/h`, { size: 7.4, bold: true, c: 'motion' });
    g.text(78, 90, `Bremsweg ${g.n(sM, 0)} m`, { size: 5, bold: true });
    g.text(130, 90, `nach ${g.n(tBrakeS)} s`, { size: 5, bold: true });
    g.line(8, 82, 152, 82, 'faint', 1.6);
    g.line(8, 82, 8 + 144 * clamp(vNowKmh / v0, 0, 1), 82, 'motion', 1.6);
    return {
      look: vNowKmh < 60 ? 'Wird der Zug langsam, lässt die Wirbelstrombremse nach. Zum Anhalten braucht er noch eine normale Bremse.' : 'Die Magnete berühren die Schiene nicht. Trotzdem erzeugen sie Wirbelströme, die den Zug bremsen, ganz ohne Verschleiß.',
      calc: `a = \\frac{F}{m} = \\frac{${tx(fEddyKn, 0)}\\,kN}{${tx(num(p, 'massT', 410), 0)}\\,t} = ${tx(fEddyKn / num(p, 'massT', 410), 2)}\\,\\frac{m}{s^2}`,
    };
  },

  'cap-aurora': (g, p, s) => {
    const { kpIndex = 0, primaryNm = 558 } = s.metrics;
    const h = num(p, 'altitudeKm', 110);
    const wind = num(p, 'solarWindKms', 580);
    g.night('#050B18', '#122A3A');
    stars(g, 110, 4);
    const kmY = (km: number) => 24 + ((km - 80) / 220) * 68;
    const str = clamp(kpIndex / 7, 0.08, 1);
    const main: Hex = primaryNm > 600 ? '#F0475A' : primaryNm < 500 ? '#8F7BFF' : '#4DF09A';
    // Vorhänge aus feinen Strahlen: unten ein violetter Saum, dann Grün, weit oben Rot
    const red = clamp((h - 120) / 110, 0.12, 0.9);
    const wide = (g.R - g.L) / 150;
    for (let b = 2; b >= 0; b--) for (let i = 0; i <= 150; i++) {
      const x = g.L + i * wide;
      const fold = x + Math.sin(x * 0.09 + b * 2 + g.clock * 0.25) * 9;
      const base = kmY(96) + b * 7 + Math.sin(fold * 0.05 + g.clock * 0.3 + b * 2.1) * 6 + Math.sin(fold * 0.021 + b) * 5;
      const ray = 0.45 + 0.35 * Math.sin(fold * 0.55 + g.clock * 0.9 + b * 3) + 0.2 * Math.sin(fold * 1.7 - g.clock * 1.3);
      const len = (34 + 26 * str) * (0.62 + 0.38 * ray) + red * 16;
      const bright = clamp((0.22 + 0.78 * (0.5 + 0.5 * Math.sin(fold * 0.034 + g.clock * 0.18 + b * 1.7))) * (0.5 + 0.5 * ray) * str * (0.95 - b * 0.24), 0, 1);
      const rr = Math.round(red * 110).toString(16).padStart(2, '0');
      g.fillBox(x - wide * 0.55, base, x + wide * 0.55, base + len, g.vgrad(base + len, base, ['#F0475A00', `#F0475A${rr}`, `#D65C6A${rr}`, '#4DF09A44', '#4DF09A99', '#6BFFB0E0', '#8F7BFFA0', '#8F7BFF00']), bright);
    }
    // Landschaft
    g.path([[g.L, g.B], [g.L, 18], [8, 24], [30, 17], [52, 26], [78, 18], [104, 23], [130, 16], [g.R, 22], [g.R, g.B]], { fill: '#0B1418', close: true });
    for (let i = 0; i < 16; i++) { const x = 4 + i * 10.4; const y = 15 + rnd(i, 3) * 5; const q = 5 + rnd(i, 5) * 6; g.path([[x - q * 0.3, y], [x, y + q], [x + q * 0.3, y]], { fill: '#060C0F', close: true }); }
    block(g, 44, 12, 12, 6, '#2A1B14', { r: 0 });
    g.path([[36.6, 15], [44, 20], [51.4, 15]], { fill: '#1A110C', close: true });
    g.rect(42, 12, 2.4, 2.4, { fill: '#FFD877' });
    g.glow(42, 12, 5, '#FFD877', 0.6);
    // Höhenleiter
    for (const km of [100, 150, 200, 250]) {
      g.line(150, kmY(km), 153, kmY(km), '#C9D6DF', 0.4);
      g.text(148.6, kmY(km), `${km} km`, { size: 3.2, c: '#C9D6DF', align: 'right' });
    }
    g.line(153, kmY(88), 153, kmY(280), '#C9D6DF', 0.4);
    g.circle(153, kmY(h), 2, { fill: main, c: '#FFFFFF', w: 0.4 });
    g.handle(153, kmY(h), 2.8, 'y', (_x, y) => ({ altitudeKm: 80 + ((y - 24) / 68) * 220 }));
    g.text(12, 92, `Kp ${g.n(kpIndex, 0)}`, { size: 7, bold: true, c: '#FFFFFF', align: 'left' });
    g.text(12, 85, kpIndex >= 7 ? 'bis Deutschland sichtbar' : kpIndex >= 5 ? 'Nordsee und Skandinavien' : 'nur hoch im Norden', { size: 3.6, c: '#C9D6DF', align: 'left' });
    g.text(12, 6, `Sonnenwind ${g.n(wind, 0)} km/s`, { size: 4, bold: true, c: '#FFD877', align: 'left' });
    g.text(148, 6, `Licht ${g.n(primaryNm, 0)} nm`, { size: 4, bold: true, c: main, align: 'right' });
    return {
      look: 'Teilchen von der Sonne treffen auf Luft. Sauerstoff leuchtet um 110 km grün, weit oben rot. Stickstoff leuchtet violett.',
      calc: `E = \\frac{h \\cdot c}{\\lambda} = \\frac{1240\\,eV\\,nm}{${tx(primaryNm, 0)}\\,nm} = ${tx(1240 / primaryNm, 2)}\\,eV`,
    };
  },
};
