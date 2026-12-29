import type { Seite } from './typen';

/** Seiten, die zusammengehören, in der Reihenfolge, in der sie entstanden sind. In einem Heft zum Blättern (`durch`) sind das alle. */
export const geordnet = (s: Seite, alle: Seite[], durch = false): Seite[] =>
  (durch || s.stapel) && !s.geloescht ? alle.filter((q) => (durch ? q.heft === s.heft : q.stapel === s.stapel) && !q.geloescht).sort((a, b) => a.erstellt - b.erstellt || a.titel.localeCompare(b.titel, 'de', { numeric: true })) : [s];

/** In der Übersicht steht eine Mitschrift nur einmal. Vorn liegt die Seite, die in `seiten` zuerst kommt, also die zuletzt beschriebene. */
export function buendle(seiten: Seite[], durch: (s: Seite) => boolean = () => false): Seite[] {
  const da = new Set<string>();
  return seiten.filter((s) => {
    const k = durch(s) ? s.heft : s.stapel;
    return !k || (!da.has(k) && Boolean(da.add(k)));
  });
}

/** „Feder (3)“ heißt als Ganzes „Feder“. */
export const ohneNummer = (titel: string): string => titel.replace(/ \(\d+\)$/, '');
