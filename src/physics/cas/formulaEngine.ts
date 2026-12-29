import type { FormulaEntry } from '../curriculum/catalogTypes';
import { gleichwertig, groessen, rechne, umstellen } from './umstellen';

export interface SolveResult {
  targetSymbol: string;
  originalLatex: string;
  solvedLatex: string;
  steps: Array<{ label: string; op?: string; latex: string }>;
  /** `false`: Diese Formel lässt sich nicht eindeutig nach der Größe umstellen. */
  solved: boolean;
}

const symbole = (entry: FormulaEntry): string[] => entry.variables.map((v) => v.symbol);

/** Löst eine Formel nach einer Größe auf, mit den Schritten, die man auch auf Papier schreiben würde. */
export function solveFormulaForVariable(entry: FormulaEntry, targetSymbol: string): SolveResult {
  const start = { label: 'Ausgangsgleichung', latex: entry.latex };
  const manual = entry.manualSteps?.[targetSymbol];
  const weg = umstellen(entry.latex, targetSymbol, symbole(entry));
  const solvedLatex = entry.rearrangements?.[targetSymbol] ?? weg?.latex;
  const basis = { targetSymbol, originalLatex: entry.latex };
  if (!solvedLatex) return { ...basis, solvedLatex: entry.latex, steps: [start], solved: false };

  const schritte = manual?.length ? manual : (weg?.schritte ?? []);
  const ende = `Nach $${targetSymbol}$ aufgelöst`;
  if (!schritte.length) {
    const schon = solvedLatex.replace(/\s/g, '') === entry.latex.replace(/\s/g, '');
    return {
      ...basis,
      solvedLatex,
      steps: schon ? [{ label: `Steht schon nach $${targetSymbol}$ aufgelöst da`, latex: entry.latex }] : [start, { label: ende, latex: solvedLatex }],
      solved: true,
    };
  }
  return {
    ...basis,
    solvedLatex,
    steps: [
      start,
      ...schritte.map((q, i) => (i === schritte.length - 1 ? { label: ende, op: q.op, latex: solvedLatex } : { label: `Schritt ${i + 1}`, op: q.op, latex: q.latex })),
    ],
    solved: true,
  };
}

/** Rechnet eine umgestellte Formel mit SI-Werten aus. Naturkonstanten sind bekannt, eigene Eingaben gehen vor. */
export function evaluateFormulaNumeric(
  solvedLatex: string,
  siValuesBySymbol: Record<string, number>,
  constantsMap: Record<string, number>
): number | null {
  return rechne(solvedLatex, { ...konstanten(constantsMap), ...siValuesBySymbol });
}

function konstanten(k: Record<string, number>): Record<string, number> {
  const h = k.h ?? 6.62607015e-34;
  return {
    '\\varepsilon_0': k.epsilon0 ?? 8.8541878128e-12,
    '\\mu_0': k.mu0 ?? 1.25663706212e-6,
    'm_{\\text{e}}': k.m_e ?? 9.1093837015e-31,
    m_e: k.m_e ?? 9.1093837015e-31,
    'm_{\\text{p}}': k.m_p ?? 1.67262192369e-27,
    m_p: k.m_p ?? 1.67262192369e-27,
    e: k.e ?? 1.602176634e-19,
    h,
    '\\hbar': h / (2 * Math.PI),
    'k_{\\text{B}}': 1.380649e-23,
    c: k.c ?? 2.99792458e8,
    g: k.g ?? 9.81,
    G: k.G ?? 6.6743e-11,
  };
}

/** Eingaben für den Rechner. Was die Formel braucht, aber in der Liste der Größen fehlt, kommt dazu. */
export function calculatorInputs(entry: FormulaEntry, solvedLatex: string, target: string): Array<{ symbol: string; label: string; unit: string; angle: boolean }> {
  const { alle, winkel } = groessen(solvedLatex, symbole(entry));
  const liste = entry.variables.filter((v) => v.symbol !== target);
  const bekannt = new Set([...symbole(entry), ...Object.keys(konstanten({}))]);
  return [
    ...liste.map((v) => ({ ...v, angle: v.unit === '°' && winkel.includes(v.symbol) })),
    ...alle.filter((s) => !bekannt.has(s)).map((symbol) => ({ symbol, label: '', unit: winkel.includes(symbol) ? '°' : '', angle: winkel.includes(symbol) })),
  ];
}

/** Prüft eine selbst umgestellte Formel. Es zählt der Wert, nicht die Schreibweise. */
export function checkStudentFormulaEquivalence(
  userLatex: string,
  expectedLatex: string,
  symbols: readonly string[] = []
): { correct: boolean; feedback: string } {
  if (!userLatex.trim()) return { correct: false, feedback: 'Gib zuerst deine umgestellte Formel ein.' };
  switch (gleichwertig(userLatex, expectedLatex, symbols)) {
    case true:
      return { correct: true, feedback: 'Richtig, das ist dieselbe Formel.' };
    case false:
      return { correct: false, feedback: 'Noch nicht richtig. Schau auf Zähler und Nenner, Vorzeichen und Wurzeln.' };
    default:
      return { correct: false, feedback: 'Das konnte ich nicht lesen. Prüfe Klammern und Bruchstriche.' };
  }
}
