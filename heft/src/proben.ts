import type { Glyphe } from './schrift';
import { KARO, type Strich } from './typen';

/** Vier Bögen. Pro Zeichen drei Felder, denn wer dreimal schreibt, bekommt drei Fassungen, die sich abwechseln. */
export const BOEGEN = [
  { name: 'Klein', zeichen: 'abcdefghijklmnopqrstuvwxyzäöüß', probe: 'zwölf boxkämpfer jagen viktor quer über den großen deich' },
  { name: 'Groß', zeichen: 'ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ', probe: 'Ohm Volt Newton Joule Watt Hertz Pascal Coulomb' },
  { name: 'Zahlen', zeichen: '0123456789+−=·/(),.:?!%°<>≈→', probe: '$F = 12{,}5 \\cdot 10^{-7} + \\frac{48}{3}$ (96 %)' },
  { name: 'Griechisch', zeichen: 'αβγδεηθλμνπρστφψωΔΦΨΩΣ∞ħ∂', probe: '$\\lambda = \\frac{h}{p} \\quad \\omega = 2\\pi \\cdot f \\quad U = -N \\cdot \\frac{\\Delta \\Phi}{\\Delta t}$' },
] as const;

const KOPF = 2 * KARO;
const REIHE = 5 * KARO;
const PRO_ZEILE = 4;
export const [ZELLE_B, ZELLE_H] = [3 * KARO, 4 * KARO];
const BLOCK = 10.5 * KARO;
/** Zwei Kästchen hoch schreiben heißt: ein Großbuchstabe reicht von Linie zu Linie. */
export const EINHEITEN = 21 / (2 * KARO);

/** Eine Probe merkt sich, in welchem Feld sie steht und wo dort. */
export interface Probe extends Glyphe {
  zelle: number;
  dx: number;
}

export interface Zelle {
  zeichen: string;
  zelle: number;
  x: number;
  y: number;
}
export function zellen(bogen: number): Zelle[] {
  return [...BOEGEN[bogen].zeichen].flatMap((zeichen, i) =>
    [0, 1, 2].map((zelle) => ({ zeichen, zelle, x: (i % PRO_ZEILE) * BLOCK + 1.25 * KARO + zelle * ZELLE_B, y: KOPF + Math.floor(i / PRO_ZEILE) * REIHE }))
  );
}
export const bogenHoehe = (bogen: number): number => KOPF + Math.ceil(BOEGEN[bogen].zeichen.length / PRO_ZEILE) * REIHE + KARO;

/** Lässt Punkte weg, die auf einer Linie liegen. Die Schrift bleibt gleich, braucht aber nur einen Bruchteil des Platzes. */
export function duenne(p: number[], grob = 0.3): number[] {
  const n = p.length / 2;
  if (n < 3) return p;
  const [ax, ay, bx, by] = [p[0], p[1], p[2 * n - 2], p[2 * n - 1]];
  const l = Math.hypot(bx - ax, by - ay);
  let [wo, weit] = [0, 0];
  for (let i = 1; i < n - 1; i++) {
    const [x, y] = [p[2 * i], p[2 * i + 1]];
    const d = l ? Math.abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / l : Math.hypot(x - ax, y - ay);
    if (d > weit) [wo, weit] = [i, d];
  }
  if (weit <= grob) return [ax, ay, bx, by];
  return [...duenne(p.slice(0, 2 * wo + 2), grob).slice(0, -2), ...duenne(p.slice(2 * wo), grob)];
}

/** Macht aus den Strichen in einem Feld einen Buchstaben im Maß der Vorlage: Grundlinie bei 9. */
export function probeAus(striche: readonly Strich[], z: Zelle): Probe | null {
  const zuege = striche.map((s) => {
    const q: number[] = [];
    for (let i = 0; i < s.p.length; i += 3) q.push((s.p[i] - z.x) * EINHEITEN, (s.p[i + 1] - z.y - 3 * KARO) * EINHEITEN + 9);
    return duenne(q);
  });
  const xs = zuege.flatMap((q) => q.filter((_, i) => i % 2 === 0));
  if (!xs.length) return null;
  const dx = Math.min(...xs);
  const r = (v: number): number => Math.round(v * 100) / 100;
  return { zelle: z.zelle, dx: r(dx), w: r(Math.max(1, Math.max(...xs) - dx)), zuege: zuege.map((q) => q.map((v, i) => r(i % 2 ? v : v - dx))) };
}
