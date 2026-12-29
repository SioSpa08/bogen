import getStroke from 'perfect-freehand';
import GLYPHEN from './glyphen.json';
import { verfeinere } from './verfeinern';

/**
 * Handschrift aus einzelnen Zügen. Ohne eigene Schrift gibt es eine neutrale Vorlage. Hat man die Schriftprobe
 * ausgefüllt, kommen die Buchstaben von dort, bei mehreren Proben abwechselnd. Dazu wackelt jeder Buchstabe
 * jedes Mal ein wenig anders, so wie beim echten Schreiben.
 */
export interface Glyphe {
  /** Breite in Einheiten: Grundlinie bei 9, Großbuchstaben reichen bis -12. */
  w: number;
  /** Züge als x, y, x, y … */
  zuege: number[][];
}
export type Proben = Record<string, Glyphe[]>;
export interface Zuege {
  w: number;
  zuege: number[][];
}

export const EINHEIT = 0.036;
export const LEER = 8;
export const ABSTAND = 3.7;

const ZUSATZ: Record<string, Array<number | number[]>> = {
  ħ: [11, [0, -12, 0, 9], [0, -1, 3, -4, 5, -5, 8, -5, 10, -4, 11, -1, 11, 9], [-2, -8, 7, -9.5]],
  '∫': [10, [10, -13, 8.5, -15, 6.5, -14, 5.5, -9, 5, 0, 4.5, 9, 3.5, 14, 1.5, 15, 0, 13]],
  '∂': [12, [2, -10, 5, -12, 9, -10, 11, -4, 11, 2, 9, 7, 5, 9, 1, 7, 0, 3, 2, -1, 6, -2, 10, 1]],
  '≠': [13, [0, -2, 13, -2.3], [0, 4, 13, 3.8], [9.5, -7, 3.5, 9]],
  '⇒': [20, [0, -2, 15, -2], [0, 4, 15, 4], [12, -7, 20, 1, 12, 9]],
  '⇔': [24, [5, -2, 19, -2], [5, 4, 19, 4], [8, -7, 0, 1, 8, 9], [16, -7, 24, 1, 16, 9]],
  '∩': [13, [0, 9, 0, 1, 1.5, -4, 6.5, -6.5, 11.5, -4, 13, 1, 13, 9]],
  '∪': [13, [0, -6, 0, 2, 1.5, 7, 6.5, 9.5, 11.5, 7, 13, 2, 13, -6]],
  '€': [15, [15, -9, 12, -12, 9, -12, 5, -9, 3.5, -2, 5, 5, 9, 9, 12, 9, 15, 6], [0, -4, 11, -4], [0, 0, 10, 0]],
  '∝': [16, [16, -4, 12, -3, 8, 1, 5, 5, 2, 5, 0, 2.5, 0, -.5, 2, -3, 5, -3, 8, 1, 12, 5, 16, 6]],
  '|': [2, [1, -14, 1, 12]],
};
export const SCHRIFT = new Map<string, Glyphe>(
  Object.entries({ ...(GLYPHEN as unknown as Record<string, Array<number | number[]>>), ...ZUSATZ }).map(([c, [w, ...zuege]]) => [c, { w: w as number, zuege: zuege as number[][] }])
);

/** Handschriften zur Auswahl. Alle entstehen aus derselben Vorlage, nur Breite, Neigung, Höhe und Schwung sind anders. */
interface Stil {
  name: string;
  breit: number;
  schraeg: number;
  /** Höhe der kleinen Buchstaben, 1 ist wie in der Vorlage. */
  mitte: number;
  /** Wie verschieden derselbe Buchstabe ausfällt. */
  leben: number;
  abstand: number;
}
export const STILE = {
  klar: { name: 'Klar', breit: 1, schraeg: 0.1, mitte: 1, leben: 1, abstand: 0 },
  rund: { name: 'Rund', breit: 1.14, schraeg: 0, mitte: 1.1, leben: 0.6, abstand: 0.3 },
  flott: { name: 'Flott', breit: 0.92, schraeg: 0.3, mitte: 0.9, leben: 1.6, abstand: -0.5 },
  schmal: { name: 'Schmal', breit: 0.78, schraeg: 0.03, mitte: 1.06, leben: 0.6, abstand: -0.2 },
} as const satisfies Record<string, Stil>;
export type Schriftart = keyof typeof STILE | 'eigene';
const KEY = 'bogen-schrift';
let gewaehlt: Schriftart | null = null;
try {
  const da = localStorage.getItem(KEY);
  if (da === 'eigene' || (da && da in STILE)) gewaehlt = da as Schriftart;
} catch {
  /* dann eben die Vorlage */
}
/** Wer Buchstaben geschrieben und nichts anderes gewählt hat, sieht seine eigene Schrift. */
export const dieSchrift = (): Schriftart => (hatEigene() ? (gewaehlt ?? 'eigene') : gewaehlt === 'eigene' || !gewaehlt ? 'klar' : gewaehlt);
export const hatEigene = (): boolean => Object.keys(vorlage).length > 0;
export function nutzeSchrift(art: Schriftart): void {
  gewaehlt = art;
  try {
    localStorage.setItem(KEY, art);
  } catch {
    /* gilt dann nur bis zum Schließen */
  }
  for (const f of hoerer) f();
}
/** Schreibt nur diese Stelle in einer anderen Schrift, zum Beispiel für die Auswahl. */
export function inSchrift<T>(art: Schriftart, tu: () => T): T {
  const vorher = gewaehlt;
  gewaehlt = art;
  try {
    return tu();
  } finally {
    gewaehlt = vorher;
  }
}

let eigene = new Map<string, Glyphe[]>();
const hoerer = new Set<() => void>();
/** Meldet, wenn sich die eigene Schrift ändert. Alles Gemerkte ist dann veraltet. */
export const beiNeuerSchrift = (f: () => void): void => void hoerer.add(f);
let vorlage: Proben = {};
/** So, wie man sie geschrieben hat. Damit lernt das Heft, die eigene Schrift zu lesen. */
export const eigeneProben = (): Proben => vorlage;
export function nutzeProben(p: Proben): void {
  vorlage = p;
  eigene = verfeinere(p, SCHRIFT);
  // Zeichen, die von Hand gleich aussehen, muss man nur einmal schreiben
  for (const [wie, alle] of [['l', 'ℓ'], ['I', 'Ⅰ'], ['−', '-–'], ['θ', 'ϑ'], ['φ', 'ϕ'], ['μ', 'µ'], ['·', '⋅'], ['Δ', '∆'], ['Ω', 'Ω'], ['Σ', '∑']] as const)
    for (const c of alle) if (eigene.has(wie) && !eigene.has(c)) eigene.set(c, eigene.get(wie)!);
  for (const f of hoerer) f();
}

let gelernt: Proben = {};
/** Zeichen, die beim Lesen verbessert wurden. Sie helfen nur beim Lesen, geschrieben wird damit nichts. */
export const gelernteProben = (): Proben => gelernt;
export function nutzeGelernt(p: Proben): void {
  gelernt = p;
  for (const f of hoerer) f();
}

const zufall = (keim: number): number => {
  const v = Math.sin(keim * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
export const keimVon = (t: string): number => [...t].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 99991, 7);

const KLEIN = /[a-zäöüßα-ω]/;
let nurVorlage = false;
/** Menüs, Überschriften und gedruckte Fragen bleiben in der Schrift des Hefts. Die eigene steht nur für Eigenes, Formeln und Erklärungen. */
export function inVorlage<T>(tu: () => T): T {
  const vorher = nurVorlage;
  nurVorlage = true;
  try {
    return tu();
  } finally {
    nurVorlage = vorher;
  }
}

/** Ein Buchstabe in der Fassung für diesen Keim: Probe auswählen, dann leicht drehen, strecken und verbiegen. */
export function glyphe(c: string, keim: number): Glyphe | null {
  const art = nurVorlage ? 'klar' : dieSchrift();
  const e = art === 'eigene' ? eigene.get(c) : undefined;
  const stil: Stil = STILE[art === 'eigene' ? 'klar' : art];
  const g = e ? e[Math.floor(zufall(keim) * e.length) % e.length] : SCHRIFT.get(c);
  if (!g) return null;
  const r = (n: number): number => zufall(keim * 3.7 + n) * 2 - 1;
  // Die eigene Schrift bringt schon Leben mit und soll gleich groß bleiben, die Vorlage braucht mehr davon
  const m = e ? 0.3 : stil.leben;
  const [sx, sy, dreh, hoch] = [stil.breit * (1 + 0.045 * m * r(1)), 1 + 0.045 * m * r(2), 0.035 * m * r(3), 0.55 * m * r(4)];
  const [p1, p2] = [r(5) * 3, r(6) * 3];
  const schraeg = e ? 0 : stil.schraeg;
  // Nur der Teil bis zur Höhe des x ändert sich, Oberlängen und Großbuchstaben bleiben gleich hoch
  const f = !e && KLEIN.test(c) ? stil.mitte : 1;
  const hoehe = (y: number): number => (f === 1 || y >= 0 ? y : y >= -14 ? y * f : -14 * f + ((y + 14) * (21 - 14 * f)) / 7);
  const klein = g.w < 4;
  const zuege = g.zuege.map((q) => {
    const out: number[] = [];
    for (let i = 0; i < q.length; i += 2) {
      const [x, y] = [q[i] - g.w / 2, hoehe(q[i + 1] - 9)];
      const bx = klein ? 0 : 0.4 * m * Math.sin(y * 0.28 + p1);
      const by = klein ? 0 : 0.4 * m * Math.sin(x * 0.3 + p2);
      out.push(g.w / 2 + (x * sx - y * dreh - y * schraeg) + bx, 9 + (y * sy + x * dreh) + by + hoch);
    }
    return out;
  });
  return { w: g.w * sx, zuege };
}

/** Text als Züge in Schriftgröße 1, Grundlinie bei 0. Gleiche Buchstaben sehen darin verschieden aus. */
export function schreibe(t: string, keim = keimVon(t)): Zuege {
  const zuege: number[][] = [];
  const art = nurVorlage ? 'klar' : dieSchrift();
  const luft = art === 'eigene' ? 0 : STILE[art].abstand;
  let x = 0;
  let vor = 0;
  [...t].forEach((c, i) => {
    // Strich über dem Buchstaben davor, zum Beispiel beim Antineutrino
    if (c === '\u0304') {
      zuege.push([vor - 1, -14.4, x - ABSTAND + 1, -14.2].map((v) => v * EINHEIT));
      return;
    }
    vor = x;
    const g = c === ' ' || c === '\u202f' ? null : glyphe(c, keim + i * 17);
    if (!g) {
      x += LEER;
      return;
    }
    for (const q of g.zuege) zuege.push(q.map((v, j) => (j % 2 ? v - 9 : v + x) * EINHEIT));
    x += g.w + ABSTAND + luft;
  });
  return { w: Math.max(0, x - ABSTAND) * EINHEIT, zuege };
}

/** Eckige Vorlagen werden zu runden Zügen. Scharfe Ecken wie bei 4 oder Σ bleiben Ecken. */
export function runde(q: readonly number[], schritt = 5): number[] {
  const n = q.length / 2;
  if (n < 3) return [...q];
  const out = [q[0], q[1]];
  const P = (j: number): [number, number] => [q[2 * j], q[2 * j + 1]];
  for (let j = 1; j < n - 1; j++) {
    const [[lx, ly], [ax, ay], [bx, by]] = [P(j - 1), P(j), P(j + 1)];
    const [zx, zy] = j === n - 2 ? [bx, by] : [(ax + bx) / 2, (ay + by) / 2];
    const l = Math.hypot(ax - lx, ay - ly) * Math.hypot(bx - ax, by - ay);
    if (l && ((ax - lx) * (bx - ax) + (ay - ly) * (by - ay)) / l < 0.45) {
      out.push(ax, ay, zx, zy);
      continue;
    }
    const [vx, vy] = [out[out.length - 2], out[out.length - 1]];
    for (let i = 1; i <= schritt; i++) {
      const t = i / schritt;
      out.push((1 - t) ** 2 * vx + 2 * t * (1 - t) * ax + t * t * zx, (1 - t) ** 2 * vy + 2 * t * (1 - t) * ay + t * t * zy);
    }
  }
  return out;
}

/** Umriss wie mit einem echten Stift: überall fast gleich dick, beim Ansetzen und Absetzen etwas dünner. */
export function tinte(zuege: readonly number[][], groesse: number, dicke: number): Path2D {
  const w = new Path2D();
  const abstand = Math.max(1.2, dicke * 0.7);
  zuege.forEach((z, nr) => {
    const q = runde(z);
    const pts: Array<[number, number, number]> = [[q[0] * groesse, q[1] * groesse, 0.4]];
    // Gleichmäßig dichte Punkte, sonst hält der Stift lange Geraden für schnelle, dünne Striche
    for (let i = 2; i < q.length; i += 2) {
      const [ax, ay] = pts[pts.length - 1];
      const [bx, by] = [q[i] * groesse, q[i + 1] * groesse];
      const m = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / abstand));
      for (let j = 1; j <= m; j++) pts.push([ax + ((bx - ax) * j) / m, ay + ((by - ay) * j) / m, 0.52 + 0.08 * Math.sin(pts.length * 0.13 + nr)]);
    }
    if (pts.length === 1) pts.push([pts[0][0] + 0.4, pts[0][1] + 0.3, 0.5]);
    const rand = getStroke(pts, { size: dicke, thinning: 0.4, smoothing: 0.4, streamline: 0, simulatePressure: false, last: true });
    if (rand.length < 2) return;
    w.moveTo((rand[0][0] + rand[rand.length - 1][0]) / 2, (rand[0][1] + rand[rand.length - 1][1]) / 2);
    rand.forEach(([x, y], i) => {
      const [nx, ny] = rand[(i + 1) % rand.length];
      w.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
    });
    w.closePath();
  });
  return w;
}

/** Züge als SVG-Linien. Die Farbe kommt vom Text drumherum. */
export function alsSvg(k: { w: number; auf: number; ab: number; zuege: readonly number[][] }, groesse: number, label: string, dicke = Math.max(1.4, groesse * 0.085)): SVGSVGElement {
  const NS = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(NS, 'svg');
  const [b, h] = [k.w * groesse + 2 * dicke, (k.auf + k.ab) * groesse + 2 * dicke];
  s.setAttribute('viewBox', `${-dicke} ${(-k.auf * groesse - dicke).toFixed(1)} ${b.toFixed(1)} ${h.toFixed(1)}`);
  s.setAttribute('width', String(Math.ceil(b)));
  s.setAttribute('height', String(Math.ceil(h)));
  s.setAttribute('role', 'img');
  s.setAttribute('aria-label', label);
  s.classList.add('hand');
  const p = document.createElementNS(NS, 'path');
  p.setAttribute('d', k.zuege.map((z) => `M${runde(z, 3).map((v) => (v * groesse).toFixed(1)).join(' ')}`).join(''));
  p.setAttribute('stroke-width', dicke.toFixed(2));
  s.append(p);
  return s;
}
