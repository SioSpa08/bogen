import { describe, expect, it } from 'vitest';
import { calculatorInputs, checkStudentFormulaEquivalence, evaluateFormulaNumeric, solveFormulaForVariable } from '../src/physics/cas/formulaEngine';
import { stimmt, umstellen, zeichen } from '../src/physics/cas/umstellen';
import { ALL_FORMULAS } from '../src/physics/curriculum/catalog';

const nackt = (s: string): string => s.replace(/\s/g, '');

describe('Formeln umstellen', () => {
  it('löst jede Formel wirklich nach der Größe auf oder sagt, dass es nicht geht', () => {
    let geloest = 0;
    const offen: string[] = [];
    for (const f of ALL_FORMULAS) {
      const namen = f.variables.map((v) => v.symbol);
      for (const v of namen) {
        const r = solveFormulaForVariable(f, v);
        if (!r.solved) {
          offen.push(`${f.id}: ${v}`);
          continue;
        }
        geloest++;
        expect(nackt(r.solvedLatex.split('=')[0]), `${f.id} nach ${v}`).toBe(nackt(v));
        // Die Probe mit Zahlen: false hieße, die Umstellung ist falsch
        expect(stimmt(f.latex, r.solvedLatex, namen), `${f.id}: ${r.solvedLatex}`).not.toBe(false);
      }
    }
    expect(geloest).toBeGreaterThanOrEqual(642);
    // Summen, Ungleichungen und Formeln mit zwei Lösungen
    expect(offen.length, offen.join('\n')).toBeLessThanOrEqual(16);
  });

  it('nennt die Größen in der Liste genauso wie in der Formel', () => {
    const anders = ALL_FORMULAS.flatMap((f) => {
      const namen = f.variables.map((v) => v.symbol);
      return namen.filter((n) => (zeichen(f.latex, n, namen) ?? n) !== n).map((n) => `${f.id}: ${n}`);
    });
    expect(anders).toEqual([]);
  });

  it.each([
    ['s = \\frac{1}{2} \\cdot a \\cdot t^2', 't', 't = \\sqrt{\\frac{2 \\cdot s}{a}}'],
    ['T = 2 \\pi \\sqrt{\\frac{m}{D}}', 'D', 'D = \\frac{4 \\cdot m \\cdot \\pi^{2}}{T^{2}}'],
    ['N = N_0 \\cdot e^{-\\lambda \\cdot t}', 't', 't = -\\frac{\\ln\\left(\\frac{N}{N_0}\\right)}{\\lambda}'],
    ['\\frac{1}{f} = \\frac{1}{g} + \\frac{1}{b}', 'b', 'b = \\frac{1}{\\frac{1}{f} - \\frac{1}{g}}'],
  ])('%s nach %s', (latex, x, ergebnis) => {
    expect(umstellen(latex, x, [x])?.latex).toBe(ergebnis);
  });

  it('erkennt richtige Antworten in anderer Schreibweise und falsche als falsch', () => {
    const soll = 'v_1 = \\frac{A_2 \\cdot v_2}{A_1}';
    expect(checkStudentFormulaEquivalence('v_1=\\frac{v_2A_2}{A_1}', soll).correct).toBe(true);
    expect(checkStudentFormulaEquivalence('v_2 \\cdot A_2 / A_1', soll).correct).toBe(true);
    // Vertauschte Indizes galten früher als richtig
    expect(checkStudentFormulaEquivalence('v_1 = \\frac{A_1 \\cdot v_2}{A_2}', soll).correct).toBe(false);
    expect(checkStudentFormulaEquivalence('\\frac{', soll).correct).toBe(false);
  });

  it('rechnet mit Zahlen und fragt nach allem, was die Formel braucht', () => {
    expect(evaluateFormulaNumeric('r = \\frac{m \\cdot v}{q \\cdot B}', { m: 9.109e-31, v: 8.8e6, q: 1.602e-19, B: 1.4e-3 }, {})).toBeCloseTo(0.03574, 4);
    const fluss = ALL_FORMULAS.find((f) => f.id === 'em-flux')!;
    const r = solveFormulaForVariable(fluss, 'B');
    expect(calculatorInputs(fluss, r.solvedLatex, 'B').map((v) => [v.symbol, v.angle])).toContainEqual(['\\alpha', true]);
  });
});
