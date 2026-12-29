import { beforeEach, describe, expect, it, vi } from 'vitest';

// Der Plan braucht nur den gemerkten Stand, keine Anzeige
vi.stubGlobal('document', { getElementById: () => null, addEventListener: () => undefined });
vi.stubGlobal('matchMedia', () => ({ matches: false }));
const { lage } = await import('../heft/src/lage');
const { KAPITEL, KAPITEL_NACH, wegDurch } = await import('../heft/src/lernen');
const { klausurKapitel, klausurWort, naechstes, naechstesIn, plane, tageBis } = await import('../heft/src/planen');
const { genannt } = await import('../heft/src/erkennen');
const { tagIn } = await import('../heft/src/wiederholen');

const stand = (id: string, faellig = tagIn(5), stufe = 1): void => void lage.staende.set(id, { id, stufe, faellig, geuebt: lage.staende.size + 1 });
const id = (ohne?: string): string | undefined => {
  const n = naechstes([], ohne);
  return n && 'id' in n ? n.id : undefined;
};

beforeEach(() => {
  lage.staende = new Map();
  lage.halbe = new Map();
  lage.klausur = undefined;
});

describe('Was als Nächstes kommt', () => {
  it('geht den ganzen Lernweg genau einmal durch, ohne Sprung', () => {
    // Physik und Mathe sind zwei getrennte Wege
    for (const teil of ['Physik', 'Mathe'] as const) {
      const hier = (): string | undefined => (naechstes([], undefined, teil) as { id: string } | null)?.id;
      for (const s of KAPITEL.filter((k) => (k.fach === 'Mathe') === (teil === 'Mathe')).flatMap(wegDurch)) {
        expect(hier()).toBe(s);
        stand(s);
      }
      expect(naechstes([], undefined, teil)).toBeNull();
    }
  });
  it('nimmt erst Angefangenes, dann Fälliges, dann Neues im selben Kapitel', () => {
    const [a, b, c] = wegDurch(KAPITEL_NACH.get('quanten')!);
    stand(a);
    expect(id()).toBe(b);
    stand('bewegung.l.wurf', tagIn(-1));
    expect(id()).toBe('bewegung.l.wurf');
    lage.halbe.set(c, { id: c, nr: 1, gewusst: 0, jeFrage: [[], []], zeit: 1 });
    expect(id()).toBe(c);
    expect(id(c)).toBe('bewegung.l.wurf');
    expect(naechstesIn(KAPITEL_NACH.get('quanten')!)).toBe(c);
  });
  it('mischt vor einer Klausur ihre Kapitel und wiederholt alles rechtzeitig', () => {
    lage.klausur = { id: 'klausur', tag: tagIn(6), kapitel: ['efeld', 'induktion'] };
    const reihe: string[] = [];
    for (let i = 0; i < 8; i++) {
      const n = id()!;
      reihe.push(n);
      stand(n);
    }
    const kapitel = reihe.map((r) => (wegDurch(KAPITEL_NACH.get('efeld')!).includes(r) ? 'e' : 'i')).join('');
    expect(kapitel).toMatch(/^ei/);
    expect(kapitel).not.toMatch(/eeee|iiii/);
    // Nach Stufe 3 wären es 21 Tage, spätestens am Tag vor der Klausur kommt es aber noch einmal
    expect(plane({ id: reihe[0], stufe: 2, faellig: '' }, 4, 4).faellig).toBe(tagIn(5));
    expect(plane({ id: 'quanten.l.photoeffekt', stufe: 2, faellig: '' }, 4, 4).faellig).toBe(tagIn(21));
    expect(plane({ id: reihe[0], stufe: 2, faellig: '' }, 3, 4)).toMatchObject({ stufe: 0, faellig: tagIn(1) });
  });
  it('vergisst eine Klausur, wenn sie vorbei ist', () => {
    lage.klausur = { id: 'klausur', tag: tagIn(-1), kapitel: ['efeld'] };
    expect(klausurKapitel()).toEqual([]);
    expect(id()).toBe(wegDurch(KAPITEL[0])[0]);
    expect([0, 1, 9].map(klausurWort)).toEqual(['Klausur heute', 'Klausur morgen', 'Klausur in 9 Tagen']);
    expect(tageBis('2027-03-30', new Date(2027, 2, 27))).toBe(3);
  });
});

describe('Stichworte in erkannter Handschrift', () => {
  it('erkennt Endungen und kleine Lesefehler, aber nichts Falsches', () => {
    const text = 'Der Kreis wird kleiner, denn die Lorentzkratt ist größer\nweil sie quadratisch wächst';
    expect(genannt(text, ['kleiner', 'Lorentzkraft', 'Quadrat', 'größere', 'schneller', 'g'])).toEqual([true, true, true, true, false, false]);
    expect(genannt('', ['kleiner'])).toEqual([false]);
  });
});
