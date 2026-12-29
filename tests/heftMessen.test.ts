import { describe, expect, test } from 'vitest';
import { EINTRAG, reglerVon } from '../heft/src/abitur';
import { entpacke } from '../heft/src/diagramm';
import { MESSUNGEN, Messreihe } from '../heft/src/messen';
import { EXPERIMENT_BY_ID, getDefaultParams } from '../src/physics/curriculum/catalog';
import { loadExperimentRuntime } from '../src/physics/simulations/registry';
import type { ParamValues } from '../src/physics/simulations/types';

/** Unabhängig nachgerechnet: So muss der Messwert von der verstellten Größe abhängen, bis auf einen festen Faktor. */
const GESETZ: Record<string, (x: number) => number> = {
  'found-hooke massG': (m) => m,
  'found-hooke springD': (d) => 1 / d,
  'ef-cavendish distCm': (r) => 1 / r ** 2,
  'ef-cavendish bigMass': (m) => m,
  'ef-lightclock beta': (b) => 1 / Math.sqrt(1 - b * b),
  'em-coulomb distance': (r) => 1 / r ** 2,
  'em-coulomb q1': (q) => Math.abs(q),
  'em-capacitor voltage': (u) => u,
  'em-capacitor spacingMm': (d) => 1 / d,
  'em-rc-rl resistance': (r) => r,
  'em-rc-rl capacitanceMf': (c) => c,
  'em-millikan nCharge': (n) => 1 / n,
  'em-millikan radiusUm': (r) => r ** 3,
  'em-leiterschaukel current': (i) => i,
  'em-leiterschaukel bField': (b) => b,
  'em-braun uDeflect': (u) => u,
  'em-braun uAccel': (u) => 1 / u,
  'em-fadenstrahl bField': (b) => 1 / b,
  'em-fadenstrahl uAccel': (u) => Math.sqrt(u),
  'em-hall-coil current': (i) => i,
  'em-hall-coil bField': (b) => b,
  'em-hall-coil thicknessMm': (d) => 1 / d,
  'em-mass-spec bAnalyzer': (b) => 1 / b,
  'em-cyclotron bField': (b) => b,
  'em-induction freq': (f) => f,
  'em-induction turns': (n) => n,
  'em-transformer n2': (n) => n,
  'wave-pendulum mass': (m) => Math.sqrt(m),
  'wave-pendulum springD': (d) => 1 / Math.sqrt(d),
  'wave-oscillator capacitance': (c) => Math.sqrt(c),
  'wave-oscillator inductance': (l) => Math.sqrt(l),
  'q-bragg uAccelKv': (u) => 1 / Math.sqrt(u),
  'nuc-well quantumN': (n) => n * n,
  'nuc-well wellWidthNm': (l) => 1 / l ** 2,
  'q-xray uAccelKv': (u) => 1 / u,
};
const grund = (id: string): ParamValues => ({ ...getDefaultParams(EXPERIMENT_BY_ID[id]), __fidelity: 'ideal' });

describe('Messen am Versuch', () => {
  test('jede Zeile passt zu einem Versuch, seinen Reglern und einem echten Messwert', async () => {
    for (const [id, ms] of MESSUNGEN) {
      expect(EINTRAG.has(id), id).toBe(true);
      const rt = await loadExperimentRuntime(id);
      rt.reset(grund(id));
      const { metrics } = rt.snapshot(grund(id));
      for (const m of ms) {
        expect(metrics, `${id} ${m.metrik}`).toHaveProperty(m.metrik);
        for (const x of m.x) if (x.key !== 'zeit') expect(EXPERIMENT_BY_ID[id].params.map((d) => d.key), `${id} ${x.key}`).toContain(x.key);
      }
      // Mindestens eine der Größen liegt auch wirklich auf einem Regler im Fenster
      const regler = reglerVon(id, EXPERIMENT_BY_ID[id].params, grund(id)).map((d) => d.key);
      expect(ms.some((m) => m.x.some((x) => x.key === 'zeit' || regler.includes(x.key))), id).toBe(true);
    }
  });

  test.each(Object.keys(GESETZ))('%s folgt dem Gesetz', async (zeile) => {
    const [id, key] = zeile.split(' ');
    const d = EXPERIMENT_BY_ID[id].params.find((q) => q.key === key)!;
    const reihe = new Messreihe(id, EXPERIMENT_BY_ID[id].params);
    const rt = await loadExperimentRuntime(id);
    const [von, bis] = [Math.max(d.min!, 0), d.max!];
    const xs = [0.3, 0.42, 0.55, 0.7].map((q) => (Number.isInteger(d.step ?? 0.5) ? Math.max(1, Math.round(von + (bis - von) * q)) : von + (bis - von) * q));
    for (const x of new Set(xs)) {
      const p = { ...grund(id), [key]: x };
      rt.reset(p);
      const s = rt.snapshot(p);
      expect(reihe.miss({ params: p, metrics: s.metrics, zeit: s.time }, key)).toBe('ok');
    }
    const p = reihe.punkte();
    const k = p.map(([x, y]) => y / GESETZ[zeile](x));
    for (const q of k) expect(Math.abs(q / k[0] - 1), `${zeile}: ${JSON.stringify(p)}`).toBeLessThan(0.03);
  });

  test('freier Fall über der Zeit ergibt s = ½ g t²', async () => {
    const id = 'ef-fall';
    const p = grund(id);
    const rt = await loadExperimentRuntime(id);
    rt.reset(p);
    const reihe = new Messreihe(id, EXPERIMENT_BY_ID[id].params);
    for (let i = 1; i <= 60; i++) {
      rt.step(1 / 60, p);
      const s = rt.snapshot(p);
      if (i % 12 === 0) expect(reihe.miss({ params: p, metrics: s.metrics, zeit: s.time })).toBe('ok');
    }
    const d = reihe.diagramm()!;
    expect(d.art).toBe('quadrat');
    expect(d.xName).toBe('$t$ in s');
    for (const [t, s] of entpacke(d.punkte)) expect(s).toBeCloseTo(0.5 * 9.81 * t * t, 2);
  });

  test('Photoeffekt über der Frequenz: Die Steigung ist h', async () => {
    const id = 'q-photo';
    const rt = await loadExperimentRuntime(id);
    const reihe = new Messreihe(id, EXPERIMENT_BY_ID[id].params);
    for (const wavelengthNm of [250, 300, 360, 420]) {
      const p = { ...grund(id), wavelengthNm };
      rt.reset(p);
      const s = rt.snapshot(p);
      expect(reihe.miss({ params: p, metrics: s.metrics, zeit: s.time }, 'wavelengthNm')).toBe('ok');
    }
    const [a, , , b] = reihe.punkte();
    // eV je 10¹⁴ Hz: h = 4,136·10⁻¹⁵ eV·s
    expect((a[1] - b[1]) / (a[0] - b[0])).toBeCloseTo(0.4136, 3);
    expect(reihe.diagramm()!.art).toBe('gerade');
  });

  test('nur eine Größe auf einmal: sonst beginnt eine neue Reihe', async () => {
    const id = 'found-hooke';
    const rt = await loadExperimentRuntime(id);
    const reihe = new Messreihe(id, EXPERIMENT_BY_ID[id].params);
    const miss = (mehr: ParamValues): string => {
      const p = { ...grund(id), ...mehr };
      rt.reset(p);
      const s = rt.snapshot(p);
      return reihe.miss({ params: p, metrics: s.metrics, zeit: s.time });
    };
    expect(miss({ massG: 100 })).toBe('ok');
    expect(miss({ massG: 200 })).toBe('ok');
    expect(miss({ massG: 200 })).toBe('gleich');
    expect(miss({ massG: 300, springD: 80 })).toBe('neu');
    expect(reihe.anzahl).toBe(1);
    expect(miss({ massG: 300, springD: 60 })).toBe('ok');
    expect(reihe.diagramm()!.xName).toContain('D');
  });
});
