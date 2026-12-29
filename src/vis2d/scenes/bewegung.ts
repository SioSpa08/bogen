import { ball, block, car, cloud, earth, graph, hills, laser, beam, planet, plot, rod, stars, sun, tag, tree } from '../parts';
import { clamp, curve, de, lerp, mod, num, type Pen, phase, type Pt, RAD, TAU } from '../pen';
import { bodyPos, type Scenes, tx } from './index';

type Views = {
  crumpleZone: { impactProgress: number; stopDistM: number; durationMs: number; avgForceKn: number; impulseNs: number; hasAirbag: boolean; peakG: number };
  coriolis: { omega: number; discAngle: number; ballX: number; ballZ: number; inertialPts: Pt[]; rotPts: Pt[] };
  gravFunnel2d: { rRatio: number; escaped: boolean };
  capCarHighway: { aMs2: number; distM: number; skidding: boolean; aquaplaning: boolean; fDriveKn: number; fDragKn: number; fCentripetalKn: number; fGripMaxKn: number; fBrakeKn: number };
};
const view = <K extends keyof Views>(s: { view2D?: unknown }, key: K): Partial<Views[K]> => (s.view2D as Partial<Views> | undefined)?.[key] ?? {};

function iceSkater(g: Pen, x: number, y: number, h: number, reach: number, turn: number, hand: number): void {
  const u = h / 10;
  const c = Math.cos(turn);
  const skin = g.dark ? '#E9C9A6' : '#C99B72';
  g.shadow(x, y, 5 * u, 0.9 * u, 0.5);
  // Bahn der Hände
  g.ellipse(x, y + 7.2 * u, reach, reach * 0.2, { c: 'electric', w: 0.35, a: 0.7, dash: true });
  const arm = (side: number, back: boolean) => {
    if (back !== side * Math.sin(turn) > 0) return;
    const hx = x + side * reach * c;
    const hy = y + 7.2 * u + side * Math.sin(turn) * reach * 0.2;
    g.line(x + side * c * 0.6 * u, y + 7.25 * u, hx, hy, skin, 0.46 * u);
    ball(g, hx, hy, 0.34 * u + hand * 0.06 * u, 'dark');
  };
  arm(1, true);
  arm(-1, true);
  // Standbein auf der Kufe, das andere Bein angewinkelt
  g.path([[x + 0.25 * u, y + 4.2 * u], [x + 0.95 * u * c, y + 2.7 * u], [x + 0.2 * u, y + 1.7 * u]], { c: skin as `#${string}`, w: 0.5 * u });
  g.line(x, y + 4.2 * u, x, y + 0.8 * u, skin as `#${string}`, 0.56 * u);
  g.line(x, y + 1 * u, x, y + 0.45 * u, '#F3F1EA', 0.7 * u);
  g.line(x - 0.6 * u, y + 0.1 * u, x + 0.75 * u, y + 0.1 * u, '#8D959E', 0.14 * u);
  g.smooth([[x - 1.55 * u, y + 3.75 * u], [x - 0.75 * u, y + 4.6 * u], [x - 0.48 * u, y + 5.5 * u], [x - 0.75 * u, y + 7 * u], [x - 0.6 * u, y + 7.65 * u], [x, y + 7.8 * u], [x + 0.6 * u, y + 7.65 * u], [x + 0.75 * u, y + 7 * u], [x + 0.48 * u, y + 5.5 * u], [x + 0.75 * u, y + 4.6 * u], [x + 1.55 * u, y + 3.75 * u], [x, y + 3.5 * u]], { fill: g.grad(x - 1.3 * u, 0, x + 1.3 * u, 0, ['#F0868C', '#CB414B', '#8F2A33']), close: true });
  g.line(x, y + 7.8 * u, x, y + 8.2 * u, skin as `#${string}`, 0.42 * u);
  arm(1, false);
  arm(-1, false);
  ball(g, x, y + 8.75 * u, 0.62 * u, skin as `#${string}`);
  g.ellipse(x, y + 8.95 * u, 0.66 * u, 0.5 * u, { fill: '#5A3A22', from: 0, to: 180 });
  g.circle(x - 0.5 * u * c, y + 9.4 * u, 0.24 * u, { fill: '#5A3A22' });
}

export const SCENES: Scenes = {
  'app-crumple-zone': (g, p, s) => {
    const { impactProgress = 0, stopDistM = 0.65, durationMs = 100, avgForceKn = 100, hasAirbag = true, peakG = 10 } = view(s, 'crumpleZone');
    const [cx3] = bodyPos(s, 'cr-chassis');
    const road = 48;
    const wall = 128;
    g.outdoors(road + 9, 'gras');
    if (!g.print) g.fillBox(g.L, road - 5, g.R, road + 5, g.dark ? '#33363B' : '#A9ADB3');
    if (!g.print) g.fillBox(g.L, g.B, g.R, road - 5, 'paper');
    g.line(g.L, road - 5, g.R, road - 5, 'hair', 0.5);
    block(g, wall + 7, road + 15, 14, 34, g.dark ? '#8B8579' : '#BDB7AA', { r: 0.6 });
    for (let i = 0; i < 5; i++) g.line(wall + 0.4, road + 2 + i * 7, wall + 13.6, road + 2 + i * 7, '#5F5A50', 0.25);
    const k = 1.3;
    const crushMax = clamp(stopDistM / 1.15, 0.05, 1);
    const hit = impactProgress > 0 || cx3 > 0.75;
    const f = hit ? clamp(cx3 > 0.93 ? 1 : impactProgress, 0, 1) : 0;
    const crush = crushMax * Math.sin((f * Math.PI) / 2);
    const nose = hit ? wall : wall - 4 - clamp((0.75 - cx3) / 3.85, 0, 1) * 84;
    const x = nose - (21 - crush * 8) * k;
    car(g, x, road, 42 * k, 'blue', { s: nose * 1.4, crush });
    // Insasse und Airbag
    const lean = f * (hasAirbag ? 3 : 5.4);
    const [hx, hy] = [x + (0.4 + lean) * k, road + 13.3 * k];
    if (hasAirbag && f > 0.12) g.circle(x + 5.9 * k, road + 11.9 * k, 2.5 * k * Math.min(1, f * 3), { fill: '#FFFFFF', c: '#BDBAB1', w: 0.2 });
    ball(g, hx, hy, 1.7 * k, '#E9C9A6');
    if (f > 0.1) for (let i = 0; i < 7; i++) g.line(wall - 0.5, road + 5 + i, wall - 3 - (i % 3) * 2, road + 9 + i * 2.6, 'electric', 0.4, { a: 0.8 });
    tag(g, 34, road + 40, f > 0 ? `${g.n(peakG, 0)}-fache Erdbeschleunigung` : `${g.n(num(p, 'v0Kmh', 50), 0)} km/h`, f > 0 ? 'lorentz' : 'motion');
    if (f === 0) g.dim(x + 13 * k, road + 22, nose, road + 22, `Knautschzone ${de(num(p, 'stopDistCm', 65), 0)} cm`, 3.4);
    else g.text(x - 6, road + 31, `Front ${de(stopDistM * 100, 0)} cm Bremsweg`, { size: 3.6, c: 'soft', align: 'right' });
    // Kraft über Zeit: gleiche Fläche, kleinere Spitze
    const peak = avgForceKn * 1.571;
    const tEnd = Math.max(durationMs * 1.35, 60);
    const P = plot(g, 26, 9, 112, 23, { x: [0, tEnd], y: [0, peak * 1.5], xt: 'Zeit in ms', xn: [0, Math.round(durationMs)] });
    g.text(24, 33, 'Kraft', { size: 3.2, c: 'soft', align: 'right' });
    const hard = 0.1 / (stopDistM || 1);
    const wave = (dur: number, top: number) => (t: number) => (t < dur ? top * Math.sin((Math.PI * t) / dur) : 0);
    g.clipRect(26, 9, 142, 37, () => {
      if (hard < 0.85) graph(g, P, wave(durationMs * hard, peak / hard), 0, durationMs * hard, 'faint', { area: true, n: 60 });
      graph(g, P, wave(durationMs, peak), 0, durationMs, 'lorentz', { area: true });
    });
    if (hard < 0.85) g.text(P(durationMs * hard, 0)[0] + 2, 31, `ohne Knautschzone: ${de(1 / hard, 0)}-mal so hoch`, { size: 3.2, c: 'soft', align: 'left' });
    if (f > 0 && f < 1) g.line(...P(durationMs * f, 0), ...P(durationMs * f, peak * 1.3), 'electric', 0.4);
    g.text(P(durationMs * 0.6, 0)[0], 13.5, 'Fläche = Impuls', { size: 3.2, c: 'lorentz', bold: true });
    return {
      look: 'Die Fläche unter der Kurve ist immer gleich. Dauert das Bremsen länger, wird die Kraft kleiner.',
      calc: `\\bar F = \\frac{\\Delta p}{\\Delta t} = \\frac{${tx((s.metrics.impulseNs ?? 0) / 1000)}\\,kN\\,s}{${tx(durationMs / 1000, 3)}\\,s} = ${tx(avgForceKn, 0)}\\,kN`,
    };
  },

  'ef-rotation': (g, p, s) => {
    const { inertia = 1, omega = 1, angMomentum = 1, aSphere = 0, aRing = 0 } = s.metrics;
    if (p.mode === 'race') {
      const d = (s.view2D as { rotation2d?: { raceDistM: number[] } })?.rotation2d?.raceDistM ?? [0, 0, 0];
      const deg = num(p, 'slopeDeg', 18);
      const L = 104;
      const c = Math.cos(deg * RAD);
      const sn = Math.sin(deg * RAD);
      const top = Math.max(...d, 0.001) > 0.02 ? 1 : 1;
      const lane = (i: number, name: string, dist: number, m: 'red' | 'brass' | 'steel', ring: boolean) => {
        const [x0, y0] = [32 + i * 7, 26 + L * sn * 0.9 + i * 13 - 12];
        const end: Pt = [x0 + L * c, y0 - L * sn];
        g.path([[x0, y0], end, [end[0] + 6, end[1] + 9], [x0 + 6, y0 + 9]], { fill: g.print ? '#F0EEE8' : g.dark ? '#4B3A26' : '#DDC29A', c: '#5E3E1D', w: 0.25, close: true });
        const q = clamp((dist * top) / 3.2, 0, 1) * (L - 10) + 5;
        const r = 5;
        const [bx, by] = [x0 + 3 + q * c + sn * r, y0 + 4.5 - q * sn + c * r];
        g.shadow(bx - sn * r, by - c * r, 5, 1.4, 0.5);
        if (ring) {
          g.circle(bx, by, r - 0.7, { c: '#3E454D', w: 1.9 });
          g.circle(bx, by, r - 0.7, { c: '#C6CCD2', w: 1.4 });
        } else ball(g, bx, by, r, m);
        const a = -q / r;
        g.line(bx, by, bx + Math.cos(a) * r * 0.9, by + Math.sin(a) * r * 0.9, ring ? '#8D959E' : '#ffffff', 0.5, { a: ring ? 1 : 0.8 });
        g.text(x0 - 2, y0 + 5, name, { size: 3.8, bold: true, align: 'right' });
      };
      lane(2, 'Ring', d[2], 'steel', true);
      lane(1, 'Zylinder', d[1], 'brass', false);
      lane(0, 'Kugel', d[0], 'red', false);
      g.text(120, 92, 'Gleiche Rampe, gleicher Start', { size: 4, c: 'soft' });
      return {
        look: 'Die Kugel gewinnt immer, egal wie schwer sie ist. Beim Ring sitzt die Masse außen, das macht ihn träge.',
        calc: `a_{Kugel} = \\tfrac{5}{7}\\, g \\sin\\alpha = ${tx(aSphere, 2)}\\,\\tfrac{m}{s^2} \\;>\\; a_{Ring} = \\tfrac{1}{2}\\, g \\sin\\alpha = ${tx(aRing, 2)}\\,\\tfrac{m}{s^2}`,
      };
    }
    const arm = num(p, 'armRadiusM', 0.65);
    const hand = num(p, 'massHandKg', 3);
    const turn = phase('skater', s.time, omega);
    // Eisfläche
    if (!g.print) {
      g.fillBox(g.L, g.B, g.R, 24, g.vgrad(24, g.B, g.dark ? ['#2B4254', '#16232E'] : ['#E4F1F8', '#C6DDEA']));
      g.line(g.L, 24, g.R, 24, g.dark ? '#4B6C84' : '#A9C6D6', 0.4);
    }
    const reach = 5 + arm * 26;
    iceSkater(g, 52, 15, 62, reach, turn, hand);
    g.handle(52 + reach, 15 + 44.6, 3, 'x', (x) => ({ armRadiusM: (Math.abs(x - 52) - 5) / 26 }));
    g.arrow(52, 80, 0, 11, 'electric', '$L$', { w: 1.2, at: [57, 88] });
    // Von oben
    const [ux, uy, R] = [122, 66, 24];
    g.circle(ux, uy, R, { c: 'hair', w: 0.4 });
    g.circle(ux, uy, reach, { c: 'electric', w: 0.4, dash: true });
    for (const q of [0, Math.PI]) {
      const [hx, hy] = [ux + reach * Math.cos(-turn + q), uy + reach * Math.sin(-turn + q)];
      g.line(ux, uy, hx, hy, g.dark ? '#E9C9A6' : '#C99B72', 2.2);
      ball(g, hx, hy, 1.9 + hand * 0.25, 'dark');
    }
    ball(g, ux, uy, 4, 'red');
    g.text(ux, uy + R + 5, 'von oben', { size: 3.4, c: 'soft' });
    g.text(ux, 33, `${g.n(omega / TAU, 2)} Umdrehungen pro Sekunde`, { size: 4.2, bold: true, c: 'motion' });
    g.text(ux, 26.5, 'Arme heran: schneller', { size: 3.4, c: 'soft', halo: false });
    return {
      look: 'Zieh die Hand nach innen. Der Drehimpuls bleibt gleich, also muss sich die Läuferin schneller drehen.',
      calc: `L = J \\cdot \\omega = ${tx(inertia, 2)} \\cdot ${tx(omega, 2)} = ${tx(angMomentum, 1)}\\,\\tfrac{kg\\,m^2}{s}`,
    };
  },

  'ef-coriolis': (g, p, s) => {
    const { discAngle = 0, inertialPts = [], rotPts = [] } = view(s, 'coriolis');
    const omega = num(p, 'omega', 1.1);
    const R = 33;
    const k = R / 3.2;
    const last = inertialPts.length ? inertialPts[inertialPts.length - 1] : ([0, 0] as Pt);
    const disc = (cx: number, cy: number, ang: number, title: string, on: boolean) => {
      g.shadow(cx, cy - 3, R * 1.12, R * 1.05, 0.45);
      g.circle(cx, cy, R, { fill: g.radial(cx, cy, R, g.dark ? ['#46525E', '#333C45', '#262D34'] : ['#FFFFFF', '#E3EAF0', '#C4D0DA'], cx - 10, cy + 12), c: on ? 'electric' : '#8D959E', w: on ? 0.9 : 0.5 });
      for (let i = 0; i < 12; i++) {
        const a = ang + (i * TAU) / 12;
        g.line(cx + Math.cos(a) * R * 0.2, cy + Math.sin(a) * R * 0.2, cx + Math.cos(a) * R * 0.96, cy + Math.sin(a) * R * 0.96, 'hair', 0.3);
      }
      for (const [q, c] of [[0, 'red'], [Math.PI, 'blue']] as const) ball(g, cx + Math.cos(ang + q) * R * 0.9, cy + Math.sin(ang + q) * R * 0.9, 2.5, c);
      g.text(cx, cy + R + 6.4, title, { size: 4, bold: true, c: on ? 'electric' : 'soft' });
    };
    const flip = (pts: readonly Pt[], cx: number, cy: number): Pt[] => pts.map(([x, z]) => [cx + x * k, cy - z * k]);
    const inertial = p.refFrame === 'inertial';
    // Von außen gesehen: gerade Bahn, die Scheibe dreht sich darunter weg
    disc(39, 48, discAngle, 'Du stehst daneben', inertial);
    g.path(flip(inertialPts, 39, 48), { c: 'electric', w: 0.8 });
    ball(g, 39 + last[0] * k, 48 - last[1] * k, 2, 'yellow');
    // Auf der Scheibe mitgefahren: gleiche Bewegung, gebogene Bahn
    disc(121, 48, 0, 'Du fährst mit', !inertial);
    const rot = rotPts.length ? rotPts : [];
    g.path(flip(rot, 121, 48), { c: 'lorentz', w: 0.8 });
    const end = rot.length ? rot[rot.length - 1] : ([0, 0] as Pt);
    ball(g, 121 + end[0] * k, 48 - end[1] * k, 2, 'yellow');
    if (Math.abs(omega) > 0.05) {
      const sg = Math.sign(omega);
      g.ellipse(39, 48, R + 2.6, R + 2.6, { c: 'soft', w: 0.5, from: sg > 0 ? 200 : 200, to: 250 });
      const a = (sg > 0 ? 250 : 200) * RAD;
      g.arrow(39 + Math.cos(a) * (R + 2.6), 48 + Math.sin(a) * (R + 2.6), -Math.sin(a) * 4 * sg, Math.cos(a) * 4 * sg, 'soft');
    }
    g.text(39, 7, 'Der Ball fliegt geradeaus', { size: 3.7 });
    g.text(121, 7, 'Der Ball scheint abzubiegen', { size: 3.7 });
    return {
      look: 'Beide Bilder zeigen denselben Wurf. Die Ablenkung gibt es nur für jemanden, der sich mitdreht.',
      calc: `F_{Cor} = 2\\, m\\, v\\, \\omega = ${tx(s.metrics.fCor ?? 0, 2)}\\,N`,
    };
  },

  'ef-circle-kepler': (g, p, s) => {
    g.night();
    stars(g, 120);
    const [px, , pz] = bodyPos(s, 'planet');
    const v2 = num(p, 'vFactor', 1) ** 2;
    const r0 = num(p, 'radius', 3);
    const orbit = (th: number) => (r0 * v2) / Math.max(0.06, 1 + (v2 - 1) * Math.cos(th));
    const open = v2 >= 1.98;
    const rApo = Math.min(open ? 4 * r0 : Math.max(r0, orbit(Math.PI)), 5 * r0);
    const k = Math.min(14, 116 / (r0 + rApo), 40 / Math.max(r0 * 0.94, Math.sqrt(r0 * rApo)));
    const cx = v2 > 1 ? clamp(24 + rApo * k, 60, 128) : clamp(136 - r0 * k, 60, 100);
    const cy = 48;
    const P = (r: number, th: number): Pt => [cx + r * k * Math.cos(th), cy + r * k * Math.sin(th)];
    const pts = curve((t) => { const th = open ? lerp(-2.2, 2.2, t) : t * TAU; return P(Math.min(orbit(th), 9 * r0), th); }, 160);
    g.path(pts, { c: '#8FA6BF', w: 0.4, a: 0.8, close: !open });
    // Zweites Keplergesetz: gleiche Zeit, gleiche Fläche
    if (!open && rApo < 5 * r0) {
      const areaTot = curve((t) => [t, orbit(t * TAU) ** 2] as Pt, 240).reduce((a, q) => a + q[1], 0);
      const wedge = (start: number, c: 'magnetic' | 'forceEl') => {
        let sum = 0;
        const w: Pt[] = [[cx, cy]];
        for (let i = 0; i < 240 && sum < areaTot / 11; i++) {
          const th = start + (i * TAU) / 240;
          sum += orbit(th) ** 2;
          w.push(P(orbit(th), th));
        }
        g.path(w, { fill: c, a: 0.3, close: true });
      };
      wedge(v2 < 1 ? 2.6 : -0.4, 'magnetic');
      wedge(v2 < 1 ? -0.16 : 3, 'forceEl');
    }
    const sat = p.system === 'earthSat';
    if (sat) earth(g, cx, cy, Math.max(4, k * 0.95), g.clock * 6);
    else sun(g, cx, cy, 3.6 + num(p, 'centralMass', 1) * 1.1);
    const r = Math.hypot(px, pz) || 1;
    const th = Math.atan2(pz, px);
    const [x, y] = P(r, th);
    if (sat) {
      block(g, x, y, 2.4, 2.4, 'gold');
      for (const q of [-1, 1]) block(g, x + q * 3.4, y, 3.4, 1.5, 'blue', { r: 0.2 });
    } else planet(g, x, y, 2.6, '#4C8FCB', { lit: (Math.atan2(cy - y, cx - x) / RAD), air: '#7CC4FF' });
    const dr = (r * r * (v2 - 1) * Math.sin(th)) / (r0 * v2);
    const t: Pt = [dr * Math.cos(th) - r * Math.sin(th), dr * Math.sin(th) + r * Math.cos(th)];
    const vl = clamp((s.metrics.speedDim ?? 0.5) * 26, 5, 26) / Math.hypot(...t);
    const fl = clamp(95 / (r * r), 5, 22);
    g.arrow(x, y, ((cx - x) / (r * k)) * fl, ((cy - y) / (r * k)) * fl, 'lorentz', '$F_G$', { at: [x + ((cx - x) / (r * k)) * fl * 0.6 - (t[0] * 5) / Math.hypot(...t), y + ((cy - y) / (r * k)) * fl * 0.6 - (t[1] * 5) / Math.hypot(...t)] });
    g.arrow(x, y, t[0] * vl, t[1] * vl, 'motion', '$v$');
    const e = s.metrics.ecc ?? 0;
    tag(g, 80, 94, (s.metrics.crashed ?? 0) > 0.5 ? 'stürzt ab' : open ? 'fliegt davon' : e < 0.02 ? 'Kreisbahn' : 'Ellipse', open || (s.metrics.crashed ?? 0) > 0.5 ? 'lorentz' : 'electric');
    g.text(g.L + 5, 90, `$v$ = ${g.n(s.metrics.speed ?? 0)} km/s`, { size: 4.6, bold: true, c: 'motion', align: 'left' });
    g.text(g.L + 5, 83, `$r$ = ${g.n(s.metrics.r ?? 0, 2)} ${sat ? 'Erdradien' : 'AE'}`, { size: 3.8, c: 'soft', align: 'left' });
    return {
      look: open ? 'Zu schnell: Die Anziehung reicht nicht mehr, um die Bahn zu schließen.' : 'Die farbigen Flächen sind gleich groß und brauchen gleich viel Zeit. Nah dran ist man schneller.',
      calc: `\\frac{T^2}{a^3} = \\text{gleich für alle Bahnen um denselben Körper}`,
    };
  },

  'ef-cavendish': (g, p, s) => {
    const theta = 0.2 * Math.tanh((s.metrics.theta ?? 0) * 260);
    const [cx, cy, L] = [50, 48, 27];
    const c = Math.cos(theta);
    const sn = Math.sin(theta);
    const up = String(p.massSide) === 'neg' ? -1 : 1;
    const R = 7.5 + num(p, 'bigMass', 1.5) * 1.7;
    const d = 9 + (num(p, 'distCm', 4.7) - 3.6) * 3.2;
    // Gehäuse aus Glas, von oben
    g.rect(cx, cy, 74, 17, { r: 2, fill: g.grad(cx, cy + 8, cx, cy - 8, g.dark ? ['#25303A', '#1B232B'] : ['#F4FAFD', '#DDEAF2']), c: g.dark ? '#5F7C90' : '#7FA0B4', w: 0.5 });
    g.line(cx - L, cy, cx + L, cy, 'faint', 0.3, { dash: true });
    // große Bleikugeln
    for (const q of [-1, 1]) {
      const by = cy + q * up * (8.5 + d * 0.35 + R);
      g.shadow(cx + q * L, by - 1.6, R * 1.15, R * 1.1, 0.4);
      ball(g, cx + q * L, by, R, 'iron');
      g.text(cx + q * L, by, 'Blei', { size: 3.4, bold: true, c: '#ffffff', halo: false });
    }
    rod(g, cx - L * c, cy - L * sn, cx + L * c, cy + L * sn, 1, 'alu', 'round');
    for (const q of [-1, 1]) {
      ball(g, cx + q * L * c, cy + q * L * sn, 3, 'brass');
      g.arrow(cx + q * L * c, cy + q * L * sn, 0, q * up * 8, 'lorentz', q === 1 ? '$F_G$' : '', { at: [cx + L + 6.5, cy + up * 5], w: 0.8 });
    }
    // Spiegel und Lichtzeiger
    g.at(cx, cy, theta / RAD, () => block(g, 0, 0, 6, 1.5, 'steel', { r: 0.2 }));
    const wx = 142;
    const spot = clamp((s.metrics.sSpotMm ?? 0) * 1.6, -33, 33);
    const mid = 50;
    laser(g, 118, 12, 180 - Math.atan2(cy - 12, 118 - cx) / RAD, 'lorentz', 18, 7);
    beam(g, [[118, 12], [cx, cy]], 'lorentz', 0.4, 0.8);
    beam(g, [[cx, cy], [wx, mid]], 'lorentz', 0.28, 0.35);
    beam(g, [[cx, cy], [wx, mid + spot]], 'lorentz', 0.55);
    g.rect(wx + 1.6, mid, 3.2, 74, { fill: g.dark ? '#D8D3C5' : '#ffffff', c: 'soft', w: 0.3 });
    for (let i = -20; i <= 20; i += 5) {
      g.line(wx, mid + i * 1.6, wx + (i % 10 === 0 ? 2.4 : 1.4), mid + i * 1.6, '#3E454D', 0.25);
      if (i % 10 === 0) g.text(wx + 4.6, mid + i * 1.6, `${Math.abs(i)}`, { size: 2.9, c: 'soft', align: 'left' });
    }
    g.glow(wx, mid + spot, 6, 'lorentz', 0.9);
    g.circle(wx + 0.6, mid + spot, 1.2, { fill: 'lorentz' });
    g.text(wx + 1.6, 91, 'mm', { size: 3, c: 'soft' });
    g.text(cx, 6, 'Drehwaage von oben, Drehung stark vergrößert', { size: 3.4, c: 'soft' });
    return {
      look: 'Zwei Bleikugeln ziehen zwei kleine Kugeln an. Der lange Lichtzeiger macht die winzige Drehung sichtbar.',
      calc: `F = G \\cdot \\frac{m \\cdot M}{r^2} = ${tx((s.metrics.fGrav ?? 0) * 1e10, 2)} \\cdot 10^{-10}\\,N`,
    };
  },

  'ef-grav-potential': (g, p, s) => {
    g.night();
    stars(g, 100, 9);
    const { rRatio = 1.6, escaped = false } = view(s, 'gravFunnel2d');
    const [bx, , bz] = bodyPos(s, 'gp-probe-bus');
    const th = Math.atan2(bz, bx);
    const [cx, top] = [80, 71];
    const kx = 12.5;
    const ky = 3.7;
    const depth = (r: number) => -52 / r;
    const F = (r: number, a: number): Pt => [cx + r * kx * Math.cos(a), top + depth(r) - r * ky * Math.sin(a)];
    // Rand = Höhe null: Wer hier ankommt, ist frei
    for (const [r, w, a] of [[6.2, 0.35, 0.35], [5, 0.3, 0.4], [4, 0.3, 0.45], [3.2, 0.3, 0.5], [2.6, 0.3, 0.55], [2.1, 0.3, 0.6], [1.7, 0.3, 0.65], [1.35, 0.3, 0.7], [1, 0.3, 0.75]] as const) {
      g.path(curve((t) => F(r, t * TAU), 70), { c: '#4CA8E0', w, a, close: true });
    }
    for (let i = 0; i < 24; i++) g.path(curve((t) => F(1 / lerp(1, 1 / 6.2, t), (i * TAU) / 24), 26), { c: '#4CA8E0', w: 0.22, a: i % 24 < 12 ? 0.5 : 0.25 });
    const col = { earth: '#2F7FC4', moon: '#A7A9AC', mars: '#C5603A', jupiter: '#C79C6E' }[String(p.body)] ?? '#2F7FC4';
    const [, py] = F(1, 0);
    if (p.body === 'earth') earth(g, cx, py + 3, 9.5, g.clock * 5);
    else planet(g, cx, py + 3, 9.5, col as `#${string}`, { bands: p.body === 'jupiter' });
    const [x, y] = F(clamp(rRatio, 1, 6.2), th);
    g.ellipse(cx, top, 6.2 * kx, 6.2 * ky, { c: 'motion', w: 0.45, dash: true });
    g.text(cx, top + 6.2 * ky + 3.4, 'Rand: ab hier frei', { size: 3.5, c: 'motion', bold: true });
    g.line(x, y, x, top - Math.sin(th) * rRatio * ky, 'faint', 0.3, { dash: true });
    g.glow(x, y, 6, 'electric', 0.6);
    block(g, x, y, 2.6, 2.2, 'gold');
    for (const q of [-1, 1]) block(g, x + q * 3.5, y, 3.4, 1.4, 'blue', { r: 0.2 });
    const crashed = (s.metrics.crashed ?? 0) > 0.5 && !escaped;
    tag(g, 26, 94, escaped ? 'entkommt' : crashed ? 'stürzt ab' : 'gefangen', escaped ? 'motion' : crashed ? 'lorentz' : 'electric');
    g.text(g.L + 5, 14, `Tempo jetzt: ${g.n(num(p, 'vRatioEsc', 0.7) * (s.metrics.vEscKms ?? 0))} km/s`, { size: 3.8, align: 'left' });
    g.text(g.L + 5, 7.5, `zum Entkommen: ${g.n(s.metrics.vEscKms ?? 0)} km/s`, { size: 3.8, align: 'left', c: 'motion', bold: true });
    return {
      look: 'Die Schwerkraft ist wie ein Trichter. Wer schnell genug ist, rollt über den Rand und kommt nie zurück.',
      calc: `v_{Flucht} = \\sqrt{\\frac{2\\,G\\,M}{r}} = ${tx(s.metrics.vEscKms ?? 0, 2)}\\,\\tfrac{km}{s}`,
    };
  },

  'cap-car-highway': (g, p, s) => {
    const d = view(s, 'capCarHighway');
    const { vKmh = 0, stopDistM = 0, vCurveMaxKmh = 0 } = s.metrics;
    const wet = p.surface === 'wet';
    const ice = p.surface === 'ice';
    const dry = !wet && !ice;
    if (p.scenario === 'curve') {
      // Kurve von oben: Reibung muss die Fliehneigung halten
      if (!g.print) g.fillBox(g.L, g.B, g.R, g.T, g.vgrad(g.T, g.B, g.dark ? ['#22301F', '#18220F'] : ['#C6D9B2', '#A9C492']));
      const [cx, cy] = [80, -34];
      const R = 92;
      g.circle(cx, cy, R, { c: g.dark ? '#D9D6CC' : '#FFFFFF', w: 25 });
      g.circle(cx, cy, R, { c: g.print ? '#E4E4E0' : ice ? '#9DB9C9' : wet ? '#4B5560' : g.dark ? '#33363B' : '#8F949A', w: 23.6 });
      g.circle(cx, cy, R, { c: '#ffffff', w: 0.5, dash: [5, 4] });
      const a = 90 - (mod(phase('curve', s.time, vKmh * 0.12), 60) - 30);
      const slide = d.skidding ? 5 : 0;
      const [x, y] = [cx + (R - 6 + slide) * Math.cos(a * RAD), cy + (R - 6 + slide) * Math.sin(a * RAD)];
      g.at(x, y, a - 90 + (d.skidding ? -14 : 0), () => {
        block(g, 0, 0, 13, 6.4, 'red', { r: 2 });
        g.rect(1.6, 0, 3, 5, { r: 0.8, fill: '#2A3A47' });
        g.rect(-3.6, 0, 1.6, 4.8, { r: 0.6, fill: '#2A3A47' });
      });
      const u: Pt = [-Math.cos(a * RAD), -Math.sin(a * RAD)];
      const kf = 22 / Math.max(0.1, d.fGripMaxKn ?? 1);
      g.arrow(x, y, u[0] * clamp((d.fCentripetalKn ?? 0) * kf, 0, 44), u[1] * clamp((d.fCentripetalKn ?? 0) * kf, 0, 44), d.skidding ? 'lorentz' : 'electric', '$F_Z$', { w: 1.4 });
      const over = (d.fCentripetalKn ?? 0) > (d.fGripMaxKn ?? 1);
      g.rect(80, 20, 92, 15, { r: 2, fill: 'paper', c: 'hair', w: 0.3 });
      g.text(38, 23.6, `nötig: ${g.n(d.fCentripetalKn ?? 0)} kN`, { size: 3.8, bold: true, align: 'left', c: over ? 'lorentz' : 'electric', halo: false });
      g.text(38, 17, `Reifen halten höchstens: ${g.n(d.fGripMaxKn ?? 0)} kN`, { size: 3.8, align: 'left', halo: false });
      tag(g, 80, 92, over ? 'rutscht aus der Kurve' : 'Reifen halten', over ? 'lorentz' : 'motion');
      return {
        look: 'Doppeltes Tempo braucht in der Kurve die vierfache Kraft. Irgendwann schaffen die Reifen das nicht mehr.',
        calc: `F_Z = \\frac{m\\, v^2}{r} = ${tx(d.fCentripetalKn ?? 0)}\\,kN, \\quad v_{max} = ${tx(vCurveMaxKmh, 0)}\\,\\tfrac{km}{h}`,
      };
    }
    const road = 26;
    const way = (d.distM ?? 0) * 7;
    g.outdoors(road + 8, 'gras');
    hills(g, road + 8, 22, 2, way * 0.12);
    cloud(g, mod(40 - way * 0.05, 200) - 20, 82, 22, 0.7);
    cloud(g, mod(130 - way * 0.05, 200) - 20, 74, 16, 0.6);
    for (let i = 0; i < 7; i++) tree(g, mod(i * 41 - way * 0.6, 290) - 60, road + 7.5, 13 + (i % 3) * 3);
    if (!g.print) g.fillBox(g.L, road - 9, g.R, road + 5, ice ? (g.dark ? '#6E8A9B' : '#CFE2EC') : wet ? (g.dark ? '#28313A' : '#7F8D99') : g.dark ? '#33363B' : '#A2A6AC');
    for (let i = 0; i < 9; i++) {
      const x = mod(i * 26 - way, 234) - 40;
      g.line(x, road - 5, x + 12, road - 5, '#ffffff', 0.7, { a: 0.85 });
    }
    const braking = (d.fBrakeKn ?? 0) > 0.05;
    const x = 72;
    car(g, x, road, 52, 'red', { s: way, brake: braking });
    if (wet) for (let i = 0; i < 12; i++) g.line(mod(i * 17 - way, 200) - 20, 90 - (i * 13) % 50, mod(i * 17 - way, 200) - 23, 84 - (i * 13) % 50, '#8FC1E8', 0.3, { a: 0.6 });
    const kf = 3.2;
    const L = (v: number) => clamp(v * kf, 0, 40);
    if ((d.fDriveKn ?? 0) > 0.05) g.arrow(x + 28, road + 7, L(d.fDriveKn ?? 0), 0, 'motion', '$F_{Antrieb}$', { w: 1.4 });
    if ((d.fDragKn ?? 0) > 0.05) g.arrow(x - 27, road + 14, -L(d.fDragKn ?? 0), 0, 'magnetic', '$F_{Luft}$', { w: 1.4 });
    if (braking) g.arrow(x - 27, road + 5, -L(d.fBrakeKn ?? 0), 0, 'lorentz', '$F_{Brems}$', { w: 1.4 });
    g.text(x, 66, `${g.n(vKmh, 0)}`, { size: 13, bold: true });
    g.text(x + 6 + g.textWidth(g.n(vKmh, 0), 13, true) / 2, 63.4, 'km/h', { size: 4.6, c: 'soft', align: 'left' });
    g.text(x, 55, d.aquaplaning ? 'Aquaplaning: Die Reifen schwimmen auf!' : d.skidding ? 'Die Reifen rutschen' : `Bremsweg bei diesem Tempo: ${g.n(stopDistM, 0)} m`, { size: 4, c: d.aquaplaning || d.skidding ? 'lorentz' : 'soft', bold: Boolean(d.aquaplaning || d.skidding) });
    tag(g, 146, 93, dry ? 'trocken' : wet ? 'nass' : 'Eis', dry ? 'motion' : wet ? 'magnetic' : 'electron', 'right');
    return {
      look: 'Der Luftwiderstand wächst mit dem Quadrat des Tempos. Sind beide Pfeile gleich lang, wird das Auto nicht mehr schneller.',
      calc: braking ? `s = \\frac{v^2}{2\\,a} \\approx ${tx(stopDistM, 0)}\\,m` : `a = \\frac{F_{Antrieb} - F_{Luft}}{m} = ${tx(d.aMs2 ?? 0, 2)}\\,\\tfrac{m}{s^2}`,
    };
  },
};
