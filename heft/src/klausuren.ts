import DE from './klausuren.txt?raw';
import EN from './klausuren.en.txt?raw';
import { schonUebersetzt, sprache } from './sprache';

/** Rechnen, Erklären, Auswerten, Zeichnen. Danach zeigt Bogen am Ende, was schon sitzt und was nicht. */
export type Leistung = 'R' | 'E' | 'A' | 'Z';
export const LEISTUNG: Readonly<Record<Leistung, string>> = { A: 'Messwerte auswerten', E: 'Erklären', R: 'Rechnen', Z: 'Zeichnen' };
export interface Erwartung {
  punkte: number;
  art: Leistung;
  text: string;
}
export interface Teilaufgabe {
  punkte: number;
  text: string;
  kontrolle?: string;
  erwartet: Erwartung[];
}
export interface Klausuraufgabe {
  id: string;
  kapitel: string;
  titel: string;
  minuten: number;
  text: string[];
  tabelle?: { titel: string; zeilen: Array<{ kopf: string; werte: string[] }> };
  aufgaben: Teilaufgabe[];
}

/** Immer dieselben Zahlen zur selben Saat. So bleibt eine angefangene Aufgabe, wie sie war. */
function zufall(saat: number): () => number {
  let a = saat >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let q = Math.imul(a ^ (a >>> 15), 1 | a);
    q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q;
    return ((q ^ (q >>> 14)) >>> 0) / 4294967296;
  };
}

type Wert = string | number;
interface Zahlen {
  w: Record<string, Wert>;
  tab?: Array<[kopf: string, werte: string[]]>;
}
const f = (x: number, n: number): string => x.toFixed(n);
const mittel = (q: readonly number[]): number => q.reduce((a, b) => a + b, 0) / q.length;
/** So liest man ab: mit fester Zahl von Nachkommastellen. Gerechnet wird danach nur mit dem Abgelesenen. */
const rund = (x: number, n: number): number => Number(x.toFixed(n));
const reihe = (q: readonly number[], n: number): string => q.map((x) => f(x, n)).join(sprache() === 'de' ? '; ' : ', ');
const je = (de: string, en: string): string => (sprache() === 'en' ? en : de);

const binom = (n: number, p: number): number[] => {
  const P = [(1 - p) ** n];
  for (let k = 1; k <= n; k++) P.push((P[k - 1] * (n - k + 1) * p) / (k * (1 - p)));
  return P;
};
const bis = (P: readonly number[], k: number): number => P.slice(0, k + 1).reduce((a, b) => a + b, 0);

/** Zu jeder Aufgabe die Messwerte und alles, was daraus folgt. */
export const RECHNE: Readonly<Record<string, (z: () => number) => Zahlen>> = {
  scooter(z) {
    const wahr = waehle(z, [0.8, 1, 1.2]);
    const t = [1, 2, 3, 4];
    const s = t.map((q) => rund(0.5 * wahr * q * q * stoere(z, 0.02), 2));
    const q = s.map((x, i) => x / t[i] ** 2);
    const k = rund(mittel(q), 2);
    const a = 2 * k;
    const vk = waehle(z, [18, 20, 25]);
    const v = rund(vk / 3.6, 2);
    const b = waehle(z, [3.5, 4, 4.5]);
    const [s1, s2] = [v, v ** 2 / (2 * b)];
    const d = waehle(z, [8, 10, 12]);
    return {
      w: { q: reihe(q, 2), k: f(k, 2), a: f(a, 2), vk, v: f(v, 2), t: f(v / a, 1), s: f(v ** 2 / (2 * a), 1), d, b: f(b, 1), s1: f(s1, 1), s2: f(s2, 1), sa: f(s1 + s2, 1), urteil: s1 + s2 < d ? je('Er steht rechtzeitig.', 'It stops in time.') : je('Er steht nicht rechtzeitig.', 'It does not stop in time.') },
      tab: [['$t$ in s', t.map((x) => f(x, 1))], ['$s$ in m', s.map((x) => f(x, 2))]],
    };
  },
  rutsche(z) {
    const wahr = waehle(z, [0.25, 0.3, 0.35]);
    const m = [0.5, 1, 1.5, 2];
    const F = m.map((q) => rund(wahr * q * 9.81 * stoere(z, 0.02), 2));
    const q = F.map((x, i) => x / m[i]);
    const k = rund(mittel(q), 2);
    const mu = rund(k / 9.81, 2);
    const al = waehle(z, [28, 30, 32, 35]);
    const r = (al * Math.PI) / 180;
    return { w: { q: reihe(q, 2), k: f(k, 2), mu: f(mu, 2), al, a: f(9.81 * (Math.sin(r) - mu * Math.cos(r)), 1), am: f((Math.atan(mu) * 180) / Math.PI, 0) }, tab: [['$m$ in kg', m.map((x) => f(x, 2))], ['$F$ in N', F.map((x) => f(x, 2))]] };
  },
  standlicht(z) {
    const [R, C, U0] = [waehle(z, [47, 56, 68]), waehle(z, [1.5, 2.2]), waehle(z, [5, 5.5])];
    const t = [0, 30, 60, 90, 120, 150];
    const U = t.map((q) => rund(U0 * Math.exp(-q / (R * C)) * (q ? stoere(z, 0.008) : 1), 2));
    const q = U.slice(1).map((x, i) => x / U[i]);
    const qm = rund(mittel(q), 2);
    const k = -Math.log(qm) / 30;
    const ks = rund(k, 4);
    const dauer = Math.log(U0 / 2) / ks;
    return {
      w: { R, U0: f(U0, 1), q: reihe(q, 2), qm: f(qm, 2), ks: f(ks, 4), C: f(1 / (R * ks), 1), t: f(dauer, 0), t2: f(2 * rund(dauer, 0), 0), urteil: 2 * rund(dauer, 0) >= 240 ? je('Es reicht.', 'It is enough.') : je('Es reicht nicht.', 'It is not enough.') },
      tab: [['$t$ in s', t.map(String)], ['$U$ in V', U.map((x) => f(x, 2))]],
    };
  },
  elektronen(z) {
    const B = waehle(z, [0.9, 1, 1.1]);
    const U = [150, 200, 250, 300];
    const r = U.map((q) => rund(100 * (Math.sqrt((2 * q) / 1.7588e11) / (B * 1e-3)) * stoere(z, 0.008), 2));
    const q = U.map((x, i) => x / (r[i] / 100) ** 2 / 1e4);
    const k = rund(mittel(q), 2);
    const em = rund(((2 / (B * 1e-3) ** 2) * k * 1e4) / 1e11, 2);
    return { w: { B: f(B, 1), q: reihe(q, 2), k: f(k, 2), em: f(em, 2), p: f((Math.abs(em - 1.76) / 1.76) * 100, 1) }, tab: [['$U$ in V', U.map(String)], ['$r$ in cm', r.map((x) => f(x, 2))]] };
  },
  windrad(z) {
    const [N, A, wahr] = [waehle(z, [400, 500, 600]), waehle(z, [12, 15, 20]), waehle(z, [20, 25, 30])];
    const F = [5, 10, 15, 20];
    const U = F.map((q) => rund(2 * Math.PI * q * N * wahr * 1e-3 * A * 1e-4 * stoere(z, 0.012), 3));
    const q = U.map((x, i) => x / F[i]);
    const k = rund(mittel(q), 4);
    const B = k / (2 * Math.PI * N * A * 1e-4);
    const Bs = rund(B * 1e3, 1);
    // Deutlich mehr, als das Windrad jetzt bei 15 Hz schafft
    const Uz = Math.ceil(2 * 15 * k * waehle(z, [1.4, 1.8, 2.2])) / 2;
    return { w: { N, A, q: reihe(q, 4), k: f(k, 4), B: f(Bs, 1), Uz: f(Uz, 1), N2: Math.ceil(Uz / (2 * Math.PI * 15 * Bs * 1e-3 * A * 1e-4)) }, tab: [['$f$ in Hz', F.map(String)], ['$\\hat{U}$ in V', U.map((x) => f(x, 3))]] };
  },
  waage(z) {
    const wahr = waehle(z, [600, 700, 800]);
    const m = [40, 60, 80, 100];
    const T = m.map((q) => rund(2 * Math.PI * Math.sqrt(q / wahr) * stoere(z, 0.006), 2));
    const q = T.map((x, i) => x ** 2 / m[i]);
    const k = rund(mittel(q), 4);
    const D = rund((4 * Math.PI ** 2) / k, 0);
    const Ta = rund(2 * Math.PI * Math.sqrt(waehle(z, [66, 71, 77, 84]) / wahr), 2);
    const s = waehle(z, [8, 10, 12]);
    return { w: { q: reihe(q, 4), k: f(k, 4), D, Ta: f(Ta, 2), ma: f(Ta ** 2 / k, 0), s, v: f(((s / 100) * 2 * Math.PI) / Ta, 2) }, tab: [['$m$ in kg', m.map(String)], ['$T$ in s', T.map((x) => f(x, 2))]] };
  },
  lichtsensor(z) {
    const [W, mat] = waehle(z, [[2.14, je('Cäsium', 'caesium')], [2.36, je('Natrium', 'sodium')]] as const);
    const F = [6.1, 6.9, 7.4, 8.2];
    const U = F.map((q) => rund(0.41357 * q - W + (z() - 0.5) * 0.016, 2));
    const [mx, my] = [mittel(F), mittel(U)];
    const steigung = F.reduce((n, x, i) => n + (x - mx) * (U[i] - my), 0) / F.reduce((n, x) => n + (x - mx) ** 2, 0);
    const abschnitt = my - steigung * mx;
    const h = rund(steigung * 10, 1);
    return { w: { h: f(h, 1), hj: f(h * 1.602, 1), W: f(-abschnitt, 1), mat }, tab: [['$f$ in $10^{14}$ Hz', F.map((x) => f(x, 1))], ['$U$ in V', U.map((x) => f(x, 2))]] };
  },
  technetium(z) {
    const A0 = waehle(z, [600, 700, 800]);
    const t = [0, 2, 4, 6, 8];
    const A = t.map((q) => rund(A0 * 2 ** (-q / 6.01) * (q ? stoere(z, 0.006) : 1), 0));
    const q = A.slice(1).map((x, i) => x / A[i]);
    const qm = rund(mittel(q), 3);
    const l = rund(-Math.log(qm) / 2, 3);
    const dt = waehle(z, [3, 5, 7]);
    const ls = rund((l / 3600) * 1e5, 2);
    return { w: { q: reihe(q, 3), qm: f(qm, 3), l: f(l, 3), T: f(Math.LN2 / l, 1), uhr: 7 + dt, dt, A1: f(A0 * Math.exp(-l * dt), 0), ls: f(ls, 2), N: f((A0 * 1e6) / (ls * 1e-5) / 1e13, 1) }, tab: [['$t$ in h', t.map(String)], ['$A$ in MBq', A.map(String)]] };
  },
  wasserkocher(z) {
    const [P, m, T0, eta] = [waehle(z, [1800, 2000, 2200]), waehle(z, [1, 1.2, 1.5]), waehle(z, [14, 16, 18]), waehle(z, [0.84, 0.87, 0.9])];
    const t = [0, 30, 60, 90, 120];
    const T = t.map((q) => rund(T0 + ((eta * P * q) / (4190 * m)) * (q ? stoere(z, 0.006) : 1), 1));
    const q = T.slice(1).map((x, i) => x - T[i]);
    const k = rund(mittel(q), 1);
    const Q = rund((4190 * m * k) / 1e3, 1);
    const E = (P * 30) / 1e3;
    const wirk = rund(Q / E, 2);
    const Q5 = rund((wirk * P * 300) / 1e3, 0);
    return { w: { P, m: f(m, 1), q: reihe(q, 1), k: f(k, 1), Q: f(Q, 1), E, eta: f(wirk, 2), pz: Math.round(wirk * 100), dT: f(100 - T0, 1), t: f(((100 - T0) / k) * 30, 0), Q5, mv: f(Q5 / 2257, 3) }, tab: [['$t$ in s', t.map(String)], ['$T$ in °C', T.map((x) => f(x, 1))]] };
  },
  taucher(z) {
    const [wahr, d, a, T] = [waehle(z, [6, 8, 9]), waehle(z, [15, 18, 25]), waehle(z, [15, 18, 20]), waehle(z, [40, 45, 50])];
    const p = [1, 1.5, 2, 3, 4];
    const V = p.map((q) => rund((wahr / q) * stoere(z, 0.012), 2));
    const q = V.map((x, i) => x * p[i]);
    const tief = rund(1 + 0.0981 * d, 2);
    const b = rund(a * tief, 1);
    return { w: { d, p: f(tief, 2), q: reihe(q, 2), k: f(mittel(q), 2), a, b: f(b, 1), t: Math.floor(1800 / b), T, TK: 273 + T, p2: f((200 * (273 + T)) / 283, 0) }, tab: [['$p$ in bar', p.map((x) => f(x, 1))], ['$V$ in L', V.map((x) => f(x, 2))]] };
  },
  achterbahn(z) {
    const s = waehle(z, [1, 2]);
    const d = waehle(z, [1, 2, 3]);
    const w = Math.sqrt(4 - 8 / (3 * s));
    const b = (o: number, u: number): string => (u === 1 ? (o === 1 ? '' : String(o)) : `\\frac{${o}}{${u}}`);
    const [k3, k2, k1] = s === 1 ? [b(1, 8), b(3, 2), b(9, 2)] : [b(1, 4), b(3, 1), b(9, 1)];
    const [a2, a1, a0] = s === 1 ? [b(3, 8), b(3, 1), b(9, 2)] : [b(3, 4), b(6, 1), b(9, 1)];
    return { w: { fx: `${k3} x^3 - ${k2} x^2 + ${k1} x + ${d}`, f1: `${a2} x^2 - ${a1} x + ${a0}`, h: 4 * s + d, ti: d, m: String(-1.5 * s), mb: String(1.5 * s), w: f((Math.atan(1.5 * s) * 180) / Math.PI, 0), m8: String(4.5 * s), f8: 4 * s + d, x1: f(4 - w, 2), x2: f(4 + w, 2), fw: 2 * s + d } };
  },
  becken(z) {
    const a = waehle(z, [3, 6, 9]);
    const V = (256 * a) / 3;
    return { w: { a, b: 8 * a, a2: 2 * a, a3: a === 3 ? '' : a / 3, b2: 4 * a, max: 16 * a, V, mi: V / 8, c: 7 * a, Z: 36 * a } };
  },
  samen(z) {
    const pp = waehle(z, [70, 80, 90]);
    const p = pp / 100;
    const k = pp / 5;
    const [zwanzig, hundert] = [binom(20, p), binom(100, p)];
    let g = 0;
    while (bis(hundert, g + 1) <= 0.05) g++;
    return { w: { pp, p: f(p, 1), k, km: k - 1, p1: f(zwanzig[k], 3), p2: f(1 - bis(zwanzig, k - 1), 3), sg: f(Math.sqrt(100 * p * (1 - p)), 2), g, g1: g + 1, pg: f(bis(hundert, g), 3), pg1: f(bis(hundert, g + 1), 3), n: Math.ceil(Math.log(0.01) / Math.log(p)) } };
  },
};
function waehle<T>(z: () => number, aus: readonly T[]): T {
  return aus[Math.floor(z() * aus.length)];
}
/** Kleine Messfehler nach oben und unten. */
function stoere(z: () => number, wie: number): number {
  return 1 + (2 * z() - 1) * wie;
}

/** Setzt die Zahlen ein. Ein Wort in geschweiften Klammern direkt hinter einem Formelbefehl gehört zur Formel und bleibt stehen. */
export function fuelle(text: string, w: Readonly<Record<string, Wert>>): string {
  const voll = text.replace(/(?<![A-Za-z^_}])\{([A-Za-z]\w*)\}/g, (ganz, name: string) => (name in w ? String(w[name]) : ganz));
  if (sprache() !== 'de') return voll;
  return voll.split('$').map((q, i) => q.replace(/(\d)\.(?=\d)/g, i % 2 ? '$1{,}' : '$1,')).join('$');
}

interface Vorlage extends Omit<Klausuraufgabe, 'tabelle'> {
  tabelle?: string;
}
export function liesKlausuren(roh: string): Vorlage[] {
  const aus: Vorlage[] = [];
  for (const zeile of roh.split('\n')) {
    const m = /^([#.Tak+]) (.*)$/.exec(zeile);
    if (!m) continue;
    const k = aus[aus.length - 1];
    const a = k?.aufgaben[k.aufgaben.length - 1];
    const trenne = (s: string): [string, string] => [s.slice(0, s.indexOf(' | ')), s.slice(s.indexOf(' | ') + 3)];
    if (m[1] === '#') {
      const [id, kapitel, titel, minuten] = m[2].split(' | ');
      aus.push({ id, kapitel, titel, minuten: Number(minuten), text: [], aufgaben: [] });
    } else if (m[1] === '.') k.text.push(m[2]);
    else if (m[1] === 'T') k.tabelle = m[2];
    else if (m[1] === 'k') a.kontrolle = m[2];
    else if (m[1] === 'a') {
      const [p, text] = trenne(m[2]);
      k.aufgaben.push({ punkte: Number(p), text, erwartet: [] });
    } else {
      const [kopf, text] = trenne(m[2]);
      const [p, art] = kopf.split(' ');
      a.erwartet.push({ punkte: Number(p), art: art as Leistung, text });
    }
  }
  return aus;
}

const VORLAGEN = liesKlausuren(sprache() === 'en' ? EN : DE);
export const KLAUSUREN: readonly Pick<Vorlage, 'id' | 'kapitel' | 'titel' | 'minuten'>[] = VORLAGEN;
if (sprache() !== 'de') schonUebersetzt(VORLAGEN.flatMap((k) => [k.titel, k.tabelle ?? '']));
const VORN = 'klausur-';
/** So heißt eine Klausuraufgabe im Lernweg. */
export const klausurId = (id: string): string => VORN + id;
export const klausurZu = (id: string): (typeof KLAUSUREN)[number] | undefined => (id.startsWith(VORN) ? KLAUSUREN.find((k) => VORN + k.id === id) : undefined);
export const klausurenIn = (kapitel: string): string[] => KLAUSUREN.filter((k) => k.kapitel === kapitel).map((k) => VORN + k.id);

/** Eine Aufgabe mit allen Zahlen. Dieselbe Saat gibt immer dieselbe Aufgabe. */
export function stelle(id: string, saat: number, vorlagen: readonly Vorlage[] = VORLAGEN): Klausuraufgabe | null {
  const v = vorlagen.find((q) => q.id === id);
  if (!v) return null;
  const { w, tab } = RECHNE[id](zufall(saat));
  const e = (s: string): string => fuelle(s, w);
  const { tabelle, ...rest } = v;
  return {
    ...rest,
    text: v.text.map(e),
    ...(tabelle && tab ? { tabelle: { titel: tabelle, zeilen: tab.map(([kopf, werte]) => ({ kopf, werte: werte.map(e) })) } } : {}),
    aufgaben: v.aufgaben.map((a) => ({ punkte: a.punkte, text: e(a.text), ...(a.kontrolle ? { kontrolle: e(a.kontrolle) } : {}), erwartet: a.erwartet.map((q) => ({ ...q, text: e(q.text) })) })),
  };
}
