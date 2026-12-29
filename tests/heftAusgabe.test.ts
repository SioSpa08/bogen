import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.stubGlobal('document', { getElementById: () => null, addEventListener: () => undefined });
vi.stubGlobal('matchMedia', () => ({ matches: false }));
const { fehlerText, gelernt, seitenText, wissenText } = await import('../heft/src/ausgabe');
const { lage } = await import('../heft/src/lage');
const { fehlerId, KAPITEL, kernfragen, TEIL } = await import('../heft/src/lernen');
const { neueSeite } = await import('../heft/src/speicher');

beforeEach(() => {
  lage.staende = new Map();
});

describe('Ausgabe als Text', () => {
  it('enthält jedes Kapitel vollständig und in lesbarem Markdown', () => {
    for (const k of KAPITEL) {
      const t = wissenText(k);
      expect(t.startsWith(`# ${k.name}\n`)).toBe(true);
      expect(t.match(/^### /gm)).toHaveLength(k.teile.flatMap((q) => q.schritte).length);
      expect(t.match(/^\$\$.+\$\$$/gm)?.length ?? 0).toBe(k.teile.flatMap((q) => q.schritte.flatMap((s) => s.teile.filter((z) => z.art === 'formel'))).length);
      // Jedes Dollarzeichen hat ein Gegenstück, geschützte Leerzeichen sind weg
      for (const zeile of t.split('\n')) expect((zeile.match(/\$/g) ?? []).length % 2, zeile).toBe(0);
      expect(t).not.toMatch(/undefined|[\u00a0\u202f]/);
    }
  });
  it('gibt nur angefangene Kapitel aus', () => {
    expect(gelernt()).toEqual([]);
    lage.staende.set('bewegung.l.wurf', { id: 'bewegung.l.wurf', stufe: 1, faellig: '2027-01-01' });
    expect(gelernt().map((k) => k.id)).toEqual(['bewegung']);
  });
  it('macht aus Fehlern einen Auftrag zum Abfragen, mit Lösung', () => {
    expect(fehlerText()).toBeNull();
    const t = TEIL.get('bewegung.l.gleichformig')!;
    const [a, b] = kernfragen(t);
    lage.staende.set(fehlerId(t), { id: fehlerId(t), stufe: 0, faellig: '2027-01-01', fehler: [{ frage: a.frage, art: 'falsch', gut: 0 }, { frage: b.frage, art: 'fehlt', gut: 1 }] });
    const text = fehlerText()!;
    expect(text).toContain('## Bewegung: Gleichförmig');
    expect(text.match(/^### /gm)).toHaveLength(2);
    expect(text).toContain('war das falsch');
    expect(text).toContain(b.teile.find((q) => q.art === 'formel')?.inhalt ?? b.teile[0].inhalt);
  });
  it('nimmt von einer eigenen Seite Titel, Aufgabe und Formeln von oben nach unten', async () => {
    const s = neueSeite('Mechanik', 'mitschrift', 'Feder');
    expect(await seitenText(s)).toBe('');
    s.dinge = [{ t: 'f', x: 0, y: 500, w: 1, h: 1, tex: 'F = D \\cdot s' }, { t: 'f', x: 0, y: 200, w: 1, h: 1, tex: 'F_G = m \\cdot g' }];
    expect(await seitenText(s)).toBe('# Feder\n\n$$F_G = m \\cdot g$$\n\n$$F = D \\cdot s$$\n');
  });
});
