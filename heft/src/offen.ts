import { type Ding, KARO, RAND, type Seite, type Strich } from './typen';
import { spanne } from './wiederholen';

/** Offene Fragen: Ein Kästchen an der Randlinie heißt „Das ist mir noch nicht klar“. */
type Kiste = readonly [number, number, number, number];
const kiste = (d: Ding): Kiste => (d.t === 's' ? spanne(d) : [d.x, d.y, d.x + d.w, d.y + d.h]);
const frei = (dinge: readonly Ding[], [a, b, c, d]: Kiste, luft: number): boolean =>
  dinge.every((q) => {
    const [e, f, g, h] = kiste(q);
    return g < a - luft || e > c + luft || h < b - luft || f > d + luft;
  });

/** Alle anderthalb Punkte eine Stelle, damit auch schnell gezogene Striche lückenlos sind. */
function* stellen({ p }: Strich): Generator<[number, number]> {
  yield [p[0], p[1]];
  for (let i = 3; i < p.length; i += 3) {
    const [dx, dy] = [p[i] - p[i - 3], p[i + 1] - p[i - 2]];
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 1.5));
    for (let j = 1; j <= n; j++) yield [p[i - 3] + (dx * j) / n, p[i - 2] + (dy * j) / n];
  }
}

/** Ergeben die Striche zusammen ein kleines Viereck? `streng` verlangt schärfere Ecken, damit kein O und keine 0 dazu wird. */
function viereck(striche: readonly Strich[], streng: boolean): Kiste | null {
  const k = striche.map(spanne);
  const [x1, y1, x2, y2] = [Math.min(...k.map((q) => q[0])), Math.min(...k.map((q) => q[1])), Math.max(...k.map((q) => q[2])), Math.max(...k.map((q) => q[3]))];
  const [b, h] = [x2 - x1, y2 - y1];
  if (Math.min(b, h) < 0.45 * KARO || Math.max(b, h) > 1.7 * KARO || Math.max(b, h) > 1.6 * Math.min(b, h)) return null;
  const d = (b + h) / 2;
  const alle = striche.flatMap((s) => [...stellen(s)]);
  const bis = (x: number, y: number): number => Math.min(...alle.map((q) => Math.hypot(q[0] - x, q[1] - y)));
  // Ein Kreis kommt den Ecken nie so nah
  const ecken = [bis(x1, y1), bis(x2, y1), bis(x2, y2), bis(x1, y2)];
  if (Math.max(...ecken) > 0.2 * d || ecken.reduce((s, v) => s + v, 0) > (streng ? 0.36 : 0.52) * d) return null;
  // Jede Seite ist ganz da, und in der Mitte steht nichts
  for (const t of [0.2, 0.35, 0.5, 0.65, 0.8]) for (const [x, y] of [[x1 + t * b, y1], [x1 + t * b, y2], [x1, y1 + t * h], [x2, y1 + t * h]]) if (bis(x, y) > 0.16 * d) return null;
  const innen = alle.filter(([x, y]) => Math.min(x - x1, x2 - x, y - y1, y2 - y) > 0.25 * d).length;
  return innen < 0.06 * alle.length ? [x1, y1, x2, y2] : null;
}

/** Ein sauberes Kästchen genau in einem Karo, ein wenig von Hand. */
function kaestchen(x: number, y: number): Strich {
  const e = [[0.13, 0.14], [0.885, 0.12], [0.87, 0.88], [0.12, 0.885], [0.13, 0.14]].map(([a, b]) => [x + a * KARO, y + b * KARO]);
  const p: number[] = [];
  e.forEach(([a, b], i) => {
    const [c, d] = e[i - 1] ?? [a, b];
    for (let j = i ? 1 : 6; j <= 6; j++) p.push(Math.round((c + ((a - c) * j) / 6) * 100) / 100, Math.round((d + ((b - d) * j) / 6) * 100) / 100, 0.5);
  });
  return { t: 's', mit: 'bleistift', glatt: true, frage: 'offen', p };
}

/**
 * Hat der letzte Strich an der Randlinie ein Kästchen fertig gemacht? Man darf es in einem Zug oder in bis zu vier Strichen malen.
 * Zurück kommen die eigenen Striche und das saubere Kästchen, das an ihre Stelle tritt.
 */
export function alsFrage(s: Seite): { statt: Strich[]; frage: Strich } | null {
  const statt: Strich[] = [];
  for (let i = s.dinge.length - 1; i >= 0 && statt.length < 4; i--) {
    const d = s.dinge[i];
    if (d.t !== 's' || d.mit === 'marker' || d.frage || d.korrektur) return null;
    statt.push(d);
    const grob = kiste(d);
    const x = (grob[0] + grob[2]) / 2;
    // Weiter links stehen Fragen und auf Aufgabenseiten die Skizze, weiter rechts beginnt die Schrift
    if (x < RAND - 3 * KARO || x > RAND + 1.6 * KARO) return null;
    const k = viereck(statt, x > RAND);
    if (!k) continue;
    const [xm, ym] = [(k[0] + k[2]) / 2, (k[1] + k[3]) / 2];
    const rest = s.dinge.slice(0, i);
    // Direkt unter einem anderen Kästchen darf eins stehen, neben Schrift nicht
    const schrift = rest.filter((q) => q.t !== 's' || !q.frage);
    if (xm < RAND - (s.art === 'aufgabe' ? 1.6 : 2.6) * KARO || xm > RAND + 0.9 * KARO || ym < s.kopf || !frei(schrift, k, 0.2 * KARO)) return null;
    // Am liebsten in das Karo gleich links von der Linie, so stehen alle untereinander
    const y = Math.floor(ym / KARO) * KARO;
    const ort: Kiste = [RAND - KARO, y, RAND, y + KARO];
    return { statt, frage: frei(rest, ort, -2) ? kaestchen(ort[0], ort[1]) : kaestchen(xm - KARO / 2, ym - KARO / 2) };
  }
  return null;
}

export const fragenVon = (s: Seite): Strich[] => s.dinge.filter((d): d is Strich => d.t === 's' && Boolean(d.frage));
/** Das Kästchen unter dem Finger. `luft`: so weit daneben darf man tippen. */
export const frageBei = (dinge: readonly Ding[], x: number, y: number, luft: number): Strich | undefined =>
  dinge.find((d): d is Strich => {
    if (d.t !== 's' || !d.frage) return false;
    const [a, b, c, e] = spanne(d);
    return x > a - luft && x < c + luft && y > b - luft && y < e + luft;
  });
const gleich = (a: Strich, b: Strich): boolean => a.p.length === b.p.length && a.p.every((v, i) => v === b.p[i]);
/** Hakt ein Kästchen ab oder macht es wieder auf. */
export const stelleFrage = (dinge: readonly Ding[], k: Strich, frage: Strich['frage']): Ding[] => dinge.map((d) => (d.t === 's' && d.frage && gleich(d, k) ? { ...d, frage } : d));

export interface Offen {
  seite: Seite;
  frage: Strich;
}
/** Alles, was noch offen ist: die zuletzt beschriebene Seite zuerst, auf der Seite von oben nach unten. */
export const offene = (seiten: readonly Seite[]): Offen[] =>
  seiten
    .filter((s) => !s.geloescht)
    .sort((a, b) => b.erstellt - a.erstellt)
    .flatMap((seite) =>
      fragenVon(seite)
        .filter((d) => d.frage === 'offen')
        .sort((a, b) => a.p[1] - b.p[1])
        .map((frage) => ({ seite, frage }))
    );
