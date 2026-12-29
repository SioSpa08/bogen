import { EXPERIMENT_BY_ID } from '../../src/physics/curriculum/catalog';
import { ALLE_PHYSIK } from './abitur';
import { THEMEN_ALLE } from './blaetter';
import { abschnitt } from './abschnitt';
import { packe, type Punkt } from './diagramm';
import { aussehen, type Bekannt, Formelleser, type Gelesen, lerneAus, merkliste, type Zug } from './formelleser';
import { KAPITEL } from './lernen';
import { SAMMLUNG } from './formelsammlung';
import { alsErgebnis, FEST, liesWert, rechneZahl } from './rechnen';
import { beiNeuerSchrift, eigeneProben, gelernteProben, type Glyphe, nutzeGelernt, type Proben } from './schrift';
import type { Ding, Seite, Strich } from './typen';
import { spanne } from './wiederholen';

/** Versteht, was jemand auf die Seite geschrieben hat: eine Formel, eine Messreihe oder ein skizziertes Diagramm. */
export type Deutung =
  | { art: 'formel'; vorschlaege: string[]; gelesen: Gelesen }
  | { art: 'messreihe'; xName: string; yName: string; x: string[]; y: string[] }
  | { art: 'skizze'; kurve: string; nullY: number; xName: string; yName: string };

let leser: Formelleser | null = null;
/** Zu welchem Thema eine Formel gehört. */
interface Formelwissen extends Bekannt {
  fach: string;
  worte: string;
}
let liste: Formelwissen[] | null = null;
beiNeuerSchrift(() => (leser = null));
export const derLeser = (): Formelleser => (leser ??= new Formelleser(eigeneProben(), gelernteProben()));
/** Merkt sich, wie verbesserte Zeichen aussehen, je Zeichen die letzten vier. Zurück kommt der neue Stand, wenn es etwas zu merken gab. */
export function lerne(g: Gelesen, tex: string): Proben | null {
  const neu = Object.entries(lerneAus(g, tex));
  if (!neu.length) return null;
  const alle: Record<string, Glyphe[]> = Object.fromEntries(Object.entries(gelernteProben()).map(([c, q]) => [c, [...q]]));
  for (const [c, q] of neu) alle[c] = [q, ...(alle[c] ?? [])].slice(0, 4);
  nutzeGelernt(alle);
  return alle;
}
/** Jede Formel, die in EF bis Q2 vorkommt, mit dem, worum es dort geht. */
export function alleFormeln(): Formelwissen[] {
  if (liste) return liste;
  const aus = new Map<string, Formelwissen>();
  const dazu = (tex: string, fach: string, worte: string): void => {
    if (tex.length <= 4 || !tex.includes('=') && !/\\sim|\\rightarrow|\\approx/.test(tex) || /\\quad|\\Rightarrow|\\text\{[^}]* /.test(tex)) return;
    const [b] = merkliste([tex]);
    const da = aus.get(b.kern);
    if (da) {
      da.worte += ` ${worte}`;
      da.fach ||= fach;
    }
    else aus.set(b.kern, { ...b, fach, worte });
  };
  for (const k of KAPITEL) for (const t of k.teile) for (const s of t.schritte) for (const q of s.teile) if (q.art === 'formel') dazu(q.inhalt, k.fach, `${k.name} ${t.titel}`.toLowerCase());
  for (const t of THEMEN_ALLE) for (const b of t.blaetter) if (b.art === 'herleiten' || b.art === 'formeln') for (const z of b.zeilen) dazu(z.inhalt, t.fach, t.name.toLowerCase());
  for (const e of ALLE_PHYSIK) for (const f of EXPERIMENT_BY_ID[e.id].formulas) dazu(f.latex, '', e.name.toLowerCase());
  for (const f of SAMMLUNG) dazu(f.tex, f.fach, f.worte);
  liste = [...aus.values()];
  return liste;
}

/** Zwei kurze waagerechte Striche übereinander. Ohne Gleichheitszeichen lohnt sich das Lesen nicht. */
const hatGleich = (k: readonly Kiste[]): boolean => k.some((a, i) => k.some((b, j) => j > i && flach(a, 8) && flach(b, 8) && Math.abs(a[0] - b[0]) < 14 && Math.abs(a[1] - b[1]) < 22 && Math.abs(a[1] - b[1]) > 2));

/** Wie könnte es weitergehen? Vorn steht, was zum Thema der Seite passt. Leer, wenn es unklar ist. */
export function ergaenze(striche: readonly Strich[], seite: Pick<Seite, 'fach' | 'titel' | 'text'>): string[] {
  if (striche.length < 3 || striche.length > 40 || !hatGleich(striche.map((s) => spanne(s) as Kiste))) return [];
  const g = derLeser().lies(striche.map(zug));
  if (!g || g.kosten > 0.16 || !g.tex.includes('=')) return [];
  // „20 · 3,5 =“ rechnet das Heft gleich aus
  const v = /=\s*$/.test(g.tex) ? rechneZahl(g.tex) : null;
  if (v !== null) return [`${g.tex} ${alsErgebnis(v)}`];
  // Steht schon eine ganze Formel da, gibt es nichts zu ergänzen
  if ((derLeser().passende(g, alleFormeln(), 0.12)[0]?.d ?? 1) < 0.12) return [];
  const thema = `${seite.titel} ${seite.text ?? ''}`.toLowerCase().split(/[^a-zäöüß]+/).filter((w) => w.length > 3).map((w) => w.slice(0, Math.max(4, w.length - 2)));
  const passt = (f: Formelwissen): number => (f.fach === seite.fach ? 1 : 0) + Math.min(4, 2 * thema.filter((w) => f.worte.includes(w)).length);
  const rechtsLeer = /=\s*$/.test(g.tex);
  return derLeser()
    .passende(g, alleFormeln(), 0.16, true)
    .map((f) => ({ f, wert: passt(f) - 14 * f.d }))
    // Nach „F =“ allein gibt es zu viele Möglichkeiten, da muss das Thema helfen
    .filter(({ f, wert }) => (rechtsLeer ? passt(f) > 0 && wert > 0 : wert > -1.2))
    .sort((a, b) => b.wert - a.wert)
    .slice(0, 3)
    .map(({ f }) => f.tex);
}

type Kiste = readonly [number, number, number, number];
const huelle = (k: readonly Kiste[]): Kiste => [Math.min(...k.map((q) => q[0])), Math.min(...k.map((q) => q[1])), Math.max(...k.map((q) => q[2])), Math.max(...k.map((q) => q[3]))];
const zug = (s: Strich): number[] => s.p.filter((_, i) => i % 3 !== 2);
const mitte = (z: number[]): number => [...z].sort((a, b) => a - b)[Math.floor(z.length / 2)] ?? 0;

export function deute(striche: readonly Strich[], mathe = false, text = ''): Deutung | null {
  const zuege = striche.map(zug);
  const k = striche.map((s) => spanne(s) as Kiste);
  const ganz = huelle(k);
  return liesSkizze(zuege, k) ?? liesTabelle(zuege, k) ?? (ganz[3] - ganz[1] < 420 ? liesFormel(zuege, mathe, text) : null);
}

export function liesFormel(zuege: readonly Zug[], mathe = false, text = ''): Deutung | null {
  const g = derLeser().lies(zuege, undefined, text);
  if (!g || g.kosten > 0.2) return null;
  // Auf einer Matheseite steht selten eine Physikformel
  const bekannt = derLeser().passende(g, alleFormeln(), mathe ? 0.04 : undefined);
  // Passt eine bekannte Formel fast genau, steht sie vorn. Sonst zuerst, was wirklich da steht
  const sicher = bekannt.filter((q) => q.d < 0.13).map((q) => q.tex);
  const rest = bekannt.filter((q) => q.d >= 0.13).map((q) => q.tex);
  const alle = [...sicher.slice(0, 1), g.tex, ...sicher.slice(1), ...g.andere, ...rest];
  // Die Reihenfolge bleibt: Von gleich aussehenden zählt die erste
  const da = new Set<string>();
  const vorschlaege = alle.filter((tex) => !da.has(aussehen(tex)) && da.add(aussehen(tex)));
  return { art: 'formel', vorschlaege: vorschlaege.slice(0, 4), gelesen: g };
}

/* ---------- Messreihe ---------- */

const flach = (k: Kiste, l: number): boolean => k[2] - k[0] > l && k[3] - k[1] < 0.16 * (k[2] - k[0]);
const steil = (k: Kiste, l: number): boolean => k[3] - k[1] > l && k[2] - k[0] < 0.16 * (k[3] - k[1]);

/** Zahl aus Strichen, nur Ziffern, Komma und Minus. Leer heißt: nicht zu lesen. */
export function liesZahl(zuege: readonly Zug[]): string {
  const g = derLeser().lies(zuege, '0123456789');
  const t = (g?.tex ?? '').replace(/\\cdot/g, ',').replace(/\s/g, '');
  return /^-?\d+(,\d+)?$/.test(t) ? t : '';
}
/** „t in s“ oder „U / V“: Größe und Einheit. */
function liesKopf(zuege: readonly Zug[], sonst: string): string {
  const t = (derLeser().lies(zuege)?.tex ?? '').trim();
  const m = /^(\\Delta )?(\\[a-zA-Z]+|[a-zA-Z])(_\{[^}]*\})?\s*(.*)$/.exec(t);
  if (!m) return sonst;
  const einheit = /(?:i\s*n|[/1lI(])\s*([a-zA-Z\\Ω](?:[a-zA-Z\s/^{}\d]*))$/.exec(m[4])?.[1].replace(/\s/g, '') ?? '';
  const name = `$${m[1] ?? ''}${m[2]}${m[3] ?? ''}$`;
  return einheit ? `${name} in ${einheit}` : name;
}
export function liesTabelle(zuege: readonly Zug[], k: readonly Kiste[]): Deutung | null {
  const h = mitte(k.map((q) => q[3] - q[1]).filter((v) => v > 6)) || 20;
  // Linien der Tabelle tragen keinen Inhalt
  const inhalt = k.map((_, i) => i).filter((i) => !flach(k[i], 4.5 * h) && !steil(k[i], 2.6 * h));
  if (inhalt.length < 6) return null;
  // Zeilen: was sich in der Höhe überdeckt
  const zeilen: number[][] = [];
  for (const i of [...inhalt].sort((a, b) => k[a][1] + k[a][3] - k[b][1] - k[b][3])) {
    const y = (k[i][1] + k[i][3]) / 2;
    const z = zeilen.find((q) => {
      const [, o, , u] = huelle(q.map((j) => k[j]));
      return y > o - 0.15 * h && y < u + 0.15 * h;
    });
    if (z) z.push(i);
    else zeilen.push([i]);
  }
  const zellen = zeilen
    .map((z) => {
      const aus: number[][] = [];
      let rechts = -Infinity;
      for (const i of [...z].sort((a, b) => k[a][0] - k[b][0])) {
        if (k[i][0] - rechts > 0.85 * h) aus.push([]);
        aus[aus.length - 1].push(i);
        rechts = Math.max(rechts, k[i][2]);
      }
      return aus;
    })
    .filter((z) => z.length > 1);
  if (zellen.length < 2) return null;
  const lies = (c: number[]): Zug[] => c.map((i) => zuege[i]);
  /** Buchstabe statt Zahl: Frei gelesen passt es deutlich besser, als wenn nur Ziffern erlaubt sind. */
  const istWort = (c: number[]): boolean => {
    const [frei, nurZahl] = [derLeser().lies(lies(c)), derLeser().lies(lies(c), '0123456789')];
    return !liesZahl(lies(c)) || (/[a-zA-Z]/.test(frei?.tex ?? '') && (nurZahl?.kosten ?? 9) > (frei?.kosten ?? 9) + 0.02);
  };
  /** „t in s“ steht mit Lücken da und zerfällt in mehrere Zellen, bis die erste Zahl kommt. Ein Kopf gilt für beide Zeilen. */
  const koepfe = (a: number[][], b: number[][]): Array<[number[][], number[][]]> => {
    const n = [a, b].map((z) => {
      let i = 0;
      while (i < Math.min(z.length, 3) && istWort(z[i])) i++;
      return i;
    });
    return [a, b].map((z, i) => {
      const k = Math.max(n[i], Math.min(1, n[1 - i]));
      return [z.slice(0, k), z.slice(k)];
    });
  };
  if (zellen.length === 2 || zellen.length === 3) {
    const [[kx, x], [ky, y]] = koepfe(zellen[0], zellen[zellen.length - 1]);
    if (x.length >= 3 && Math.abs(x.length - y.length) <= 1) {
      // Zu jedem x gehört die Zahl, die am nächsten darunter steht
      const wo = (c: number[]): number => (huelle(c.map((i) => k[i]))[0] + huelle(c.map((i) => k[i]))[2]) / 2;
      const paar = x.map((c) => [c, [...y].sort((a, b) => Math.abs(wo(a) - wo(c)) - Math.abs(wo(b) - wo(c)))[0]] as const);
      return { art: 'messreihe', xName: kx.length ? liesKopf(lies(kx.flat()), 'x') : 'x', yName: ky.length ? liesKopf(lies(ky.flat()), 'y') : 'y', x: paar.map(([c]) => liesZahl(lies(c))), y: paar.map(([, c]) => liesZahl(lies(c))) };
    }
  }
  if (zellen.length < 3) return null;
  // Untereinander: links x, rechts y, oben vielleicht die Namen
  const spalten = zellen.map((z) => {
    if (z.length === 2) return z;
    let [wo, weit] = [1, -Infinity];
    for (let i = 1; i < z.length; i++) {
      const l = huelle(z[i].map((j) => k[j]))[0] - huelle(z[i - 1].map((j) => k[j]))[2];
      if (l > weit) [wo, weit] = [i, l];
    }
    return [z.slice(0, wo).flat(), z.slice(wo).flat()];
  });
  const erste = spalten[0].map((c) => liesZahl(lies(c)));
  const kopf = erste.every((t) => !t) || spalten[0].every(istWort);
  const werte = kopf ? spalten.slice(1) : spalten;
  const zahlen = werte.map((z) => z.map((c) => liesZahl(lies(c))));
  if (werte.length < 3 || zahlen.flat().filter(Boolean).length < zahlen.length * 1.3) return null;
  return { art: 'messreihe', xName: kopf ? liesKopf(lies(spalten[0][0]), 'x') : 'x', yName: kopf ? liesKopf(lies(spalten[0][1]), 'y') : 'y', x: zahlen.map((z) => z[0]), y: zahlen.map((z) => z[1]) };
}

/* ---------- Skizze ---------- */

/** Zwei lange Achsen und eine Kurve dazwischen: daraus wird ein sauberes Diagramm mit derselben Form. */
export function liesSkizze(zuege: readonly Zug[], k: readonly Kiste[]): Deutung | null {
  const L = 95;
  const hoch = k.map((_, i) => i).filter((i) => steil(k[i], L)).sort((a, b) => k[b][3] - k[b][1] - (k[a][3] - k[a][1]))[0];
  const quer = k.map((_, i) => i).filter((i) => flach(k[i], L)).sort((a, b) => k[b][2] - k[b][0] - (k[a][2] - k[a][0]))[0];
  let [x0, y0, x1, yo, yu] = [0, 0, 0, 0, 0];
  const achsen = new Set<number>();
  if (hoch !== undefined && quer !== undefined) {
    const [a, b] = [k[hoch], k[quer]];
    [x0, y0] = [(a[0] + a[2]) / 2, (b[1] + b[3]) / 2];
    // Die Achsen treffen sich links und die eine kreuzt oder berührt die andere
    if (x0 < b[0] - 30 || x0 > b[0] + 0.35 * (b[2] - b[0]) || y0 < a[1] + 0.3 * (a[3] - a[1]) || y0 > a[3] + 30) return null;
    [x1, yo, yu] = [b[2], a[1], Math.max(a[3], y0)];
    achsen.add(hoch).add(quer);
  } else {
    // Beide Achsen in einem Zug, wie ein großes L
    const i = zuege.findIndex((q, j) => k[j][2] - k[j][0] > L && k[j][3] - k[j][1] > L && winkel(q, k[j]));
    if (i < 0) return null;
    [x0, yo, x1, y0] = k[i];
    yu = y0;
    achsen.add(i);
  }
  const [B, H] = [x1 - x0, y0 - yo];
  const kurven = k.map((_, i) => i).filter((i) => !achsen.has(i) && k[i][2] - k[i][0] > 0.28 * B && k[i][0] > x0 - 14 && k[i][2] < x1 + 24 && k[i][1] > yo - 24 && k[i][3] < yu + 24 && !steil(k[i], L));
  if (!kurven.length) return null;
  const tief = Math.max(0, Math.max(...kurven.map((i) => k[i][3])) - y0);
  const ganz = H + tief;
  const punkte = kurven.flatMap((i) => {
    // Von links nach rechts, damit eine Funktion daraus wird
    const p: Punkt[] = [];
    const q = zuege[i];
    for (let j = 0; j < q.length; j += 2) p.push([(q[j] - x0) / B, (y0 + tief - q[j + 1]) / ganz]);
    if (p[0][0] > p[p.length - 1][0]) p.reverse();
    return formeKurve(p);
  });
  const rest = k.map((_, i) => i).filter((i) => !achsen.has(i) && !kurven.includes(i));
  const nahe = (x: number, y: number): Zug[] => rest.filter((i) => Math.hypot((k[i][0] + k[i][2]) / 2 - x, (k[i][1] + k[i][3]) / 2 - y) < 70 && k[i][2] - k[i][0] < 90).map((i) => zuege[i]);
  const name = (z: Zug[]): string => {
    // Pfeilspitzen an der Achse sind keine Beschriftung
    const ohneSpitze = z.filter((q) => {
      const xs = q.filter((_, i) => i % 2 === 0);
      const ys = q.filter((_, i) => i % 2);
      return Math.min(Math.abs(Math.max(...xs) - x1), 99) > 9 && Math.min(Math.abs(Math.min(...ys) - yo), 99) > 9;
    });
    return ohneSpitze.length ? liesKopf(ohneSpitze, '') : '';
  };
  return { art: 'skizze', kurve: packe(punkte), nullY: tief / ganz, xName: name(nahe(x1 - 10, y0 + 28)), yName: name(nahe(x0 - 26, yo + 10)) };
}
function winkel(q: Zug, k: Kiste): boolean {
  // Die meisten Punkte liegen am linken oder am unteren Rand
  let n = 0;
  for (let i = 0; i < q.length; i += 2) if (q[i] < k[0] + 14 || q[i + 1] > k[3] - 14) n++;
  return n / (q.length / 2) > 0.92;
}

/** Löst ein kleines lineares Gleichungssystem für die beste Kurve aus Grundfunktionen. */
function passe(p: readonly Punkt[], u: Array<(x: number) => number>): { f: (x: number) => number; fehler: number } | null {
  const n = u.length;
  const m = Array.from({ length: n }, () => new Array<number>(n + 1).fill(0));
  for (const [x, y] of p) {
    const v = u.map((q) => q(x));
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) m[i][j] += v[i] * v[j];
      m[i][n] += v[i] * y;
    }
  }
  for (let i = 0; i < n; i++) {
    let z = i;
    for (let j = i + 1; j < n; j++) if (Math.abs(m[j][i]) > Math.abs(m[z][i])) z = j;
    [m[i], m[z]] = [m[z], m[i]];
    if (Math.abs(m[i][i]) < 1e-12) return null;
    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      const f = m[j][i] / m[i][i];
      for (let l = i; l <= n; l++) m[j][l] -= f * m[i][l];
    }
  }
  const a = m.map((z, i) => z[n] / z[i]);
  const f = (x: number): number => a.reduce((s, q, i) => s + q * u[i](x), 0);
  return { f, fehler: Math.sqrt(p.reduce((s, [x, y]) => s + (f(x) - y) ** 2, 0) / p.length) };
}
/** Gerade, Parabel, Sinus, e-Kurve oder Hyperbel? Passt nichts davon, wird die Hand nur beruhigt. */
export function formeKurve(p: readonly Punkt[]): Punkt[] {
  const roh = p.filter((q, i) => !i || q[0] > p[i - 1][0] - 0.02);
  const [von, bis] = [roh[0][0], Math.max(...roh.map((q) => q[0]))];
  const hoehe = Math.max(...roh.map((q) => q[1])) - Math.min(...roh.map((q) => q[1]));
  const wahl: Array<[grenze: number, f: { f: (x: number) => number; fehler: number } | null]> = [];
  const eins = (): number => 1;
  const beste = (g: number[], u: (w: number) => Array<(x: number) => number>): { f: (x: number) => number; fehler: number } | null => g.map((w) => passe(roh, u(w))).reduce((a, b) => (b && (!a || b.fehler < a.fehler) ? b : a), null);
  wahl.push([0.035, passe(roh, [(x) => x, eins])]);
  wahl.push([0.02, passe(roh, [(x) => x * x, (x) => x, eins])]);
  wahl.push([0.022, beste([-12, -9, -7, -5.5, -4.5, -3.5, -2.8, 2.8, 3.5, 4.5, 5.5, 7, 9], (w) => [(x) => Math.exp(w * x), eins])]);
  wahl.push([0.022, beste([0.02, 0.04, 0.07, 0.1, 0.15, 0.22], (w) => [(x) => 1 / (x - von + w), eins])]);
  wahl.push([0.05, beste(Array.from({ length: 120 }, (_, i) => 3 + i * 0.6), (w) => [(x) => Math.sin(w * x), (x) => Math.cos(w * x), eins])]);
  // Fast waagerecht heißt waagerecht
  if (hoehe < 0.05) {
    const y = roh.reduce((s, q) => s + q[1], 0) / roh.length;
    return [[von, y], [bis, y]];
  }
  const f = wahl.find(([g, q]) => q && q.fehler < g * Math.max(hoehe, 0.3))?.[1]?.f ?? beruhigt(roh);
  // Wer am Ursprung anfängt, meint den Ursprung
  const start = von < 0.045 ? 0 : von;
  return Array.from({ length: 61 }, (_, i): Punkt => {
    const x = start + ((bis - start) * i) / 60;
    return [x, f(x)];
  });
}
const beruhigt = (p: readonly Punkt[]) => (x: number): number => {
  let [s, n] = [0, 0];
  for (const [u, v] of p) {
    const w = Math.exp(-(((x - u) / 0.03) ** 2));
    s += w * v;
    n += w;
  }
  return n > 1e-9 ? s / n : [...p].sort((a, b) => Math.abs(a[0] - x) - Math.abs(b[0] - x))[0][1];
};

/* ---------- Werte von der Seite ---------- */

export interface Wert {
  name: string;
  wert: number;
  einheit: string;
  y: number;
}
/** Alle Angaben wie „v₀ = 20 m/s“ auf der Seite, getippt, gesetzt oder geschrieben. */
export function werteAuf(seite: Seite, ohne: ReadonlySet<Ding> = new Set()): Wert[] {
  const aus: Wert[] = [];
  const dazu = (tex: string, y: number): void => {
    const w = liesWert(tex);
    if (w && Number.isFinite(w.wert)) aus.push({ ...w, y });
  };
  for (const m of (seite.aufgabe?.text ?? '').matchAll(/\$([^$]+)\$\s*([^\s$,.;]*)/g)) dazu(`${m[1]}${/\d\s*$/.test(m[1]) ? m[2] : ''}`, 0);
  const offen = new Set(seite.dinge.filter((d): d is Strich => d.t === 's' && d.mit !== 'marker' && !d.frage && !ohne.has(d)));
  for (const d of seite.dinge) if (d.t === 'f' && !d.text && !ohne.has(d)) dazu(d.tex, d.y);
  while (offen.size) {
    const [s] = offen;
    const [x, y] = [s.p[0], s.p[1]];
    const teil = abschnitt([...offen], x, y);
    for (const q of teil) offen.delete(q);
    offen.delete(s);
    // Ohne Gleichheitszeichen steht dort kein Wert, dann lohnt sich das Lesen nicht
    const k = teil.map((q) => spanne(q) as Kiste);
    if (teil.length < 4 || teil.length > 40 || !hatGleich(k)) continue;
    dazu(derLeser().lies(teil.map(zug))?.tex ?? '', huelle(k)[1]);
  }
  return aus.filter((w) => !(w.name in FEST));
}
