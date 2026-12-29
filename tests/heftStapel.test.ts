import { describe, expect, it } from 'vitest';
import { neueSeite } from '../heft/src/speicher';
import { buendle, geordnet, ohneNummer } from '../heft/src/stapel';
import type { Seite } from '../heft/src/typen';

const seite = (id: string, mehr: Partial<Seite> = {}): Seite => ({ ...neueSeite('Mechanik', 'mitschrift', id), id, erstellt: 1, ...mehr });

describe('Zusammengehörige Seiten', () => {
  it('stehen in der Reihenfolge, in der sie entstanden sind', () => {
    const alle = [seite('c', { stapel: 'x', erstellt: 9 }), seite('fremd'), seite('a', { stapel: 'x', erstellt: 2 }), seite('b', { stapel: 'x', erstellt: 5 }), seite('weg', { stapel: 'x', erstellt: 3, geloescht: 1 })];
    expect(geordnet(alle[0], alle).map((s) => s.id)).toEqual(['a', 'b', 'c']);
    expect(geordnet(alle[1], alle)).toEqual([alle[1]]);
    expect(geordnet(alle[4], alle)).toEqual([alle[4]]);
  });
  it('sortiert zugleich importierte Seiten nach ihrer Nummer', () => {
    const alle = [10, 2, 1].map((n) => seite(`Skript (${n})`, { stapel: 'x' }));
    expect(geordnet(alle[0], alle).map((s) => s.titel)).toEqual(['Skript (1)', 'Skript (2)', 'Skript (10)']);
  });
  it('sind in der Übersicht nur eine Karte', () => {
    const alle = [seite('b', { stapel: 'x' }), seite('allein'), seite('a', { stapel: 'x' }), seite('auch')];
    expect(buendle(alle).map((s) => s.id)).toEqual(['b', 'allein', 'auch']);
    expect(ohneNummer('Feder (3)')).toBe('Feder');
    expect(ohneNummer('v (t)')).toBe('v (t)');
  });
  it('hält in einem Heft zum Blättern alle Seiten zusammen', () => {
    const alle = [seite('c', { heft: 'h', erstellt: 9 }), seite('fremd', { heft: 'x' }), seite('a', { heft: 'h', erstellt: 2, stapel: 'y' }), seite('weg', { heft: 'h', erstellt: 3, geloescht: 1 })];
    expect(geordnet(alle[0], alle, true).map((s) => s.id)).toEqual(['a', 'c']);
    expect(geordnet(alle[0], alle).map((s) => s.id)).toEqual(['c']);
    expect(buendle(alle, (s) => s.heft === 'h').map((s) => s.id)).toEqual(['c', 'fremd']);
  });
});
