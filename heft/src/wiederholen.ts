import { sprache } from './sprache';
import { KARO, RAND, type Seite, type Stand, type Strich } from './typen';

export const ABSTAENDE = [1, 3, 7, 21] as const;

const alsTag = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Kalendertag in n Tagen, unabhängig von Uhrzeit und Sommerzeit. */
export function tagIn(n: number, von = new Date()): string {
  return alsTag(new Date(von.getFullYear(), von.getMonth(), von.getDate() + n));
}

export function tagWort(tag: string, heute = new Date()): string {
  if (tag <= tagIn(0, heute)) return 'heute';
  if (tag === tagIn(1, heute)) return 'morgen';
  const [j, m, t] = tag.split('-').map(Number);
  return `am ${new Date(j, m - 1, t).toLocaleDateString(sprache() === 'de' ? 'de-DE' : 'en-GB', { day: 'numeric', month: 'long' })}`;
}

/** Alles gewusst: eine Stufe weiter. Irgendwo gehakt: morgen nochmal. */
export function nachUeben(s: Pick<Seite, 'stufe'>, gewusst: number, von: number, heute = new Date()): Pick<Seite, 'stufe' | 'faellig' | 'gewusst' | 'geuebt'> {
  const stufe = gewusst === von ? Math.min(s.stufe + 1, ABSTAENDE.length - 1) : 0;
  return { stufe, faellig: tagIn(ABSTAENDE[stufe], heute), gewusst: [gewusst, von], geuebt: heute.getTime() };
}

/** Der Titel. Ohne einen zählt die erste erkannte Zeile, sonst der Tag. */
/** Alles Getippte auf der Seite, von oben nach unten. */
export const getippt = (s: Seite): string => s.dinge.flatMap((d) => (d.t === 'f' && d.text ? [d] : [])).sort((a, b) => a.y - b.y).map((d) => d.text!.inhalt).join('\n');
export const titelVon = (s: Seite): string => s.titel || (s.text || getippt(s)).split('\n')[0].replace(/^[-*] |\$/g, '').slice(0, 40) || tagName(s.erstellt);
export const tagName = (ms: number): string => new Date(ms).toLocaleDateString(sprache() === 'de' ? 'de-DE' : 'en-GB', { day: 'numeric', month: 'long' });

/** Steht etwas Eigenes darauf? Die stumme Zeichnung auf einem Blatt aus dem Kopf zählt nicht. */
export const istBeschrieben = (s: Seite): boolean => s.dinge.some((d) => d.t !== 'v' || !d.stumm);

/** Seiten, die dran sind; die am längsten wartende zuerst. */
export function dran(seiten: Seite[], heute = new Date()): Seite[] {
  const tag = tagIn(0, heute);
  return seiten.filter((s) => !s.geloescht && !s.zu && !s.klausur && !s.pruefen && istBeschrieben(s) && s.faellig <= tag).sort((a, b) => a.faellig.localeCompare(b.faellig) || a.geaendert - b.geaendert);
}

/** Übungsblätter, die dran sind, das älteste zuerst. */
export const dranVon = (staende: Iterable<Stand>, heute = new Date()): Stand[] => [...staende].filter((s) => s.faellig <= tagIn(0, heute)).sort((a, b) => a.faellig.localeCompare(b.faellig));

export function spanne(s: Strich): [number, number, number, number] {
  let [x1, y1, x2, y2] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < s.p.length; i += 3) {
    x1 = Math.min(x1, s.p[i]);
    x2 = Math.max(x2, s.p[i]);
    y1 = Math.min(y1, s.p[i + 1]);
    y2 = Math.max(y2, s.p[i + 1]);
  }
  return [x1, y1, x2, y2];
}

/**
 * Findet die Fragen im Rand: Handschrift, zwischen der mindestens eine Zeile frei ist.
 * Zurück kommt die Oberkante jeder Frage, auf ganze Kästchen gerundet.
 */
export const hatFragen = (s: Seite): boolean => Boolean(s.plan) || s.art === 'aufgabe' || randFragen(s).length > 0;
export function fragen(s: Seite): number[] {
  if (s.plan) return s.plan.stops;
  if (s.art === 'aufgabe') return [s.kopf];
  const oben = randFragen(s);
  return oben.length ? oben : [s.kopf];
}
function randFragen(s: Seite): number[] {
  const zeilen = s.dinge
    .flatMap((d) => (d.t === 's' && d.mit !== 'marker' && !d.frage ? [spanne(d)] : d.t === 'f' && d.text ? [[d.x, d.y, d.x + d.w, d.y + d.h]] : []))
    .filter(([x1, y1, x2, y2]) => (x1 + x2) / 2 < RAND && (y1 + y2) / 2 > s.kopf)
    .map(([, y1, , y2]) => [y1, y2] as const)
    .sort((a, b) => a[0] - b[0]);
  const oben: number[] = (s.rand ?? []).map((q) => q.y);
  let ende = -Infinity;
  for (const [y1, y2] of zeilen) {
    if (y1 - ende > KARO) oben.push(Math.max(s.kopf, Math.floor((y1 + 4) / KARO) * KARO));
    ende = Math.max(ende, y2);
  }
  return [...new Set(oben)].sort((a, b) => a - b);
}

/** Unterkante von allem, was in den Notizen steht. */
export function inhaltsEnde(s: Seite): number {
  if (s.plan) return s.plan.ende;
  const unten = s.dinge.map((d) => (d.t === 's' ? spanne(d)[3] : d.y + d.h));
  return Math.ceil((Math.max(s.kopf, ...unten) + KARO / 2) / KARO) * KARO;
}
