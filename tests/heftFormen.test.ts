import { describe, expect, it } from 'vitest';
import { istGekritzel, saubereForm } from '../heft/src/formen';
import type { Strich } from '../heft/src/typen';

type P = [number, number];
const zug = (n: number, f: (t: number) => P): number[] => Array.from({ length: n }, (_, i) => [...f(i / (n - 1)).map((v, k) => v + 0.7 * Math.sin(i * (k ? 1.7 : 2.3))), 0.5]).flat();
const eck = (...e: P[]) => (t: number): P => {
  const i = Math.min(e.length - 2, Math.floor(t * (e.length - 1)));
  const r = t * (e.length - 1) - i;
  return [e[i][0] + (e[i + 1][0] - e[i][0]) * r, e[i][1] + (e[i + 1][1] - e[i][1]) * r];
};
const xy = (p: number[], k: number): number[] => p.filter((_, i) => i % 3 === k);
const weite = (z: number[]): number => Math.max(...z) - Math.min(...z);

describe('Saubere Formen', () => {
  it('macht eine fast waagerechte Linie genau waagerecht', () => {
    const f = saubereForm(zug(40, (t) => [100 + 200 * t, 100 + 6 * t]))!;
    expect(weite(xy(f, 1))).toBe(0);
  });
  it('erkennt einen Pfeil in einem Zug', () => {
    const f = saubereForm([...zug(40, (t) => [100 + 150 * t, 200 - 90 * t]), ...zug(8, (t) => [250 - 14 * t, 110 + 1 * t]), ...zug(8, (t) => [236 + 14 * t, 111 - t]), ...zug(8, (t) => [250 - 6 * t, 110 + 13 * t])])!;
    expect(f).not.toBeNull();
    expect(Math.max(...xy(f, 0))).toBeCloseTo(250, -1);
  });
  it('macht Kreise rund und Ellipsen nicht zum Kreis', () => {
    const kreis = saubereForm(zug(70, (t) => [200 + 40 * Math.cos(6.4 * t), 200 + 43 * Math.sin(6.4 * t)]))!;
    expect(weite(xy(kreis, 0)) / weite(xy(kreis, 1))).toBeCloseTo(1, 1);
    const ellipse = saubereForm(zug(70, (t) => [200 + 80 * Math.cos(6.3 * t), 200 + 35 * Math.sin(6.3 * t)]))!;
    expect(weite(xy(ellipse, 0)) / weite(xy(ellipse, 1))).toBeGreaterThan(2);
  });
  it('erkennt Rechteck, Dreieck und Achsen', () => {
    const r = saubereForm(zug(100, eck([100, 100], [220, 104], [217, 180], [102, 177], [100, 102])))!;
    expect(new Set(xy(r, 1).map(Math.round)).size).toBeGreaterThan(3);
    expect(xy(r, 1).filter((y) => Math.abs(y - Math.min(...xy(r, 1))) < 0.01).length).toBeGreaterThan(20);
    expect(saubereForm(zug(90, eck([100, 200], [160, 100], [220, 200], [100, 200])))).not.toBeNull();
    const l = saubereForm(zug(80, eck([100, 100], [103, 260], [300, 257])))!;
    expect(xy(l, 0)[0]).toBeCloseTo(xy(l, 0)[20], 5);
  });
  it('lässt Buchstaben und freie Kurven in Ruhe', () => {
    expect(saubereForm(zug(60, (t) => [100 + 200 * t, 200 + 50 * Math.sin(9 * t)]))).toBeNull();
  });
});

describe('Durchkritzeln', () => {
  const s = (p: number[]): Strich => ({ t: 's', mit: 'stift', p });
  it('ist wildes Hin und Her', () => {
    expect(istGekritzel(s(zug(120, (t) => [100 + 30 * Math.abs(((t * 12) % 2) - 1), 100 + 14 * t])))).toBe(true);
  });
  it('ist keine Schrift und keine Welle', () => {
    expect(istGekritzel(s(zug(90, (t) => [100 + 60 * t, 100 + 9 * Math.sin(40 * t)])))).toBe(false);
    expect(istGekritzel(s(zug(60, (t) => [100 + 200 * t, 100])))).toBe(false);
    expect(istGekritzel(s(zug(80, eck([100, 120], [106, 100], [112, 120], [118, 100], [124, 120]))))).toBe(false);
  });
});
