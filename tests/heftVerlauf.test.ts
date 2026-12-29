import { describe, expect, it } from 'vitest';
import { EINTRAG } from '../heft/src/abitur';
import { diagrammSzene, entpacke, type Punkt, stellen } from '../heft/src/diagramm';
import { ABLAEUFE, rechneVerlauf, verlaeufe, vonVorn } from '../heft/src/verlauf';
import { EXPERIMENT_BY_ID, getDefaultParams } from '../src/physics/curriculum/catalog';
import { loadExperimentRuntime } from '../src/physics/simulations/registry';
import type { ParamValues } from '../src/physics/simulations/types';
import { installFakeDocument, probeScene } from './sceneHarness';

installFakeDocument();
const G = 9.81;
const grund = (id: string, dazu: ParamValues = {}): ParamValues => ({ ...getDefaultParams(EXPERIMENT_BY_ID[id]), __fidelity: 'ideal', ...dazu });
const kurven = async (id: string, tex: string, dazu: ParamValues = {}): Promise<Punkt[][]> => {
  const p = grund(id, dazu);
  const g = verlaeufe(id, p).find((v) => v.tex === tex)!;
  return rechneVerlauf(id, await loadExperimentRuntime(id), p, g).verlauf.split('|').map(entpacke);
};
/** Größte Abweichung von der Formel im Verhältnis zur Spannweite. */
const fehler = (k: readonly Punkt[], f: (t: number) => number): number => {
  const soll = k.map(([t]) => f(t));
  const weite = Math.max(...soll.map(Math.abs)) || 1;
  return Math.max(...k.map(([, y], i) => Math.abs(y - soll[i]))) / weite;
};

describe('Diagramme aus Abläufen, unabhängig nachgerechnet', () => {
  it('Laden und Entladen am Kondensator folgen der e-Funktion', async () => {
    for (const [r, c] of [[100, 10], [250, 4], [50, 20]]) {
      const tau = (r * c) / 1000;
      const p = { voltage: 9, resistance: r, capacitanceMf: c };
      const [laden] = await kurven('em-rc-rl', 'U_C', p);
      expect(laden[laden.length - 1][0]).toBeCloseTo(5 * tau, 3);
      expect(fehler(laden, (t) => 9 * (1 - Math.exp(-t / tau)))).toBeLessThan(0.01);
      const [strom] = await kurven('em-rc-rl', 'I', p);
      expect(fehler(strom.slice(1), (t) => (9000 / r) * Math.exp(-t / tau))).toBeLessThan(0.015);
      const [entladen] = await kurven('em-rc-rl', 'U_C', { ...p, switchClosed: false });
      expect(entladen[0][1]).toBeCloseTo(9, 1);
      expect(fehler(entladen, (t) => 9 * Math.exp(-t / tau))).toBeLessThan(0.01);
    }
  });
  it('der Strom durch die Spule steigt mit L durch R an', async () => {
    const [i] = await kurven('em-rc-rl', 'I', { circuitType: 'RL', voltage: 12, resistance: 100, inductanceH: 2 });
    expect(fehler(i, (t) => 120 * (1 - Math.exp(-t / 0.02)))).toBeLessThan(0.06);
  });
  it('Fall, Fahrbahn und Wurf', async () => {
    const [s] = await kurven('ef-fall', 's');
    expect(s[s.length - 1][0]).toBeCloseTo(Math.sqrt(10 / G), 1);
    expect(fehler(s, (t) => Math.min(5, (G / 2) * t * t))).toBeLessThan(0.01);
    const [v] = await kurven('ef-fall', 'v');
    expect(fehler(v.slice(0, -2), (t) => G * t)).toBeLessThan(0.01);
    const a = (0.4 * G) / 1.4;
    const p = { hangMass: 0.4, mass: 1, mu: 0, v0: 0.4 };
    expect(fehler((await kurven('ef-track', 's', p))[0], (t) => 0.4 * t + (a / 2) * t * t)).toBeLessThan(0.01);
    expect(fehler((await kurven('ef-track', 'v', p))[0], (t) => 0.4 + a * t)).toBeLessThan(0.01);
    const w = { angleDeg: 50, v0: 10, height: 1, dragCoeff: 0 };
    const [vx, vy] = [10 * Math.cos((50 * Math.PI) / 180), 10 * Math.sin((50 * Math.PI) / 180)];
    expect(fehler((await kurven('ef-throw', 'y', w))[0], (t) => Math.max(0, 1 + vy * t - (G / 2) * t * t))).toBeLessThan(0.01);
    const [kx, ky] = await kurven('ef-throw', 'v', w);
    expect(fehler(kx, () => vx)).toBeLessThan(0.001);
    expect(fehler(ky, (t) => vy - G * t)).toBeLessThan(0.01);
  });
  it('Pendel, Schwingkreis und Generator', async () => {
    const w = Math.sqrt(20 / 0.8);
    const p = { pendulumKind: 'spring', mass: 0.8, springD: 20, amplitude: 0.2, damping: 0 };
    expect(fehler((await kurven('wave-pendulum', 'y', p))[0], (t) => 0.2 * Math.cos(w * t))).toBeLessThan(0.01);
    const [pot, kin] = await kurven('wave-pendulum', 'E', p);
    expect(fehler(pot, (t) => 0.4 * Math.cos(w * t) ** 2)).toBeLessThan(0.01);
    expect(fehler(pot.map(([t, e], i): Punkt => [t, e + kin[i][1]]), () => 0.4)).toBeLessThan(0.005);
    // Beim Schwingkreis steht echte Zeit in Millisekunden an der Achse
    const [u] = await kurven('wave-oscillator', 'U,\\ I', { inductance: 50, capacitance: 200, damping: 0 });
    const wl = 1 / Math.sqrt(0.05 * 200e-6);
    expect(fehler(u, (t) => 100 * Math.cos((wl * t) / 1000))).toBeLessThan(0.01);
    const [ind] = await kurven('em-induction', 'U', { freq: 2, bField: 100, turns: 30, areaCm2: 50 });
    const wi = 4 * Math.PI;
    expect(fehler(ind, (t) => 30 * 0.1 * 0.005 * wi * Math.sin(wi * t))).toBeLessThan(0.01);
  });
  it('der Zerfall steht in echter Zeit da und halbiert sich nach der echten Halbwertszeit', async () => {
    for (const [n, T] of [['C14', 5.73], ['I131', 8.02], ['Co60', 5.27]] as const) {
      const [k] = await kurven('nuc-decay', 'N', { decayNuclide: n, nucleusCount: '10000' });
      expect(k[k.length - 1][0]).toBeCloseTo(4 * T, 2);
      expect(fehler(k, (t) => 10000 * 0.5 ** (t / T)), n).toBeLessThan(0.02);
    }
  });
  it('gibt es nur für Versuche in der App und zeichnet jede Größe ohne Fehler', async () => {
    for (const id of Object.keys(ABLAEUFE)) {
      expect(EINTRAG.has(id), id).toBe(true);
      const p = grund(id);
      const rt = await loadExperimentRuntime(id);
      for (const g of verlaeufe(id, p)) {
        const seit = performance.now();
        const w = rechneVerlauf(id, rt, p, g);
        expect(performance.now() - seit, `${id} rechnet zu lange`).toBeLessThan(250);
        const alle = w.verlauf.split('|').map(entpacke);
        for (const k of alle) expect(k.length, `${id} ${g.tex}`).toBeGreaterThan(50);
        for (const [a, b] of stellen(w, alle[0][40][0])) for (const q of [a, b]) expect(q > 0 && q < 1, `${id} ${g.tex}`).toBe(true);
        const bild = probeScene(diagrammSzene, w, rt.snapshot(p));
        expect(bild.bad, `${id} ${g.tex}`).toEqual([]);
      }
      // Auch der laufende Versuch beginnt dort, wo die Kurve beginnt
      expect(Number.isFinite(vonVorn(id, rt, p))).toBe(true);
    }
  });
});
