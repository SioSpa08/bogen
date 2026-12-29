import type { Seite } from './typen';

/** Seiten, die zusammengehören, in der Reihenfolge, in der sie entstanden sind. */
export const geordnet = (s: Seite, alle: Seite[]): Seite[] =>
  s.stapel && !s.geloescht ? alle.filter((q) => q.stapel === s.stapel && !q.geloescht).sort((a, b) => a.erstellt - b.erstellt || a.titel.localeCompare(b.titel, 'de', { numeric: true })) : [s];

/** In der Übersicht steht eine Mitschrift nur einmal. Vorn liegt die Seite, die in `seiten` zuerst kommt, also die zuletzt beschriebene. */
export function buendle(seiten: Seite[]): Seite[] {
  const da = new Set<string>();
  return seiten.filter((s) => !s.stapel || (!da.has(s.stapel) && Boolean(da.add(s.stapel))));
}

/** „Feder (3)“ heißt als Ganzes „Feder“. */
export const ohneNummer = (titel: string): string => titel.replace(/ \(\d+\)$/, '');
