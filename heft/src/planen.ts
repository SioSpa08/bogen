import { bereich, bereichVon, lage, stufe } from './lage';
import { fehlerTeil, gibtEs, KAPITEL, KAPITEL_NACH, type Kapitel, kapitelVon, wegDurch } from './lernen';
import type { Seite, Stand } from './typen';
import { dran, dranVon, istBeschrieben, nachUeben, tagIn } from './wiederholen';

/** Läuft gerade die Vorbereitung auf eine Klausur? */
export const klausurKapitel = (heute = tagIn(0)): Kapitel[] => (lage.klausur && lage.klausur.tag >= heute ? lage.klausur.kapitel.flatMap((id) => KAPITEL_NACH.get(id) ?? []) : []);

const anteil = (k: Kapitel): number => {
  const weg = wegDurch(k);
  return weg.filter((id) => lage.staende.has(id)).length / weg.length;
};

/** Das nächste Blatt in einem Kapitel, das noch nicht angefangen ist. */
const neuIn = (k: Kapitel, ohne?: string): string | undefined => wegDurch(k).find((id) => id !== ohne && !lage.staende.has(id));

/** Was in einem Kapitel jetzt dran ist: Angefangenes, Fälliges, dann das nächste neue Blatt. */
export function naechstesIn(k: Kapitel): string | undefined {
  const weg = wegDurch(k);
  const fehler = dranVon(lage.staende.values()).find((s) => fehlerTeil(s.id)?.kapitel === k.id);
  if (fehler) return fehler.id;
  return weg.find((id) => lage.halbe.has(id)) ?? dranVon(lage.staende.values()).find((s) => weg.includes(s.id))?.id ?? neuIn(k);
}

/** Zuletzt bearbeitetes Kapitel. */
export function zuletzt(): Kapitel | undefined {
  const s = [...lage.staende.values()].filter((q) => gibtEs(q.id)).sort((a, b) => (b.geuebt ?? 0) - (a.geuebt ?? 0))[0];
  return s && kapitelVon(s.id);
}

/**
 * Was als Nächstes kommt: erst Angefangenes, dann ein eigener Lernzettel zum Prüfen und die eigenen Fehler, dann, was heute wiederholt
 * werden soll, dann etwas Neues. Vor einer Klausur wechseln sich ihre
 * Kapitel ab, denn gemischt behält man mehr. Sonst geht es im angefangenen Kapitel weiter, danach im nächsten.
 */
export function naechstes(seiten: Seite[] = [], ohne?: string, teil = bereich()): { seite: Seite } | { id: string } | null {
  const hier = (id: string): boolean => gibtEs(id) && bereichVon(kapitelVon(id)?.fach ?? '') === teil;
  const wege = KAPITEL.filter((q) => bereichVon(q.fach) === teil);
  const halb = [...lage.halbe.values()].filter((h) => hier(h.id) && h.id !== ohne).sort((a, b) => b.zeit - a.zeit)[0];
  if (halb) return { id: halb.id };
  const pruefen = seiten.find((s) => s.pruefen && !s.geloescht && istBeschrieben(s) && s.id !== ohne && bereichVon(s.fach) === teil);
  if (pruefen) return { seite: pruefen };
  const k = klausurKapitel().filter((q) => wege.includes(q));
  const faellig = dranVon(lage.staende.values()).filter((s) => hier(s.id) && s.id !== ohne);
  const zuerst = faellig.find((s) => fehlerTeil(s.id)) ?? faellig.find((s) => k.includes(kapitelVon(s.id)!));
  if (zuerst) return { id: zuerst.id };
  const seite = dran(seiten).find((s) => s.id !== ohne && bereichVon(s.fach) === teil);
  if (seite) return { seite };
  if (faellig.length) return { id: faellig[0].id };
  for (const q of [...k].sort((a, b) => anteil(a) - anteil(b))) {
    const id = neuIn(q, ohne);
    if (id) return { id };
  }
  // Wer noch nichts gelernt hat, fängt in der eigenen Stufe an
  const hierher = (ohne && kapitelVon(ohne)) || zuletzt();
  const start = Math.max(0, hierher && wege.includes(hierher) ? wege.indexOf(hierher) : wege.findIndex((q) => q.stufe === stufe()));
  for (let i = 0; i < wege.length; i++) {
    const id = neuIn(wege[(start + i) % wege.length], ohne);
    if (id) return { id };
  }
  return null;
}

/** Nächster Termin. Vor einer Klausur kommt alles spätestens am Tag davor noch einmal dran. */
export function plane(alt: Stand, gewusst: number, von: number, heute = new Date()): Stand {
  const neu: Stand = { id: alt.id, ...nachUeben(alt, gewusst, von, heute) };
  const k = kapitelVon(alt.id);
  return k ? { ...neu, faellig: vorKlausur(k.id, neu.faellig, heute) } : neu;
}
export function vorKlausur(kapitel: string, faellig: string, heute = new Date()): string {
  const k = lage.klausur;
  if (!k?.kapitel.includes(kapitel)) return faellig;
  const [j, m, t] = k.tag.split('-').map(Number);
  const davor = tagIn(-1, new Date(j, m - 1, t));
  return davor > tagIn(0, heute) && faellig > davor ? davor : faellig;
}

/** Tage bis zur Klausur. */
export function tageBis(tag: string, heute = new Date()): number {
  const [j, m, t] = tag.split('-').map(Number);
  return Math.round((new Date(j, m - 1, t).getTime() - new Date(heute.getFullYear(), heute.getMonth(), heute.getDate()).getTime()) / 864e5);
}
export const klausurWort = (n: number): string => (n <= 0 ? 'Klausur heute' : n === 1 ? 'Klausur morgen' : `Klausur in ${n} Tagen`);
