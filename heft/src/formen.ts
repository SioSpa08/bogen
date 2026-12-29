import type { Strich } from './typen';

/** Hält man den Stift am Ende still, wird aus der Skizze eine saubere Form. Und: Durchkritzeln heißt löschen. */
type P = [number, number];
const punkte = (p: readonly number[]): P[] => Array.from({ length: p.length / 3 }, (_, i) => [p[3 * i], p[3 * i + 1]]);
const weit = (a: P, b: P): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
const abstand = (q: P, a: P, b: P): number => {
  const l = weit(a, b);
  return l ? Math.abs((b[0] - a[0]) * (a[1] - q[1]) - (a[0] - q[0]) * (b[1] - a[1])) / l : weit(q, a);
};
const laenge = (q: readonly P[]): number => q.reduce((s, a, i) => s + (i ? weit(q[i - 1], a) : 0), 0);
/** Ecken eines Linienzugs, kleine Wackler zählen nicht. */
function ecken(q: P[], spiel: number): P[] {
  if (q.length < 3) return q;
  const [a, b] = [q[0], q[q.length - 1]];
  let [wo, max] = [0, 0];
  for (let i = 1; i < q.length - 1; i++) {
    const d = weit(a, b) > spiel ? abstand(q[i], a, b) : weit(q[i], a);
    if (d > max) [wo, max] = [i, d];
  }
  return max <= spiel ? [a, b] : [...ecken(q.slice(0, wo + 1), spiel).slice(0, -1), ...ecken(q.slice(wo), spiel)];
}
/** Fast waagerecht oder senkrecht heißt genau waagerecht oder senkrecht. */
const raste = (a: P, b: P, grad = 5): P => {
  const w = Math.abs(Math.atan2(b[1] - a[1], b[0] - a[0]) * (180 / Math.PI));
  return w < grad || w > 180 - grad ? [b[0], a[1]] : Math.abs(w - 90) < grad ? [a[0], b[1]] : b;
};
const linie = (e: readonly P[]): number[] =>
  e.flatMap((b, i) => {
    if (!i) return [b[0], b[1], 0.5];
    const a = e[i - 1];
    const n = Math.max(1, Math.round(weit(a, b) / 3));
    return Array.from({ length: n }, (_, j) => [a[0] + ((b[0] - a[0]) * (j + 1)) / n, a[1] + ((b[1] - a[1]) * (j + 1)) / n, 0.5]).flat();
  });
const pfeil = (a: P, roh: P): number[] => {
  const b = raste(a, roh);
  const w = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const s = Math.max(9, Math.min(16, weit(a, b) * 0.18));
  const arm = (d: number): P => [b[0] - s * Math.cos(w + d), b[1] - s * Math.sin(w + d)];
  return linie([a, b, arm(0.45), b, arm(-0.45)]);
};

/** Gerade, Pfeil, Kreis, Ellipse, Dreieck, Viereck oder Winkel. `null`, wenn es nichts davon ist. */
export function saubereForm(p: readonly number[]): number[] | null {
  const q = punkte(p);
  const l = laenge(q);
  if (q.length < 6 || l < 30) return null;
  const [a, z] = [q[0], q[q.length - 1]];
  const sehne = weit(a, z);
  const [x1, x2] = [Math.min(...q.map((v) => v[0])), Math.max(...q.map((v) => v[0]))];
  const [y1, y2] = [Math.min(...q.map((v) => v[1])), Math.max(...q.map((v) => v[1]))];
  const diag = Math.hypot(x2 - x1, y2 - y1);
  if (sehne > 0.92 * l && Math.max(...q.map((v) => abstand(v, a, z))) < 0.07 * sehne) return linie([a, raste(a, z)]);
  // Pfeil in einem Zug: gerade bis zur Spitze, dann ein kleiner Haken zurück
  const spitze = q.reduce((b, v, i) => (weit(a, v) > weit(a, q[b]) ? i : b), 0);
  const [schaft, kopf] = [q.slice(0, spitze + 1), q.slice(spitze)];
  const [ls, lk] = [weit(a, q[spitze]), laenge(kopf)];
  if (lk > 7 && lk < 1.1 * ls && laenge(schaft) < 1.09 * ls && Math.max(...kopf.map((v) => weit(v, q[spitze]))) < 0.42 * ls && ls > 34) return pfeil(a, q[spitze]);
  if (sehne < 0.2 * l && diag > 22) {
    const mitte: P = [(x1 + x2) / 2, (y1 + y2) / 2];
    const [rx, ry] = [(x2 - x1) / 2, (y2 - y1) / 2];
    const rund = q.reduce((s, v) => s + Math.abs(Math.hypot((v[0] - mitte[0]) / rx, (v[1] - mitte[1]) / ry) - 1), 0) / q.length;
    let e = ecken([...q, a], 0.09 * diag).slice(0, -1);
    // Der Anfang liegt oft mitten auf einer Seite
    e = e.filter((v, i) => abstand(v, e[(i + e.length - 1) % e.length], e[(i + 1) % e.length]) > 0.08 * diag);
    if (rund < 0.085 || (rund < 0.14 && e.length > 4)) {
      const r = Math.abs(rx - ry) < 0.18 * Math.max(rx, ry) ? [(rx + ry) / 2, (rx + ry) / 2] : [rx, ry];
      const w0 = Math.atan2((a[1] - mitte[1]) / r[1], (a[0] - mitte[0]) / r[0]);
      const n = Math.max(24, Math.round(l / 3.5));
      return Array.from({ length: n + 1 }, (_, i) => [mitte[0] + r[0] * Math.cos(w0 + (2 * Math.PI * i) / n), mitte[1] + r[1] * Math.sin(w0 + (2 * Math.PI * i) / n), 0.5]).flat();
    }
    if (e.length === 4) {
      const gerade = e.every((v, i) => {
        const w = e[(i + 1) % 4];
        return Math.min(Math.abs(v[0] - w[0]), Math.abs(v[1] - w[1])) < 0.24 * weit(v, w);
      });
      return linie(gerade ? [[x1, y1], [x2, y1], [x2, y2], [x1, y2], [x1, y1]] : [...e, e[0]]);
    }
    if (e.length === 3) {
      const g = [e[0], raste(e[0], e[1]), e[2]];
      return linie([...g, g[0]]);
    }
    return null;
  }
  // Zwei gerade Stücke: Achsenkreuz oder Winkel
  const e = ecken(q, 0.05 * diag);
  if (e.length !== 3 || Math.min(weit(e[0], e[1]), weit(e[1], e[2])) < 0.18 * l || Math.max(...q.map((v) => Math.min(abstand(v, e[0], e[1]), abstand(v, e[1], e[2])))) > 0.06 * diag) return null;
  return linie([raste(e[1], e[0], 8), e[1], raste(e[1], e[2], 8)]);
}

/** Hin und her über etwas Geschriebenes: Das soll weg. */
export function istGekritzel(s: Strich): boolean {
  const q = punkte(s.p);
  if (q.length < 20) return false;
  const [b, h] = [0, 1].map((k) => Math.max(...q.map((v) => v[k])) - Math.min(...q.map((v) => v[k])));
  if (Math.max(b, h) < 22 || laenge(q) < 4.5 * Math.hypot(b, h)) return false;
  // Umkehren auf der längeren Seite, jedes Mal über einen guten Teil der Breite
  const k = b >= h ? 0 : 1;
  const weitGenug = 0.45 * Math.max(b, h);
  let [kehren, letzte, richtung] = [0, q[0][k], 0];
  for (const v of q) {
    const d = v[k] - letzte;
    if (richtung === 0 ? Math.abs(d) > weitGenug : d * richtung < -weitGenug) {
      if (richtung) kehren++;
      richtung = Math.sign(d);
      letzte = v[k];
    } else if (d * richtung > 0) letzte = v[k];
  }
  return kehren >= 4;
}
