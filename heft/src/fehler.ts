import { lage } from './lage';
import { fehlerId, kernfragen, type Schritt, type Teil } from './lernen';
import { vorKlausur } from './planen';
import { entferneStand, sichereStand } from './speicher';
import type { Fehler, Stand, Urteil } from './typen';
import { tagIn } from './wiederholen';

/** So oft muss etwas an verschiedenen Tagen sitzen, dann ist es kein Fehler mehr. */
const SITZT = 2;

/** Was beim Prüfen falsch war oder fehlte. Fragen, die es im Lernzettel nicht mehr gibt, zählen nicht. */
export const fehlerVon = (t: Teil): Fehler[] => (lage.staende.get(fehlerId(t))?.fehler ?? []).filter((f) => t.schritte.some((s) => s.frage === f.frage));
/** Der Fehlerzettel: derselbe Lernzettel, aber nur mit den Fragen, die noch nicht sitzen. */
export function fehlerzettel(t: Teil): Teil | undefined {
  const f = new Set(fehlerVon(t).map((q) => q.frage));
  const schritte: Schritt[] = t.schritte.filter((s) => f.has(s.frage));
  return schritte.length ? { ...t, id: fehlerId(t), schritte } : undefined;
}

async function lege(t: Teil, fehler: Fehler[], tage: number, heute: Date): Promise<Stand | null> {
  const id = fehlerId(t);
  if (!fehler.length) {
    lage.staende.delete(id);
    await entferneStand(id);
    return null;
  }
  const stand: Stand = { id, stufe: Math.min(...fehler.map((f) => f.gut)), faellig: vorKlausur(t.kapitel, tagIn(tage, heute), heute), geuebt: heute.getTime(), fehler };
  lage.staende.set(id, stand);
  await sichereStand(stand);
  return stand;
}

/** Nach dem Prüfen: Was stimmt, ist erledigt. Alles andere kommt morgen wieder. */
export function merkeFehler(t: Teil, urteile: readonly Urteil[], heute = new Date()): Promise<Stand | null> {
  const neu = kernfragen(t).flatMap((q, i): Fehler[] => (urteile[i] === 'stimmt' ? [] : [{ frage: q.frage, art: urteile[i], gut: 0 }]));
  return lege(t, neu, 1, heute);
}

/** Nach dem Üben: Was an zwei verschiedenen Tagen saß, verschwindet vom Zettel. Ein Patzer fängt wieder vorn an. */
export function uebeFehler(t: Teil, gewusst: readonly boolean[], heute = new Date()): Promise<Stand | null> {
  const tag = tagIn(0, heute);
  const reihe = fehlerzettel(t)?.schritte.map((s) => s.frage) ?? [];
  const neu = fehlerVon(t)
    .map((f): Fehler => {
      if (!gewusst[reihe.indexOf(f.frage)]) return { frage: f.frage, art: f.art, gut: 0 };
      return f.tag === tag ? f : { ...f, gut: f.gut + 1, tag };
    })
    .filter((f) => f.gut < SITZT);
  return lege(t, neu, neu.every((f) => f.gut) ? 3 : 1, heute);
}
