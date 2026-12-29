import { ball, beam, block, display, dot, earth, graph, hills, mirror, plot, rod, stars, tag, tree } from '../parts';
import { clamp, de, lerp, mod, num, type Pt, rnd } from '../pen';
import { type Scenes, tx } from './index';

export const SCENES: Scenes = {
  'ef-lightclock': (g, p, s) => {
    const beta = num(p, 'beta', 0.6);
    const { gamma = 1, ticksRest = 0, ticksMov = 0 } = s.metrics;
    const d = (s.view2D as { halfTripsMov?: number; halfTripsRest?: number }) ?? {};
    const inShip = p.frame === 'ship';
    const tri = (n: number) => { const q = mod(n, 2); return q < 1 ? q : 2 - q; };
    const [B, H0] = [28, 44];
    const clock = (x: number, w: number, y: number, t: string) => {
      mirror(g, x + w / 2, B, x - w / 2, B, 2);
      mirror(g, x - w / 2, B + H0, x + w / 2, B + H0, 2);
      rod(g, x - w / 2 - 1, B, x - w / 2 - 1, B + H0, 0.8, 'steel');
      rod(g, x + w / 2 + 1, B, x + w / 2 + 1, B + H0, 0.8, 'steel');
      g.glow(x, y, 7, '#FFD24A', 0.9);
      g.circle(x, y, 1.6, { fill: '#FFF3C4', c: '#E5A92E', w: 0.4 });
      g.text(x, B + H0 + 8, t, { size: 3.8, bold: true });
    };
    // Ruhende Uhr
    const yr = B + H0 * tri(d.halfTripsRest ?? 0);
    beam(g, [[24, B], [24, B + H0]], '#E5A92E', 0.35, 0.5);
    clock(24, 14, yr, inShip ? 'Uhr am Boden' : 'steht bei dir');
    display(g, 24, 14, 20, `${de(Math.floor(ticksRest * 10) / 10)}`, { label: undefined });
    g.text(24, 5.6, 'Ticks', { size: 3.2, c: 'soft' });
    // Bewegte Uhr: im Raumschiff
    const nm = d.halfTripsMov ?? 0;
    const step = clamp(beta * gamma * H0, 0, 200) * (beta > 0.75 ? 0.75 / beta ** 2 : 1);
    const span = 96;
    const x0 = 54;
    const travelled = inShip ? 44 : mod(nm * step, span);
    const x = x0 + travelled;
    const wrap = Math.floor((nm * step) / span) * span;
    if (!inShip) {
      const from = Math.ceil(wrap / Math.max(step, 0.01));
      const pts: Pt[] = [];
      if (step > 0.5) {
        pts.push([x0, B + H0 * tri(wrap / step)]);
        for (let i = from; i <= nm; i++) if (i * step >= wrap) pts.push([x0 + i * step - wrap, B + H0 * tri(i)]);
      }
      pts.push([x, B + H0 * tri(nm)]);
      if (pts.length > 1) beam(g, pts, 'electric', 0.6, 0.9);
    } else beam(g, [[x, B], [x, B + H0]], '#E5A92E', 0.35, 0.5);
    clock(x, 14, B + H0 * tri(nm), inShip ? 'du fliegst mit' : 'fliegt vorbei');
    g.arrow(x + 10, B - 6, clamp(beta * 24, 2, 24), 0, 'motion', `${g.n(beta, 2)} · $c$`, { w: 1 });
    display(g, 104, 14, 20, `${de(Math.floor(ticksMov * 10) / 10)}`, { c: '#FFC26B' });
    g.text(104, 5.6, 'Ticks', { size: 3.2, c: 'soft' });
    if (beta > 0.02) tag(g, 104, 92, inShip ? 'An Bord merkt man davon nichts' : `Bewegte Uhr geht ${g.n(gamma, 2)}-mal langsamer`, 'electric');
    return {
      look: inShip ? 'Fliegst du mit, tickt deine Uhr ganz normal: Das Licht läuft gerade hoch und runter.' : 'In der bewegten Uhr läuft das Licht schräg, also weiter. Licht ist immer gleich schnell, darum tickt sie langsamer.',
      calc: `\\gamma = \\frac{1}{\\sqrt{1 - v^2/c^2}} = \\frac{1}{\\sqrt{1 - ${tx(beta, 2)}^2}} = ${tx(gamma, 3)}`,
    };
  },

  'rel-lorentz-muons': (g, p, s) => {
    const { gamma = 1, survRel = 0, hContractedKm = 1 } = s.metrics;
    const prog = (s.view2D as { muons?: { prog: number } })?.muons?.prog ?? 0;
    const h0 = num(p, 'altitudeKm', 10);
    const own = p.refFrame === 'muon';
    const ground = 14;
    const top = own ? ground + clamp(74 / gamma, 6, 74) : 88;
    g.outdoors(ground, 'gras');
    if (!g.print) g.fillBox(g.L, 60, g.R, g.T, g.vgrad(g.T, 60, ['#070B14', g.dark ? '#121D2B00' : '#BBD8EC00']));
    hills(g, ground, 24, 4);
    for (const x of [-6, 8, 150, 166]) tree(g, x, ground, 10);
    // Entstehungshöhe
    g.line(g.L, top, g.R, top, 'magnetic', 0.4, { dash: true });
    const lane = (x: number, surv: number, title: string, c: 'soft' | 'motion', seed: number) => {
      g.text(x, 95, title, { size: 3.9, bold: true, c });
      const n = 44;
      let alive = 0;
      const y = lerp(top, ground + 1, prog);
      const lambda = -Math.log(Math.max(1e-9, surv));
      for (let i = 0; i < n; i++) {
        const die = -Math.log(1 - rnd(i, seed)) / lambda;
        const px = x + (rnd(i, seed + 2) - 0.5) * 34;
        const jitter = (rnd(i, seed + 5) - 0.5) * 4;
        if (die > 1) alive++;
        if (die > prog) {
          g.line(px, y + jitter + 7, px, y + jitter, c === 'soft' ? 'neutral' : 'motion', 0.35, { a: 0.45 });
          g.circle(px, y + jitter, 0.95, { fill: c === 'soft' ? 'neutral' : 'motion' });
        } else {
          const dy = lerp(top, ground, die) + jitter;
          g.line(px - 0.8, dy - 0.8, px + 0.8, dy + 0.8, 'lorentz', 0.25, { a: 0.5 });
          g.line(px - 0.8, dy + 0.8, px + 0.8, dy - 0.8, 'lorentz', 0.25, { a: 0.5 });
        }
      }
      return alive;
    };
    lane(46, Math.max(1e-7, s.metrics.survClassic ?? 1e-7), 'ohne Relativität', 'soft', 3);
    lane(108, survRel, 'mit Relativität', 'motion', 8);
    g.dim(140, ground, 140, top, own ? `${g.n(hContractedKm)} km` : `${g.n(h0, 0)} km`, -3.4, 'magnetic');
    g.text(46, 6.4, 'fast keins kommt an', { size: 3.6 });
    g.text(108, 6.4, `${g.n(survRel * 100, 1)} von 100 kommen an`, { size: 3.6, bold: true });
    return {
      look: own ? 'Aus Sicht des Myons ist die Luftschicht zusammengeschrumpft. Darum schafft es den Weg in seinem kurzen Leben.' : 'Für schnelle Myonen vergeht die Zeit langsamer. Deshalb zerfallen sie später und erreichen den Boden.',
      calc: own ? `h' = \\frac{h_0}{\\gamma} = \\frac{${tx(h0, 0)}\\,km}{${tx(gamma, 2)}} = ${tx(hContractedKm, 2)}\\,km` : `\\tau' = \\gamma \\cdot \\tau_0 = ${tx(gamma, 2)} \\cdot 2{,}2\\,\\mu s = ${tx(gamma * 2.2)}\\,\\mu s`,
    };
  },

  'rel-minkowski': (g, p, s) => {
    const beta = num(p, 'beta', 0.55);
    const a = num(p, 'eventDist', 2.4);
    const { gamma = 1, deltaCtPrime = 0 } = s.metrics;
    const [cx, cy, k] = [54, 34, 14];
    const P = (x: number, t: number): Pt => [cx + x * k, cy + t * k];
    g.clipRect(6, 5, 104, 97, () => {
      // Lichtkegel
      g.path([P(0, 0), P(5, 5), P(-5, 5)], { fill: '#E5A92E', a: 0.09, close: true });
      g.line(...P(-5, -5), ...P(5, 5), '#E5A92E', 0.4, { dash: true });
      g.line(...P(5, -5), ...P(-5, 5), '#E5A92E', 0.4, { dash: true });
      for (let i = -3; i <= 4; i++) {
        g.line(...P(-5, i), ...P(5, i), 'hair', 0.2);
        g.line(...P(i, -5), ...P(i, 5), 'hair', 0.2);
      }
      // Gleichzeitig für den Zug
      for (const x of [-a, a]) g.line(...P(x - 5, -5 * beta), ...P(x + 5, 5 * beta), 'electric', 0.35, { dash: true, a: 0.7 });
    });
    g.arrow(...P(-3.3, 0), 6.8 * k, 0, 'ink', '$x$', { w: 0.45 });
    g.arrow(...P(0, -1.9), 0, 6.1 * k, 'ink', '$ct$', { w: 0.45 });
    g.line(...P(-3.2, -3.2 * beta), ...P(3.3, 3.3 * beta), 'electric', 0.7);
    g.text(...P(3.3, 3.3 * beta + 0.36), "$x'$", { size: 4, c: 'electric', bold: true });
    g.line(...P(-1.9 * beta, -1.9), ...P(3.9 * beta, 3.9), 'electric', 0.7);
    g.text(...P(3.9 * beta + 0.4, 4), "$ct'$", { size: 4, c: 'electric', bold: true });
    for (const [x, n, c] of [[-a, 'A', 'magnetic'], [a, 'B', 'lorentz']] as const) {
      dot(g, P(x, 0), c, 1.7);
      g.text(P(x, 0)[0], cy - 5, n, { size: 4.4, bold: true, c });
    }
    g.text(P(-3, 3)[0] + 9, P(-3, 3)[1] + 6, 'Licht', { size: 3.2, c: '#C98F1C' });
    g.handle(...P(3.6 * beta, 3.6), 2.2, 'x', (x) => ({ beta: (x - cx) / k / 3.6 }));
    // Zwei Uhren im Klartext
    const x = 110;
    g.text(x, 84, 'Zwei Blitze: A und B', { size: 4.6, bold: true, align: 'left' });
    g.text(x, 72, 'Am Bahnsteig', { size: 3.8, c: 'soft', align: 'left' });
    g.text(x, 65.6, 'gleichzeitig', { size: 5, bold: true, align: 'left' });
    g.text(x, 52, 'Im Zug', { size: 3.8, c: 'electric', align: 'left' });
    const early = Math.abs(deltaCtPrime) < 0.02 ? 'auch gleichzeitig' : `${deltaCtPrime < 0 ? 'B' : 'A'} zuerst`;
    g.text(x, 45.6, early, { size: 5, bold: true, align: 'left' });
    if (Math.abs(deltaCtPrime) >= 0.02) g.text(x, 38.6, `${g.n(Math.abs(deltaCtPrime))} s früher`, { size: 4, align: 'left', c: 'electric' });
    return {
      look: 'Zieh an der schrägen Achse. Was für den Bahnsteig gleichzeitig ist, passiert für den Zug nacheinander.',
      calc: `\\Delta (ct') = -\\gamma\\, \\beta\\, \\Delta x = -${tx(gamma, 2)} \\cdot ${tx(beta, 2)} \\cdot ${tx(2 * a)} = ${tx(deltaCtPrime, 2)}\\,Ls`,
    };
  },

  'app-gps-relativity': (g, p, s) => {
    g.night('#0B1322', '#05070B');
    stars(g, 110, 5);
    const { srtUsDay = 0, artUsDay = 0, netUsDay = 0, driftKmDay = 0 } = s.metrics;
    const on = Boolean(p.correctionOn);
    const [cx, cy, R] = [40, 38, 25];
    const orb = R + 6 + (num(p, 'altitudeKm', 20200) / 35800) * 27;
    g.circle(cx, cy, orb, { c: '#5F7C98', w: 0.35, dash: true });
    earth(g, cx, cy, R, g.clock * 5);
    const a = 0.75 + Math.sin(g.clock * 0.3) * 0.3;
    const [x, y] = [cx + orb * Math.cos(a), cy + orb * Math.sin(a)];
    const spot: Pt = [cx + R * 0.72, cy + R * 0.66];
    for (let i = 0; i < 4; i++) {
      const q = mod(g.clock * 0.7 + i / 4, 1);
      g.circle(lerp(x, spot[0], q), lerp(y, spot[1], q), 0.7, { fill: 'electric', a: 1 - q * 0.6 });
    }
    g.line(x, y, ...spot, 'electric', 0.3, { a: 0.5 });
    g.circle(...spot, 1, { fill: 'lorentz' });
    g.at(x, y, 35, () => {
      block(g, 0, 0, 4, 4, 'gold');
      for (const q of [-1, 1]) block(g, q * 6.4, 0, 7, 3.2, 'blue', { r: 0.3 });
    });
    // Wie die Satellitenuhr abweicht
    const bx = 112;
    g.text(bx + 4, 93, 'So geht die Satellitenuhr pro Tag', { size: 3.8, bold: true });
    const kx = 0.62;
    const zero = bx - 10;
    const row = (yy: number, v: number, t: string, c: 'magnetic' | 'electric' | 'motion') => {
      g.rect(zero + (v * kx) / 2, yy, Math.max(0.4, Math.abs(v * kx)), 6, { fill: c, r: 0.6 });
      g.text(zero + 2 * Math.sign(v) + v * kx, yy, `${v > 0 ? '+' : '−'}${g.n(Math.abs(v))} µs`, { size: 3.8, bold: true, c, align: v > 0 ? 'left' : 'right' });
      g.text(zero + 2, yy + 5.6, t, { size: 3.1, c: 'soft', align: 'left' });
    };
    row(79, srtUsDay, 'schnell unterwegs: langsamer', 'magnetic');
    row(64, artUsDay, 'weniger Schwerkraft: schneller', 'electric');
    row(49, netUsDay, 'zusammen', 'motion');
    g.line(zero, 88, zero, 44, 'soft', 0.4);
    // Folge auf der Karte
    g.rect(bx + 4, 21, 78, 26, { r: 2, fill: g.dark ? '#1B2630' : '#EAF0E6', c: 'hair', w: 0.4 });
    for (let i = 0; i < 5; i++) g.line(bx - 32 + i * 16, 8.6, bx - 26 + i * 16, 33.4, '#3B4C59', 0.7);
    g.line(bx - 35, 22, bx + 43, 19, '#4D6272', 1.2);
    const off = on ? 0 : clamp(driftKmDay * 3.2, 0, 44);
    const home = bx - 18;
    g.circle(home, 21, 1.6, { fill: 'motion' });
    g.text(home, 27, 'du', { size: 3.4, bold: true, c: 'motion' });
    if (off > 0.5) {
      g.line(home, 21, home + off, 21, 'lorentz', 0.5, { dash: true });
      g.circle(home + off, 21, 1.6, { fill: 'lorentz' });
      g.text(home + off / 2, 13.4, `Navi: ${g.n(driftKmDay)} km daneben`, { size: 3.6, bold: true, c: 'lorentz' });
    } else g.text(home + 8, 21, 'Navi: genau richtig', { size: 3.6, bold: true, c: 'motion', align: 'left' });
    return {
      look: on ? 'Mit Einsteins Korrektur stimmt der Ort. Schalte sie aus und schau, was das Navi anzeigt.' : 'Ohne die Korrektur läge das Navi schon nach einem Tag kilometerweit daneben.',
      calc: `${tx(srtUsDay)}\\,\\mu s + ${tx(artUsDay)}\\,\\mu s = ${tx(netUsDay)}\\,\\mu s \\text{ pro Tag}`,
    };
  },

  'rel-energy-mass': (g, p, s) => {
    const U = num(p, 'uAccelMv', 1);
    const E0 = s.metrics.e0MeV ?? 0.511;
    const { betaRel = 0, betaClassic = 0, gamma = 1, eTotMeV = 1 } = s.metrics;
    const proton = p.particle === 'proton';
    // Beschleuniger
    g.rect(80, 84, 150, 15, { r: 3, fill: g.vgrad(92, 76, g.dark ? ['#39424B', '#1E242A'] : ['#EEF2F5', '#C9D3DB']), c: '#7F8D9A', w: 0.4 });
    for (let i = 0; i < 9; i++) {
      const w = 5 + i * 0.9;
      const x = 16 + i * 14.6;
      block(g, x, 89, w, 2.6, 'copper');
      block(g, x, 79, w, 2.6, 'copper');
    }
    for (let i = 0; i < 3; i++) {
      const q = mod(g.clock * 0.28 * Math.max(0.15, betaRel) + i / 3, 1);
      const x = 8 + 144 * q ** 1.25;
      g.line(x - 9 * betaRel, 84, x, 84, proton ? 'positive' : 'electron', 0.8, { a: 0.4 });
      ball(g, x, 84, proton ? 1.9 : 1.3, proton ? '#D9515F' : '#5FA8F5');
    }
    // Tempo über Spannung
    const Umax = 5;
    const P = plot(g, 20, 14, 98, 50, { x: [0, Umax], y: [0, 1.25], xt: 'Beschleunigungsspannung in MV', yt: 'Tempo', xn: [0, 1, 2, 3, 4, 5], digits: 0 });
    const rel = (u: number) => { const q = 1 + u / E0; return Math.sqrt(1 - 1 / (q * q)); };
    const cla = (u: number) => Math.sqrt((2 * u) / E0);
    g.line(...P(0, 1), ...P(Umax, 1), 'lorentz', 0.6, { dash: true });
    g.text(P(Umax, 1)[0] + 2, P(0, 1)[1], '$c$', { size: 4.6, c: 'lorentz', bold: true, align: 'left' });
    g.clipRect(20, 14, 122, 66, () => graph(g, P, cla, 0, Umax, 'faint', { dash: true, n: 160 }));
    graph(g, P, rel, 0, Umax, 'motion', { w: 0.9, n: 160 });
    const uc = Math.min(Umax, (0.62 * E0));
    g.text(P(uc, 0)[0] + 2, 62.6, proton ? '' : 'ohne Relativität', { size: 3.2, c: 'soft', align: 'left' });
    dot(g, P(U, rel(U)), 'motion', 1.7);
    g.handle(...P(U, rel(U)), 2, 'x', (x) => ({ uAccelMv: ((x - 20) / 98) * Umax }));
    g.text(126, 46, `${g.n(betaRel * 100, betaRel > 0.99 ? 2 : 1)} %`, { size: 6.4, bold: true, c: 'motion', align: 'left' });
    g.text(126, 39.4, 'der Licht-', { size: 3.5, c: 'soft', align: 'left' });
    g.text(126, 34.6, 'geschwindigkeit', { size: 3.5, c: 'soft', align: 'left' });
    void betaClassic;
    return {
      look: 'Mehr Spannung bringt immer mehr Energie, aber das Tempo bleibt unter der Lichtgeschwindigkeit.',
      calc: `E = \\gamma\\, m\\, c^2 = ${tx(gamma, 2)} \\cdot ${tx(E0, proton ? 0 : 3)}\\,MeV = ${tx(eTotMeV, 2)}\\,MeV`,
    };
  },
};
