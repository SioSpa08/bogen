import { beforeAll, describe, expect, it, vi } from 'vitest';

// Die Sprache steht fest, sobald die Texte geladen sind. Darum wird sie vorher gewählt
vi.hoisted(() => {
  (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => (k === 'bogen-sprache' ? 'en' : null), setItem: () => undefined, removeItem: () => undefined };
  (globalThis as { Path2D?: unknown }).Path2D ??= class {
    moveTo(): void {}
    lineTo(): void {}
    quadraticCurveTo(): void {}
    closePath(): void {}
  };
});
const { UEBUNG } = await import('../heft/src/blaetter');
const { baue, baueTeil } = await import('../heft/src/blattbau');
const { fehlende, setzeFormel } = await import('../heft/src/formelschrift');
const { TEIL } = await import('../heft/src/lernen');
const { fehlt, sprache, t } = await import('../heft/src/sprache');
const { HOEHE, KARO } = await import('../heft/src/typen');

const lesbar = (s: string): string[] => s.split(/\$([^$]*)\$/).flatMap((q, i) => (i % 2 ? (setzeFormel(q) ? [] : [`Formel ${q}`]) : fehlende(q)));

describe('Auf Englisch', () => {
  beforeAll(() => expect(sprache()).toBe('en'));

  it('lässt sich alles in Handschrift setzen', () => {
    const schlecht = [
      ...[...TEIL.values()].flatMap((q) => [t(q.titel), ...q.schritte.flatMap((s) => [s.frage, ...s.stichworte, ...s.teile.flatMap((x) => [x.bemerkung, x.art === 'formel' ? `$${x.inhalt}$` : x.inhalt])])]),
      ...[...UEBUNG.values()].flatMap((u) => [t(u.titel), u.frage, ...u.zeilen.flatMap((z) => [z.rand, z.bemerkung, u.art === 'erklaeren' ? z.inhalt : `$${z.inhalt}$`])]),
    ].flatMap(lesbar);
    expect(schlecht).toEqual([]);
  });

  it('passt jeder Lernzettel und jedes Arbeitsblatt auf eine Seite, ohne ein deutsches Wort', async () => {
    const zuLang: string[] = [];
    for (const q of TEIL.values()) {
      const ende = (await baueTeil(q)).plan!.ende;
      if (ende > HOEHE - KARO) zuLang.push(`${q.id} ${(ende - HOEHE) / KARO}`);
    }
    for (const u of UEBUNG.values()) {
      const ende = (await baue(u, 3)).plan!.ende;
      if (ende > HOEHE - 3 * KARO) zuLang.push(`${u.id} ${(ende - HOEHE) / KARO}`);
    }
    expect(zuLang).toEqual([]);
    expect([...fehlt]).toEqual([]);
  }, 30_000);
});
