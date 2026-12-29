import { eingabe, KLASSEN } from './zeichennetz';
import GEWICHTE from './zeichennetz.json';

/** Rechnet das kleine Netz aus `zeichennetz.json`. Die Gewichte liegen als Bytes vor, je Spalte mit einer Skala. */
let netz: { a: Float32Array; b: Float32Array } | null = null;
const entpacke = (p: { s: number[]; w: string }): Float32Array => {
  const roh = atob(p.w);
  return Float32Array.from({ length: roh.length }, (_, i) => ((roh.charCodeAt(i) << 24) >> 24) * p.s[i % p.s.length]);
};

/** Wie wahrscheinlich ist jede Klasse aus `GRUPPEN`? Die letzte heißt „kein einzelnes Zeichen“. */
export function wahrscheinlich(zuege: ReadonlyArray<readonly number[]>): Float32Array {
  netz ??= { a: entpacke(GEWICHTE.a), b: entpacke(GEWICHTE.b) };
  const { a, b } = netz;
  const x = eingabe(zuege);
  const M = GEWICHTE.mitte;
  const h = Float32Array.from(GEWICHTE.ab);
  for (let i = 0; i < x.length; i++) {
    const v = x[i];
    if (v) for (let j = 0, o = i * M; j < M; j++) h[j] += v * a[o + j];
  }
  const z = Float32Array.from(GEWICHTE.bb);
  for (let j = 0; j < M; j++) {
    const v = h[j];
    if (v > 0) for (let k = 0, o = j * KLASSEN; k < KLASSEN; k++) z[k] += v * b[o + k];
  }
  const max = Math.max(...z);
  let summe = 0;
  for (let k = 0; k < KLASSEN; k++) summe += z[k] = Math.exp(z[k] - max);
  for (let k = 0; k < KLASSEN; k++) z[k] /= summe;
  return z;
}
