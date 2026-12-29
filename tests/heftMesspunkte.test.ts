import { describe, expect, it } from 'vitest';
import { abWannNeu, type Mess, ohneDoppelte } from '../heft/src/messpunkte';
import { heile, neueSeite } from '../heft/src/speicher';
import type { Strich } from '../heft/src/typen';

/** Eine Schlaufe wie bei einem handgeschriebenen l. */
const bahn = Array.from({ length: 60 }, (_, i): Mess => ({ x: 100 + i * 0.8 + 9 * Math.sin(i / 7), y: 80 + 14 * Math.cos(i / 7), t: 1000 + i * 4 }));
/** So kommen die Punkte auf dem iPad an: immer acht neue, davor noch einmal die letzten vier. */
const pakete = (alt = 4, je = 8): Mess[][] => Array.from({ length: Math.ceil(bahn.length / je) }, (_, i) => bahn.slice(Math.max(0, i * je - alt), (i + 1) * je));
const sammle = (liste: Mess[][]): Mess[] => liste.reduce<Mess[]>((da, p) => [...da, ...p.slice(abWannNeu(da.slice(-40), p))], []);
const flach = (m: Mess[]): number[] => m.flatMap((q) => [Math.round(q.x * 100) / 100, Math.round(q.y * 100) / 100, 0.4]);

describe('Messpunkte des Stifts', () => {
  it('trägt wiederholte Punkte nur einmal ein, an der Uhrzeit erkannt', () => {
    expect(sammle(pakete())).toEqual(bahn);
    expect(sammle(pakete(0))).toEqual(bahn);
    expect(sammle(pakete(12))).toEqual(bahn);
  });
  it('erkennt sie auch am Ort, wenn alle dieselbe Uhrzeit tragen', () => {
    const gleichzeitig = pakete().map((p, i) => p.map((q) => ({ ...q, t: 2000 + i * 16 })));
    expect(sammle(gleichzeitig).map(({ x, y }) => [x, y])).toEqual(bahn.map(({ x, y }) => [x, y]));
  });
  it('behält zwei verschiedene Punkte mit derselben Uhrzeit', () => {
    const [a, b] = [{ x: 1, y: 1, t: 5 }, { x: 4, y: 1, t: 5 }];
    expect(sammle([[a], [b]])).toEqual([a, b]);
    expect(sammle([[a], [a, b]])).toEqual([a, b]);
  });
  it('heilt alte Striche und lässt heile in Ruhe', () => {
    const kaputt = flach(pakete().flat());
    expect(kaputt.length).toBeGreaterThan(flach(bahn).length);
    expect(ohneDoppelte(kaputt)).toEqual(flach(bahn));
    expect(ohneDoppelte(flach(bahn))).toEqual(flach(bahn));
    // Denselben Weg zurück, wie beim Aufstrich im n, ist kein Fehler
    const zurueck = flach([...bahn, ...[...bahn].reverse()]);
    expect(ohneDoppelte(zurueck)).toEqual(zurueck);
  });
  it('heilt eine Seite genau einmal und nur Striche aus der fehlerhaften Fassung', () => {
    const p = flach(pakete().flat());
    const s = { ...neueSeite('Mechanik', 'mitschrift', ''), heil: undefined, dinge: [{ t: 's', mit: 'stift', glatt: true, p }, { t: 's', mit: 'stift', p }] as Strich[] };
    const neu = heile(s);
    expect((neu.dinge[0] as Strich).p).toHaveLength(flach(bahn).length);
    expect((neu.dinge[1] as Strich).p).toBe(p);
    const einmal = neu.dinge;
    expect(heile(neu).dinge).toBe(einmal);
    expect(neueSeite('Mechanik', 'mitschrift', '').heil).toBe(true);
  });
});
