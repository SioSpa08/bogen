import { describe, expect, it, vi } from 'vitest';

vi.stubGlobal('window', globalThis);
vi.stubGlobal('document', { getElementById: () => null, addEventListener: () => undefined });
vi.stubGlobal('Path2D', class { moveTo() {} lineTo() {} addPath() {} quadraticCurveTo() {} closePath() {} });
vi.stubGlobal('matchMedia', () => ({ matches: false }));
const { fassungen, frageInDenRand, gefunden } = await import('../heft/src/kopf');
const { KAPITEL, kopfId, kopfTeil, nameZu, adresse, TEIL, wegDurch } = await import('../heft/src/lernen');
const { setzeFormel } = await import('../heft/src/formelschrift');
import type { Ding, Seite } from '../heft/src/typen';

const seite = (dinge: Ding[]): Seite => ({ id: 'x', fach: 'Mechanik', art: 'mitschrift', titel: 'Gleichförmig', erstellt: 0, geaendert: 0, dinge, kopf: 104, stufe: 0, faellig: '' });
const schreib = (tex: string, x: number, y: number): Ding[] => setzeFormel(tex, 3)!.zuege.map((z) => ({ t: 's', mit: 'stift', p: Array.from({ length: z.length / 2 }, (_, i) => [x + z[2 * i] * 34, y + z[2 * i + 1] * 34, 0.5]).flat() }));

describe('Aus dem Kopf', () => {
  it('gibt es zu jedem Lernzettel, und immer erst mit Abstand', () => {
    for (const k of KAPITEL) {
      const weg = wegDurch(k);
      for (const [i, t] of k.teile.entries()) {
        const id = kopfId(t);
        expect(kopfTeil(id)).toBe(t);
        expect(nameZu(id)).toBe(t.titel);
        expect(adresse(id)).toBe(`#/kopf/${t.id}`);
        // Dazwischen liegt mindestens der nächste Lernzettel
        if (k.teile[i + 1]) expect(weg.indexOf(id)).toBeGreaterThan(weg.indexOf(k.teile[i + 1].id));
      }
    }
  });
  it('lässt auch ein Stück einer Gleichungskette gelten', () => {
    expect(fassungen('a = \\frac{\\Delta v}{\\Delta t}, \\quad v(t) = a \\cdot t')).toHaveLength(2);
    expect(fassungen('s = b = c')).toEqual(['s = b', 's = c', 's = b = c']);
  });
  it('merkt, welche Formel schon dasteht', async () => {
    const t = TEIL.get('bewegung.l.gleichformig')!;
    expect(await gefunden(t, seite([]))).toEqual([{ da: false }, { da: false }, { da: false }, { da: false }]);
    const da = await gefunden(t, seite(schreib('v = \\frac{\\Delta s}{\\Delta t}', 300, 300)));
    expect(da.map((q) => q.da)).toEqual([true, false, false, false]);
    // Eine falsche Formel gilt nicht als Antwort, steht aber zum Vergleich daneben
    const falsch = await gefunden(t, seite([{ t: 'f', x: 300, y: 300, w: 1, h: 1, tex: 'v = \\Delta s \\cdot \\Delta t' }]));
    expect(falsch[0]).toEqual({ da: false, anders: 'v = \\Delta s \\cdot \\Delta t' });
    expect((await gefunden(t, seite([{ t: 'f', x: 300, y: 300, w: 1, h: 1, tex: 's(t) = s_0 + v \\cdot t' }])))[1].da).toBe(true);
  });
  it('schreibt Fragen untereinander in den Rand und hört auf, wenn das Blatt voll ist', () => {
    const s = seite([]);
    let n = 0;
    while (frageInDenRand(s, `Frage Nummer ${n}?`)) n++;
    expect(n).toBeGreaterThan(8);
    expect(s.rand!.every((q, i) => !i || q.y > s.rand![i - 1].y)).toBe(true);
    expect(frageInDenRand(s, 'Frage Nummer 0?')).toBe(true);
    expect(s.rand).toHaveLength(n);
  });
});
