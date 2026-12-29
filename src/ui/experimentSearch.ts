import { EXPERIMENTS } from '../physics/curriculum/catalog';
import type { ExperimentSpec } from '../physics/curriculum/catalogTypes';
import { getChapter, getLevel, LEVEL_META } from '../physics/curriculum/structure';

const haystacks = new Map<string, string>();

function haystack(exp: ExperimentSpec): string {
  let h = haystacks.get(exp.id);
  if (h === undefined) {
    h = [exp.title, exp.shortTitle, getChapter(exp.id)?.title, LEVEL_META[getLevel(exp.id)].label, exp.understand.summary, ...exp.experimentsList, ...exp.formulas.map((f) => f.name)]
      .join(' ')
      .toLowerCase();
    haystacks.set(exp.id, h);
  }
  return h;
}

/** Jedes eingegebene Wort muss vorkommen; Treffer im Titel stehen zuerst. */
export function searchExperiments(query: string, pool: readonly ExperimentSpec[] = EXPERIMENTS): ExperimentSpec[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [...pool];
  const inTitle = (e: ExperimentSpec) => words.every((w) => `${e.title} ${e.shortTitle}`.toLowerCase().includes(w));
  const hits = pool.filter((e) => words.every((w) => haystack(e).includes(w)));
  return [...hits.filter(inTitle), ...hits.filter((e) => !inTitle(e))];
}
