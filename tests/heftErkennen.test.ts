import { describe, expect, it } from 'vitest';
import { abschnitt } from '../heft/src/abschnitt';
import { begradige, verfeinereSeite } from '../heft/src/begradigen';
import { alleFormeln, deute, ergaenze, werteAuf } from '../heft/src/deuten';
import { achse, ausFormel, besterAusgleich, diagrammRegler, entpacke, gleicheAus, type Punkt, rechnungZu } from '../heft/src/diagramm';
import { setzeFormel } from '../heft/src/formelschrift';
import { SAMMLUNG } from '../heft/src/formelsammlung';
import { inSI, liesEingabe, liesGleichung, liesWert } from '../heft/src/rechnen';
import { alsGetipptes, ausGetipptem } from '../heft/src/tippen';
import { inVorlage, nutzeProben, schreibe } from '../heft/src/schrift';
import type { Seite, Strich } from '../heft/src/typen';

/** Leicht verwackelte, schiefe Schrift aus der eingebauten Vorlage. */
function schreib(tex: string, x: number, y: number, keim = 1, groesse = 34): Strich[] {
  const w = 0.02 * Math.sin(keim * 7);
  return setzeFormel(tex, keim)!.zuege.map((z) => ({
    t: 's',
    mit: 'stift',
    p: Array.from({ length: z.length / 2 }, (_, i) => {
      const [a, b] = [z[2 * i] * groesse, z[2 * i + 1] * groesse];
      return [x + a - b * w + Math.sin(i * 1.7 + keim) * 0.35, y + b + a * w + Math.cos(i * 1.3 + keim) * 0.35, 0.5];
    }).flat(),
  }));
}
const linie = (...p: Punkt[]): Strich => ({
  t: 's',
  mit: 'stift',
  p: p.slice(1).flatMap(([x, y], i) => Array.from({ length: 25 }, (_, j) => [p[i][0] + ((x - p[i][0]) * j) / 24, p[i][1] + ((y - p[i][1]) * j) / 24 + Math.sin(j * 1.9) * 0.6, 0.5]).flat()),
});
const kern = (t: string): string => t.replace(/[\s{}]/g, '');

describe('Formeln lesen', () => {
  it('erkennt die Formeln aus dem Unterricht in verwackelter Schrift', () => {
    const alle = alleFormeln();
    const probe = alle.filter((_, i) => i % 9 === 4);
    const falsch = probe.filter(({ tex }, i) => {
      const d = deute(schreib(tex, 200, 300, i + 2));
      return !(d?.art === 'formel' && d.vorschlaege.some((v) => kern(v) === kern(tex)));
    });
    expect(probe.length).toBeGreaterThan(15);
    expect(falsch.length / probe.length, falsch.map((q) => q.tex).join('\n')).toBeLessThan(0.15);
  }, 30000);

  it('nimmt beim Antippen nur den Abschnitt unter dem Finger', () => {
    const [a, b] = [schreib('F = m \\cdot a', 200, 300), schreib('v = 20', 200, 420)];
    expect(abschnitt([...a, ...b], 210, 300)).toEqual(a);
    expect(abschnitt([...a, ...b], 800, 900)).toEqual([]);
  });
});

describe('Rechnen', () => {
  it('rechnet Formeln richtig aus', () => {
    const w = (tex: string, werte: Record<string, number>): number => liesGleichung(tex)!.rechne(werte);
    expect(w('s = \\frac{1}{2} \\cdot a \\cdot t^2', { a: 4, t: 3 })).toBe(18);
    expect(w('E_{pot} = m \\cdot g \\cdot h', { m: 2, h: 5 })).toBeCloseTo(98.1);
    expect(w('E = h \\cdot f', { f: 1e15 })).toBeCloseTo(6.626e-19, 21);
    expect(w('N(t) = N_0 \\cdot e^{-\\lambda \\cdot t}', { 'N_{0}': 100, '\\lambda': 0.5, t: 2 })).toBeCloseTo(100 / Math.E);
    expect(w('F = m \\cdot g \\cdot \\sin(\\alpha)', { m: 1, '\\alpha': 30 })).toBeCloseTo(4.905);
    expect(w('y = A \\cdot \\sin(\\omega \\cdot t)', { A: 2, '\\omega': Math.PI, t: 0.5 })).toBeCloseTo(2);
    expect(w('T = 2\\pi \\cdot \\sqrt{\\frac{m}{D}}', { m: 1, D: 4 })).toBeCloseTo(Math.PI);
    expect(w('y = h - \\frac{g}{2 \\cdot v_0^2} \\cdot x^2', { h: 10, 'v_{0}': 5, x: 2 })).toBeCloseTo(10 - (9.81 / 50) * 4);
  });
  it('weist ab, was sich nicht als Kurve zeichnen lässt', () => {
    for (const t of ['F \\sim a', 'm \\cdot v = p', 'n \\rightarrow p + e^-', 'a = a + 1', 'x =']) expect(liesGleichung(t), t).toBeNull();
  });
  it('kommt mit jeder Formel aus dem Heft zurecht', () => {
    let n = 0;
    for (const { tex } of alleFormeln()) {
      const r = liesGleichung(tex);
      if (!r) continue;
      n++;
      const v = r.rechne(Object.fromEntries(r.groessen.map((g, i) => [g, 0.3 + 0.1 * i])));
      expect(typeof v, tex).toBe('number');
      if (!/\\sqrt|\\ln/.test(tex)) expect(Number.isFinite(v), tex).toBe(true);
    }
    expect(n).toBeGreaterThan(80);
  });
  it('versteht Werte und Einheiten', () => {
    expect(liesWert('v_0 = 20 m/s')).toMatchObject({ name: 'v_{0}', wert: 20, einheit: 'm/s' });
    expect(liesWert('B = 1{,}4 \\cdot 10^{-3}\\,\\text{T}')).toMatchObject({ name: 'B', wert: 0.0014, einheit: 'T' });
    expect(liesWert('F = m \\cdot a')).toBeNull();
    expect(inSI(72, 'km/h')).toEqual({ wert: 20, einheit: 'm/s' });
    expect(inSI(5, 'cm')).toEqual({ wert: 0.05, einheit: 'm' });
    expect(inSI(500, 'g')).toEqual({ wert: 0.5, einheit: 'kg' });
    expect(inSI(3, 'kV')).toEqual({ wert: 3000, einheit: 'V' });
    expect(liesEingabe('0,5')).toEqual({ wert: 0.5, einheit: '' });
    expect(liesEingabe('6 · 10^-7 m')).toEqual({ wert: 6e-7, einheit: 'm' });
    expect(liesEingabe('abc')).toBeNull();
  });
});

describe('Diagramme', () => {
  it('findet die Kurve, aus der die Messwerte kommen', () => {
    const x = [0.5, 1, 1.5, 2, 2.5, 3];
    const reihe = (f: (v: number) => number): Punkt[] => x.map((v, i) => [v, f(v) * (1 + 0.012 * Math.sin(i * 5))]);
    expect(besterAusgleich(reihe((v) => 3 * v))?.art).toBe('ursprung');
    expect(besterAusgleich(reihe((v) => 3 * v + 4))?.art).toBe('gerade');
    expect(besterAusgleich(reihe((v) => 4.9 * v * v))?.art).toBe('quadrat');
    expect(besterAusgleich(reihe((v) => 6 / v))?.art).toBe('anti');
    expect(besterAusgleich(reihe((v) => 80 * Math.exp(-1.4 * v)))?.art).toBe('exp');
    const genau = gleicheAus(x.map((v): Punkt => [v, 5 * Math.exp(0.7 * v)]), 'exp')!;
    expect(genau.f(2)).toBeCloseTo(5 * Math.exp(1.4), 6);
    expect(gleicheAus([[0, 1], [1, 3], [2, 5]], 'gerade')!.tex('t')).toBe('2 \\cdot t + 1');
  });
  it('teilt die Achsen in runde Schritte', () => {
    expect(achse(0, 9.7)).toEqual({ von: 0, bis: 10, schritt: 2 });
    expect(achse(0, 0.043, 5).schritt).toBeCloseTo(0.01);
  });
  it('macht aus einer Formel Regler für alles außer der Achse', () => {
    const r = liesGleichung('s = v_0 \\cdot t + \\frac{1}{2} \\cdot a \\cdot t^2')!;
    const p = ausFormel('s = v_0 \\cdot t + \\frac{1}{2} \\cdot a \\cdot t^2', r, 't', 10, { 'v_{0}': 5, a: 2 }, { t: 's', s: 'm' });
    expect(rechnungZu(p)!.links).toBe('s');
    expect(p.xName).toBe('$t$ in s');
    expect(diagrammRegler(p).map((d) => d.key)).toEqual(['x', 'w_v_{0}', 'w_a', 'bis']);
  });
  it('liest eine geschriebene Messreihe', () => {
    const [x, y] = [['1', '2', '3', '4'], ['3', '6', '9', '12']];
    const striche = [...schreib('t', 200, 300), ...schreib('s', 200, 370), ...x.flatMap((v, i) => schreib(v, 300 + i * 80, 300, i + 2)), ...y.flatMap((v, i) => schreib(v, 300 + i * 80, 370, i + 6)), linie([180, 335], [660, 335])];
    const d = deute(striche);
    expect(d).toMatchObject({ art: 'messreihe', xName: '$t$', yName: '$s$', x, y });
  });
  it('macht aus einer Skizze gerade Achsen und eine saubere Kurve', () => {
    const parabel = Array.from({ length: 12 }, (_, i): Punkt => [205 + i * 18, 495 - (i * 18) ** 2 / 230]);
    const d = deute([linie([200, 280], [202, 505]), linie([190, 500], [460, 498]), linie(...parabel)]);
    expect(d?.art).toBe('skizze');
    if (d?.art !== 'skizze') return;
    const p = entpacke(d.kurve);
    const hoehe = (x: number): number => p.reduce((a, b) => (Math.abs(b[0] - x) < Math.abs(a[0] - x) ? b : a))[1];
    // Halb so weit heißt bei einer Parabel ein Viertel so hoch
    expect(hoehe(0.36) / hoehe(0.72)).toBeCloseTo(0.25, 1);
  });
  it('findet Werte, die je Aufgabe anders sind', () => {
    const seite = { dinge: [...schreib('v = 20', 200, 300), ...schreib('v = 35', 200, 700, 3), { t: 'f', x: 200, y: 900, w: 10, h: 10, tex: 'm = 2 kg' }] } as unknown as Seite;
    expect(werteAuf(seite).map((w) => [w.name, w.wert]).sort()).toEqual([['m', 2], ['v', 20], ['v', 35]]);
  });
});

it('nimmt beim Tipp auf eine Zahl die ganze Tabelle', () => {
  const tabelle = [...schreib('t', 200, 300), ...schreib('1', 300, 300), ...schreib('s', 200, 370), ...schreib('4', 300, 370), linie([180, 325], [420, 325])];
  expect(abschnitt([...tabelle, ...schreib('F = 3', 200, 520)], 303, 300)).toHaveLength(tabelle.length);
});

it('zeigt Gelesenes so, wie man es tippen würde, und liest es wieder ein', () => {
  for (const [tex, getippt] of [
    ['s = v_{0} \\cdot t + \\frac{1}{2} \\cdot a \\cdot t^{2}', 's = v_0*t + 1/2*a*t^2'],
    ['v = \\sqrt{\\frac{2 \\cdot h}{g}}', 'v = sqrt((2*h)/g)'],
    ['f ( x ) = x^{2} - 2 x', 'f(x) = x^2 - 2x'],
  ]) {
    expect(alsGetipptes(tex)).toBe(getippt);
    const wieder = liesGleichung(ausGetipptem(getippt)!)!;
    const werte = Object.fromEntries(wieder.groessen.map((g, i) => [g, i + 1.5]));
    expect(wieder.rechne(werte)).toBeCloseTo(liesGleichung(tex)!.rechne(werte), 9);
  }
});

it('nimmt die eigene Schrift nur, wo sie hingehört', () => {
  const vorher = schreibe('v').zuege;
  nutzeProben({ v: [{ w: 14, zuege: [[0, -4, 4, 3, 7, 9, 10, 2, 14, -5]] }] });
  expect(schreibe('v').zuege).not.toEqual(vorher);
  expect(inVorlage(() => schreibe('v').zuege)).toEqual(vorher);
  nutzeProben({});
});

describe('Formeln ergänzen', () => {
  const kommt = (tex: string, titel: string, fach: 'Mechanik' | 'Elektrizität' = 'Mechanik'): string[] => ergaenze(schreib(tex, 200, 300, 3), { fach, titel }).map(kern);
  it('schlägt vor, wie die angefangene Formel weitergeht', () => {
    expect(kommt('s = v_0 \\cdot t +', 'Beschleunigung').some((f) => f.includes('a\\cdott^2'))).toBe(true);
    expect(kommt('F = m', 'Newtons Gesetze')).toContain(kern('F = m \\cdot a'));
    expect(kommt('F = B \\cdot', 'Leiter im Magnetfeld', 'Elektrizität').some((f) => f.startsWith('F=B\\cdotI'))).toBe(true);
  });
  it('richtet sich nach „F =“ allein nur nach dem Thema', () => {
    expect(kommt('F =', '')).not.toContain(kern('F = q \\cdot E'));
    expect(kommt('F =', 'Elektrisches Feld', 'Elektrizität').length).toBeGreaterThan(0);
  });
  it('schweigt, wenn die Formel fertig ist oder gar keine dasteht', () => {
    expect(kommt('F = m \\cdot a', 'Kräfte')).toEqual([]);
    expect(kommt('v_0', 'Wurf')).toEqual([]);
  });
});

describe('Begradigen', () => {
  const unten = (s: Strich[]): number => Math.max(...s.flatMap((q) => q.p.filter((_, i) => i % 3 === 1)));
  it('stellt eine schiefe Zeile gerade auf die Linie', () => {
    const worte = ['m', 'a', 'n', 'e', 'n', 'a'].map((c, i) => schreib(c, 200 + i * 40, 300 + i * 5 + (i % 2) * 2, i + 1));
    const neu = begradige(worte.flat());
    let i = 0;
    const tiefen = worte.map((w) => unten(neu.slice(i, (i += w.length))));
    expect(Math.max(...tiefen) - Math.min(...tiefen)).toBeLessThan(3);
    expect(Math.abs((tiefen[0] + 1.5) % 26)).toBeLessThan(27);
    expect(neu).toHaveLength(worte.flat().length);
  });
  it('verfeinert eine ganze Seite, aber keine Zeichnung', () => {
    const text = schreib('F = m \\cdot a', 300, 300);
    const bild = [linie([300, 500], [300, 800], [700, 800]), ...schreib('t', 690, 780), ...schreib('v', 310, 500)];
    const neu = verfeinereSeite([...text, ...bild]);
    expect(neu.slice(text.length)).toEqual(bild);
    expect(neu.slice(0, text.length)).not.toEqual(text);
  });
  it('lässt Hochzahl, Index und Bruch, wo sie sind', () => {
    const vorher = schreib('v_0^2 = \\frac{F}{m}', 200, 300);
    const neu = begradige(vorher);
    const hoehe = (s: Strich[]): number[] => s.map((q) => q.p[1] - s[0].p[1]);
    for (const [i, y] of hoehe(neu).entries()) expect(Math.abs(y - hoehe(vorher)[i])).toBeLessThan(5);
  });
});

it('kann jede Formel der Sammlung schreiben und die meisten auch rechnen', () => {
  expect(SAMMLUNG.length).toBeGreaterThan(100);
  for (const f of SAMMLUNG) expect(setzeFormel(f.tex), f.tex).not.toBeNull();
  expect(SAMMLUNG.filter((f) => liesGleichung(f.tex)).length / SAMMLUNG.length).toBeGreaterThan(0.85);
});
