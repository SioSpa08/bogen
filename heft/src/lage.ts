import { melde } from './dom';
import type { Hinweis } from './einfuehrung';
import { kopfHoehe } from './malen';
import { alleSeiten, erstesHeft, type Klausur, neueSeite, sichere, sichereRegal } from './speicher';
import { DUNKEL, type Farben, HELL } from './tinte';
import { type Aufgabe, type Ding, gebietVon, type Halb, type Heft, type Ordner, type Papier, type Seite, type SeitenFach, type Stand, type Strich, type Werkzeug } from './typen';

/** Was alle Ansichten gemeinsam brauchen. */
export const app = document.getElementById('app')!;
export const nacht = matchMedia('(prefers-color-scheme: dark)');
export const farben = (): Farben => (nacht.matches ? DUNKEL : HELL);
export const lage: { werkzeug: Werkzeug; staende: Map<string, Stand>; halbe: Map<string, Halb>; hefte: Map<string, Heft>; ordner: Map<string, Ordner>; klausur?: Klausur; /** Eben geübt: Sein Kästchen malt sich aus, sobald man es wieder sieht. */ frisch: Set<string>; /** Die aufgeschlagene Seite. `ruht`: Gerade schreibt niemand darauf. `ersetzt`: Vom anderen Gerät kam eine neuere Fassung. */ offen?: { id: string; ruht: () => boolean; ersetzt?: boolean }; /** Beim nächsten Aufschlagen gleich zu dieser Stelle. */ hin?: { id: string; frage: Strich }; /** Wer von den Formeln oder Versuchen kommt, geht dorthin zurück. */ her?: { ziel: string; name: string } } = { werkzeug: 'stift', staende: new Map(), halbe: new Map(), hefte: new Map(), ordner: new Map(), frisch: new Set() };

export const gehe = (ziel: string): void => {
  if (location.hash === ziel || (ziel === '#/' && !location.hash)) window.dispatchEvent(new HashChangeEvent('hashchange'));
  else location.hash = ziel;
};
export const speicherFehler = (): void => melde('Der Speicher auf diesem Gerät ist voll. Die Seite ist noch nicht gesichert.', undefined, 0);

export type Bereich = 'Physik' | 'Mathe';
export const bereichVon = (f: string): Bereich => (f === 'Mathe' ? 'Mathe' : 'Physik');
/** Womit man zuletzt gelernt hat. Das steht in der Lernecke oben. */
export const bereich = (): Bereich => {
  try {
    return bereichVon(localStorage.getItem('bogen-bereich') ?? '');
  } catch {
    return 'Physik';
  }
};
export const merkeBereich = (f: string): void => {
  zeigeBereich(bereichVon(f));
  try {
    localStorage.setItem('bogen-bereich', bereichVon(f));
  } catch {
    /* dann eben Physik */
  }
};
/** Färbt Tisch und Ränder passend zum Fach. */
export const zeigeBereich = (b: Bereich): void => void (document.documentElement.dataset.bereich = b);

/* ---------- Hefte ---------- */

export const hefte = (): Heft[] => [...lage.hefte.values()].filter((h) => !h.geloescht).sort((a, b) => a.erstellt - b.erstellt);
export const ordner = (): Ordner[] => [...lage.ordner.values()].filter((o) => !o.geloescht).sort((a, b) => a.erstellt - b.erstellt);
/** Neue Seiten bekommen das Fach ihres Hefts. */
export const fachVon = (h: Heft): SeitenFach => h.fach || 'Frei';
export function legeInsRegal(h: Heft | Ordner): void {
  (h.art === 'heft' ? lage.hefte : lage.ordner).set(h.id, h as never);
  sichereRegal([h]).catch(speicherFehler);
}
const ZULETZT = 'bogen-heft';
/** Das Heft, in dem man zuletzt war. Darin steckt das Lesezeichen. */
export const letztesHeft = (): Heft | undefined => {
  try {
    const h = lage.hefte.get(localStorage.getItem(ZULETZT) ?? '');
    return h && !h.geloescht ? h : undefined;
  } catch {
    return undefined;
  }
};
export const merkeHeft = (id: string, seite?: string): void => {
  try {
    localStorage.setItem(ZULETZT, id);
    if (seite) localStorage.setItem(STELLEN, JSON.stringify({ ...stellen(), [id]: seite }));
  } catch {
    /* dann eben ohne Lesezeichen */
  }
};
/** Gehört diese Seite in ein Heft zum Blättern? */
export const imHeft = (s: Seite): boolean => Boolean(lage.hefte.get(s.heft ?? '')?.durch);
const STELLEN = 'bogen-stellen';
const stellen = (): Record<string, string> => {
  try {
    return JSON.parse(localStorage.getItem(STELLEN) ?? '{}');
  } catch {
    return {};
  }
};
/** Schlägt ein Heft zum Blättern dort auf, wo man zuletzt war. Ein neues beginnt mit der ersten Seite. */
export async function schlageHeftAuf(h: Heft, vorher?: (id: string) => void): Promise<void> {
  const drin = (await alleSeiten()).filter((s) => s.heft === h.id && !s.geloescht);
  const s = drin.find((q) => q.id === stellen()[h.id]) ?? drin[0];
  if (!s) return lege(fachVon(h), 'mitschrift', '', { heft: h.id }, vorher);
  vorher?.(s.id);
  gehe(`#/seite/${s.id}`);
}
/** Wohin eine Seite kommt, die beim Lernen entsteht: ins zuletzt benutzte Heft dieses Fachs, aber nie mitten in ein Heft zum Blättern. */
export function heftFuer(fach: string): Heft {
  const g = gebietVon(fach);
  const z = letztesHeft();
  if (z?.fach === g && !z.durch) return z;
  const da = hefte().find((h) => h.fach === g && !h.durch);
  if (da) return da;
  const neu = { ...erstesHeft(g), erstellt: Date.now(), geaendert: Date.now() };
  legeInsRegal(neu);
  return neu;
}

/** Legt eine neue Seite an und schlägt sie auf. */
export async function lege(fach: SeitenFach, art: Seite['art'], titel = '', mehr: { aufgabe?: Aufgabe; dinge?: Ding[]; kopf?: number; rand?: Seite['rand']; eigen?: boolean; stapel?: string; heft?: string; papier?: Papier; klausur?: Seite['klausur'] } = {}, vorher?: (id: string) => void): Promise<void> {
  const s = neueSeite(fach, art, titel);
  s.heft = mehr.heft ?? heftFuer(fach).id;
  // Neue Blätter sind so wie die, die man in diesem Heft zuletzt gewählt hat
  const papier = mehr.papier ?? lage.hefte.get(s.heft)?.papier;
  if (papier) s.papier = papier;
  if (mehr.aufgabe) {
    s.aufgabe = mehr.aufgabe;
    s.kopf = mehr.kopf ?? (await kopfHoehe(s));
  }
  if (mehr.dinge) s.dinge = mehr.dinge;
  if (mehr.rand) s.rand = mehr.rand;
  if (mehr.eigen) Object.assign(s, { eigen: true, pruefen: true });
  if (mehr.stapel) s.stapel = mehr.stapel;
  if (mehr.klausur) s.klausur = mehr.klausur;
  try {
    await sichere(s);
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
