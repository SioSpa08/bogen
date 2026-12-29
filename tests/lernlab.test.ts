import { describe, expect, it } from 'vitest';
import { ANALOGIES, BIG_IDEAS } from '../src/physics/curriculum/bigIdeas';
import { EXPERIMENT_BY_ID, EXPERIMENTS } from '../src/physics/curriculum/catalog';
import { LESSON_TEXTS } from '../src/physics/curriculum/lessons/lessonFormat';
import { TEACHING_SERIES } from '../src/physics/curriculum/series';
import { CHAPTERS, getLevel, getNeighbours } from '../src/physics/curriculum/structure';
import { getDidacticJourney } from '../src/physics/curriculum/teachCurriculum';
import { MEMORY_RULES, solveTriangle, TRIANGLES } from '../src/physics/curriculum/triangles';

const ids = EXPERIMENTS.map((e) => e.id);
const known = (id: string) => expect(EXPERIMENT_BY_ID[id], `unbekannter Versuch: ${id}`).toBeDefined();

describe('Lerninhalte', () => {
  it('jeder Versuch hat einen Lerntext mit genau einer Begründung pro Schritt', () => {
    expect(Object.keys(LESSON_TEXTS).sort()).toEqual([...ids].sort());
    for (const e of EXPERIMENTS) {
      const l = LESSON_TEXTS[e.id];
      const why = getDidacticJourney(e.id).whySteps;
      expect(why.length, e.id).toBeGreaterThanOrEqual(2);
      for (const w of why) expect(w.whyItHappens.length, `${e.id}: ${w.title}`).toBeGreaterThan(10);
      if (l.reasons.length > 0) expect(l.reasons.filter(Boolean).length, e.id).toBe(e.understand.causalChain.length);
      for (const t of [l.misconception, l.correction, l.mnemonic]) expect(t.length, e.id).toBeGreaterThan(5);
      expect(e.teachLesson.quizChoices[e.teachLesson.quizCorrectIndex], e.id).toBeTruthy();
    }
  });

  it('jeder Versuch steht in genau einem Kapitel', () => {
    const placed = CHAPTERS.flatMap((c) => c.items.map(([id]) => id));
    expect(new Set(placed).size).toBe(placed.length);
    expect([...placed].sort()).toEqual([...ids].sort());
    for (const id of ids) {
      const { prev, next } = getNeighbours(id);
      for (const n of [prev, next]) if (n) expect(getLevel(n)).not.toBe('spezial');
    }
  });

  it('Formeldreiecke rechnen in alle drei Richtungen richtig', () => {
    for (const t of TRIANGLES) {
      const { top, left, right } = t;
      expect((left.example * right.example) / top.example, t.id).toBeCloseTo(1, 2);
      expect((solveTriangle('top', left.example, right.example) ?? 0) / top.example, t.id).toBeCloseTo(1, 2);
      expect((solveTriangle('left', top.example, right.example) ?? 0) / left.example, t.id).toBeCloseTo(1, 2);
      expect((solveTriangle('right', top.example, left.example) ?? 0) / right.example, t.id).toBeCloseTo(1, 2);
      t.experiments.forEach(known);
    }
    expect(solveTriangle('left', 5, 0)).toBeNull();
  });

  it('Ideen, Analogien, Merkregeln und Reihen verweisen nur auf vorhandene Versuche', () => {
    for (const i of BIG_IDEAS) for (const [id] of i.thread) known(id);
    for (const a of ANALOGIES) [a.left.experimentId, a.right.experimentId].forEach(known);
    for (const r of MEMORY_RULES) known(r.experimentId);
    for (const s of TEACHING_SERIES) for (const l of s.lessons) known(l.experimentId);
  });
});
