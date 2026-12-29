import { describe, expect, it } from 'vitest';
import { grundaufgabe, THEMEN, vorschlaege, zahl } from '../heft/src/aufgaben';
import { ALLE_VERSUCHE, VERSUCHE } from '../heft/src/abitur';
import { pdfAusJpeg } from '../heft/src/pdf';
import { liesSicherung, neueSeite } from '../heft/src/speicher';
import { FAECHER, KARO, type Seite, type Strich } from '../heft/src/typen';
import { dran, fragen, inhaltsEnde, nachUeben, tagIn, tagWort } from '../heft/src/wiederholen';
import { EXPERIMENT_BY_ID } from '../src/physics/curriculum/catalog';
import { TRIANGLES } from '../src/physics/curriculum/triangles';

const strich = (x: number, y: number, h = 14): Strich => ({ t: 's', mit: 'stift', p: [x, y, 0.5, x + 30, y + h, 0.5] });
const seite = (neu: Partial<Seite> = {}): Seite => ({ ...neueSeite('Mechanik', 'mitschrift', 'Test'), ...neu });

describe('Heft: Fragen im Rand finden', () => {
  it('trennt Fragen an freien Zeilen und hält mehrzeilige zusammen', () => {
    const s = seite({ dinge: [strich(30, 110), strich(80, 112), strich(30, 136), strich(30, 240), strich(400, 180)] });
    expect(fragen(s)).toEqual([104, 234]);
  });
  it('nimmt ohne Rand die ganze Seite und bei Aufgaben alles unter dem Kopf', () => {
    expect(fragen(seite({ dinge: [strich(400, 300)] }))).toEqual([4 * KARO]);
    expect(fragen(seite({ art: 'aufgabe', kopf: 156, dinge: [strich(30, 300)] }))).toEqual([156]);
  });
  it('liegt immer auf ganzen Kästchen, nie im Kopf und nie doppelt', () => {
    for (let i = 0; i < 300; i++) {
      const s = seite({ dinge: Array.from({ length: 12 }, () => strich(Math.random() * 200, Math.random() * 1500)) });
      const f = fragen(s);
      expect(f.every((y, n) => y % KARO === 0 && y >= s.kopf && (n === 0 || y > f[n - 1]))).toBe(true);
      expect(inhaltsEnde(s) % KARO).toBe(0);
    }
  });
});

describe('Heft: Wiederholen', () => {
  const heute = new Date(2026, 2, 28, 23, 30);
  it('geht 1, 3, 7, 21 Tage und fängt bei einem Fehler neu an', () => {
    let s = seite();
    const tage = [3, 7, 21, 21].map((n) => {
      s = { ...s, ...nachUeben(s, 4, 4, heute) };
      return [s.faellig, tagIn(n, heute)];
    });
    for (const [ist, soll] of tage) expect(ist).toBe(soll);
    expect(nachUeben(s, 3, 4, heute)).toMatchObject({ stufe: 0, faellig: '2026-03-29', gewusst: [3, 4] });
  });
  it('zählt Kalendertage auch über Zeitumstellung und Jahreswechsel', () => {
    expect(tagIn(1, heute)).toBe('2026-03-29');
    expect(tagIn(2, heute)).toBe('2026-03-30');
    expect(tagIn(7, new Date(2026, 11, 28))).toBe('2027-01-04');
    expect(tagWort('2027-01-04', new Date(2026, 11, 28))).toBe('am 4. Januar');
    expect(tagWort('2026-12-29', new Date(2026, 11, 28))).toBe('morgen');
  });
  it('zeigt nur beschriebene, fällige Seiten, die älteste zuerst', () => {
    const a = seite({ id: 'a', faellig: '2026-03-20', dinge: [strich(1, 1)] });
    const b = seite({ id: 'b', faellig: '2026-03-10', dinge: [strich(1, 1)] });
    const alle = [a, b, seite({ faellig: '2026-03-01' }), seite({ faellig: '2026-03-29', dinge: [strich(1, 1)] }), { ...b, id: 'c', geloescht: 1 }];
    expect(dran(alle, heute).map((s) => s.id)).toEqual(['b', 'a']);
  });
});

describe('Heft: Auswahl der Versuche', () => {
  it('enthält nur vorhandene Versuche, keinen doppelt, und nur EF, Q1 und Q2', () => {
    const ids = ALLE_VERSUCHE.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.filter((id) => !EXPERIMENT_BY_ID[id])).toEqual([]);
    expect(Object.keys(VERSUCHE)).toEqual([...FAECHER]);
    expect(new Set(VERSUCHE.Mathe.map((e) => e.stufe))).toEqual(new Set(['EF', 'Q1', 'Q2']));
    for (const f of FAECHER.filter((q) => q !== 'Mathe')) for (const e of VERSUCHE[f]) expect(e.stufe).toBe(f === 'Mechanik' ? 'EF' : f === 'Atome' ? 'Q2' : 'Q1');
  });
});

describe('Heft: Aufgaben', () => {
  it('rechnet jede Grundaufgabe richtig und lässt Konstanten in Ruhe', () => {
    for (const t of TRIANGLES.filter((q) => !`${q.top.tex}${q.left.tex}${q.right.tex}`.includes('frac'))) {
      for (let i = 0; i < 60; i++) {
        const a = grundaufgabe(t);
        const { top, left, right } = a.werte;
        expect(Math.abs(top - left * right) / Math.abs(top)).toBeLessThan(1e-9);
        for (const q of ['top', 'left', 'right'] as const) if (['g', 'h'].includes(t[q].tex)) expect(a.werte[q]).toBe(t[q].example);
        expect(['g', 'h']).not.toContain(t[a.gesucht].tex);
        expect(a.text + a.loesung.map((l) => l.latex).join()).not.toMatch(/NaN|undefined|Infinity|e[-+]\d/);
      }
    }
  });
  it('schreibt Zahlen deutsch und große als Zehnerpotenz', () => {
    expect([zahl(2.5), zahl(1500), zahl(2e-7), zahl(1e6), zahl(6.626e-34, 4), zahl(0)]).toEqual(['2{,}5', '1500', '2 \\cdot 10^{-7}', '10^{6}', '6{,}626 \\cdot 10^{-34}', '0']);
  });
  it('bleibt bei dem, was in EF, Q1 und Q2 drankommt', () => {
    for (const f of FAECHER) {
      const { leicht, schwer } = THEMEN[f];
      const a = vorschlaege(f);
      expect(a.filter((q) => q.stufe === 'Klausur')).toHaveLength(schwer.length);
      expect(a.length > schwer.length).toBe(leicht.length > 0);
      for (const q of a.filter((w) => w.stufe === 'Klausur')) expect(schwer).toContain(q.titel);
      for (const id of leicht) expect(TRIANGLES.map((t) => t.id)).toContain(id);
    }
  });
});

describe('Heft: Dateien', () => {
  it('baut ein PDF, dessen Verzeichnis auf die richtigen Stellen zeigt', async () => {
    const t = new TextDecoder('latin1').decode(await pdfAusJpeg([1, 2].map(() => ({ jpeg: new Uint8Array([255, 216, 1, 2, 255, 217]), w: 10, h: 14 }))).arrayBuffer());
    const orte = [...t.matchAll(/^(\d{10}) 00000 n/gm)].map((m) => Number(m[1]));
    expect(orte).toHaveLength(7);
    expect(t).toContain('/Kids [4 0 R 6 0 R] /Count 2');
    for (const [i, o] of orte.entries()) expect(t.slice(o)).toMatch(new RegExp(`^${i + 1} 0 obj`));
    expect(t.slice(Number(/startxref\n(\d+)/.exec(t)![1]))).toMatch(/^xref/);
  });
  it('nimmt nur heile Sicherungen an', () => {
    const s = seite({ dinge: [strich(1, 2)] });
    expect(liesSicherung(JSON.stringify({ app: 'bogen', seiten: [s] })).seiten).toEqual([s]);
    for (const kaputt of ['{', '{"app":"x","seiten":[]}', '{"app":"bogen"}', JSON.stringify({ app: 'bogen', seiten: [{ ...s, dinge: [{ t: 's', p: ['x'] }] }] }), JSON.stringify({ app: 'bogen', seiten: [{ id: 'a' }] })]) expect(() => liesSicherung(kaputt)).toThrow();
  });
});
