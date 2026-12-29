import { describe, expect, it } from 'vitest';
import { begradige } from '../heft/src/begradigen';
import { beruhige } from '../heft/src/stifte';
import { DUNKEL, type Farben, HELL, LEUCHTER, schneide, TINTEN, tinteVon } from '../heft/src/tinte';
import { papierVon, type Strich } from '../heft/src/typen';

const punkte = (n: number, f: (i: number) => [number, number]): number[] => Array.from({ length: n }, (_, i) => [...f(i), 0.5]).flat();
describe('Schreibhilfe', () => {
  it('nimmt das Zittern aus einer Linie und lässt Anfang und Ende stehen', () => {
    const p = punkte(80, (i) => [i, 10 + Math.sin(i * 2.3) * 0.5]);
    const zittern = (q: number[]): number => Math.max(...q.filter((_, i) => i % 3 === 1 && i > 30 && i < 210).map((y) => Math.abs(y - 10)));
    expect(zittern(beruhige(p, 1))).toBeLessThan(0.6 * zittern(p));
    expect(zittern(beruhige(p, 2))).toBeLessThan(0.35 * zittern(p));
    expect(beruhige(p, 2).slice(0, 3)).toEqual(p.slice(0, 3));
    expect(beruhige(p, 2).slice(-3)).toEqual(p.slice(-3));
    // Auch ohne Hilfe ist das feine Zittern des Sensors weg, sonst bleibt alles, wie es war
    expect(beruhige(p, 0).every((v, i) => Math.abs(v - p[i]) < 0.7)).toBe(true);
  });
  it('rundet Ecken nicht ab und lässt kleine Bögen groß', () => {
    const e = beruhige(punkte(41, (i) => (i <= 20 ? [i, 0] : [20, i - 20])), 2);
    expect(Math.min(...Array.from({ length: 41 }, (_, i) => Math.hypot(e[3 * i] - 20, e[3 * i + 1])))).toBeLessThan(0.3);
    const o = beruhige(punkte(60, (i) => [6 * Math.cos(i / 9.4), 6 * Math.sin(i / 9.4)]), 2);
    expect(Math.min(...Array.from({ length: 60 }, (_, i) => Math.hypot(o[3 * i], o[3 * i + 1])))).toBeGreaterThan(5.3);
  });
});

/** Kontrast nach WCAG, für #rrggbb und hsl(…). */
const kanaele = (f: string): number[] => {
  if (f.startsWith('#')) return [1, 3, 5].map((i) => Number.parseInt(f.slice(i, i + 2), 16) / 255);
  const [h, s, l] = f.match(/[\d.]+/g)!.map(Number);
  const k = (n: number): number => (n + h / 30) % 12;
  return [0, 8, 4].map((n) => l / 100 - ((s / 100) * Math.min(l, 100 - l)) / 100 * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)));
};
const licht = (f: string): number => kanaele(f).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
const kontrast = (a: string, b: string): number => {
  const [x, y] = [licht(a), licht(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
describe('Tinten', () => {
  const beide: Farben[] = [HELL, DUNKEL];
  it('sind auf hellem und dunklem Papier gut zu lesen', () => {
    for (const f of beide) for (const farbe of [undefined, ...Object.keys(TINTEN)]) expect(kontrast(tinteVon({ mit: 'stift', farbe }, f), f.papier), `${farbe}`).toBeGreaterThan(5.5);
    // Eine eigene Farbe wird auf dunklem Papier hell genug, auch Schwarz und tiefes Blau
    for (const farbe of ['#000000', '#0000ff', '#7a0000', '#0e7c86', '#808080', '#ffffff']) expect(kontrast(tinteVon({ mit: 'stift', farbe }, DUNKEL), DUNKEL.papier), farbe).toBeGreaterThan(4.5);
  });
  it('lassen Schrift unter dem Marker lesbar', () => {
    for (const f of beide) for (const farbe of [undefined, ...Object.keys(LEUCHTER), '#000000', '#0000ff', '#ff0000', '#ffff00']) expect(kontrast(tinteVon({ mit: 'marker', farbe }, f), f.text), `${farbe}`).toBeGreaterThan(4.5);
  });
  it('nehmen bei einer unbekannten Farbe die normale', () => {
    for (const farbe of ['neon', '#12', 'url(x)', '?']) expect(tinteVon({ mit: 'stift', farbe }, HELL)).toBe(HELL.stift);
  });
  it('bleiben beim Verfeinern erhalten', () => {
    const s: Strich[] = [0, 1, 2, 3].map((k) => ({ t: 's', mit: 'stift', farbe: 'rot', linie: 'punkt', p: punkte(20, (i) => [k * 30 + i, 100 + i]) }));
    for (const q of begradige(s)) expect(q).toMatchObject({ farbe: 'rot', linie: 'punkt' });
  });
});
it('Papier: Mathe auf Punkten, alles andere auf Karo, die eigene Wahl geht vor', () => {
  expect([papierVon({ fach: 'Mathe' }), papierVon({ fach: 'Mechanik' }), papierVon({ fach: '' }), papierVon({ fach: 'Mathe', papier: 'blanko' }), papierVon({ fach: 'Mathe', papier: 'x' as never })]).toEqual(['punkte', 'karo', 'karo', 'blanko', 'punkte']);
});
describe('Radieren nur an der Stelle', () => {
  const s: Strich = { t: 's', mit: 'stift', farbe: 'rot', p: punkte(41, (i) => [10 * i, 50]) };
  const enden = (q: Strich): number[] => [q.p[0], q.p.at(-3)!];
  it('lässt links und rechts genau den Rest stehen', () => {
    const zwei = schneide(s, 203, 50, 10)!;
    expect(zwei.flatMap(enden).map(Math.round)).toEqual([0, 192, 214, 400]);
    expect(zwei.every((q) => q.farbe === 'rot' && q.p.length % 3 === 0)).toBe(true);
    // Auch wenn der Radierer kleiner ist als der Abstand der Messpunkte
    expect(schneide(s, 205, 50, 2)!.length).toBe(2);
  });
  it('kürzt am Ende, lässt Unberührtes in Ruhe und nimmt Krümel mit', () => {
    expect(schneide(s, 0, 50, 10)!.flatMap(enden).map(Math.round)).toEqual([11, 400]);
    expect(schneide(s, 200, 90, 10)).toBeNull();
    expect(schneide({ ...s, p: punkte(3, (i) => [i, 0]) }, 0, 0, 10)).toEqual([]);
    expect(schneide({ ...s, p: [5, 5, 0.5] }, 5, 5, 4)).toEqual([]);
  });
});
