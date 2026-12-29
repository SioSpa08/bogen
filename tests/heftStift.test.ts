import { describe, expect, it } from 'vitest';
import { beruhige } from '../heft/src/stifte';

const punkte = (n: number, f: (i: number) => [number, number]): number[] => Array.from({ length: n }, (_, i) => [...f(i), 0.5]).flat();
describe('Schreibhilfe', () => {
  it('nimmt das Zittern aus einer Linie und lässt Anfang und Ende stehen', () => {
    const p = punkte(80, (i) => [i, 10 + Math.sin(i * 2.3) * 0.5]);
    const zittern = (q: number[]): number => Math.max(...q.filter((_, i) => i % 3 === 1 && i > 30 && i < 210).map((y) => Math.abs(y - 10)));
    expect(zittern(beruhige(p, 1))).toBeLessThan(0.6 * zittern(p));
    expect(zittern(beruhige(p, 2))).toBeLessThan(0.35 * zittern(p));
    expect(beruhige(p, 2).slice(0, 3)).toEqual(p.slice(0, 3));
    expect(beruhige(p, 2).slice(-3)).toEqual(p.slice(-3));
    // Auch ohne Hilfe ist das feine Zittern des Sensors weg, sonst bleibt alles, wie es war
    expect(beruhige(p, 0).every((v, i) => Math.abs(v - p[i]) < 0.7)).toBe(true);
  });
  it('rundet Ecken nicht ab und lässt kleine Bögen groß', () => {
    const e = beruhige(punkte(41, (i) => (i <= 20 ? [i, 0] : [20, i - 20])), 2);
    expect(Math.min(...Array.from({ length: 41 }, (_, i) => Math.hypot(e[3 * i] - 20, e[3 * i + 1])))).toBeLessThan(0.3);
    const o = beruhige(punkte(60, (i) => [6 * Math.cos(i / 9.4), 6 * Math.sin(i / 9.4)]), 2);
    expect(Math.min(...Array.from({ length: 60 }, (_, i) => Math.hypot(o[3 * i], o[3 * i + 1])))).toBeGreaterThan(5.3);
  });
});
