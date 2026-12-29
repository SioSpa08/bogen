import { beforeEach, describe, expect, it } from 'vitest';
import { dieSchrift, eigeneProben, glyphe, hatEigene, inSchrift, inVorlage, nutzeProben, nutzeSchrift, SCHRIFT, schreibe, STILE } from '../heft/src/schrift';

const hoehe = (c: string): number => {
  const y = Array.from({ length: 12 }, (_, k) => glyphe(c, k)!.zuege.flatMap((q) => q.filter((_, i) => i % 2))).map((q) => Math.max(...q) - Math.min(...q));
  return y.reduce((a, b) => a + b, 0) / y.length;
};
/** Eine zu groß geratene Fassung der Vorlage, wie von Hand geschrieben. */
const riesig = (c: string, mal: number): { w: number; zuege: number[][] } => {
  const g = SCHRIFT.get(c)!;
  return { w: g.w * mal, zuege: g.zuege.map((q) => q.map((v, i) => (i % 2 ? 9 + (v - 9) * mal : v * mal))) };
};

describe('Schriften zur Auswahl', () => {
  beforeEach(() => {
    nutzeProben({});
    nutzeSchrift('klar');
  });
  it('sehen verschieden aus und bleiben in den Oberlängen gleich hoch', () => {
    const breiten = Object.keys(STILE).map((s) => inSchrift(s as keyof typeof STILE, () => schreibe('Geschwindigkeit').w));
    expect(new Set(breiten.map((b) => b.toFixed(2))).size).toBe(breiten.length);
    for (const s of Object.keys(STILE)) for (const c of 'HBl') expect(inSchrift(s as keyof typeof STILE, () => hoehe(c)), s + c).toBeCloseTo(hoehe(c), -0.5);
    expect(inSchrift('rund', () => hoehe('x'))).toBeGreaterThan(inSchrift('flott', () => hoehe('x')) + 1.5);
  });
  it('nimmt die eigene Schrift, sobald es sie gibt, und bringt sie auf eine Größe', () => {
    expect(dieSchrift()).toBe('klar');
    nutzeSchrift('eigene');
    // Ohne eigene Buchstaben gibt es nichts zu zeigen
    expect([hatEigene(), dieSchrift()]).toEqual([false, 'klar']);
    nutzeProben({ a: [riesig('a', 2.4)], n: [riesig('n', 0.5)], e: [riesig('e', 1.6)] });
    expect(dieSchrift()).toBe('eigene');
    for (const c of 'ane') expect(hoehe(c), c).toBeCloseTo(14, -0.3);
  });
  it('liest mit den eigenen Buchstaben, auch wenn eine andere Schrift gezeigt wird', () => {
    const proben = { a: [riesig('a', 1.2)] };
    nutzeProben(proben);
    nutzeSchrift('rund');
    expect(eigeneProben()).toBe(proben);
    // Überschriften und Menüs bleiben immer gleich
    const menue = inVorlage(() => schreibe('Start'));
    nutzeSchrift('flott');
    expect(inVorlage(() => schreibe('Start'))).toEqual(menue);
  });
  it('macht aus einem Balken über dem ä wieder zwei Punkte', () => {
    const a = SCHRIFT.get('a')!;
    nutzeProben({ ä: [{ w: a.w, zuege: [...a.zuege, [3, -9, 6, -9.2, 11, -9]] }] });
    nutzeSchrift('eigene');
    const oben = glyphe('ä', 3)!.zuege.filter((q) => Math.max(...q.filter((_, i) => i % 2)) < -5);
    expect(oben).toHaveLength(2);
  });
});
