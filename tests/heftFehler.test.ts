import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.stubGlobal('document', { getElementById: () => null, addEventListener: () => undefined });
vi.stubGlobal('matchMedia', () => ({ matches: false }));
vi.mock('../heft/src/speicher', async (echt) => ({ ...(await echt<object>()), sichereStand: async () => undefined, entferneStand: async () => undefined }));
const { fehlerVon, fehlerzettel, merkeFehler, uebeFehler } = await import('../heft/src/fehler');
const { nameAus } = await import('../heft/src/foto');
const { lage } = await import('../heft/src/lage');
const { adresse, fehlerId, gibtEs, kapitelVon, kernfragen, TEIL } = await import('../heft/src/lernen');
const { naechstes } = await import('../heft/src/planen');
const { eindeutig, punkteFuer } = await import('../heft/src/pruefen');
const { neueSeite } = await import('../heft/src/speicher');
const { dran, tagIn } = await import('../heft/src/wiederholen');

const t = TEIL.get('bewegung.l.gleichformig')!;
const am = (n: number): Date => new Date(2027, 0, 10 + n, 12);

beforeEach(() => {
  lage.staende = new Map();
  lage.halbe = new Map();
  lage.klausur = undefined;
});

describe('Fehler', () => {
  it('kommen auf einen eigenen Zettel und verschwinden erst, wenn sie an zwei Tagen saßen', async () => {
    await merkeFehler(t, ['stimmt', 'falsch', 'stimmt', 'fehlt'], am(0));
    const fragen = kernfragen(t).map((q) => q.frage);
    expect(fehlerzettel(t)!.schritte.map((s) => s.frage)).toEqual([fragen[1], fragen[3]]);
    expect(lage.staende.get(fehlerId(t))!.faellig).toBe(tagIn(1, am(0)));
    // Zweimal am selben Tag zählt nur einmal
    await uebeFehler(t, [true, false], am(1));
    await uebeFehler(t, [true, false], am(1));
    expect(fehlerVon(t).map((f) => f.gut)).toEqual([1, 0]);
    await uebeFehler(t, [true, true], am(2));
    expect(fehlerVon(t).map((f) => [f.frage, f.gut])).toEqual([[fragen[3], 1]]);
    expect(lage.staende.get(fehlerId(t))!.faellig).toBe(tagIn(3, am(2)));
    await uebeFehler(t, [true], am(5));
    expect(fehlerzettel(t)).toBeUndefined();
    expect(lage.staende.has(fehlerId(t))).toBe(false);
  });
  it('ein Patzer fängt wieder vorn an, und vor der Klausur kommt alles noch einmal', async () => {
    lage.klausur = { id: 'klausur', tag: tagIn(3, am(1)), kapitel: [t.kapitel] };
    await merkeFehler(t, ['falsch', 'stimmt', 'stimmt', 'stimmt'], am(0));
    await uebeFehler(t, [true], am(1));
    expect(lage.staende.get(fehlerId(t))!.faellig).toBe(tagIn(2, am(1)));
    await uebeFehler(t, [false], am(2));
    expect(fehlerVon(t)[0].gut).toBe(0);
  });
  it('gehören zum Kapitel und sind als Erstes dran', async () => {
    expect([gibtEs(fehlerId(t)), kapitelVon(fehlerId(t))?.id, adresse(fehlerId(t))]).toEqual([true, 'bewegung', '#/fehler/bewegung.l.gleichformig']);
    lage.staende.set('bewegung.l.wurf', { id: 'bewegung.l.wurf', stufe: 1, faellig: tagIn(-5) });
    lage.staende.set(fehlerId(t), { id: fehlerId(t), stufe: 0, faellig: tagIn(0), fehler: [{ frage: t.schritte[0].frage, art: 'falsch', gut: 0 }] });
    expect(naechstes()).toEqual({ id: fehlerId(t) });
  });
});

describe('Eigener Lernzettel', () => {
  it('wartet zuerst auf das Prüfen und wird vorher nicht abgefragt', () => {
    const s = { ...neueSeite('Mechanik', 'mitschrift', 'Wurf'), eigen: true, pruefen: true, faellig: tagIn(-1), dinge: [{ t: 's' as const, mit: 'stift' as const, p: [0, 0, 0.5] }] };
    expect(dran([s])).toEqual([]);
    expect(naechstes([s])).toEqual({ seite: s });
  });
  it.each([
    ['Freier Fall', 'bewegung.l.gleichmassig-beschleunigt'],
    ['Lernzettel Wurf', 'bewegung.l.wurf'],
    ['Hall-Effekt', 'hall'],
    ['photoeffekt', 'photo'],
    ['Binomialverteilung', 'binomial'],
    ['Zusammenfassung Induktion', 'indu'],
  ])('„%s“ findet den passenden Zettel', (titel, id) => {
    const alle = [...TEIL.values()].map((q) => ({ t: q, p: punkteFuer(q, titel) })).sort((a, b) => b.p - a.p);
    expect(alle[0].t.id).toContain(id);
    expect(alle[0].p).toBeGreaterThan(alle[20].p);
  });
  it('fragt lieber nach, wenn nichts passt', () => {
    const alle = [...TEIL.values()].map((q) => ({ t: q, p: punkteFuer(q, 'Kreiselpräzession') })).sort((a, b) => b.p - a.p);
    expect(eindeutig(alle)).toBeNull();
    expect(eindeutig([])).toBeNull();
  });
  it('nimmt nur sprechende Dateinamen als Titel', () => {
    expect(['stehende_wellen.pdf', 'IMG_2041.HEIC', 'Scan 12.01.2027.pdf', 'image.jpg', 'Bildschirmfoto 2027-01-10 um 12.03.11.png', 'Hall-Effekt.pdf'].map(nameAus)).toEqual(['stehende wellen', '', '', '', '', 'Hall Effekt']);
  });
});
