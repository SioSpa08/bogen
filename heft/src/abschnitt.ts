import type { Ding, Strich } from './typen';
import { spanne } from './wiederholen';

type Kiste = readonly [number, number, number, number];
/** Der Abschnitt unter dem Finger: alles, was nah genug beieinander steht. */
export function abschnitt(dinge: readonly Ding[], x: number, y: number): Strich[] {
  const s = dinge.filter((d): d is Strich => d.t === 's' && d.mit !== 'marker' && !d.frage).map((d) => ({ d, k: spanne(d) }));
  const nah = (k: Kiste, [a, b, c, e]: Kiste, dx: number, dy: number): boolean => k[0] - dx < c && k[2] + dx > a && k[1] - dy < e && k[3] + dy > b;
  const lang = (k: Kiste): boolean => (k[2] - k[0] > 150 && k[3] - k[1] < 0.12 * (k[2] - k[0])) || (k[3] - k[1] > 110 && k[2] - k[0] < 0.12 * (k[3] - k[1]));
  const drin = s.filter((q) => nah(q.k, [x, y, x, y], 16, 16));
  if (!drin.length) return [];
  const offen = new Set(s.filter((q) => !drin.includes(q)));
  for (let i = 0; i < drin.length; i++)
    for (const q of offen)
      // Tabellenlinien und Achsen halten auch zusammen, was weiter weg steht
      if (nah(drin[i].k, q.k, 26, 9) || ((lang(drin[i].k) || lang(q.k)) && nah(drin[i].k, q.k, 26, 48))) {
        offen.delete(q);
        drin.push(q);
      }
  return s.filter((q) => drin.includes(q)).map((q) => q.d);
}
