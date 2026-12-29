import { VERSUCHE } from './abitur';
import EN from './blaetter.en.txt?raw';
import ROH from './blaetter.txt?raw';
import { schonUebersetzt, sprache } from './sprache';
import { FAECHER, type Fach } from './typen';

export type BlattArt = 'herleiten' | 'erklaeren' | 'beschriften' | 'formeln';
export const ARTEN: Record<BlattArt, string> = { herleiten: 'Herleiten', erklaeren: 'Erklären', beschriften: 'Beschriften', formeln: 'Formeln' };

export interface Zeile {
  /** Merkwort oder Name im Rand. */
  rand: string;
  /** LaTeX beim Herleiten und bei Formeln, sonst ein Satz. */
  inhalt: string;
  bemerkung: string;
}
export interface Uebung {
  id: string;
  art: BlattArt;
  fach: Fach;
  /** Kennung des Versuchs, oder „formeln-mechanik“. */
  thema: string;
  titel: string;
  frage: string;
  zeilen: Zeile[];
}
export interface Thema {
  id: string;
  name: string;
  fach: Fach;
  versuch: boolean;
  blaetter: Uebung[];
}

export const kennung = (t: string): string => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);

/** Zahl und Einheit bleiben in einer Zeile. */
const EINHEITEN = /(\d) (?=(?:°C|%|[mckµnMG]?[mgsJWVALNCT]|kWh|km\/h|m\/s|K|bar|[mc]m²|Hz|MeV|eV)(?![A-Za-zäöüß²]))/g;
/** „A(1|2|0)“ in der Datei heißt „A(1 | 2 | 0)“ auf dem Blatt. Mit Abstand würde es dort eine neue Spalte anfangen, und umbrechen darf es dazwischen auch nicht. */
export const punkte = (t: string): string => t.replace(/([\d}a-z])\|(?=[−\d-]|[pq]\))/g, '$1\u00a0|\u00a0').replace(EINHEITEN, '$1\u00a0');

/** Liest `blaetter.txt`. Die Bedeutung der Zeichen steht dort in den ersten Zeilen. */
export function lies(roh: string, andere = roh): Map<string, Uebung[]> {
  const aus = new Map<string, Uebung[]>();
  const fachVon = new Map(FAECHER.flatMap((f) => VERSUCHE[f].map((e) => [e.id, f] as const)));
  for (const f of FAECHER) fachVon.set(`formeln-${kennung(f)}`, f);
  let thema = '';
  let blatt: Uebung | null = null;
  const neu = (art: BlattArt, titel: string, frage: string, name = titel): Uebung => {
    const fach = fachVon.get(thema)!;
    blatt = { id: `${thema}.${art[0]}.${kennung(name)}`, art, fach, thema, titel, frage, zeilen: [] };
    aus.set(thema, [...(aus.get(thema) ?? []), blatt]);
    return blatt;
  };
  // Die Übersetzung steht Zeile für Zeile daneben. Kennungen kommen immer aus dem Deutschen, sonst wäre nach dem Umschalten nichts mehr geübt
  const zeilen = andere.split('\n');
  const stuecke = (z: string): string[] => z.slice(1).split(' | ').map((t) => punkte(t.trim()));
  for (const [i, z] of roh.split('\n').entries()) {
    const teile = stuecke(zeilen[i]);
    switch (z[0]) {
      case '@':
        thema = teile[0];
        break;
      case 'H':
        neu('herleiten', teile[0], '');
        break;
      case 'h':
        blatt!.frage = teile[0];
        break;
      case '-':
      case '=':
        blatt!.zeilen.push({ rand: teile[0], inhalt: teile[1], bemerkung: teile[2] ?? '' });
        break;
      case '!':
        neu('erklaeren', '', teile[0], stuecke(z)[0]).zeilen = teile.slice(1).map((inhalt) => ({ rand: '', inhalt, bemerkung: '' }));
        break;
      case '?':
        neu('beschriften', '', teile[0], 'zeichnung');
        break;
      case '&':
        thema = `formeln-${kennung(teile[1])}`;
        neu('formeln', teile[0], '');
        break;
    }
  }
  return aus;
}

const BLAETTER = lies(ROH, sprache() === 'en' ? EN : ROH);
if (sprache() !== 'de') schonUebersetzt([...BLAETTER.values()].flat().flatMap((u) => [u.frage, ...u.zeilen.flatMap((q) => [q.rand, q.bemerkung, q.inhalt])]));
const REIHE: BlattArt[] = ['beschriften', 'erklaeren', 'herleiten', 'formeln'];
/** Alle Themen eines Fachs der Reihe nach, die Formeln zum Schluss. */
export const themenVon = (fach: Fach): Thema[] => {
  const sortiert = (id: string): Uebung[] => [...(BLAETTER.get(id) ?? [])].sort((a, b) => REIHE.indexOf(a.art) - REIHE.indexOf(b.art));
  const versuche = VERSUCHE[fach].map((e) => ({ id: e.id, name: e.name, fach, versuch: true, blaetter: sortiert(e.id) }));
  const formeln = sortiert(`formeln-${kennung(fach)}`);
  return formeln.length ? [...versuche, { id: `formeln-${kennung(fach)}`, name: 'Formeln', fach, versuch: false, blaetter: formeln }] : versuche;
};
export const THEMEN_ALLE: readonly Thema[] = FAECHER.flatMap(themenVon);
export const THEMA: ReadonlyMap<string, Thema> = new Map(THEMEN_ALLE.map((t) => [t.id, t]));
export const UEBUNG: ReadonlyMap<string, Uebung> = new Map(THEMEN_ALLE.flatMap((t) => t.blaetter.map((b) => [b.id, b] as const)));
/** So heißt ein Blatt in Listen. */
export const nameVon = (u: Uebung): string => u.titel || u.frage;
