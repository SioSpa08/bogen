import { beforeAll, describe, expect, it } from 'vitest';
import { VERSUCHE } from '../heft/src/abitur';
import { THEMA, THEMEN_ALLE, UEBUNG } from '../heft/src/blaetter';
import { baue } from '../heft/src/blattbau';
import { fehlende, setzeAbsatz, setzeFormel } from '../heft/src/formelschrift';
import { aufgabenZu, ZU } from '../heft/src/passend';
import { komma } from '../heft/src/satz';
import { glyphe, nutzeProben, runde, SCHRIFT, schreibe } from '../heft/src/schrift';
import { BOEGEN, bogenHoehe, duenne, probeAus, zellen } from '../heft/src/proben';
import { liesSicherung, neueSeite } from '../heft/src/speicher';
import { ausGetipptem } from '../heft/src/tippen';
import { FAECHER, HOEHE, KARO } from '../heft/src/typen';
import { EXPERIMENT_BY_ID } from '../src/physics/curriculum/catalog';

/** Geht jeder Text in Handschrift, samt Formeln darin? */
const lesbar = (t: string): string[] =>
  t.split(/\$([^$]*)\$/).flatMap((q, i) => (i % 2 ? (setzeFormel(q) ? [] : [`Formel ${q}`]) : fehlende(q)));

beforeAll(() => {
  (globalThis as { Path2D?: unknown }).Path2D ??= class {
    moveTo(): void {}
    lineTo(): void {}
    quadraticCurveTo(): void {}
    closePath(): void {}
  };
});

describe('Übungsblätter', () => {
  it('gibt es zu jedem Versuch, mit eigener Kennung und vollständigem Inhalt', () => {
    for (const f of FAECHER) for (const e of VERSUCHE[f]) expect(THEMA.get(e.id)?.blaetter.length ?? 0, e.id).toBeGreaterThan(1);
    const alle = THEMEN_ALLE.flatMap((t) => t.blaetter);
    expect(alle.length).toBeGreaterThan(150);
    expect(UEBUNG.size).toBe(alle.length);
    for (const u of alle) {
      expect(u.id).toMatch(/^[\w.-]+$/);
      expect(u.titel || u.frage, u.id).toBeTruthy();
      if (u.art === 'herleiten') expect(u.frage && u.zeilen.length >= 2, u.id).toBeTruthy();
      if (u.art !== 'beschriften') expect(u.zeilen.length, u.id).toBeGreaterThan(1);
      for (const z of u.zeilen) if (u.art === 'herleiten' || u.art === 'formeln') expect(z.rand, u.id).toBeTruthy();
    }
  });
  it('lassen sich ganz in Handschrift setzen', () => {
    const schlecht = [...UEBUNG.values()].flatMap((u) => [
      ...[u.titel, u.frage, THEMA.get(u.thema)!.name, ...u.zeilen.flatMap((z) => [z.rand, z.bemerkung, ...(u.art === 'erklaeren' ? [z.inhalt] : [])])].flatMap(lesbar),
      ...(u.art === 'herleiten' || u.art === 'formeln' ? u.zeilen.filter((z) => !setzeFormel(z.inhalt)).map((z) => z.inhalt) : []),
    ]);
    expect(schlecht).toEqual([]);
  });
  it('passen auf eine Seite, Zeile für Zeile auf ganzen Kästchen, und der Bogen bleibt greifbar', async () => {
    for (const u of UEBUNG.values()) {
      for (const stufe of [0, 1, 3]) {
        const s = await baue(u, stufe);
        const { stops, raster, ende } = s.plan!;
        for (const y of [...stops, ...raster, ende]) expect(y % KARO, u.id).toBe(0);
        expect(ende, u.id).toBeLessThanOrEqual(HOEHE - 3 * KARO);
        expect([...stops, ...raster].every((y, i, q) => !i || y >= q[i - 1]), u.id).toBe(true);
        expect(stops.length, u.id).toBe(u.art === 'formeln' ? u.zeilen.length : 1);
        const spaeter = s.druck!.filter((d) => d.spaeter).length;
        if (u.art === 'herleiten') expect(spaeter, u.id).toBe(stufe === 0 ? 0 : stufe === 1 ? u.zeilen.length - 1 : u.zeilen.length);
        else expect(spaeter, u.id).toBe(0);
      }
    }
  }, 20_000);
  it('haben passende Rechenaufgaben, deren Text man in Handschrift lesen kann', () => {
    for (const [id, erwartet] of Object.entries(ZU)) {
      const t = THEMA.get(id)!;
      const a = aufgabenZu(id, t.fach);
      expect(a.length, id).toBe(erwartet.length);
      for (const q of a) {
        expect(lesbar(komma(q.text)), q.titel).toEqual([]);
        expect(q.loesung.filter((l) => !setzeFormel(komma(l.latex))), q.titel).toEqual([]);
      }
    }
  });
});

describe('Handschrift', () => {
  it('kann alle Formeln aus den Themen von EF bis Q2', () => {
    const tex = THEMEN_ALLE.filter((t) => t.versuch).flatMap((t) => EXPERIMENT_BY_ID[t.id].formulas.map((f) => f.latex));
    expect(tex.length).toBeGreaterThan(80);
    expect(tex.filter((t) => !setzeFormel(komma(t)))).toEqual([]);
  });
  it('gibt bei kaputtem LaTeX auf, statt Unsinn zu schreiben', () => {
    for (const t of ['\\frac{1}', '\\foo', 'a_{b', '\\left( x', '}']) expect(setzeFormel(t), t).toBeNull();
    expect(setzeFormel('2{,}5')!.w).toBeLessThan(setzeFormel('2, 5')!.w);
  });
  it('schreibt denselben Buchstaben jedes Mal ein wenig anders, dasselbe Wort aber immer gleich', () => {
    expect(schreibe('Welle')).toEqual(schreibe('Welle'));
    const e = [1, 2, 3, 4, 5].map((k) => JSON.stringify(glyphe('e', k)));
    expect(new Set(e).size).toBe(5);
    for (const g of [1, 2, 3].map((k) => glyphe('H', k)!)) for (const z of g.zuege) for (let i = 1; i < z.length; i += 2) expect(z[i]).toBeGreaterThan(-16);
  });
  it('bricht Text um und lässt Satzzeichen an der Formel', () => {
    const o = { groesse: 20, zeile: 52, breite: 300 };
    expect(setzeAbsatz('Ein kurzer Satz', o).zeilen).toBe(1);
    const lang = setzeAbsatz('Ein ziemlich langer Satz, der bestimmt nicht in eine Zeile passt', o);
    expect(lang.zeilen).toBeGreaterThan(1);
    expect(lang.w * o.groesse).toBeLessThanOrEqual(300);
  });
  it('nimmt eigene Proben, wechselt zwischen ihnen und füllt Lücken mit der Vorlage', () => {
    const vorher = JSON.stringify(schreibe('ab'));
    try {
      nutzeProben({ a: [{ w: 10, zuege: [[0, 0, 10, 9]] }, { w: 30, zuege: [[0, 0, 30, 9]] }], l: [{ w: 5, zuege: [[0, -12, 5, 9]] }] });
      const breiten = new Set(Array.from({ length: 30 }, (_, k) => (glyphe('a', k)!.w > 20 ? 'breit' : 'schmal')));
      expect(breiten.size).toBe(2);
      // In Formeln steht ein geschwungenes ℓ, das ist beim eigenen l derselbe Buchstabe
      expect(glyphe('ℓ', 1)!.zuege).toHaveLength(1);
      expect(glyphe('b', 1)).toBeTruthy();
    } finally {
      nutzeProben({});
    }
    expect(JSON.stringify(schreibe('ab'))).toBe(vorher);
  });
  it('rundet Kurven, aber keine Ecken', () => {
    const ecke = runde([0, 0, 10, 0, 10, 10]);
    expect(ecke).toContain(10);
    expect(ecke.length).toBeLessThan(10);
    expect(runde([0, 0, 5, 1, 10, 0, 15, 1]).length).toBeGreaterThan(16);
  });
});

describe('Meine Schrift', () => {
  it('fragt jedes Zeichen der Übungsblätter genau einmal ab, in Feldern, die nicht überlappen', () => {
    const alle = BOEGEN.flatMap((b) => [...b.zeichen]);
    expect(new Set(alle).size).toBe(alle.length);
    expect(alle.filter((c) => !SCHRIFT.has(c))).toEqual([]);
    BOEGEN.forEach((_, i) => {
      const z = zellen(i);
      expect(new Set(z.map((q) => `${q.x}|${q.y}`)).size).toBe(z.length);
      for (const q of z) expect(q.x >= 0 && q.x + 3 * KARO <= 1092 && q.y + 4 * KARO <= bogenHoehe(i)).toBe(true);
    });
  });
  it('macht aus Strichen einen Buchstaben im richtigen Maß', () => {
    const z = zellen(1)[0];
    // Ein H, das genau zwei Kästchen hoch ist und auf der Linie steht
    const [x, u] = [z.x + 10, z.y + 3 * KARO];
    const strich = (p: number[]) => ({ t: 's' as const, mit: 'stift' as const, p });
    const g = probeAus([strich([x, u - 2 * KARO, 0.5, x, u - KARO, 0.5, x, u, 0.5]), strich([x + 30, u - 2 * KARO, 0.5, x + 30, u, 0.5]), strich([x, u - KARO, 0.5, x + 30, u - KARO, 0.5])], z)!;
    expect(g.zuege).toHaveLength(3);
    expect(g.zuege[0]).toEqual([0, -12, 0, 9]);
    expect(g.w).toBeCloseTo((30 * 21) / 52, 1);
    expect(probeAus([], z)).toBeNull();
  });
  it('spart Punkte, ohne die Form zu ändern', () => {
    const kreis = Array.from({ length: 200 }, (_, i) => [10 * Math.cos(i / 32), 10 * Math.sin(i / 32)]).flat();
    const d = duenne(kreis);
    expect(d.length).toBeLessThan(kreis.length / 4);
    for (let i = 0; i < d.length; i += 2) expect(Math.hypot(d[i], d[i + 1])).toBeCloseTo(10, 6);
  });
});

describe('Formeln tippen', () => {
  it.each([
    ['r = m*v/(e*B)', 'r = \\frac{m \\cdot v}{e \\cdot B}'],
    ['v0 = sqrt(2*g*h)', 'v_{0} = \\sqrt{2 \\cdot g \\cdot h}'],
    ['Ekin = 1/2 m v^2', 'E_{\\text{kin}} = \\frac{1}{2} \\cdot m \\cdot v^{2}'],
    ['lambda = h/p', '\\lambda = \\frac{h}{p}'],
    ['UB = 3,5', 'U_{B} = 3{,}5'],
    ['f = 1/(2*pi*sqrt(LC))', 'f = \\frac{1}{2 \\cdot \\pi \\cdot \\sqrt{L \\cdot C}}'],
    ['N = N0 * e^(-lambda*t)', 'N = N_{0} \\cdot e^{-\\lambda \\cdot t}'],
    ['F = -D*s', 'F = -D \\cdot s'],
    ['\\frac{a}{b}', '\\frac{a}{b}'],
  ])('%s', (ein, aus) => expect(ausGetipptem(ein)).toBe(aus));
  it('zeigt bei halben Eingaben nichts an', () => {
    for (const t of ['', 'r =', 'm*', '(a+b', 'a/', '\\frac{a}']) expect(ausGetipptem(t), t).toBeNull();
  });
});

describe('Sicherung', () => {
  const s = neueSeite('Atome', 'mitschrift', 'Test');
  const pack = (mehr: object): string => JSON.stringify({ app: 'bogen', seiten: [s], ...mehr });
  it('nimmt Übungsstand und Schrift mit, alte Dateien ohne beides gehen weiter', () => {
    const staende = [{ id: 'x.h.y', stufe: 2, faellig: '2027-01-01' }];
    const proben = { a: [{ w: 3, zuege: [[0, 1, 2, 3]] }] };
    expect(liesSicherung(pack({ staende, proben }))).toEqual({ seiten: [s], staende, proben, hefte: [], ordner: [] });
    expect(liesSicherung(pack({}))).toEqual({ seiten: [s], staende: [], proben: {}, hefte: [], ordner: [] });
    const hefte = [{ id: 'heft-physik', art: 'heft', name: 'Physik', fach: 'Physik', farbe: 3, erstellt: 1, geaendert: 1 }];
    const ordner = [{ id: 'ordner-a', art: 'ordner', name: 'Klasse 12', fach: '', erstellt: 1, geaendert: 1 }];
    expect(liesSicherung(pack({ hefte, ordner }))).toMatchObject({ hefte, ordner });
  });
  it('lehnt Kaputtes und gefährliche Kennungen ab', () => {
    for (const mehr of [{ staende: [{ id: 'x' }] }, { proben: { a: [{ w: 'x' }] } }, { proben: { a: [{ w: 1, zuege: [['x']] }] } }, { seiten: [{ ...s, id: '../../boese' }] }]) expect(() => liesSicherung(pack(mehr))).toThrow();
  });
});
