/**
 * Ein kleines Netz, das einzelne handgeschriebene Zeichen erkennt. Es läuft ganz auf dem Gerät.
 * Trainiert wird es mit `heft/training`, die Gewichte liegen in `zeichennetz.json`.
 */
type Zug = readonly number[];

const G = 8;
const RICHTUNGEN = 4;
/** Richtungen und Enden der Striche auf einem groben Raster, dazu Seitenverhältnis, Strichzahl und Länge. */
export const EIN = G * G * (RICHTUNGEN + 1) + 7;

/** Zeichen, die sich nur durch Größe oder Lage unterscheiden, sind für das Netz dasselbe. */
export const GRUPPEN = [
  '0oO°', '1lI', '2', '3', '4', '5', '6', '7', '8', '9', 'a', 'b', 'cC', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'kK', 'm', 'n', 'pPρ', 'q', 'r', 'sS', 't', 'uU', 'vVν', 'wW', 'xX', 'y', 'Y', 'zZ',
  'A', 'B', 'D', 'E', 'F', 'G', 'H', 'J', 'L', 'M', 'N', 'Q', 'R', 'T',
  'α', 'β', 'γ', 'δ', 'ε', 'η', 'θ', 'λ', 'μ', 'π', 'σ', 'τ', 'φ', 'ψ', 'ω', 'Δ', 'Φ', 'Ψ', 'Ω', 'Σ', '∞', 'ħ', '∂', '+', '/', '(', ')', '<', '>', '≈', '→', '∫',
] as const;
/** Die letzte Klasse heißt „kein einzelnes Zeichen“: zwei halbe, ein Stück oder Gekritzel. */
export const KLASSEN = GRUPPEN.length + 1;
export const KLASSE = new Map<string, number>(GRUPPEN.flatMap((g, i) => [...g].map((c) => [c, i] as const)));

export function eingabe(zuege: readonly Zug[], aus = new Float32Array(EIN)): Float32Array {
  aus.fill(0);
  let [l, r, o, u] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const q of zuege)
    for (let i = 0; i < q.length; i += 2) {
      l = Math.min(l, q[i]);
      r = Math.max(r, q[i]);
      o = Math.min(o, q[i + 1]);
      u = Math.max(u, q[i + 1]);
    }
  const s = 1 / Math.max(r - l, u - o, 1e-6);
  const [mx, my] = [(l + r) / 2, (o + u) / 2];
  const setz = (ebene: number, x: number, y: number, w: number): void => {
    const [gx, gy] = [(x + 0.5) * (G - 1), (y + 0.5) * (G - 1)];
    const [ix, iy] = [Math.max(0, Math.min(G - 2, Math.floor(gx))), Math.max(0, Math.min(G - 2, Math.floor(gy)))];
    const [fx, fy] = [gx - ix, gy - iy];
    const b = ebene * G * G + iy * G + ix;
    aus[b] += w * (1 - fx) * (1 - fy);
    aus[b + 1] += w * fx * (1 - fy);
    aus[b + G] += w * (1 - fx) * fy;
    aus[b + G + 1] += w * fx * fy;
  };
  let lang = 0;
  for (const q of zuege) {
    for (let i = 2; i < q.length; i += 2) {
      const [ax, ay, bx, by] = [(q[i - 2] - mx) * s, (q[i - 1] - my) * s, (q[i] - mx) * s, (q[i + 1] - my) * s];
      const d = Math.hypot(bx - ax, by - ay);
      if (!d) continue;
      lang += d;
      // Die Richtung zählt ohne Vorzeichen, denn manche schreiben von unten nach oben
      const w = ((Math.atan2(by - ay, bx - ax) / Math.PI + 1) % 1) * RICHTUNGEN;
      const [r0, f] = [Math.floor(w) % RICHTUNGEN, w - Math.floor(w)];
      const n = Math.max(1, Math.ceil(d / 0.04));
      for (let j = 0; j < n; j++) {
        const t = (j + 0.5) / n;
        const [x, y] = [ax + (bx - ax) * t, ay + (by - ay) * t];
        setz(r0, x, y, (d / n) * (1 - f) * 7);
        setz((r0 + 1) % RICHTUNGEN, x, y, (d / n) * f * 7);
      }
    }
    setz(RICHTUNGEN, (q[0] - mx) * s, (q[1] - my) * s, 1);
    setz(RICHTUNGEN, (q[q.length - 2] - mx) * s, (q[q.length - 1] - my) * s, 1);
  }
  const voll = G * G * (RICHTUNGEN + 1);
  for (let i = 0; i < voll; i++) aus[i] = aus[i] / (0.6 + aus[i]);
  aus[voll] = Math.max(-1.5, Math.min(1.5, Math.log(((r - l) * s + 0.1) / ((u - o) * s + 0.1))));
  aus[voll + 1] = Math.min(2, lang / 3);
  for (let i = 0; i < 4; i++) aus[voll + 2 + i] = zuege.length === i + 1 || (i === 3 && zuege.length > 4) ? 1 : 0;
  aus[voll + 6] = 1;
  return aus;
}
