import { formelSatz, kopfHoehe } from '../src/malen';
import { neueSeite } from '../src/speicher';
import { type Ding, KARO, RAND, type Seite } from '../src/typen';
import { tagIn } from '../src/wiederholen';

/** Zwei beschriebene Seiten, nur zum Testen. In der App startet das Heft leer. */
export async function beispiele(): Promise<Seite[]> {
  const { wellen, ebene } = (await import('./beispiel.json')).default as unknown as Record<'wellen' | 'ebene', Ding[]>;
  // Die Schrift ist ab der Unterkante des Kopfs gemessen
  const ab = (dinge: Ding[], kopf: number): Ding[] => dinge.map((d) => (d.t === 's' ? { ...d, p: d.p.map((v, i) => (i % 3 === 1 ? Math.round((v + kopf) * 10) / 10 : v)) } : d));
  const a = neueSeite('Wellen', 'mitschrift', 'Stehende Wellen');
  const tex = '\\lambda_n = \\frac{2 \\cdot L}{n} \\quad (n = 1, 2, 3, \\dots)';
  const satz = await formelSatz(tex);
  a.dinge = [...ab(wellen, a.kopf), { t: 'f', x: RAND + KARO, y: a.kopf + 16.5 * KARO, w: Math.ceil(satz.w), h: Math.ceil(satz.h), tex }];
  a.faellig = tagIn(0);
  const b = neueSeite('Mechanik', 'aufgabe', 'Schiefe Ebene');
  b.aufgabe = {
    text: 'Ein Schlitten ($m = 12\\,\\text{kg}$) rutscht ohne Reibung einen Hang mit $\\alpha = 20^\\circ$ hinunter. Wie stark wird er beschleunigt?',
    loesung: [
      { label: 'Kraft den Hang hinunter', latex: 'F_{\\text{H}} = m \\cdot g \\cdot \\sin\\alpha' },
      { label: 'Sie beschleunigt den Schlitten', latex: 'm \\cdot a = m \\cdot g \\cdot \\sin\\alpha' },
      { label: 'Einsetzen', latex: 'a = 9{,}81\\,\\frac{\\text{m}}{\\text{s}^2} \\cdot \\sin 20^\\circ = 3{,}4\\,\\frac{\\text{m}}{\\text{s}^2}' },
    ],
  };
  b.kopf = await kopfHoehe(b);
  b.dinge = ab(ebene, b.kopf);
  b.geaendert -= 1;
  return [a, b];
}
