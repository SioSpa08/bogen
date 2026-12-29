import { TRIANGLES } from '../../src/physics/curriculum/triangles';
import { generateAbiTask } from '../../src/physics/trainer/abiGenerator';
import { grundaufgabe, THEMEN, type Vorschlag } from './aufgaben';
import { matheAufgabe } from './matheaufgaben';
import { physikAufgabe } from './physikaufgaben';
import type { Kapitel } from './lernen';
import type { Aufgabe, Fach } from './typen';

/** Welche Rechenaufgabe zu welchem Thema gehört: Kennung eines Formeldreiecks oder Titel einer Klausuraufgabe. */
export const ZU: Record<string, string[]> = {
  'found-uniform-motion': ['svt'],
  'ef-track': ['vat', 'fma'],
  'ef-throw': ['Wurfweite einer Wurfmaschine'],
  'ef-incline': ['fgmg'],
  'found-hooke': ['fds'],
  'found-energy-skate': ['wfs', 'wpt'],
  'ef-collision': ['pmv'],
  'ef-lightclock': ['Gedehnte Lebensdauer schneller Myonen'],
  'em-coulomb': ['fqe'],
  'em-capacitor': ['qcu', 'ued', 'Kapazität mit Glas-Dielektrikum'],
  'em-rc-rl': ['qit', 'Kondensatorspannung nach einer Zeitkonstanten'],
  'em-fadenstrahl': ['Kreisbahnradius eines Elektronenstrahls'],
  'wave-pendulum': ['tnt'],
  'wave-oscillator': ['Eigenfrequenz eines LC-Schwingkreises'],
  'found-wave-basics': ['clf'],
  'wave-optics': ['Beugungswinkel 1. Ordnung am Gitter'],
  'q-photo': ['ehf', 'Gegenspannung U_g an einer Cäsium-Kathode'],
  'q-doubleslit': ['hlp'],
  'nuc-bohr': ['Emissionswellenlänge im Wasserstoffatom'],
  'nuc-well': ['Energieniveau im 1D-Potentialtopf'],
  'nuc-decay': ['Restanteil radioaktiver Mutterkerne'],
};

/** Aufgaben zum Thema, jedes Mal mit neuen Zahlen. */
export function aufgabenZu(thema: string, fach: Fach): Vorschlag[] {
  if (fach === 'Mathe') return matheAufgabe(thema);
  const eigene = physikAufgabe(thema);
  if (eigene.length) return eigene;
  return (ZU[thema] ?? []).flatMap((q): Vorschlag[] => {
    const t = TRIANGLES.find((d) => d.id === q);
    if (t) return [grundaufgabe(t)];
    const { bereiche } = THEMEN[fach];
    for (let i = 0; i < 60; i++) {
      const a = generateAbiTask(bereiche[i % bereiche.length]);
      if (a.title === q) return [{ titel: a.title.replace(' U_g', ''), stufe: 'Klausur', text: a.prompt, loesung: a.solutionSteps }];
    }
    return [];
  });
}

/** Ein Arbeitsblatt für das ganze Kapitel: drei bis sechs Aufgaben, jede mit neuen Zahlen. Von zu wenigen gibt es mehrere Fassungen. */
export function rechenblatt(k: Kapitel): Aufgabe[] {
  const versuche = [...new Set(k.teile.flatMap((t) => t.versuche))];
  const aus: Aufgabe[] = [];
  for (let runde = 0; runde < 40 && aus.length < 4; runde++)
    for (const a of versuche.flatMap((v) => aufgabenZu(v, k.fach))) if (aus.length < 6 && !aus.some((q) => q.text === a.text)) aus.push({ text: a.text, loesung: a.loesung });
  // Grundlagen zuerst, dabei stehen Aufgaben zur selben Formel nebeneinander
  return aus.sort((x, y) => x.loesung[0].latex.localeCompare(y.loesung[0].latex));
}
