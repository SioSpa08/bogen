import { describe, expect, it } from 'vitest';
import { formelListe } from '../heft/src/formelliste';
import { setzeFormel } from '../heft/src/formelschrift';

describe('Formelsammlung', () => {
  const liste = formelListe();
  it('hat zu jedem Thema Formeln und lässt ausgerechnete Zahlen weg', () => {
    expect(liste.length).toBeGreaterThan(180);
    expect(new Set(liste.map((e) => e.thema))).toEqual(new Set(['Mechanik', 'Elektrizität', 'Wellen', 'Quanten', 'Atome', 'Wärme', 'Analysis', 'Vektoren', 'Wahrscheinlichkeit']));
    expect(liste.filter((e) => /19\{,\}6|9\{,\}1 \\cdot/.test(e.tex))).toEqual([]);
  });
  it('kann jede Formel in Handschrift zeigen', () => {
    expect(liste.filter((e) => !setzeFormel(e.tex)).map((e) => e.tex)).toEqual([]);
  });
  it('findet eine Formel über Thema, Frage und Bemerkung', () => {
    const finde = (w: string): number => liste.filter((e) => e.worte.includes(w)).length;
    for (const w of ['reibung', 'halbwertszeit', 'bremsweg', 'ableitung', 'photon']) expect(finde(w), w).toBeGreaterThan(0);
  });
});
