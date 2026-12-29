import katex from 'katex';
import { describe, expect, it } from 'vitest';
import { KAPITEL, kapitelVon, KAPITEL_NACH, rechenId, wegDurch } from '../heft/src/lernen';
import { rechenblatt } from '../heft/src/passend';
import { KLAUSUREN, liesKlausuren, RECHNE, stelle } from '../heft/src/klausuren';
import DE from '../heft/src/klausuren.txt?raw';
import EN from '../heft/src/klausuren.en.txt?raw';

const SAATEN = Array.from({ length: 200 }, (_, i) => i * 7919 + 1);
const zahl = (s: string): number => Number(s.replace('{,}', '.').replace(',', '.'));
const alle = (id: string, tu: (k: NonNullable<ReturnType<typeof stelle>>, saat: number) => void): void => {
  for (const s of SAATEN) tu(stelle(id, s)!, s);
};
const zeile = (k: NonNullable<ReturnType<typeof stelle>>, i: number): number[] => k.tabelle!.zeilen[i].werte.map(zahl);
/** Alle Zahlen in einem Text, der Reihe nach. */
const zahlenIn = (t: string): number[] => [...t.replace(/\{,\}/g, ',').matchAll(/\d+(?:,\d+)?/g)].map((m) => zahl(m[0]));
const text = (k: NonNullable<ReturnType<typeof stelle>>, a: number, e: number): string => k.aufgaben[a].erwartet[e].text;
const letzte = (t: string): number => zahlenIn(t).at(-1)!;
const nah = (ist: number, soll: number, anteil: number): void => expect(Math.abs(ist - soll) / Math.abs(soll), `${ist} statt ${soll}`).toBeLessThan(anteil);

describe('Klausuraufgaben', () => {
  it('beide Sprachen haben dieselbe Bauart, und zu jeder Aufgabe gibt es ein Kapitel', () => {
    const [de, en] = [liesKlausuren(DE), liesKlausuren(EN)];
    const bau = (k: typeof de): unknown => k.map((q) => [q.id, q.kapitel, q.minuten, q.text.length, Boolean(q.tabelle), q.aufgaben.map((a) => [a.punkte, Boolean(a.kontrolle), a.erwartet.map((e) => [e.punkte, e.art])])]);
    expect(bau(en)).toEqual(bau(de));
    expect(DE.split('\n').length).toBe(EN.split('\n').length);
    expect(Object.keys(RECHNE).sort()).toEqual(KLAUSUREN.map((k) => k.id).sort());
    for (const k of KLAUSUREN) expect(KAPITEL_NACH.has(k.kapitel), k.id).toBe(true);
    expect(kapitelVon('nichts')).toBeUndefined();
    // Dieselben Platzhalter in beiden Sprachen
    const platz = (t: string): string[] => [...t.matchAll(/(?<![A-Za-z^_}])\{([A-Za-z]\w*)\}/g)].map((m) => m[1]).sort();
    expect(platz(EN)).toEqual(platz(DE));
  });
  it('die Punkte im Erwartungsbogen ergeben genau die Punkte der Teilaufgabe', () => {
    for (const k of liesKlausuren(DE)) for (const a of k.aufgaben) expect(a.erwartet.reduce((n, e) => n + e.punkte, 0), `${k.id}: ${a.text}`).toBe(a.punkte);
  });
  it('kein Platzhalter bleibt stehen, jede Formel lässt sich setzen, dieselbe Saat gibt dieselben Zahlen', () => {
    for (const { id } of KLAUSUREN) {
      expect(stelle(id, 5)).toEqual(stelle(id, 5));
      const roh = JSON.stringify(liesKlausuren(DE).find((k) => k.id === id));
      for (const m of roh.matchAll(/(?<![A-Za-z^_}])\{([A-Za-z]\w*)\}/g)) expect(Object.keys(RECHNE[id](() => 0.4).w), `${id} ${m[1]}`).toContain(m[1]);
      for (const saat of SAATEN.slice(0, 20)) {
        const k = stelle(id, saat)!;
        for (const t of [...k.text, ...(k.tabelle?.zeilen.map((z) => z.kopf) ?? []), ...k.aufgaben.flatMap((a) => [a.text, a.kontrolle ?? '', ...a.erwartet.map((e) => e.text)])]) {
          expect(t).not.toMatch(/NaN|undefined|Infinity/);
          expect(t.split('$').length % 2, t).toBe(1);
          for (const [i, q] of t.split('$').entries()) if (i % 2) katex.renderToString(q, { throwOnError: true, strict: false });
          // Außerhalb der Formeln steht nie ein Rest vom Formelsatz
          expect(t.split('$').filter((_, i) => !(i % 2)).join(''), t).not.toMatch(/[\\{}]/);
        }
      }
    }
  });
  it('Rechenblätter: in jedem Kapitel drei bis sechs verschiedene, alle Formeln lassen sich setzen', () => {
    for (const k of KAPITEL) {
      const id = rechenId(k);
      const aufgaben = rechenblatt(k);
      expect(wegDurch(k)).toContain(id);
      expect(aufgaben.length, k.id).toBeGreaterThanOrEqual(3);
      expect(aufgaben.length, k.id).toBeLessThanOrEqual(6);
      expect(new Set(aufgaben.map((a) => a.text)).size).toBe(aufgaben.length);
      for (const a of aufgaben) for (const z of a.loesung) katex.renderToString(z.latex, { throwOnError: true, strict: false });
    }
  });
  it('Messwerte: Die Quotienten streuen nur wenig, sonst wäre die Aufgabe nicht lösbar', () => {
    const streut = (q: number[]): number => (Math.max(...q) - Math.min(...q)) / (q.reduce((a, b) => a + b, 0) / q.length);
    const zu = (id: string, um: (x: number, y: number) => number, grenze: number): void => alle(id, (k) => expect(streut(zeile(k, 0).map((x, i) => um(x, zeile(k, 1)[i]))), id).toBeLessThan(grenze));
    zu('scooter', (t, s) => s / t ** 2, 0.06);
    zu('rutsche', (m, F) => F / m, 0.06);
    zu('elektronen', (U, r) => U / r ** 2, 0.05);
    zu('windrad', (f, U) => U / f, 0.04);
    zu('waage', (m, T) => T ** 2 / m, 0.04);
    for (const [id, grenze] of [['standlicht', 0.06], ['technetium', 0.04]] as const)
      alle(id, (k) => {
        const y = zeile(k, 1);
        expect(streut(y.slice(1).map((v, i) => v / y[i]))).toBeLessThan(grenze);
      });
  });
  it('Anfahren und bremsen: nachgerechnet aus der Tabelle', () =>
    alle('scooter', (k) => {
      const [t, s] = [zeile(k, 0), zeile(k, 1)];
      const a = letzte(k.aufgaben[1].kontrolle!.replace('s^2', ''));
      nah(a, (2 * s.reduce((n, x, i) => n + x / t[i] ** 2, 0)) / 4, 0.02);
      const [d, , b] = zahlenIn(k.aufgaben[3].text).slice(1);
      const v = zahlenIn(k.aufgaben[3].text)[0] / 3.6;
      const weg = v + v ** 2 / (2 * b);
      expect(Math.abs(weg - d), 'zu knapp für ein klares Urteil').toBeGreaterThan(0.12);
      expect(text(k, 3, 2)).toContain(weg < d ? 'Er steht rechtzeitig' : 'Er steht nicht rechtzeitig');
      nah(letzte(text(k, 2, 2).replace('v^2', '').replace('{2 ', '{ ')), v ** 2 / (2 * a), 0.02);
    }));
  it('Paketrutsche: Reibungszahl, Beschleunigung und Grenzwinkel', () =>
    alle('rutsche', (k) => {
      const mu = letzte(k.aufgaben[1].kontrolle!);
      nah(mu, zeile(k, 1).reduce((n, x, i) => n + x / zeile(k, 0)[i], 0) / 4 / 9.81, 0.03);
      const al = (zahlenIn(k.aufgaben[3].text)[0] * Math.PI) / 180;
      nah(letzte(text(k, 3, 3).replace('s^2', '')), 9.81 * (Math.sin(al) - mu * Math.cos(al)), 0.03);
      nah(Math.tan((letzte(text(k, 4, 1)) * Math.PI) / 180), mu, 0.05);
    }));
  it('Standlicht: Gleichung, Kapazität, Dauer und Urteil', () =>
    alle('standlicht', (k) => {
      const U = zeile(k, 1);
      const q = Math.exp(Math.log(U[5] / U[0]) / 5);
      const ks = zahlenIn(k.aufgaben[2].kontrolle!)[1];
      nah(ks, -Math.log(q) / 30, 0.05);
      nah(letzte(text(k, 3, 1)), 1 / (zahlenIn(k.text[0])[0] * ks), 0.05);
      const dauer = Math.log(U[0] / 2) / ks;
      nah(letzte(text(k, 4, 1)), dauer, 0.01);
      expect(Math.abs(2 * dauer - 240), 'zu knapp für ein klares Urteil').toBeGreaterThan(3);
      expect(text(k, 6, 1)).toContain(2 * dauer >= 240 ? 'Es reicht.' : 'Es reicht nicht.');
    }));
  it('Elektronen: Das Ergebnis liegt nahe am genauen Wert', () =>
    alle('elektronen', (k) => {
      const B = zahlenIn(k.text[0])[0] * 1e-3;
      const soll = zeile(k, 0).reduce((n, U, i) => n + (2 * U) / (B * (zeile(k, 1)[i] / 100)) ** 2, 0) / 4 / 1e11;
      const em = zahlenIn(k.aufgaben[3].kontrolle!)[0];
      nah(em, soll, 0.01);
      nah(em, 1.7588, 0.03);
      nah(1 + letzte(text(k, 4, 0)) / 100, 1 + Math.abs(em - 1.76) / 1.76, 0.001);
    }));
  it('Windrad: Feldstärke und Windungszahl', () =>
    alle('windrad', (k) => {
      const [N, A] = zahlenIn(k.text[0]);
      const B = letzte(k.aufgaben[3].kontrolle!);
      nah(B, (zeile(k, 1).reduce((n, U, i) => n + U / zeile(k, 0)[i], 0) / 4 / (2 * Math.PI * N * A * 1e-4)) * 1e3, 0.01);
      const N2 = letzte(text(k, 5, 1));
      const Uz = zahlenIn(k.aufgaben[5].text)[1];
      expect(2 * Math.PI * 15 * N2 * B * 1e-3 * A * 1e-4).toBeGreaterThanOrEqual(Uz);
      expect(2 * Math.PI * 15 * (N2 - 1) * B * 1e-3 * A * 1e-4).toBeLessThan(Uz);
      expect(N2, 'sonst gäbe es nichts zu verbessern').toBeGreaterThan(N);
    }));
  it('Wiegen ohne Gewicht: Federkonstante, Masse und Geschwindigkeit', () =>
    alle('waage', (k) => {
      const D = zahlenIn(k.aufgaben[2].kontrolle!)[0];
      nah(D, zeile(k, 0).reduce((n, m, i) => n + (4 * Math.PI ** 2 * m) / zeile(k, 1)[i] ** 2, 0) / 4, 0.02);
      const T = zahlenIn(k.aufgaben[3].text)[0];
      nah(letzte(text(k, 3, 1)), (T ** 2 * D) / (4 * Math.PI ** 2), 0.02);
      nah(zahlenIn(text(k, 4, 1))[0], ((zahlenIn(k.aufgaben[4].text)[0] / 100) * 2 * Math.PI) / T, 0.03);
    }));
  it('Lichtsensor: Konstante und Metall sind eindeutig', () =>
    alle('lichtsensor', (k) => {
      nah(zahlenIn(k.aufgaben[1].kontrolle!)[0], 4.136, 0.04);
      const W = zahlenIn(text(k, 2, 0))[0];
      const bester = ([['Cäsium', 2.1], ['Natrium', 2.4], ['Zink', 4.3]] as const).reduce((a, b) => (Math.abs(b[1] - W) < Math.abs(a[1] - W) ? b : a));
      expect(text(k, 2, 1), String(W)).toContain(bester[0]);
      // Alle Frequenzen liegen über der Grenze
      expect(Math.min(...zeile(k, 1))).toBeGreaterThan(0.1);
      expect((1239.84 / 650).toFixed(1)).toBe('1.9');
    }));
  it('Technetium: Halbwertszeit, Restaktivität und Zahl der Kerne', () =>
    alle('technetium', (k) => {
      const T = letzte(k.aufgaben[1].kontrolle!);
      nah(T, 6, 0.05);
      const A0 = zeile(k, 1)[0];
      const [uhr] = zahlenIn(k.aufgaben[2].text).slice(1);
      nah(letzte(text(k, 2, 1).replace('A', '')), A0 * 2 ** (-(uhr - 7) / T), 0.02);
      nah(zahlenIn(text(k, 3, 1)).at(-3)!, (A0 * 1e6 * T * 3600) / Math.LN2 / 1e13, 0.03);
    }));
  it('Wasserkocher: Wärme, Wirkungsgrad, Zeit und Dampf', () =>
    alle('wasserkocher', (k) => {
      const [P, m] = zahlenIn(k.text[0]);
      const T = zeile(k, 1);
      const jeSchritt = (T[4] - T[0]) / 4;
      nah(letzte(k.aufgaben[1].kontrolle!), 4.19 * m * jeSchritt, 0.01);
      const eta = (4190 * m * jeSchritt) / (P * 30);
      expect(eta).toBeGreaterThan(0.8);
      expect(eta).toBeLessThan(0.95);
      nah(letzte(text(k, 2, 1)), 100 * eta, 0.015);
      nah(letzte(text(k, 4, 1)), ((100 - T[0]) / jeSchritt) * 30, 0.01);
      nah(letzte(text(k, 5, 1)), (eta * P * 300) / 2.257e6, 0.025);
    }));
  it('Luft unter Wasser: Druck, Produkt, Atemluft und Flasche in der Sonne', () =>
    alle('taucher', (k) => {
      const d = zahlenIn(k.aufgaben[0].text)[0];
      const p = 1 + (1000 * 9.81 * d) / 1e5;
      nah(letzte(text(k, 0, 1)), p, 0.003);
      const produkte = zeile(k, 0).map((x, i) => x * zeile(k, 1)[i]);
      expect((Math.max(...produkte) - Math.min(...produkte)) / produkte[0]).toBeLessThan(0.035);
      const a = zahlenIn(k.aufgaben[3].text)[3];
      const t = letzte(k.aufgaben[3].kontrolle!);
      expect(t * a * p).toBeLessThanOrEqual(1802);
      expect((t + 1) * a * p).toBeGreaterThan(1798);
      nah(letzte(text(k, 4, 1)), (200 * (273.15 + zahlenIn(k.aufgaben[4].text)[1])) / 283.15, 0.005);
    }));
  it('Achterbahn: Extrempunkte, Winkel, Anschluss und 45 Grad', () =>
    alle('achterbahn', (k) => {
      const s = k.text[0].includes('{8}') ? 1 : 2;
      const d = Number(/\+ (\d)\$/.exec(k.text[0])![1]);
      const f = (x: number): number => s * (x ** 3 / 8 - 1.5 * x ** 2 + 4.5 * x) + d;
      const f1 = (x: number): number => s * ((3 / 8) * x ** 2 - 3 * x + 4.5);
      expect([f1(2), f1(6)]).toEqual([0, 0]);
      expect(text(k, 0, 2)).toContain(`(2 \\mid ${f(2)})`);
      expect(text(k, 0, 2)).toContain(`(6 \\mid ${f(6)})`);
      nah(letzte(text(k, 1, 1)), (Math.atan(-f1(4)) * 180) / Math.PI, 0.01);
      expect(text(k, 2, 0)).toContain(`f(8) = ${f(8)}`);
      expect(zahlenIn(text(k, 2, 0))[1]).toBe(f1(8));
      for (const x of [zahlenIn(text(k, 3, 1))[1], zahlenIn(text(k, 3, 1))[2]]) expect(f1(x)).toBeCloseTo(-1, 1);
      expect(text(k, 5, 1)).toContain(`(4 \\mid ${f(4)})`);
    }));
  it('Regenbecken: Flächen numerisch nachgerechnet', () =>
    alle('becken', (k) => {
      const [a, , b] = zahlenIn(k.text[0]);
      const f = (t: number): number => -a * t * t + b * t;
      const flaeche = (g: (t: number) => number, u: number, o: number): number => Array.from({ length: 4000 }, (_, i) => g(u + ((i + 0.5) * (o - u)) / 4000)).reduce((x, y) => x + y, 0) * ((o - u) / 4000);
      expect(zahlenIn(text(k, 0, 1)).at(-1)).toBe(f(4));
      nah(zahlenIn(k.aufgaben[1].kontrolle!)[0], flaeche(f, 0, 8), 1e-4);
      const c = zahlenIn(k.aufgaben[3].text)[0];
      expect([f(1), f(7)]).toEqual([c, c]);
      nah(zahlenIn(text(k, 4, 2))[0], flaeche((t) => f(t) - c, 1, 7), 1e-4);
    }));
  it('Samen: Wahrscheinlichkeiten mit Fakultäten nachgerechnet', () =>
    alle('samen', (k) => {
      const p = zahlenIn(k.text[0])[0] / 100;
      const lf = (n: number): number => Array.from({ length: n }, (_, i) => Math.log(i + 1)).reduce((a, b) => a + b, 0);
      const P = (n: number, q: number): number => Math.exp(lf(n) - lf(q) - lf(n - q) + q * Math.log(p) + (n - q) * Math.log(1 - p));
      const summe = (n: number, u: number, o: number): number => Array.from({ length: o - u + 1 }, (_, i) => P(n, u + i)).reduce((a, b) => a + b, 0);
      const [q, p1] = zahlenIn(text(k, 1, 0));
      expect(Math.abs(P(20, q) - p1)).toBeLessThan(0.0006);
      expect(Math.abs(summe(20, q, 20) - letzte(text(k, 1, 1)))).toBeLessThan(0.0006);
      const g = zahlenIn(k.aufgaben[3].kontrolle!)[0];
      expect(summe(100, 0, g)).toBeLessThanOrEqual(0.05);
      expect(summe(100, 0, g + 1)).toBeGreaterThan(0.05);
      const n = letzte(text(k, 5, 1));
      expect(1 - p ** n).toBeGreaterThanOrEqual(0.99);
      expect(1 - p ** (n - 1)).toBeLessThan(0.99);
    }));
});
