import { describe, expect, it } from 'vitest';
import { BOEGEN } from '../heft/src/proben';
import { type Glyphe, glyphe, nutzeProben, type Proben, SCHRIFT } from '../heft/src/schrift';
import { glaette, verfeinere } from '../heft/src/verfeinern';

const zufall = (n: number): number => {
  const v = Math.sin(n * 91.7 + 13.1) * 43758.5453;
  return v - Math.floor(v);
};
/** Eine unordentliche Schrift: jeder Buchstabe anders groß, anders hoch und leicht zittrig. */
function krakel(staerke = 1): Proben {
  const p: Proben = {};
  let n = 1;
  for (const c of BOEGEN.flatMap((b) => [...b.zeichen])) {
    const g = SCHRIFT.get(c);
    if (!g) continue;
    p[c] = [0, 1, 2].map((): Glyphe => {
      const [mass, dy] = [1 + staerke * (zufall(n++) - 0.45), staerke * (zufall(n++) - 0.5) * 3];
      const zuege = g.zuege.map((q) => q.map((v, i) => (i % 2 ? 9 + (v - 9) * mass + dy : v * mass) + staerke * (zufall(n++) - 0.5) * 0.5));
      return { w: g.w * mass, zuege };
    });
  }
  return p;
}
const y = (g: Glyphe): number[] => g.zuege.flatMap((q) => q.filter((_, i) => i % 2));
const oben = (g: Glyphe): number => Math.min(...y(g));
const unten = (g: Glyphe): number => Math.max(...y(g));

describe('Eigene Schrift verfeinern', () => {
  it('macht alle Buchstaben gleich groß und stellt sie auf eine Linie', () => {
    const p = krakel();
    const kopie = JSON.stringify(p);
    const fein = verfeinere(p, SCHRIFT);
    // Was man geschrieben hat, bleibt unverändert gespeichert
    expect(JSON.stringify(p)).toBe(kopie);
    for (const gruppe of ['acemnorsuvwxz', 'ABDEHKLMNRTUVWXZ', '0234568']) {
      for (const c of gruppe)
        for (const g of fein.get(c)!) {
          const muster = SCHRIFT.get(c)!;
          expect(Math.abs(oben(g) - oben(muster)), `${c} oben`).toBeLessThan(1);
          expect(Math.abs(unten(g) - unten(muster)), `${c} unten`).toBeLessThan(1);
        }
    }
    // Vorher lagen die Höhen weit auseinander
    const hoehen = p.o.concat(p.a, p.n).map((g) => unten(g) - oben(g));
    expect(Math.max(...hoehen) / Math.min(...hoehen)).toBeGreaterThan(1.5);
  });
  it('lässt eine ordentliche Schrift, wie sie ist', () => {
    const fein = verfeinere(krakel(0), SCHRIFT);
    for (const [c, [g]] of fein) {
      const m = SCHRIFT.get(c)!;
      expect(Math.abs(oben(g) - oben(m)), c).toBeLessThan(1.2);
      expect(Math.abs(unten(g) - unten(m)), c).toBeLessThan(1.2);
      expect(g.zuege.length).toBe(m.zuege.length);
    }
  });
  it('nimmt nur Fassungen, die man gut lesen kann', () => {
    const p = krakel(0.3);
    const i = SCHRIFT.get('i')!;
    // Ein i mit Haken nach links liest sich wie ein j
    const haken: Glyphe = { w: i.w + 5, zuege: i.zuege.map((q, n) => (n ? q.map((v, k) => (k % 2 ? v : v + 5)) : [5, -3, 5, 6, 4, 9, 2, 9, 0, 7])) };
    p.i = [p.i[0], p.i[1], haken];
    const fein = verfeinere(p, SCHRIFT);
    expect(fein.get('i')).toHaveLength(2);
    expect(p.i).toHaveLength(3);
    expect(fein.get('a')!.length).toBeGreaterThan(1);
  });
  it('misst Buchstaben mit Unterlänge über der Linie und setzt Punkte an ihren Platz', () => {
    const p = krakel(0);
    const mass = (g: Glyphe, k: number): Glyphe => ({ w: g.w * k, zuege: g.zuege.map((q) => q.map((v, i) => (i % 2 ? 9 + (v - 9) * k : v * k))) });
    p.g = [mass(SCHRIFT.get('g')!, 0.6)];
    p.i = [{ w: 4, zuege: [[2, 2, 2, 9], [2, -20, 2.4, -19.6]] }];
    const fein = verfeinere(p, SCHRIFT);
    expect(Math.abs(oben(fein.get('g')![0]) - oben(SCHRIFT.get('g')!))).toBeLessThan(1);
    const [stamm, punkt] = fein.get('i')![0].zuege;
    expect(Math.min(...stamm.filter((_, i) => i % 2))).toBeCloseTo(-5, 0);
    expect(punkt[1]).toBeGreaterThan(-15);
    expect(punkt[1]).toBeLessThan(-7);
  });
  it('glättet Zittern, aber keine Ecken', () => {
    const ecke = glaette([0, 0, 10, 0, 10, 10]);
    expect(Math.min(...Array.from({ length: ecke.length / 2 }, (_, i) => Math.hypot(ecke[2 * i] - 10, ecke[2 * i + 1])))).toBeLessThan(1e-6);
    const zittrig = Array.from({ length: 41 }, (_, i) => [i * 0.5, i % 2 ? 0.3 : -0.3]).flat();
    expect(Math.max(...glaette(zittrig).filter((_, i) => i % 2).slice(6, -6).map(Math.abs))).toBeLessThan(0.08);
  });
  it('gilt auch für gleich aussehende Zeichen und geht wieder weg', () => {
    nutzeProben(krakel());
    expect(glyphe('ℓ', 3)).toBeTruthy();
    expect(glyphe('ü', 5)!.zuege.length).toBe(SCHRIFT.get('ü')!.zuege.length);
    nutzeProben({});
    expect(glyphe('a', 3)).toBeTruthy();
  });
});
