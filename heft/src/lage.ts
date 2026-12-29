import { melde } from './dom';
import type { Hinweis } from './einfuehrung';
import { kopfHoehe } from './malen';
import { type Klausur, neueSeite, sichere } from './speicher';
import { DUNKEL, type Farben, HELL } from './tinte';
import { type Aufgabe, type Ding, FAECHER, type Fach, type Halb, type Seite, type Stand, type Werkzeug } from './typen';

/** Was alle Ansichten gemeinsam brauchen. */
export const app = document.getElementById('app')!;
export const nacht = matchMedia('(prefers-color-scheme: dark)');
export const farben = (): Farben => (nacht.matches ? DUNKEL : HELL);
export const lage: { werkzeug: Werkzeug; staende: Map<string, Stand>; halbe: Map<string, Halb>; klausur?: Klausur; /** Eben geübt: Sein Kästchen malt sich aus, sobald man es wieder sieht. */ frisch: Set<string> } = { werkzeug: 'stift', staende: new Map(), halbe: new Map(), frisch: new Set() };

export const gehe = (ziel: string): void => {
  if (location.hash === ziel || (ziel === '#/' && !location.hash)) window.dispatchEvent(new HashChangeEvent('hashchange'));
  else location.hash = ziel;
};
export const speicherFehler = (): void => melde('Der Speicher auf diesem Gerät ist voll. Die Seite ist noch nicht gesichert.', undefined, 0);

export type Bereich = 'Physik' | 'Mathe';
export const bereichVon = (f: string): Bereich => (f === 'Mathe' ? 'Mathe' : 'Physik');
/** In welchem Teil des Hefts man gerade ist. */
export const bereich = (): Bereich => {
  try {
    return bereichVon(localStorage.getItem('bogen-bereich') ?? '');
  } catch {
    return 'Physik';
  }
};
export const wechsleBereich = (b: Bereich): void => {
  try {
    localStorage.setItem('bogen-bereich', b);
  } catch {
    /* dann eben Physik */
  }
};
export const STUFEN = ['EF', 'Q1', 'Q2'] as const;
/** So heißen die Stufen auf dem Bildschirm. Jahrgänge zählt jedes Land anders, der Stoff baut überall gleich aufeinander auf. */
export const STUFENNAME: Readonly<Record<(typeof STUFEN)[number], string>> = { EF: 'Grundlagen', Q1: 'Aufbauend', Q2: 'Vertiefung' };
export type Stufe = (typeof STUFEN)[number];
/** In welcher Stufe man gerade ist. Beim allerersten Mal ist das noch offen. */
export const stufe = (): Stufe | null => {
  try {
    return STUFEN.find((s) => s === localStorage.getItem('bogen-stufe')) ?? null;
  } catch {
    return null;
  }
};
export const merkeStufe = (s: Stufe): void => {
  try {
    localStorage.setItem('bogen-stufe', s);
  } catch {
    /* dann fragt die Startseite eben noch einmal */
  }
};
/** Färbt Tisch und Ränder passend zum Teil. */
export const zeigeBereich = (b: Bereich): void => void (document.documentElement.dataset.bereich = b);
export const merkeFach = (f: Fach): void => {
  wechsleBereich(bereichVon(f));
  zeigeBereich(bereichVon(f));
  try {
    if (f !== 'Mathe') localStorage.setItem('bogen-fach', f);
  } catch {
    /* dann eben Mechanik */
  }
};
export const letztesFach = (): Fach => {
  if (bereich() === 'Mathe') return 'Mathe';
  try {
    return FAECHER.find((f) => f !== 'Mathe' && f === localStorage.getItem('bogen-fach')) ?? 'Mechanik';
  } catch {
    return 'Mechanik';
  }
};

/** Legt eine neue Seite an und schlägt sie auf. */
export async function lege(fach: Fach, art: Seite['art'], titel = '', mehr: { aufgabe?: Aufgabe; dinge?: Ding[]; kopf?: number; rand?: Seite['rand']; eigen?: boolean; stapel?: string } = {}, vorher?: (id: string) => void): Promise<void> {
  const s = neueSeite(fach, art, titel);
  if (mehr.aufgabe) {
    s.aufgabe = mehr.aufgabe;
    s.kopf = mehr.kopf ?? (await kopfHoehe(s));
  }
  if (mehr.dinge) s.dinge = mehr.dinge;
  if (mehr.rand) s.rand = mehr.rand;
  if (mehr.eigen) Object.assign(s, { eigen: true, pruefen: true });
  if (mehr.stapel) s.stapel = mehr.stapel;
  try {
    await sichere(s);
    merkeFach(fach);
    vorher?.(s.id);
    gehe(`#/seite/${s.id}`);
  } catch {
    speicherFehler();
  }
}

/** Eine Ansicht baut sich in `app` auf und räumt hinter sich auf. */
export interface Ansicht {
  /** Vor dem Wechsel, solange die alte Ansicht noch steht. */
  raeumeAuf?: () => unknown;
  /** Nach dem Einblenden. */
  danach?: () => void;
  /** Was beim ersten Mal erklärt wird. */
  hinweise?: [ansicht: string, was: Hinweis[]];
}
