import type { DomainId } from '../../src/physics/curriculum/catalogTypes';
import { type FormulaTriangle, solveTriangle, TRIANGLES, type TriangleQuantity } from '../../src/physics/curriculum/triangles';
import { formatUnitLatex } from '../../src/physics/siUnits';
import { generateAbiTask } from '../../src/physics/trainer/abiGenerator';
import { type Aufgabe, type Fach, FAECHER, type SeitenFach } from './typen';

/** Nur Aufgaben zu dem, was auf den Lernzetteln steht: Kennungen der Formeldreiecke und Titel der Klausuraufgaben. */
export const THEMEN: Record<Fach, { leicht: string[]; bereiche: DomainId[]; schwer: string[] }> = {
  Mechanik: { leicht: ['svt', 'vat', 'fma', 'fgmg', 'fds', 'wfs', 'wpt', 'pmv'], bereiche: ['ef', 'rel'], schwer: ['Wurfweite einer Wurfmaschine', 'Gedehnte Lebensdauer schneller Myonen'] },
  Elektrizität: { leicht: ['qit', 'qcu', 'ued', 'fqe'], bereiche: ['if1'], schwer: ['Kreisbahnradius eines Elektronenstrahls', 'Kondensatorspannung nach einer Zeitkonstanten', 'Kapazität mit Glas-Dielektrikum'] },
  Wellen: { leicht: ['clf', 'tnt'], bereiche: ['if2'], schwer: ['Eigenfrequenz eines LC-Schwingkreises', 'Beugungswinkel 1. Ordnung am Gitter'] },
  Quanten: { leicht: ['ehf', 'hlp'], bereiche: ['if3'], schwer: ['Gegenspannung U_g an einer Cäsium-Kathode'] },
  Atome: { leicht: [], bereiche: ['if4'], schwer: ['Emissionswellenlänge im Wasserstoffatom', 'Energieniveau im 1D-Potentialtopf', 'Restanteil radioaktiver Mutterkerne'] },
  Wärme: { leicht: [], bereiche: [], schwer: [] },
  Mathe: { leicht: [], bereiche: [], schwer: [] },
};

export interface Vorschlag extends Aufgabe {
  titel: string;
  stufe: 'Grundlage' | 'Klausur';
}

type Teil = 'top' | 'left' | 'right';
/** Naturkonstanten und die Schallgeschwindigkeit behalten ihren Wert. */
const istFest = (t: FormulaTriangle, teil: Teil): boolean => t[teil].tex === 'g' || t[teil].tex === 'h' || (t.id === 'clf' && teil === 'top');
/** Dreiecke mit (T/2π)² sind gut zum Merken, ergeben aber keine normale Aufgabe. */
const GEEIGNET = TRIANGLES.filter((t) => !`${t.top.tex}${t.left.tex}${t.right.tex}`.includes('frac'));

export function zahl(v: number, stellen = 3): string {
  if (v === 0) return '0';
  const a = Math.abs(v);
  if (a >= 1e5 || a < 1e-3) {
    let e = Math.floor(Math.log10(a));
    let m = Number((v / 10 ** e).toPrecision(stellen));
    if (Math.abs(m) >= 10) {
      m /= 10;
      e++;
    }
    return `${m === 1 ? '' : `${m} \\cdot `}10^{${e}}`.replace('.', '{,}');
  }
  return String(Number(v.toPrecision(stellen))).replace('.', '{,}');
}
const mitEinheit = (v: number, q: TriangleQuantity, stellen = 3): string => `${zahl(v, stellen)}${q.unit.trim() ? `\\,${formatUnitLatex(q.unit)}` : ''}`;

export function grundaufgabe(t: FormulaTriangle, zufall: () => number = Math.random): Vorschlag & { wert: number; gesucht: Teil; werte: Record<Teil, number> } {
  const frei = (['top', 'left', 'right'] as const).filter((q) => !istFest(t, q));
  const gesucht = frei[Math.floor(zufall() * frei.length)];
  const werte = {} as Record<Teil, number>;
  for (const q of ['top', 'left', 'right'] as const) {
    if (q === gesucht) continue;
    const v = t[q].example;
    werte[q] = istFest(t, q) ? v : Number((v * (0.5 + 1.5 * zufall())).toPrecision(2));
    // Perioden kann man nur ganz zählen
    if (!t[q].unit.trim()) werte[q] = Math.max(1, Math.round(werte[q]));
  }
  const wert = gesucht === 'top' ? werte.left * werte.right : solveTriangle(gesucht, werte.top, gesucht === 'left' ? werte.right : werte.left)!;
  werte[gesucht] = wert;
  const gegeben = (['top', 'left', 'right'] as const).filter((q) => q !== gesucht);
  const z = t[gesucht];
  const rechts = (a: string, b: string, c: string): string => (gesucht === 'top' ? `${b} \\cdot ${c}` : `\\frac{${a}}{${gesucht === 'left' ? c : b}}`);
  return {
    titel: t.title,
    stufe: 'Grundlage',
    text: `Gegeben: ${gegeben.map((q) => `${t[q].name} $${t[q].tex} = ${mitEinheit(werte[q], t[q])}$`).join(' und ')}. Berechne: ${z.name} $${z.tex}$${z.unit.trim() ? ` in $${formatUnitLatex(z.unit)}$` : ''}.`,
    loesung: [
      { label: 'Formel', latex: `${t.top.tex} = ${t.left.tex} \\cdot ${t.right.tex}` },
      ...(gesucht === 'top' ? [] : [{ label: 'Umstellen', latex: `${z.tex} = ${rechts(t.top.tex, t.left.tex, t.right.tex)}` }]),
      { label: 'Einsetzen', latex: `${z.tex} = ${rechts(...(['top', 'left', 'right'] as const).map((q) => (q === gesucht ? '' : mitEinheit(werte[q], t[q]))) as [string, string, string])} = ${mitEinheit(wert, z)}` },
    ],
    wert,
    gesucht,
    werte,
  };
}

const mische = <T>(a: readonly T[]): T[] => a.map((v) => [Math.random(), v] as const).sort((x, y) => x[0] - y[0]).map(([, v]) => v);

/** Drei leichte und drei Klausuraufgaben zum Fach, jedes Mal mit neuen Zahlen. */
export function vorschlaege(gebiet: SeitenFach): Vorschlag[] {
  // Ein Heft weiß nur „Physik“. Dann kommt jedes Mal ein anderes Thema dran
  const fach = gebiet === 'Physik' || gebiet === 'Frei' ? mische(FAECHER.filter((f) => f !== 'Mathe' && THEMEN[f].bereiche.length))[0] : gebiet;
  const { leicht, bereiche, schwer } = THEMEN[fach];
  if (!bereiche.length) return [];
  const klausur = new Map<string, Vorschlag>();
  for (let i = 0; i < 40 && klausur.size < Math.min(3, schwer.length); i++) {
    const a = generateAbiTask(bereiche[i % bereiche.length]);
    if (schwer.includes(a.title)) klausur.set(a.title, { titel: a.title, stufe: 'Klausur', text: a.prompt, loesung: a.solutionSteps });
  }
  return [...mische(GEEIGNET.filter((t) => leicht.includes(t.id))).slice(0, 3).map((t) => grundaufgabe(t)), ...klausur.values()];
}
