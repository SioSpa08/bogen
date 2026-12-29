import { LESSONS_ELEKTRIK } from './elektrik';
import { LESSONS_MECHANIK } from './mechanik';
import { LESSONS_WAERME_ASTRO_STROEMUNG } from './waermeAstroStroemung';
import { LESSONS_WELLEN_QUANTEN } from './wellenQuanten';

/**
 * Lerntexte in einem kleinen, von Hand editierbaren Textformat:
 *
 *   ## experiment-id
 *   T: Titel des Alltagsbeispiels
 *   A: Alltagsbeispiel
 *   F: Leitfrage
 *   1: Warum gilt Schritt 1 der Kausalkette? (2:, 3:, ... entsprechend)
 *   X: Häufige Fehlvorstellung
 *   R: Richtigstellung
 *   M: Merksatz
 *
 * Die Nummern gehören zu `understand.causalChain` des Katalogeintrags. Der Test
 * tests/lernlab.test.ts prüft, dass jeder Schritt genau eine Begründung hat. Versuche mit eigener
 * Lernreise in teachCurriculum.ts brauchen hier nur X, R und M.
 */
export interface LessonText {
  everydayTitle?: string;
  everydayText?: string;
  question?: string;
  /** Begründungen, Index 0 gehört zum ersten Schritt der Kausalkette. */
  reasons: string[];
  misconception: string;
  correction: string;
  mnemonic: string;
}

function parseLessons(source: string): Record<string, LessonText> {
  const out: Record<string, LessonText> = {};
  let current: LessonText | null = null;
  for (const rawLine of source.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith('## ')) {
      current = { reasons: [], misconception: '', correction: '', mnemonic: '' };
      out[line.slice(3).trim()] = current;
      continue;
    }
    const m = /^([TAFXRM]|\d+): (.+)$/.exec(line);
    if (!m || !current) throw new Error(`Lerntext: Zeile nicht lesbar: "${line.slice(0, 60)}"`);
    const [, key, text] = m;
    if (key === 'T') current.everydayTitle = text;
    else if (key === 'A') current.everydayText = text;
    else if (key === 'F') current.question = text;
    else if (key === 'X') current.misconception = text;
    else if (key === 'R') current.correction = text;
    else if (key === 'M') current.mnemonic = text;
    else current.reasons[Number(key) - 1] = text;
  }
  return out;
}

export const LESSON_TEXTS: Record<string, LessonText> = {
  ...parseLessons(LESSONS_MECHANIK),
  ...parseLessons(LESSONS_ELEKTRIK),
  ...parseLessons(LESSONS_WELLEN_QUANTEN),
  ...parseLessons(LESSONS_WAERME_ASTRO_STROEMUNG),
};
