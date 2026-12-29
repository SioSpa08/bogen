import katex from 'katex';
import { describe, expect, it } from 'vitest';
import { UEBUNG } from '../heft/src/blaetter';
import { fehlende, setzeFormel } from '../heft/src/formelschrift';
import { KAPITEL } from '../heft/src/lernen';
import { binom, binomBis, kritisch, kubisch, MATHE, phi } from '../heft/src/mathe';
import { MATHE_AUFGABEN, matheAufgabe } from '../heft/src/matheaufgaben';
import { PHYSIK_AUFGABEN, physikAufgabe } from '../heft/src/physikaufgaben';
import { komma } from '../heft/src/satz';

/** Eigener kleiner Rechner für LaTeX, unabhängig von dem in der App. NaN heißt: Das ist keine reine Zahl. */
function wert(tex: string, x: Record<string, number> = {}): number {
  const s = tex.replace(/\\(?:left|right|,|quad|;)/g, ' ').replace(/\\text\{[^}]*\}(?:\^\d)?/g, ' ').replace(/\{,\}/g, '.').replace(/−/g, '-').replace(/\^\\circ/g, '').replace(/\\%/g, ' ');
  const z = s.match(/\\[a-zA-Z]+|\d+(?:\.\d+)?|\S/g) ?? [];
  let i = 0;
  const klammer = (): number => {
    if (z[i] !== '{') {
      const q = z[i++];
      return /^\d/.test(q) ? Number(q) : (x[q] ?? Number.NaN);
    }
    i++;
    const v = summe();
    if (z[i++] !== '}') throw new Error('Klammer');
    return v;
  };
  const kern = (): number => {
    const q = z[i++];
    if (q === undefined) throw new Error('Ende');
    if (/^\d/.test(q)) return Number(q);
    if (q === '(' || q === '[') {
      const v = summe();
      if (![')', ']'].includes(z[i++])) throw new Error('Klammer');
      return v;
    }
    if (q === '|') {
      const v = summe();
      if (z[i++] !== '|') throw new Error('Betrag');
      return Math.abs(v);
    }
    if (q === '\\frac') return klammer() / klammer();
    if (q === '\\binom') {
      const [n, k] = [klammer(), klammer()];
      let v = 1;
      for (let j = 1; j <= k; j++) v = (v * (n - k + j)) / j;
      return v;
    }
    if (q === '\\sqrt') {
      if (z[i] === '[') {
        const n = Number(z[i + 1]);
        i += 3;
        return klammer() ** (1 / n);
      }
      return Math.sqrt(klammer());
    }
    if (q === '\\ln') return Math.log(kern());
    if (q === '\\sin') return Math.sin(kern());
    if (q === '\\pi') return Math.PI;
    if (q === 'e') return Math.E;
    if (q in x) return x[q];
    return Number.NaN;
  };
  const potenz = (): number => {
    const b = kern();
    if (z[i] !== '^') return b;
    i++;
    return b ** klammer();
  };
  const produkt = (): number => {
    let v = potenz();
    for (;;) {
      if (z[i] === '\\cdot') {
        i++;
        const minus = z[i] === '-';
        if (minus) i++;
        v *= minus ? -potenz() : potenz();
      } else if (z[i] !== undefined && /^(?:[a-z(]|\\frac|\\ln|\\pi|\\sqrt)/.test(z[i])) v *= potenz();
      else return v;
    }
  };
  function summe(): number {
    const minus = z[i] === '-';
    if (minus) i++;
    let v = minus ? -produkt() : produkt();
    while (z[i] === '+' || z[i] === '-') v += z[i++] === '+' ? produkt() : -produkt();
    return v;
  }
  try {
    const v = summe();
    return i === z.length ? v : Number.NaN;
  } catch {
    return Number.NaN;
  }
}
/** Halbe letzte Ziffer: So genau darf eine gerundete Zahl sein. */
const spiel = (tex: string): number => {
  const m = [...tex.matchAll(/\d+(?:\{,\}(\d+))?/g)];
  return m.length === 1 ? 0.5 * 10 ** -(m[0][1]?.length ?? 0) : 0;
};
let geprueft = 0;
/** Rechnet jede Gleichungskette nach, in der auf beiden Seiten nur Zahlen stehen. */
function falsch(tex: string): string[] {
  const aus: string[] = [];
  for (const satz of tex.split(/\\quad|\\Rightarrow|\\to|;/)) {
    const teile = satz.replace(/,\s*$/, '').split(/(=|\\approx|\\leq|\\geq|\\neq|<|>)/);
    let links = teile[0];
    for (let i = 1; i < teile.length; i += 2) {
      const [z, rechts] = [teile[i], teile[i + 1]];
      const prozent = /\\%/.test(rechts) && !/\\%/.test(links) ? 100 : 1;
      const [a, b] = [wert(links) * prozent, wert(rechts)];
      if (Number.isFinite(a) && Number.isFinite(b)) {
        geprueft++;
        const nah = Math.abs(a - b) <= 1.02 * Math.max(spiel(rechts), spiel(links) && /\{,\}/.test(links) ? spiel(links) : 0) + 1e-9;
        const ok = z === '=' ? Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(a)) || (/\{,\}/.test(rechts) && nah && !/\\cdot|\\frac/.test(rechts)) : z === '\\approx' ? nah : z === '\\neq' ? a !== b : z === '<' ? a < b : z === '>' ? a > b : z === '\\leq' ? a <= b : a >= b;
        if (!ok) aus.push(`${links} ${z} ${rechts}: ${a} und ${b}`);
      }
      links = rechts;
    }
  }
  return aus;
}
/** Zufall mit festem Anfang, damit ein Fehler wiederkommt. */
const zufall = (keim: number) => {
  let a = keim;
  return () => {
    a = (a * 48271) % 2147483647;
    return a / 2147483647;
  };
};
const lesbar = (t: string): string[] => t.split(/\$([^$]*)\$/).flatMap((q, i) => (i % 2 ? (setzeFormel(q) ? [] : [`Formel ${q}`]) : fehlende(q)));
const ab = (f: (x: number) => number, x: number): number => (f(x + 1e-4) - f(x - 1e-4)) / 2e-4;
const integral = (f: (x: number) => number, a: number, b: number): number => {
  const h = (b - a) / 2000;
  let s = f(a) + f(b);
  for (let i = 1; i < 2000; i++) s += (i % 2 ? 4 : 2) * f(a + i * h);
  return (s * h) / 3;
};
const zahlen = (t: string): number[] => [...t.replace(/\{,\}/g, '.').replace(/−/g, '-').matchAll(/-?\d+(?:[.,]\d+)?/g)].map((m) => Number(m[0].replace(',', '.')));

describe('Mathe: jede Rechnung stimmt', () => {
  it('in den Lernzetteln', () => {
    geprueft = 0;
    const alle = KAPITEL.filter((k) => k.fach === 'Mathe').flatMap((k) => k.teile.flatMap((t) => t.schritte.flatMap((s) => s.teile.filter((q) => q.art === 'formel').map((q) => q.inhalt))));
    expect(alle.length).toBeGreaterThan(100);
    expect(alle.flatMap(falsch)).toEqual([]);
    expect(geprueft).toBeGreaterThan(15);
  });
  it('und die Zahlen im Text der Lernzettel', () => {
    const text = JSON.stringify(KAPITEL.filter((k) => k.fach === 'Mathe')).replace(/\u00a0/g, ' ');
    const ab31 = (k: number): number => 100 * (1 - binomBis(50, 0.5, k - 1));
    const hier: Array<[string, number, number]> = [
      ['P(X ≥ 31) sind noch 5,9 %', ab31(31), 5.9],
      ['P(X ≥ 32) nur 3,2 %', ab31(32), 3.2],
      ['Oben ist davon die Hälfte: 2,3 %', 100 * (1 - phi(2)), 2.3],
      ['Für 90 % sind es 1,64σ', 100 * (2 * phi(1.64) - 1), 90],
      ['für 99 % sind es 2,58σ', 100 * (2 * phi(2.58) - 1), 99],
      ['Hier sind das 1,60 €', 0.2 * 5 + 0.3 * 2, 1.6],
      ['Also zwischen 37 % und 43 %', 40 - 196 * Math.sqrt(0.24 / 1000), 37],
      ['Dann passen 128 cm³ hinein', 2 * 8 ** 2, 128],
      ['Aufrunden auf 13 Würfe', Math.ceil(Math.log(0.1) / Math.log(5 / 6)), 13],
      ['Der Wert steigt von 3 auf 96', 3 * 2 ** 5, 96],
    ];
    for (const [stelle, soll, steht] of hier) {
      expect(text).toContain(stelle);
      expect(Math.abs(soll - steht), stelle).toBeLessThan(steht > 80 ? 0.2 : 0.06);
    }
  });
  it('auf den Übungsblättern', () => {
    geprueft = 0;
    const alle = [...UEBUNG.values()].filter((u) => u.fach === 'Mathe' && u.art === 'herleiten').flatMap((u) => u.zeilen.map((z) => z.inhalt));
    expect(alle.length).toBeGreaterThan(130);
    expect(alle.flatMap(falsch)).toEqual([]);
    expect(geprueft).toBeGreaterThan(40);
  });
  it('in den Rechenaufgaben, auch mit immer neuen Zahlen', () => {
    expect([...MATHE_AUFGABEN].sort()).toEqual(MATHE.map((m) => m.id).sort());
    geprueft = 0;
    const schlecht = new Set<string>();
    for (const id of MATHE_AUFGABEN)
      for (let k = 1; k <= 60; k++) {
        const [a] = matheAufgabe(id, zufall(k * 7919));
        for (const l of a.loesung) {
          for (const q of falsch(l.latex)) schlecht.add(`${id} ${k}: ${q}`);
          if (!setzeFormel(komma(l.latex))) schlecht.add(`${id}: ${l.latex}`);
          for (const q of lesbar(l.label)) schlecht.add(`${id} Name: ${q}`);
        }
        for (const q of lesbar(komma(a.text))) schlecht.add(`${id} Text: ${q}`);
        if (/NaN|undefined|Infinity/.test(JSON.stringify(a))) schlecht.add(`${id} ${k} kaputt`);
      }
    expect([...schlecht].slice(0, 12)).toEqual([]);
    expect(geprueft).toBeGreaterThan(2000);
  });
  it('und die Ergebnisse gehören wirklich zur Aufgabe', () => {
    for (let k = 1; k <= 60; k++) {
      const hol = (id: string) => {
        const [a] = matheAufgabe(id, zufall(k * 104729));
        const f = /f\(x\) = ([^$]*)\$/.exec(a.text)?.[1] ?? '';
        return { text: a.text, f: (x: number) => wert(f, { x }), l: a.loesung.map((q) => q.latex) };
      };
      const n = hol('m-nullstellen');
      for (const x of [0, ...n.l[3].split('=').slice(1).map((q) => zahlen(q)[0])]) expect(n.f(x)).toBeCloseTo(0, 9);
      const tan = hol('m-ableiten');
      const x0 = zahlen(tan.text.split('Stelle')[1])[0];
      const t = tan.l[3].split('=').pop()!;
      expect(wert(t, { x: x0 })).toBeCloseTo(tan.f(x0), 9);
      expect(wert(t, { x: 1 }) - wert(t, { x: 0 })).toBeCloseTo(ab(tan.f, x0), 5);
      const e = hol('m-extrema');
      for (const [i, v] of [[2, -1], [3, 1]] as const) {
        const [x, y] = zahlen(e.l[i].split('Rightarrow')[1]);
        expect(ab(e.f, x)).toBeCloseTo(0, 5);
        expect(e.f(x)).toBeCloseTo(y, 9);
        expect(Math.sign(e.f(x + 0.1) - y)).toBe(v);
      }
      const w = hol('m-wendepunkt');
      const [wx, wy] = zahlen(w.l[3]);
      expect(w.f(wx)).toBeCloseTo(wy, 9);
      expect(ab((x) => ab(w.f, x), wx)).toBeCloseTo(0, 3);
      expect(ab(w.f, wx)).toBeCloseTo(zahlen(w.l[4].split('=')[1])[0], 5);
      const s = hol('m-steckbrief');
      const g = (x: number): number => wert(s.l[4].split('=')[1], { x });
      const [hx, hy, , c] = zahlen(s.text);
      expect([g(hx), g(0)].map((v) => +v.toFixed(6))).toEqual([hy, c]);
      expect(ab(g, hx)).toBeCloseTo(0, 5);
      const m = hol('m-kette');
      expect(ab(m.f, zahlen(m.l[3])[0])).toBeCloseTo(0, 4);
      const h = hol('m-hauptsatz');
      const [u, o] = zahlen(h.text.split('Grenzen')[1]);
      expect(integral(h.f, u, o)).toBeCloseTo(zahlen(h.l[3].split('=').pop()!)[0], 6);
      const z = hol('m-zwischen');
      const gz = /g\(x\) = ([^$]*)\$/.exec(z.text)![1];
      const [a, b] = z.l[1].split('=').slice(1).map((q) => zahlen(q)[0]);
      expect(Math.abs(integral((x) => wert(gz, { x }) - x * x, a, b) - zahlen(z.l[3])[0])).toBeLessThan(0.0051);
      const v = hol('m-rotation');
      const grenze = zahlen(v.text.split('0 bis')[1])[0];
      expect(Math.abs(Math.PI * integral((x) => v.f(x) ** 2, 0, grenze) - zahlen(v.l[3])[0])).toBeLessThan(0.0051);
      const d = hol('m-durchstoss');
      const eb = /Ebene \$([^$]*)\$/.exec(d.text)![1].split('=');
      const [p1, p2, p3] = zahlen(d.l[2]);
      const raus = (q: string, p: number[]): number => wert(q.replace(/x_(\d)/g, (_, i) => `(${p[Number(i) - 1]})`).replace(/(\d)\(/g, '$1 \\cdot ('));
      expect(raus(eb[0], [p1, p2, p3])).toBeCloseTo(Number(zahlen(eb[1])[0]), 9);
      const q = hol('m-abstand');
      const eq = /Ebene \$([^$]*)\$/.exec(q.text)![1].split('=');
      const [P, F] = [zahlen(q.text.split('von der')[0]).slice(0, 3), zahlen(q.l[2])];
      expect(raus(eq[0], F)).toBeCloseTo(zahlen(eq[1])[0], 9);
      expect(Math.hypot(...P.map((r, i) => r - F[i]))).toBeCloseTo(zahlen(q.l[3].split('=').pop()!)[0], 9);
      const sk = hol('m-skalar');
      const vs = zahlen(sk.text);
      const [va, vb] = [vs.slice(0, 3), vs.slice(3, 6)];
      const kr = Math.hypot(va[1] * vb[2] - va[2] * vb[1], va[2] * vb[0] - va[0] * vb[2], va[0] * vb[1] - va[1] * vb[0]);
      expect(Math.abs((Math.atan2(kr, va.reduce((r, x, i) => r + x * vb[i], 0)) * 180) / Math.PI - zahlen(sk.l[3])[0])).toBeLessThan(0.051);
    }
  });
  it('in den Szenen: Kurve durch H und T, Verteilungen, kritische Zahl', () => {
    for (const [a, b, c, d] of [[-1, 3, 2, -2], [-3, 1, 4, 0], [0, 4, 1, -4]]) {
      const k = kubisch(a, b, c, d);
      const f = (x: number): number => ((k[0] * x + k[1]) * x + k[2]) * x + k[3];
      expect(f(a)).toBeCloseTo(b, 9);
      expect(f(c)).toBeCloseTo(d, 9);
      expect(ab(f, a)).toBeCloseTo(0, 5);
      expect(ab(f, c)).toBeCloseTo(0, 5);
    }
    expect(binom(10, 0.4, 4)).toBeCloseTo(210 * 0.4 ** 4 * 0.6 ** 6, 12);
    expect(binomBis(100, 0.5, 100)).toBeCloseTo(1, 10);
    expect(binomBis(1000, 0.3, 300)).toBeCloseTo(0.5153, 3);
    for (const x of [-3, -1, 0, 0.5, 1.96, 4]) expect(phi(x)).toBeCloseTo(0.5 + integral((u) => Math.exp(-u * u / 2) / Math.sqrt(2 * Math.PI), 0, x), 9);
    expect([kritisch(50, 0.5, 0.05), kritisch(20, 0.5, 0.05)]).toEqual([32, 15]);
  });
});

/** Aus den Zahlen im Text wird jede Aufgabe noch einmal auf einem eigenen Weg gerechnet und mit dem Ergebnis verglichen. */
const NACH: Record<string, (q: number[], text: string) => number[]> = {
  'ef-looping': ([r]) => [Math.sqrt(9.81 * r), 2.5 * r],
  'ef-cavendish': ([a, b, r]) => [(6.674e-11 * a * b * 1e4) / r ** 2],
  'ef-circle-kepler': ([h, R]) => [7.905 * Math.sqrt(R / (R + h)), 1.4066 * ((R + h) / R) ** 1.5],
  'em-mass-spec': ([, u, v, B]) => [1.03643e-8 * u * v * 1e3 * (100 / B)],
  'em-cyclotron': ([B, r]) => [15.2447 * B, 47.89 * (B * r * 0.01) ** 2],
  'em-induction': ([N, A, t, , B]) => [(N * A * B * 1e-7) / (t * 1e-3)],
  'em-thomson-ring': ([L, I, t]) => [(L * I) / (t / 1e3)],
  'em-transformer': ([U, a, b, P]) => [(U * b) / a, (P * a) / (U * b), P / U],
  'cap-powergrid': ([R, P, U]) => [(1e3 * P) / U, R * (P / U) ** 2 * 1e3, 4 * R * (P / U) ** 2 * 1e3],
  'nuc-fission': ([, m]) => [m * 22803],
  'nuc-fusion': (q) => [931.494 * q.at(-1)!],
  'found-heat-conduction': ([A, d, T]) => [(1e3 * A * T) / d],
  'th-car-brake': ([m, v, s]) => [(m * v * v) / 25.92 / (450 * s)],
  'th-phase-diagram': ([m, , T]) => [0.334 * m + 0.00419 * m * T],
  'th-heat-transfer': ([A, U, i, a]) => [U * A * (i - a), U * A * (i - a) * 0.024],
  'th-ideal-gas': ([V, p, T]) => [(p * V) / (0.0831446 * (T + 273)), p * V],
  'th-pv-process': ([Q, p, V]) => [100 * p * V, Q - 100 * p * V],
  'th-heat-pump': ([Q, w, k, g]) => [(w + 273) / (w - k), (Q * (w - k) * 100) / ((w + 273) * g)],
  'th-entropy': ([Q, w, k]) => [Q * (1 / k - 1 / w)],
  'th-blackbody': ([l]) => [2.898e6 / l, 5.670374e-14 * (2.898e6 / l) ** 4],
  'th-greenhouse': ([S, a]) => [278.6 * ((S * (1 - a / 100)) / 1366) ** 0.25],
};
describe('Physikaufgaben mit wechselnden Zahlen', () => {
  it.each(PHYSIK_AUFGABEN)('%s stimmt', (id) => {
    for (let k = 1; k <= 40; k++) {
      const [a] = physikAufgabe(id, zufall(k * 7919));
      expect(a.text).not.toMatch(/NaN|undefined/);
      const q = [...a.text.replace(/\$[^$]*\$/g, '').replace(/(Helium|Uran|Neon|Kohlenstoff)-\d+/g, id === 'em-mass-spec' ? '0' : '').matchAll(/−?\d+(?:,\d+)?/g)].map((m) => Number(m[0].replace(',', '.').replace('−', '-')));
      const zahlen = a.loesung.flatMap((l) => {
        katex.renderToString(l.latex, { throwOnError: true, strict: false });
        // Jede Zahl hinter einem Gleichheitszeichen, auch mit Zehnerpotenz
        return [...l.latex.replace(/= 10\^/g, '= 1 \\cdot 10^').matchAll(/= (-?[\d{},]+)(?: \\cdot 10\^\{(-?\d+)\})?/g)].map((m) => Number(m[1].replace('{,}', '.').replace(/[{}]/g, '')) * 10 ** Number(m[2] ?? 0));
      });
      for (const soll of NACH[id](q, a.text)) expect(Math.min(...zahlen.map((z) => Math.abs(Math.abs(z) - Math.abs(soll)) / Math.abs(soll))), `${a.text} → ${soll} in ${zahlen}`).toBeLessThan(0.006);
    }
  });
});
