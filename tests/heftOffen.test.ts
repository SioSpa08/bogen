import { describe, expect, it } from 'vitest';
import { abschnitt } from '../heft/src/abschnitt';
import { mische } from '../heft/src/abgleich';
import { verfeinereSeite } from '../heft/src/begradigen';
import { alsFrage, frageBei, offene, stelleFrage } from '../heft/src/offen';
import { glyphe, inSchrift, SCHRIFT, STILE } from '../heft/src/schrift';
import { beruhige } from '../heft/src/stifte';
import { type Ding, KARO, RAND, type Seite, type Strich } from '../heft/src/typen';
import { fragen, spanne } from '../heft/src/wiederholen';

type P = [number, number];
const seite = (dinge: Ding[], mehr: Partial<Seite> = {}): Seite => ({ id: 'a', fach: 'Mechanik', art: 'mitschrift', titel: 'Wurf', erstellt: 1, geaendert: 1, dinge, kopf: 4 * KARO, stufe: 0, faellig: '2026-01-01', ...mehr });
const zug = (q: P[], mit: Strich['mit'] = 'stift'): Strich => ({ t: 's', mit, glatt: true, p: beruhige(q.flatMap(([x, y]) => [x, y, 0.5]), 1) });
/** Immer derselbe Zufall, damit ein Fehler wiederkommt. */
const wuerfel = (saat: number): (() => number) => () => {
  saat = (saat * 1664525 + 1013904223) % 4294967296;
  return saat / 4294967296;
};

/** Ein Kästchen, wie man es schnell hinmalt: schief, wackelig, mit runden Ecken, nicht ganz zu oder etwas darüber hinaus. */
function gemalt(z: () => number, x: number, y: number, stuecke: number): Strich[] {
  const zw = (a: number, b: number): number => a + (b - a) * z();
  const [b, h] = [zw(15, 34), 0].map((v, _, q) => v || q[0] * zw(0.8, 1.25));
  const w = zw(-0.11, 0.11);
  const rund = zw(0.02, 0.13);
  const ecken: P[] = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, c]) => [a + zw(-0.06, 0.06), c + zw(-0.06, 0.06)]);
  const [von, bis] = [zw(0, 0.04), 4 + zw(-0.1, 0.07)];
  const bei = (t: number): P => {
    const [i, f] = [Math.floor(t) % 4, t % 1];
    // In der Ecke wird abgekürzt, das rundet sie
    const [p, q, r] = [ecken[i], ecken[(i + 1) % 4], f < 0.5 ? ecken[(i + 3) % 4] : ecken[(i + 2) % 4]];
    const nah = Math.max(0, rund - Math.min(f, 1 - f)) * 0.5;
    const [ax, ay] = [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
    const e = f < 0.5 ? p : q;
    const [u, v] = [ax + (r[0] - e[0]) * nah - 0.5, ay + (r[1] - e[1]) * nah - 0.5];
    return [x + (u * Math.cos(w) - v * Math.sin(w)) * b + zw(-0.35, 0.35), y + (u * Math.sin(w) + v * Math.cos(w)) * h + zw(-0.35, 0.35)];
  };
  const teile = Array.from({ length: stuecke }, (_, i): [number, number] => [von + ((bis - von) * i) / stuecke, von + ((bis - von) * (i + 1)) / stuecke]);
  return teile.map(([a, c]) => {
    const n = Math.round((c - a) * 12);
    return zug(Array.from({ length: n + 1 }, (_, i) => bei(a + ((c - a) * i) / n)));
  });
}

describe('Offene Fragen', () => {
  it('erkennt schnell gemalte Kästchen an der Randlinie, in einem Zug oder in mehreren', () => {
    const z = wuerfel(7);
    for (const stuecke of [1, 2, 4]) {
      let gut = 0;
      for (let i = 0; i < 300; i++) if (alsFrage(seite(gemalt(z, RAND - 30 + 34 * z(), 200 + 900 * z(), stuecke)))) gut++;
      expect(gut / 300, `${stuecke} Striche`).toBeGreaterThan(0.95);
    }
  });
  it('rastet genau in das Karo links der Linie ein und ersetzt nur die eigenen Striche', () => {
    const davor = zug([[300, 210], [340, 215], [380, 208]]);
    const eigene = gemalt(wuerfel(3), RAND - 12, 8.5 * KARO, 1);
    const r = alsFrage(seite([davor, ...eigene]))!;
    expect(r.statt).toEqual(eigene);
    const [x1, y1, x2, y2] = spanne(r.frage);
    expect([Math.floor(x1 / KARO), Math.floor(x2 / KARO), Math.floor(y1 / KARO), Math.floor(y2 / KARO)]).toEqual([9, 9, 8, 8]);
    expect(r.frage.frage).toBe('offen');
    // Direkt darunter geht noch eins, an derselben Stelle nicht noch einmal genau darüber
    const unten = alsFrage(seite([r.frage, ...gemalt(wuerfel(3), RAND - 12, 9.5 * KARO, 1)]))!;
    expect(Math.floor(spanne(unten.frage)[1] / KARO)).toBe(9);
  });
  it('macht aus keinem Buchstaben, keiner Zahl und keinem Kreis ein Kästchen', () => {
    const falsch: string[] = [];
    for (const stil of Object.keys(STILE) as Array<keyof typeof STILE>)
      for (const c of SCHRIFT.keys())
        for (let keim = 0; keim < 3; keim++)
          for (const mal of [0.8, 1.1, 1.5, 2])
            for (const mitte of [RAND - 30, RAND + 12]) {
              const g = inSchrift(stil, () => glyphe(c, keim));
              if (!g?.zuege.length) continue;
              const striche = g.zuege.map((q) => zug(Array.from({ length: q.length / 2 }, (_, i): P => [q[2 * i] * mal, q[2 * i + 1] * mal])));
              const k = striche.map(spanne);
              const [dx, dy] = [mitte - (Math.min(...k.map((q) => q[0])) + Math.max(...k.map((q) => q[2]))) / 2, 400];
              const hier = striche.map((s) => ({ ...s, p: s.p.map((v, i) => (i % 3 === 0 ? v + dx : i % 3 === 1 ? v + dy : v)) }));
              if (hier.some((_, i) => alsFrage(seite(hier.slice(0, i + 1))))) falsch.push(`${stil} ${c}`);
            }
    expect([...new Set(falsch)]).toEqual([]);
    const z = wuerfel(11);
    for (let i = 0; i < 300; i++) {
      const [r, q, w] = [8 + 9 * z(), 0.8 + 0.4 * z(), 6 * z()];
      expect(alsFrage(seite([zug(Array.from({ length: 40 }, (_, j): P => [RAND - 14 + r * Math.cos(w + j / 6.2), 300 + r * q * Math.sin(w + j / 6.2)]))]))).toBeNull();
    }
  });
  it('lässt Vierecke in Zeichnungen, neben Geschriebenem und im Kopf in Ruhe', () => {
    const z = wuerfel(5);
    const da = (x: number, y: number, davor: Ding[] = [], mehr: Partial<Seite> = {}): boolean => Boolean(alsFrage(seite([...davor, ...gemalt(z, x, y, 1)], mehr)));
    expect([da(RAND - 13, 300), da(500, 300), da(80, 300), da(RAND - 13, 50)]).toEqual([true, false, false, false]);
    // Steht dort schon etwas, gehört das Viereck dazu, zum Beispiel ein Klotz auf einer Ebene
    expect(da(RAND - 13, 300, [zug([[150, 314], [200, 313], [258, 314]])])).toBe(false);
    // Auf Aufgabenseiten ist im Rand Platz für die Skizze
    expect([da(RAND - 58, 300), da(RAND - 58, 300, [], { art: 'aufgabe' }), da(RAND - 13, 300, [], { art: 'aufgabe' })]).toEqual([true, false, true]);
    // Marker und Korrektur zählen nicht
    const [k] = gemalt(z, RAND - 13, 300, 1);
    expect([alsFrage(seite([{ ...k, mit: 'marker' }])), alsFrage(seite([{ ...k, korrektur: true }]))]).toEqual([null, null]);
  });
  const { frage } = alsFrage(seite(gemalt(wuerfel(2), RAND - 13, 8.5 * KARO, 1)))!;
  it('zählt nicht als Schrift: weder beim Abfragen noch beim Verfeinern oder Auswählen', () => {
    const wort = zug([[60, 330], [90, 345], [120, 330], [150, 345]]);
    expect(fragen(seite([wort, frage]))).toEqual(fragen(seite([wort])));
    expect(verfeinereSeite([wort, frage])[1]).toBe(frage);
    expect(abschnitt([frage], RAND - 13, 8.5 * KARO)).toEqual([]);
  });
  it('lässt sich antippen, abhaken und wieder öffnen', () => {
    expect(frageBei([frage], RAND - 13, 8.5 * KARO, 0)).toBe(frage);
    expect([frageBei([frage], RAND + 10, 8.5 * KARO, 0), frageBei([frage], RAND + 10, 8.5 * KARO, 14)]).toEqual([undefined, frage]);
    const zu = stelleFrage([frage], frage, 'klar');
    expect(offene([seite(zu)])).toEqual([]);
    expect(stelleFrage(zu, frage, 'offen')).toEqual([frage]);
  });
  it('sammelt nur Offenes, neue Seiten zuerst und von oben nach unten', () => {
    const tiefer = { ...frage, p: frage.p.map((v, i) => (i % 3 === 1 ? v + 5 * KARO : v)) };
    const alle = offene([seite([tiefer, frage], { id: 'alt' }), seite([frage], { id: 'weg', geloescht: 5 }), seite([frage, { ...tiefer, frage: 'klar' }], { id: 'neu', erstellt: 9 })]);
    expect(alle.map((q) => [q.seite.id, q.frage.p[1]])).toEqual([['neu', frage.p[1]], ['alt', frage.p[1]], ['alt', tiefer.p[1]]]);
  });
  it('bleibt beim Abgleich abgehakt, ohne dass eine zweite Seite entsteht', () => {
    const neu = zug([[300, 400], [340, 405]]);
    const mac = JSON.stringify(seite([frage, neu], { geaendert: 9 }));
    const ipad = JSON.stringify(seite([{ ...frage, frage: 'klar' }], { geaendert: 5 }));
    for (const [a, b] of [[mac, ipad], [ipad, mac]]) {
      const e = mische('seiten/a', a, b);
      expect(e.kopie).toBeUndefined();
      expect((JSON.parse(e.text) as Seite).dinge).toEqual([{ ...frage, frage: 'klar' }, neu]);
    }
  });
});
