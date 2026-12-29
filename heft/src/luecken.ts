import type { Blatt } from './blatt';
import { mach } from './dom';
import { spuere } from './huelle';
import { ploppe } from './regung';
import { RAND, type Seite } from './typen';
import { spanne } from './wiederholen';

type Kiste = [number, number, number, number];

/** Was in den Notizen mit dem Marker angestrichen ist. Übereinander gemalte Striche zählen als eine Stelle. */
export function luecken(s: Seite): Kiste[] {
  const aus: Kiste[] = [];
  const alle = s.dinge.flatMap((d): Kiste[] => (d.t === 's' && d.mit === 'marker' ? [spanne(d)] : [])).map(([a, b, c, d]): Kiste => [a - 8, b - 11, c + 8, d + 11]);
  for (const k of alle.filter(([a, , c]) => (a + c) / 2 > RAND)) {
    let neu = k;
    for (let i = aus.length - 1; i >= 0; i--) {
      const q = aus[i];
      if (q[0] < neu[2] && q[2] > neu[0] && q[1] + 6 < neu[3] && q[3] - 6 > neu[1]) {
        neu = [Math.min(q[0], neu[0]), Math.min(q[1], neu[1]), Math.max(q[2], neu[2]), Math.max(q[3], neu[3])];
        aus.splice(i, 1);
      }
    }
    aus.push(neu);
  }
  return aus.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}

/** Deckt alles Angestrichene einzeln zu. Ein Tipp zeigt es wieder. */
export class Luecken {
  private readonly teile: Array<{ k: Kiste; el: HTMLButtonElement }>;
  constructor(private readonly blatt: Blatt, fertig: () => void) {
    this.teile = luecken(blatt.seite).map((k, i) => {
      const el = mach('button', 'luecke');
      el.setAttribute('aria-label', `Lücke ${i + 1} aufdecken`);
      el.onclick = () => {
        spuere('tick');
        el.classList.add('auf');
        el.disabled = true;
        if (this.teile.every((t) => t.el.disabled)) fertig();
      };
      blatt.el.append(el);
      ploppe(el);
      return { k, el };
    });
    this.stelle();
  }
  stelle(): void {
    const q = this.blatt.skala;
    for (const { k, el } of this.teile) Object.assign(el.style, { left: `${k[0] * q}px`, top: `${k[1] * q}px`, width: `${(k[2] - k[0]) * q}px`, height: `${(k[3] - k[1]) * q}px` });
  }
  weg(): void {
    for (const t of this.teile) t.el.remove();
  }
}
