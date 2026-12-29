/** Ein Messpunkt des Stifts, wie ihn das Gerät meldet. */
export interface Mess {
  x: number;
  y: number;
  t: number;
}

/**
 * Das iPad schickt mit jeder Bewegung auch Messpunkte, die schon im Paket davor waren. Trägt man sie noch einmal ein,
 * läuft die Linie ein Stück zurück und wird zittrig. Zurück kommt, ab welcher Stelle das Paket wirklich neu ist.
 */
export function abWannNeu(alt: readonly Mess[], paket: readonly Mess[]): number {
  const letzter = alt[alt.length - 1];
  if (!letzter) return 0;
  const da = (a: Mess, b: Mess): boolean => Math.abs(a.x - b.x) < 0.15 && Math.abs(a.y - b.y) < 0.15;
  // Am sichersten ist die Uhrzeit, aber nur, wenn jeder Punkt seine eigene hat. Zur selben Zeit an einem anderen Ort ist er neu
  let ab = 0;
  if (paket.every((q, i) => !i || q.t > paket[i - 1].t)) while (ab < paket.length && (paket[ab].t < letzter.t || (paket[ab].t === letzter.t && da(paket[ab], letzter)))) ab++;
  const rest = paket.length - ab;
  // Sonst zählt der Ort: Beginnt das Paket mit genau dem Ende von vorhin?
  for (let k = Math.min(alt.length, rest); k > 0; k--) {
    if (alt.slice(-k).every((q, i) => da(q, paket[ab + i]))) return ab + k;
  }
  return ab;
}

/** Heilt Striche, in denen solche Punkte schon doppelt stehen. Wo nichts doppelt ist, bleibt alles genau, wie es war. */
export function ohneDoppelte(p: readonly number[]): number[] {
  const aus: number[] = [];
  const n = p.length / 3;
  for (let i = 0; i < n; ) {
    const m = aus.length / 3;
    let k = 0;
    if (m > 2) {
      const [ax, ay] = [aus[3 * m - 3] - aus[3 * m - 6], aus[3 * m - 2] - aus[3 * m - 5]];
      const [bx, by] = [p[3 * i] - aus[3 * m - 3], p[3 * i + 1] - aus[3 * m - 2]];
      // Nur wo die Linie plötzlich zurückspringt, kann ein altes Paket beginnen
      if (ax * bx + ay * by < 0)
        for (let j = Math.min(16, m, n - i); j > 1 && !k; j--) {
          let summe = 0;
          let max = 0;
          for (let q = 0; q < j; q++) {
            const d = Math.hypot(aus[3 * (m - j + q)] - p[3 * (i + q)], aus[3 * (m - j + q) + 1] - p[3 * (i + q) + 1]);
            summe += d;
            max = Math.max(max, d);
          }
          if (summe / j < 0.22 && max < 0.6) k = j;
        }
    }
    if (k) i += k;
    else {
      aus.push(p[3 * i], p[3 * i + 1], p[3 * i + 2]);
      i++;
    }
  }
  return aus;
}
