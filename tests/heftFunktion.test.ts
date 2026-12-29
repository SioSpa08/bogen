import { describe, expect, it } from 'vitest';
import { lerne, liesFormel } from '../heft/src/deuten';
import { ausFormel, besondere, diagrammRegler, loeseZahlen, mitZahlen, rechnungZu, weite } from '../heft/src/diagramm';
import { formelTafel } from '../heft/src/formelschrift';
import { istFunktion, liesGleichung } from '../heft/src/rechnen';
import { gelernteProben, nutzeGelernt } from '../heft/src/schrift';
import { formen, verwackle, zufall } from '../heft/training/formen.mjs';

const glatt = (t: string): string => t.replace(/\s/g, '');
const NATUR = ['g', 'c', 'h', 'G'];
const f = (tex: string): ((x: number) => number) => {
  const r = liesGleichung(tex, NATUR)!;
  return (x) => r.rechne({ x });
};
const rund = (v: number): number => Math.round(v * 1e5) / 1e5 + 0;

describe('Zahlen einer Funktion werden Regler', () => {
  it('nimmt die Zahlen heraus und setzt sie wieder ein', () => {
    for (const [tex, soll, werte] of [
      ['f(x) = 2 x^{2}', 'f(x)=ax^{2}', { a: 2 }],
      ['f(x) = 2 x^{2} + 3 x - 1', 'f(x)=ax^{2}+bx+c', { a: 2, b: 3, c: -1 }],
      ['f(x) = - 4 x + 0{,}5', 'f(x)=ax+b', { a: -4, b: 0.5 }],
      ['f(x) = \\frac{1}{2} x^{2} - 3', 'f(x)=ax^{2}+b', { a: 0.5, b: -3 }],
      ['f(x) = (x - 2)^{2} + 1', 'f(x)=(x+a)^{2}+b', { a: -2, b: 1 }],
      ['f(x) = 2^{x}', 'f(x)=a^{x}', { a: 2 }],
      ['f(x) = 3 \\cdot e^{-0,5 x}', 'f(x)=a\\cdote^{bx}', { a: 3, b: -0.5 }],
      ['f(x) = a x^{2} + 2', 'f(x)=ax^{2}+b', { b: 2 }],
      ['f(x) = 5 \\cdot 10^{3} x', 'f(x)=a\\cdot10^{3}x', { a: 5 }],
      ['f(x) = x^{-2}', 'f(x)=x^{-2}', {}],
    ] as const) {
      const q = loeseZahlen(tex);
      expect(glatt(q.tex), tex).toBe(soll);
      expect(q.werte, tex).toEqual(werte);
      // Beide Fassungen sind dieselbe Funktion, und die Anzeige auch
      const [vorher, nachher, gezeigt] = [liesGleichung(tex, NATUR)!, liesGleichung(q.tex, NATUR)!, liesGleichung(mitZahlen(q.tex, q.werte), NATUR)!];
      for (const x of [-1.7, 0.4, 2.3]) {
        const w = { a: 1.3, ...q.werte, x };
        expect(nachher.rechne(w), `${tex} bei ${x}`).toBeCloseTo(vorher.rechne({ a: 1.3, x }), 9);
        expect(gezeigt.rechne({ a: 1.3, x }), `${mitZahlen(q.tex, q.werte)} bei ${x}`).toBeCloseTo(vorher.rechne({ a: 1.3, x }), 9);
      }
    }
  });
  it('schreibt die Funktion so hin, wie man es selbst täte', () => {
    const q = loeseZahlen('f(x) = 2 x^{2} + 3 x - 1');
    const zeig = (w: Record<string, number>): string => glatt(mitZahlen(q.tex, { ...q.werte, ...w }));
    expect(zeig({})).toBe('f(x)=2x^{2}+3x-1');
    expect(zeig({ a: 1, b: -1 })).toBe('f(x)=x^{2}-x-1');
    expect(zeig({ a: -1, c: 4.5 })).toBe('f(x)=-x^{2}+3x+4{,}5');
  });
  it('erkennt Funktionen auch im Physikheft, Formeln aber nicht', () => {
    for (const t of ['f(x) = 2 x', "f'(x) = 4 x", 'g(x) = \\sin(x)', 'y = m x + b', 'y = 3 x + 2']) expect(istFunktion(t), t).toBe(true);
    for (const t of ['s = v \\cdot t', 'N(t) = N_0', 'y = A \\cdot \\sin(\\omega \\cdot t)', 'E = m \\cdot c^2', 'y = h - \\frac{g}{2} x^2']) expect(istFunktion(t), t).toBe(false);
    expect(liesGleichung("f'(x) = 4 x")?.links).toBe("f'");
  });
});

describe('Besondere Stellen', () => {
  const stellen = (tex: string, von = -10, bis = 10): string[] => besondere(f(tex), von, bis).map((s) => `${s.art[0]}${rund(s.x)}`);
  it('findet Nullstellen, Hoch- und Tiefpunkte genau', () => {
    expect(stellen('f(x) = x^{2} - 4 x + 3')).toEqual(['N1', 'T2', 'N3']);
    expect(stellen('f(x) = x^{3} - 3 x')).toEqual([`N${rund(-Math.sqrt(3))}`, 'H-1', 'N0', 'T1', `N${rund(Math.sqrt(3))}`]);
    expect(stellen('f(x) = - x^{2} + 5')).toEqual([`N${rund(-Math.sqrt(5))}`, 'H0', `N${rund(Math.sqrt(5))}`]);
    expect(stellen('f(x) = 2 x + 1')).toEqual(['N-0.5']);
    expect(stellen('f(x) = \\sin(x)', 0.5, 6)).toEqual([`H${rund(Math.PI / 2)}`, `N${rund(Math.PI)}`, `T${rund((3 * Math.PI) / 2)}`]);
    // Berührt die Kurve die Achse nur, ist es Tiefpunkt und Nullstelle zugleich
    expect(stellen('f(x) = (x - 2)^{2}').sort()).toEqual(['N2', 'T2']);
  });
  it('erfindet nichts bei Polen, Wurzeln und waagerechten Kurven', () => {
    for (const t of ['f(x) = \\frac{1}{x}', 'f(x) = \\frac{1}{x - 1}', 'f(x) = e^{x}', 'f(x) = x^{2} + 1 - x^{2}']) expect(stellen(t), t).toEqual([]);
    expect(stellen('f(x) = x^{3}')).toEqual(['N0']);
  });
  it('wählt den Ausschnitt so, dass alles Wichtige zu sehen ist', () => {
    expect(weite(f('f(x) = 2 x^{2}'))).toEqual({ bis: 5, beide: true });
    expect(weite(f('f(x) = x^{2} - 64'))).toEqual({ bis: 10, beide: true });
    expect(weite(f('f(x) = x^{2} - 200'))).toEqual({ bis: 20, beide: true });
    expect(weite(f('f(x) = \\sqrt{x}'))).toEqual({ bis: 5, beide: false });
    expect(weite(f('f(x) = \\sin(x)'))).toEqual({ bis: 5, beide: true });
  });
});

it('Die waagerechte Achse lässt sich im Diagramm wechseln', () => {
  const r = liesGleichung('E = \\frac{1}{2} \\cdot m \\cdot v^2')!;
  const p = ausFormel('E = \\frac{1}{2} \\cdot m \\cdot v^2', r, 'v', 10, { m: 2 }, { v: 'm/s', m: 'kg' });
  expect(diagrammRegler(p).map((d) => d.key)).toEqual(['x', 'w_m', 'bis']);
  expect(diagrammRegler({ ...p, x: 'm' }).map((d) => d.key)).toEqual(['x', 'w_v', 'bis_m']);
  expect(rechnungZu(p)!.rechne({ m: 2, v: 3 })).toBe(9);
});

describe('Zeichen verbessern', () => {
  it('ordnet jedem Zeichen seine Stelle in der Formel zu', () => {
    const { teile, felder } = formelTafel('f(x) = 2x^{2}')!;
    expect(felder.map((q) => teile[q.nr]).join('')).toBe('f(x)=2x2');
    // Eine Hochzahl steht rechts oben von ihrem x
    const [x, hoch] = felder.slice(-2);
    expect(hoch.l).toBeGreaterThan(x.r - 0.1);
    expect((hoch.o + hoch.u) / 2).toBeLessThan(x.o + 0.1);
    expect(formelTafel('\\frac{a}{b} + \\alpha')!.felder.length).toBe(4);
  });
  it('merkt sich verbesserte Zeichen und liest sie danach richtig', () => {
    nutzeGelernt({});
    // Eine 5, die fast wie ein s aussieht
    const [z, alle] = [zufall(3), formen('heft') as Map<string, unknown[]>];
    const komisch = [[8, -11, 3, -10, 1, -5, 4, -2, 8, 1, 7, 7, 2, 8, -1, 5]];
    const seite = (n: number): number[][] => {
      const q = zufall(n);
      const teil = (c: string, x: number): number[][] => (c === '5' ? komisch.map((p) => p.map((v) => v + 0.3 * q.n())) : (verwackle(alle.get(c)![0], z, 0.5) as number[][])).map((p) => p.map((v, i) => 1.5 * v + (i % 2 ? 300 : x)));
      return [...teil('y', 100), [130, 298, 140, 298], [130, 304, 140, 304], ...teil('5', 155), ...teil('x', 180)];
    };
    const lies = (n: number) => {
      const d = liesFormel(seite(n), true);
      return d?.art === 'formel' ? d : null;
    };
    const vorher = lies(1)!;
    expect(vorher.gelesen.stuecke.length).toBe(3);
    const gemerkt = lerne(vorher.gelesen, 'y = 5 x')!;
    expect(gemerkt).toEqual(gelernteProben());
    expect(Object.keys(gemerkt)).toContain('5');
    for (const n of [2, 3, 4]) expect(glatt(lies(n)!.vorschlaege[0])).toBe('y=5x');
    // Passt die Anzahl nicht, ist unklar, was wozu gehört. Dann wird nichts gelernt
    expect(lerne(vorher.gelesen, 'y = 5 x + 3')).toBeNull();
    nutzeGelernt({});
  });
});
