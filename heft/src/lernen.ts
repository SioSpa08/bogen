import type { ParamValues } from '../../src/physics/simulations/types';
import { kennung, punkte, THEMA, THEMEN_ALLE, UEBUNG } from './blaetter';
import EN from './lernen.en.txt?raw';
import { klausurenIn, klausurZu } from './klausuren';
import ROH from './lernen.txt?raw';
import { schonUebersetzt, sprache } from './sprache';
import type { Fach } from './typen';

export interface Schritt {
  /** Steht im Rand. Erst selbst beantworten, dann den Bogen herunterziehen. */
  frage: string;
  /** Ein durchgerechnetes Beispiel. Das lernt man mit, aber niemand schreibt es von selbst auf ein leeres Blatt. */
  beispiel?: boolean;
  stichworte: string[];
  teile: Array<{ art: 'text' | 'formel' | 'merk'; inhalt: string; bemerkung: string }>;
}
/** Ein Lernzettel. Mehrere davon bilden ein Kapitel und bauen aufeinander auf. */
export interface Teil {
  id: string;
  kapitel: string;
  titel: string;
  fach: Fach;
  /** Der erste Versuch läuft auf dem Blatt, zu allen gibt es Übungsblätter. */
  versuche: string[];
  regler: ParamValues;
  schritte: Schritt[];
}
export interface Kapitel {
  id: string;
  name: string;
  fach: Fach;
  stufe: 'EF' | 'Q1' | 'Q2';
  teile: Teil[];
  /** Übungsblatt „Formeln aus dem Kopf“ zu diesem Kapitel. */
  formeln?: string;
}

const wert = (t: string): string | number | boolean => (t === 'true' || t === 'false' ? t === 'true' : Number.isFinite(Number(t)) ? Number(t) : t);

/** Liest `lernen.txt`. Die Bedeutung der Zeichen steht dort in den ersten Zeilen. */
export function liesLernen(roh: string): Kapitel[] {
  const aus: Kapitel[] = [];
  for (const z of roh.split('\n')) {
    const m = /^(\/\/|##|#|\?\??|=|\*)? ?(.*)$/.exec(z)!;
    const teile = m[2].split(' | ').map((t) => (m[1] === '=' ? t.trim() : punkte(t.trim())));
    const k = aus[aus.length - 1];
    const t = k?.teile[k.teile.length - 1];
    const s = t?.schritte[t.schritte.length - 1];
    if (!z.trim() || m[1] === '//') continue;
    if (m[1] === '#') {
      const formeln = teile[4] && [...UEBUNG.values()].find((u) => u.art === 'formeln' && u.titel === teile[4])?.id;
      aus.push({ id: teile[0], name: teile[1], fach: teile[2] as Fach, stufe: teile[3] as Kapitel['stufe'], teile: [], ...(formeln ? { formeln } : {}) });
    } else if (m[1] === '##') {
      const regler = Object.fromEntries((teile[2] ?? '').split(',').filter(Boolean).map((q) => q.trim().split('=')).map(([a, b]) => [a, wert(b)]));
      k.teile.push({ id: `${k.id}.l.${kennung(teile[0])}`, kapitel: k.id, titel: teile[0], fach: k.fach, versuche: teile[1].split('+').map((q) => q.trim()), regler, schritte: [] });
    } else if (m[1]?.startsWith('?')) t.schritte.push({ ...(m[1] === '??' ? { beispiel: true } : {}), frage: teile[0], stichworte: teile[1].split(',').map((q) => q.trim()), teile: [] });
    else s.teile.push({ art: m[1] === '=' ? 'formel' : m[1] === '*' ? 'merk' : 'text', inhalt: m[1] === '=' ? teile[0] : punkte(m[2]), bemerkung: m[1] === '=' ? (teile[1] ?? '') : '' });
  }
  return aus;
}

export const KAPITEL: readonly Kapitel[] = liesLernen(sprache() === 'en' ? EN : ROH);
if (sprache() !== 'de') schonUebersetzt(KAPITEL.flatMap((k) => k.teile.flatMap((t) => t.schritte.flatMap((s) => [s.frage, ...s.stichworte, ...s.teile.flatMap((q) => [q.bemerkung, q.inhalt])]))));
const IN_MATHE: Record<string, string> = { vektoren: 'Vektoren', ebenen: 'Vektoren', wahrscheinlich: 'Wahrscheinlichkeit', binomial: 'Wahrscheinlichkeit', normal: 'Wahrscheinlichkeit' };
/** Das Thema, in dessen Reihe ein Kapitel steht. */
export const themaVon = (k: Kapitel): string => (k.fach === 'Mathe' ? (IN_MATHE[k.id] ?? 'Analysis') : k.fach);
/** Was man vorher können sollte, auch aus anderen Themen. */
const BRAUCHT: Record<string, string[]> = {
  kraefte: ['bewegung'], energie: ['kraefte'], gravitation: ['kraefte'], relativ: ['bewegung'],
  efeld: ['kraefte', 'energie'], kondensator: ['efeld', 'efunktion'], magnetfeld: ['efeld'], teilchen: ['magnetfeld', 'gravitation'], induktion: ['magnetfeld', 'ableitung'],
  schwingungen: ['kraefte', 'energie'], wellen: ['schwingungen'], licht: ['wellen'], quanten: ['licht', 'energie'],
  atomhuelle: ['efeld', 'quanten'], quantenatom: ['atomhuelle'], radioaktiv: ['atomhuelle', 'efunktion'], kernenergie: ['radioaktiv', 'relativ'],
  waerme: ['energie'], gase: ['waerme', 'efunktion'], strahlung: ['waerme'],
  ableitung: ['funktionen'], untersuchung: ['ableitung'], optimieren: ['untersuchung'], efunktion: ['ableitung'], integral: ['ableitung'],
  ebenen: ['vektoren'], binomial: ['wahrscheinlich'], normal: ['binomial', 'integral'],
};
export const brauchtVorher = (k: Kapitel): Kapitel[] => (BRAUCHT[k.id] ?? []).flatMap((id) => KAPITEL_NACH.get(id) ?? []);
export const KAPITEL_NACH: ReadonlyMap<string, Kapitel> = new Map(KAPITEL.map((k) => [k.id, k]));
export const TEIL: ReadonlyMap<string, Teil> = new Map(KAPITEL.flatMap((k) => k.teile.map((t) => [t.id, t] as const)));

/** Übungsblätter zu einem Lernzettel. Teilen sich zwei Teile einen Versuch, kommt erst das Herleiten, später das Erklären. */
export const blaetterZu = (t: Teil): string[] =>
  t.versuche.flatMap((v) => {
    const mit = KAPITEL_NACH.get(t.kapitel)!.teile.filter((q) => q.versuche.includes(v));
    return THEMA.get(v)!.blaetter.filter((b) => mit.length < 2 || (b.art === 'erklaeren' ? mit[mit.length - 1] : mit[0]) === t).map((b) => b.id);
  });
/** Breite der stummen Zeichnung auf einem Blatt „Aus dem Kopf“, in Kästchen. */
export const KOPF_BREITE = 12.8;
const KOPF = '.kopf';
/** Was man aus dem Kopf können soll: alles außer den Rechenbeispielen. */
export const kernfragen = (t: Teil): Schritt[] => t.schritte.filter((s) => !s.beispiel);
export const kopfId = (t: Teil): string => t.id + KOPF;
const FEHLER = '.fehler';
export const fehlerId = (t: Teil): string => t.id + FEHLER;
/** Zu welchem Lernzettel gehört dieser Fehlerzettel? */
export const fehlerTeil = (id: string): Teil | undefined => (id.endsWith(FEHLER) ? TEIL.get(id.slice(0, -FEHLER.length)) : undefined);
/** Welcher Lernzettel wird hier aus dem Kopf aufgeschrieben? */
export const kopfTeil = (id: string): Teil | undefined => (id.endsWith(KOPF) ? TEIL.get(id.slice(0, -KOPF.length)) : undefined);
/**
 * Der ganze Weg durch ein Kapitel: Lernzettel, seine Übungen, am Ende die Formeln. Aus dem Kopf kommt ein Thema erst,
 * wenn schon das nächste dazwischen lag. Mit etwas Abstand bleibt mehr hängen. Ganz am Ende steht eine Aufgabe wie in der Klausur.
 */
export const wegDurch = (k: Kapitel): string[] => [...k.teile.flatMap((t, i) => [t.id, ...blaetterZu(t), ...(i ? [kopfId(k.teile[i - 1])] : [])]), kopfId(k.teile[k.teile.length - 1]), ...(k.formeln ? [k.formeln] : []), ...schluss(k)];
/** Am Ende des Kapitels: rechnen mit immer neuen Zahlen, dann eine Aufgabe wie in der Klausur. */
const schluss = (k: Kapitel): string[] => [rechenId(k), ...klausurenIn(k.id)];

const RECHNEN = 'rechnen-';
/** Das Arbeitsblatt mit Rechenaufgaben zu einem Kapitel. */
export const rechenId = (k: Kapitel): string => RECHNEN + k.id;
export const rechenKapitel = (id: string): Kapitel | undefined => (id.startsWith(RECHNEN) ? KAPITEL_NACH.get(id.slice(RECHNEN.length)) : undefined);

const VON = new Map(KAPITEL.flatMap((k) => [...wegDurch(k), ...k.teile.map(fehlerId)].map((id) => [id, k] as const)));
/** Zu welchem Kapitel gehört ein Lernzettel oder Übungsblatt? */
export const kapitelVon = (id: string): Kapitel | undefined => VON.get(id);
export const gibtEs = (id: string): boolean => VON.has(id);
export const kapitelZuVersuch = (versuch: string): Kapitel | undefined => KAPITEL.find((k) => k.teile.some((t) => t.versuche.includes(versuch)));

/** So heißt ein Lernzettel oder Blatt in Listen. */
export function nameZu(id: string): string {
  const t = TEIL.get(id) ?? kopfTeil(id) ?? fehlerTeil(id);
  if (t) return t.titel;
  const k = klausurZu(id);
  if (k) return k.titel;
  if (rechenKapitel(id)) return 'Rechnen';
  const u = UEBUNG.get(id)!;
  return u.titel || u.frage;
}
export const adresse = (id: string): string => (fehlerTeil(id) ? `#/fehler/${fehlerTeil(id)!.id}` : kopfTeil(id) ? `#/kopf/${kopfTeil(id)!.id}` : TEIL.has(id) ? `#/lernen/${id}` : klausurZu(id) || rechenKapitel(id) ? `#/klausur/${klausurZu(id)?.id ?? id}` : `#/blatt/${id}`);
/** Nur für den Test: Versuche, die in keinem Kapitel vorkommen. */
export const ohneKapitel = (): string[] => THEMEN_ALLE.filter((t) => t.versuch && !kapitelZuVersuch(t.id)).map((t) => t.id);
