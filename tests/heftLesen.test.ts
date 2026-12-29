import { describe, expect, it } from 'vitest';
import { setzeFormel } from '../heft/src/formelschrift';
import { Formelleser } from '../heft/src/formelleser';
import { runde } from '../heft/src/schrift';

const kern = (t = ''): string => t.replace(/[\s{}]|\\cdot/g, '');
/** Schreibt eine Formel leicht verwackelt, jedes Mal ein wenig anders. */
function schreibe(tex: string, keim: number): number[][] {
  let k = keim * 7919;
  const z = (): number => 0.25 * ((k = (k * 16807) % 2147483647) / 2147483647 - 0.5);
  return setzeFormel(tex)!.zuege.map((q) => {
    const r = runde(q);
    const [a, b, c, d] = [1 + z(), z(), z(), 1 + z()];
    return r.map((_, i) => {
      const j = i - (i % 2);
      const [x, y] = [r[j] - r[0], r[j + 1] - r[1]];
      return 26 * (i % 2 ? r[1] + c * x + d * y : r[0] + a * x + b * y);
    });
  });
}
const leser = new Formelleser();
const treffer = (tex: string, text = ''): number => [1, 2, 3, 4, 5].filter((n) => kern(leser.lies(schreibe(tex, n), undefined, text)?.tex) === kern(tex)).length;

describe('Formeln aus der Handschrift', () => {
  it('hält Klammern zusammen und liest ihren Inhalt für sich', () => {
    for (const tex of ['f(x) = 2', 'h(t) = 5t + 2', 's(t) = v \\cdot t']) expect(treffer(tex), tex).toBeGreaterThanOrEqual(4);
    // Nie rutscht eine Klammer nach oben oder unten
    for (let n = 1; n < 9; n++) expect(leser.lies(schreibe('f(x) = 2x + 4', n))?.tex).not.toMatch(/[_^]\{? ?[()]/);
  });
  it('liest mit Hilfe der Texterkennung auch Hochzahlen, die diese übersieht', () => {
    // So kam es vom iPad zurück: ohne die Hochzahl, das E kyrillisch
    for (const [tex, text] of [['f(x) = 2x^{2} + 4', 'f(x) =2x+4'], ['E = m \\cdot c^{2}', 'Е=m.c'], ['f(x) = x^{3} - 3x', 'f(x) =×3- 3x'], ['F = D \\cdot s', 'F =D•s']])
      expect(treffer(tex, text), tex).toBeGreaterThanOrEqual(4);
  });
  it('bleibt ohne Texterkennung, wie es war', () => {
    const q = schreibe('F = D \\cdot s', 3);
    expect(leser.lies(q, undefined, 'x')?.tex).toBe(leser.lies(q)?.tex);
  });
});
