import { EXPERIMENT_BY_ID } from '../../src/physics/curriculum/catalog';
import type { ExperimentSpec } from '../../src/physics/curriculum/catalogTypes';
import type { ExperimentRuntime, ParamDef, ParamValues } from '../../src/physics/simulations/types';
import { graph } from '../../src/vis2d/parts';
import { clamp, de, num, type Pen, type Pt } from '../../src/vis2d/pen';
import type { Scene } from '../../src/vis2d/scenes';
import { liesGleichung, type Rechnung } from './rechnen';
import { t } from './sprache';

/**
 * Diagramme aus Messreihen, Skizzen und Formeln. Gerechnet wird genau, gezeichnet wie von Hand. Alles steckt in den
 * Werten eines Kastens auf der Seite, damit man es später wieder öffnen und verstellen kann.
 */
export const DIAGRAMM = 'diagramm';
export type Punkt = readonly [number, number];
export const packe = (p: readonly Punkt[]): string => p.map(([x, y]) => `${+x.toPrecision(7)}:${+y.toPrecision(7)}`).join(';');
export const entpacke = (t: unknown): Punkt[] => (typeof t === 'string' && t ? t.split(';').map((q) => q.split(':').map(Number) as unknown as Punkt).filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y)) : []);

/* ---------- Ausgleichskurven ---------- */

export type Art = 'ursprung' | 'gerade' | 'quadrat' | 'anti' | 'exp' | 'keine';
export const ARTEN: Record<Art, string> = { ursprung: 'proportional', gerade: 'Gerade', quadrat: 'quadratisch', anti: 'antiproportional', exp: 'exponentiell', keine: 'nur Punkte' };
export interface Ausgleich {
  art: Art;
  f: (x: number) => number;
  /** Rechte Seite mit den gefundenen Zahlen. */
  tex: (x: string) => string;
  /** Mittlerer Fehler im Verhältnis zur Spannweite. */
  fehler: number;
}
const texZahl = (v: number): string => {
  if (!v) return '0';
  const h = Math.floor(Math.log10(Math.abs(v)));
  if (h > 4 || h < -3) return `${de(v / 10 ** h, 2)} \\cdot 10^{${h}}`;
  return de(v, clamp(2 - h, 0, 4)).replace(/(,\d*?)0+$/, '$1').replace(/,$/, '');
};
/** Kleinste Quadrate für zwei Werte: y = a·u(x) + b. */
function gerade(x: number[], y: number[]): [number, number] {
  const n = x.length;
  const [mx, my] = [x.reduce((a, b) => a + b, 0) / n, y.reduce((a, b) => a + b, 0) / n];
  const oben = x.reduce((s, v, i) => s + (v - mx) * (y[i] - my), 0);
  const unten = x.reduce((s, v) => s + (v - mx) ** 2, 0);
  const a = unten ? oben / unten : 0;
  return [a, my - a * mx];
}
const durchNull = (x: number[], y: number[]): number => x.reduce((s, v, i) => s + v * y[i], 0) / (x.reduce((s, v) => s + v * v, 0) || 1);

export function gleicheAus(p: readonly Punkt[], art: Art): Ausgleich | null {
  if (p.length < 2 || art === 'keine') return null;
  const [x, y] = [p.map((q) => q[0]), p.map((q) => q[1])];
  let f: (v: number) => number;
  let tex: (n: string) => string;
  if (art === 'ursprung' || art === 'quadrat' || art === 'anti') {
    if (art === 'anti' && x.some((v) => v === 0)) return null;
    const u = (v: number): number => (art === 'ursprung' ? v : art === 'quadrat' ? v * v : 1 / v);
    const a = durchNull(x.map(u), y);
    f = (v) => a * u(v);
    tex = (n) => (art === 'anti' ? `\\frac{${texZahl(a)}}{${n}}` : `${texZahl(a)} \\cdot ${n}${art === 'quadrat' ? '^2' : ''}`);
  } else if (art === 'gerade') {
    const [a, b] = gerade(x, y);
    f = (v) => a * v + b;
    tex = (n) => `${texZahl(a)} \\cdot ${n} ${b < 0 ? '-' : '+'} ${texZahl(Math.abs(b))}`;
  } else {
    if (y.some((v) => v <= 0)) return null;
    // Startwert über den Logarithmus, dann verfeinern, damit große Werte nicht zu wenig zählen
    let [k, a] = gerade(x, y.map(Math.log));
    a = Math.exp(a);
    for (let i = 0; i < 40; i++) {
      let [s11, s12, s22, b1, b2] = [0, 0, 0, 0, 0];
      for (let j = 0; j < x.length; j++) {
        const e = Math.exp(k * x[j]);
        const [da, dk, r] = [e, a * x[j] * e, y[j] - a * e];
        s11 += da * da;
        s12 += da * dk;
        s22 += dk * dk;
        b1 += da * r;
        b2 += dk * r;
      }
      const d = s11 * s22 - s12 * s12;
      if (!d || !Number.isFinite(d)) break;
      a += (b1 * s22 - b2 * s12) / d;
      k += (s11 * b2 - s12 * b1) / d;
    }
    if (!Number.isFinite(a) || !Number.isFinite(k)) return null;
    const [A, K] = [a, k];
    f = (v) => A * Math.exp(K * v);
    tex = (n) => `${texZahl(A)} \\cdot e^{${K < 0 ? '-' : ''}${texZahl(Math.abs(K))} \\cdot ${n}}`;
  }
  const spanne = Math.max(...y) - Math.min(...y) || Math.max(...y.map(Math.abs)) || 1;
  const fehler = Math.sqrt(p.reduce((s, [u, v]) => s + (f(u) - v) ** 2, 0) / p.length) / spanne;
  return Number.isFinite(fehler) ? { art, f, tex, fehler } : null;
}
/** Die einfachste Kurve, die gut genug passt. Eine schwierigere muss deutlich besser sein. */
export function besterAusgleich(p: readonly Punkt[]): Ausgleich | null {
  const alle = (['ursprung', 'gerade', 'quadrat', 'anti', 'exp'] as const).flatMap((a) => gleicheAus(p, a) ?? []);
  if (!alle.length) return null;
  const min = Math.min(...alle.map((a) => a.fehler));
  return alle.find((a) => a.fehler <= Math.max(0.03, min * 1.35)) ?? alle.sort((a, b) => a.fehler - b.fehler)[0];
}

/* ---------- Zeichnen ---------- */

/** Runde Schritte für die Achse: 1, 2 oder 5 mal eine Zehnerpotenz. */
export function achse(von: number, bis: number, n = 6): { von: number; bis: number; schritt: number } {
  const weite = bis - von || Math.abs(bis) || 1;
  const roh = weite / n;
  const z = 10 ** Math.floor(Math.log10(roh));
  const schritt = [1, 2, 5, 10].map((q) => q * z).find((q) => q >= roh * 0.999)!;
  return { von: Math.floor(von / schritt + 1e-9) * schritt, bis: Math.ceil(bis / schritt - 1e-9) * schritt, schritt };
}
/** Zerlegt LaTeX in Befehle, Zahlen und einzelne Zeichen. */
const stueckeVon = (tex: string): string[] => tex.replace(/\{,\}/g, ',').match(/\\[a-zA-Z]+|\d+(?:[.,]\d+)?|[^\s\\]/g) ?? [];
const fuge = (z: readonly string[]): string => z.join(' ').replace(/ ?([\^_{}()]) ?/g, '$1').replace(/(\d|\)) (?=[a-zA-Z(])/g, '$1').replace(/(\d),(\d)/g, '$1{,}$2');
/**
 * Aus „f(x) = 2x² + 3x − 1“ wird „f(x) = a x² + b x + c“ mit a = 2, b = 3 und c = −1. So lässt sich jede Zahl am Regler
 * verschieben. Hochzahlen, Indizes und Zehnerpotenzen bleiben stehen, höchstens vier Zahlen werden frei.
 */
export function loeseZahlen(tex: string): { tex: string; werte: Record<string, number> } {
  const nach = tex.indexOf('=') + 1;
  const [links, z] = [tex.slice(0, nach), stueckeVon(tex.slice(nach))];
  const namen = ['a', 'b', 'c', 'd', 'k', 'm', 'n'].filter((c) => !stueckeVon(tex).includes(c));
  const werte: Record<string, number> = {};
  const aus: string[] = [];
  const zahlAt = (i: number): number => Number((z[i] ?? '').replace(',', '.'));
  const istZahl = (i: number): boolean => /^\d/.test(z[i] ?? '');
  const nimm = (v: number): void => {
    const c = namen.shift()!;
    // „− 1“ wird „+ c“ mit c = −1, so schreibt man es in der Schule
    const minus = aus[aus.length - 1] === '-';
    if (minus) aus.pop();
    if (minus && aus.length && !'({='.includes(aus[aus.length - 1])) aus.push('+');
    werte[c] = minus ? -v : v;
    aus.push(c);
  };
  for (let i = 0; i < z.length; i++) {
    const frei = namen.length > 0 && Object.keys(werte).length < 4;
    // ½ zählt als eine Zahl
    if (frei && z[i] === '\\frac' && z[i + 1] === '{' && istZahl(i + 2) && z[i + 3] === '}' && z[i + 4] === '{' && istZahl(i + 5) && z[i + 6] === '}') {
      nimm(zahlAt(i + 2) / zahlAt(i + 5));
      i += 6;
    } else if (z[i] === '_' || (z[i] === '^' && (istZahl(i + 1) || (z[i + 1] === '{' && (istZahl(i + 2) || z[i + 2] === '-') && z.slice(i + 2, z.indexOf('}', i)).every((q) => /^[-\d]/.test(q)))))) {
      const ende = z[i + 1] === '{' ? z.indexOf('}', i) : i + 1;
      aus.push(...z.slice(i, ende + 1));
      i = ende;
    } else if (frei && istZahl(i) && !(z[i] === '10' && z[i + 1] === '^')) nimm(zahlAt(i));
    else aus.push(z[i]);
  }
  return { tex: `${links} ${fuge(aus)}`, werte };
}
/** Der Rückweg für die Anzeige: Die Buchstaben werden wieder zu Zahlen, und aus „+ −1“ wird „− 1“. */
export function mitZahlen(tex: string, werte: Readonly<Record<string, number>>): string {
  const nach = tex.indexOf('=') + 1;
  const z = stueckeVon(tex.slice(nach));
  const aus: string[] = [];
  for (const [i, q] of z.entries()) {
    if (!(q in werte)) {
      aus.push(q);
      continue;
    }
    let v = Number(werte[q].toPrecision(3));
    const vor = aus[aus.length - 1];
    if (vor === '+' && v < 0) {
      aus[aus.length - 1] = '-';
      v = -v;
    }
    // Vor einem Buchstaben schreibt niemand die 1
    if (Math.abs(v) === 1 && /^(?:[a-zA-Z(]|\\[a-z]+)$/.test(z[i + 1] ?? '') && z[i + 1] !== '\\cdot') {
      if (v < 0) aus.push('-');
    } else aus.push(String(v).replace('.', ','));
  }
  return `${tex.slice(0, nach)} ${fuge(aus)}`;
}
/** Nullstellen, Hoch- und Tiefpunkte zwischen `von` und `bis`. Sprünge und Pole zählen nicht. */
export interface Stelle {
  x: number;
  art: 'Nullstelle' | 'Hochpunkt' | 'Tiefpunkt';
}
export function besondere(f: (x: number) => number, von: number, bis: number): Stelle[] {
  // Eine ungerade Zahl von Schritten, damit runde Stellen nicht genau auf einen Messpunkt fallen
  const n = 397;
  const h = (bis - von) / n;
  const y = Array.from({ length: n + 1 }, (_, i) => f(von + i * h));
  const gross = Math.max(...y.filter(Number.isFinite).map(Math.abs)) || 1;
  const aus: Stelle[] = [];
  const dazu = (x: number, art: Stelle['art']): void => {
    if (!aus.some((s) => s.art === art && Math.abs(s.x - x) < 1.5 * h)) aus.push({ x: Math.abs(x) < 1e-6 * (bis - von) ? 0 : Number(x.toPrecision(9)), art });
  };
  for (let i = 0; i < n; i++) {
    const [a, b] = [y[i], y[i + 1]];
    if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
    if (a * b < 0) {
      let [l, r, fl] = [von + i * h, von + (i + 1) * h, a];
      for (let k = 0; k < 60; k++) {
        const m = (l + r) / 2;
        const fm = f(m);
        if (fl * fm <= 0) r = m;
        else [l, fl] = [m, fm];
      }
      // Am Pol wechselt das Vorzeichen auch, dort wird der Wert aber riesig statt null
      if (Math.abs(f((l + r) / 2)) < 1e-6 * gross) dazu((l + r) / 2, 'Nullstelle');
    }
    const c = y[i + 2];
    if (i + 2 > n || !Number.isFinite(c)) continue;
    const s = b > a && b >= c ? 1 : b < a && b <= c ? -1 : 0;
    if (!s || Math.abs(b - a) + Math.abs(b - c) > 0.3 * gross) continue;
    let [l, r] = [von + i * h, von + (i + 2) * h];
    for (let k = 0; k < 80; k++) {
      const [p, q] = [l + (r - l) / 3, r - (r - l) / 3];
      if (s * f(p) < s * f(q)) l = p;
      else r = q;
    }
    const x = (l + r) / 2;
    if (Math.abs(2 * b - a - c) < 1e-9 * gross) continue;
    dazu(Math.round(x * 1e6) / 1e6, s > 0 ? 'Hochpunkt' : 'Tiefpunkt');
    // Berührt die Kurve hier die Achse, ist es auch eine Nullstelle
    if (Math.abs(f(x)) < 1e-6 * gross) dazu(Math.round(x * 1e6) / 1e6, 'Nullstelle');
  }
  return aus.sort((p, q) => p.x - q.x);
}
/** Wie weit muss man schauen, damit alles Wichtige im Bild ist? */
export function weite(f: (x: number) => number): { bis: number; beide: boolean } {
  const links = Array.from({ length: 40 }, (_, i) => f(-0.13 - i * 0.24)).some(Number.isFinite);
  const wichtig = besondere(f, links ? -20 : 0, 20).filter((s) => Number.isFinite(f(s.x)));
  // Bei Sinus und Kosinus gibt es überall welche, dann reicht der übliche Ausschnitt
  const fern = wichtig.length > 6 ? 0 : Math.max(0, ...wichtig.map((s) => Math.abs(s.x)));
  return { bis: fern > 12 ? 20 : fern > 4.2 ? 10 : 5, beide: links };
}
const wertKey = (name: string): string => `w_${name}`;
const gemerkt = new Map<string, Rechnung | null>();
export function rechnungZu(p: ParamValues): Rechnung | null {
  const tex = String(p.formel ?? '');
  if (!tex) return null;
  const frei = String(p.frei ?? '');
  const key = `${tex}|${frei}`;
  if (!gemerkt.has(key)) gemerkt.set(key, liesGleichung(tex, frei ? frei.split('|') : []));
  return gemerkt.get(key)!;
}
/** Bis wohin die waagerechte Achse geht. Jede Größe merkt sich ihren eigenen Bereich, denn die Achse lässt sich wechseln. */
function bisZu(p: ParamValues): { key: string; wert: number } {
  const x = String(p.x);
  if (!p.x0 || x === p.x0) return { key: 'bis', wert: num(p, 'bis', 10) || 1 };
  return { key: `bis_${x}`, wert: num(p, `bis_${x}`, 2 * Math.abs(num(p, `n_${x}`, 5))) || 1 };
}
/** Regler im Fenster: bei Messreihen die Kurve, bei Formeln jede Größe außer der auf der Achse. */
export function diagrammRegler(p: ParamValues): ParamDef[] {
  if (p.punkte) return [{ key: 'art', label: 'Kurve', kind: 'select', unit: '', defaultValue: 'gerade', options: (Object.keys(ARTEN) as Art[]).filter((a) => a === 'keine' || gleicheAus(entpacke(p.punkte), a)).map((value) => ({ value, label: ARTEN[value] })) }];
  const r = rechnungZu(p);
  if (!r) return [];
  const [x, bis] = [String(p.x), bisZu(p)];
  const max = achse(0, Math.abs(num(p, bis.key.replace('bis', 'n_bis'), bis.wert)) * 2, 1).bis;
  const wahl = r.groessen.length > 1 && p.x0 && !p.frei;
  return [
    ...(wahl ? [{ key: 'x', label: 'Waagerecht', kind: 'select', unit: '', defaultValue: String(p.x0), options: r.groessen.map((g) => ({ value: g, label: `$${g}$` })) } satisfies ParamDef] : []),
    ...r.groessen.filter((g) => g !== p.x).map((g): ParamDef => {
      const v = num(p, `n_${g}`, num(p, wertKey(g), 1)) || 1;
      // Bei einer Funktion darf jede Zahl auch negativ werden
      if (p.frei) {
        const m = achse(0, Math.max(5, 2 * Math.abs(v)), 1).bis;
        return { key: wertKey(g), label: `$${g}$`, kind: 'range', unit: '', defaultValue: v, min: -m, max: m, step: m > 20 ? 1 : 0.1 };
      }
      return { key: wertKey(g), label: `$${g}$`, kind: 'range', unit: String(p[`e_${g}`] ?? ''), defaultValue: v, min: Math.min(0, 2 * v), max: Math.max(0, 2 * v), step: 10 ** (Math.floor(Math.log10(Math.abs(v))) - 1) };
    }),
    { key: bis.key, label: `$${x}$ bis`, kind: 'range', unit: String(p[`e_${x}`] ?? ''), defaultValue: bis.wert, min: max / 20, max, step: max / 20 },
  ];
}

/** Platz der Achsen auf der Zeichenfläche von 160 mal 100. */
const [X0, Y0, B, H] = [22, 17, 118, 66];
type Achse = ReturnType<typeof achse>;
const lageIn = (ax: Achse, ay: Achse) => (x: number, y: number): Pt => [X0 + (B * (x - ax.von)) / (ax.bis - ax.von), Y0 + (H * (y - ay.von)) / (ay.bis - ay.von)];

export const diagrammSzene: Scene = (g, p) => {
  const r = rechnungZu(p);
  // Bei einer Funktion steht oben, wie sie mit den Reglern gerade heißt
  const nx = r && p.x0 && p.x !== p.x0 ? `$${String(p.x)}$${p[`e_${String(p.x)}`] ? ` in ${String(p[`e_${String(p.x)}`])}` : ''}` : String(p.xName ?? 'x');
  const ny = String(p.yName ?? 'y');
  const gerade = r && p.zahlen ? `$${mitZahlen(String(p.formel), Object.fromEntries(String(p.zahlen).split('|').map((q) => [q, num(p, wertKey(q), 1)])))}$` : r && p.frei ? `$${String(p.formel)}$` : '';
  const punkte = entpacke(p.punkte);
  const kurve = entpacke(p.kurve);
  let f: ((x: number) => number) | null = null;
  let gleichung = '';
  let [x1, x2] = [0, 1];
  if (r) {
    const werte = Object.fromEntries(r.groessen.map((q) => [q, num(p, wertKey(q), 1)]));
    f = (x) => r.rechne({ ...werte, [String(p.x)]: x });
    x2 = bisZu(p).wert;
    if (p.beide) x1 = -x2;
  } else if (punkte.length) {
    const a = p.art === undefined ? besterAusgleich(punkte) : gleicheAus(punkte, p.art as Art);
    if (a) {
      f = a.f;
      gleichung = a.tex(kuerzel(nx));
    }
    const xs = punkte.map((q) => q[0]);
    [x1, x2] = [Math.min(0, ...xs), Math.max(0, ...xs)];
  }
  if (kurve.length) return zeichneSkizze(g, kurve, p);
  if (p.verlauf) return zeichneVerlauf(g, p, nx, ny);

  const ax = achse(x1, x2, p.frei ? 10 : 6);
  const n = 160;
  const roh = f ? Array.from({ length: n + 1 }, (_, i) => f!(ax.von + ((ax.bis - ax.von) * i) / n)).filter(Number.isFinite) : [];
  // Bei 1/x läuft die Kurve ins Unendliche, die Achse richtet sich dann nach dem Großteil der Werte
  const sortiert = [...roh].map(Math.abs).sort((a, b) => a - b);
  let grenze = punkte.length ? Math.max(...punkte.map((q) => Math.abs(q[1]))) * 1.25 : (sortiert[Math.floor(sortiert.length * 0.9)] ?? 1) * 1.6;
  const stellen = f && p.frei ? besondere(f, ax.von, ax.bis) : [];
  if (f && p.frei) {
    // Bei einer Funktion zählt die Gegend um Nullstellen und Extrempunkte. Weit draußen darf die Kurve oben hinauslaufen
    const hoch = [f(0), ...stellen.map((s) => f!(s.x))].filter(Number.isFinite).map(Math.abs);
    grenze = Math.max(4 * Math.max(0, ...hoch), 2 * ax.bis, sortiert[Math.floor(sortiert.length * 0.35)] ?? 0);
  }
  const knapp = Boolean(p.frei) || sortiert[sortiert.length - 1] > grenze * 1.6;
  const ys = [...(punkte.length ? punkte.map((q) => q[1]) : roh.filter((v) => Math.abs(v) <= grenze || !knapp)), 0];
  const ay = achse(Math.min(...ys), Math.max(...ys) || 1, 5);
  const { P, nullX, nullY } = zeichneAchsen(g, ax, ay, nx, ny);
  if (f) {
    const drin = (y: number): boolean => Number.isFinite(y) && y >= ay.von - (ay.bis - ay.von) * 0.02 && y <= ay.bis + (ay.bis - ay.von) * 0.04;
    // Nur zusammenhängende Stücke zeichnen, die im Bild liegen
    let stueck: number[] = [];
    const male = (): void => {
      if (stueck.length > 1) graph(g, P, f!, stueck[0], stueck[stueck.length - 1], 'electric', { n: Math.max(8, stueck.length), w: 0.95 });
      stueck = [];
    };
    for (let i = 0; i <= n; i++) {
      const x = ax.von + ((ax.bis - ax.von) * i) / n;
      if (drin(f(x))) stueck.push(x);
      else male();
    }
    male();
  }
  // Messwerte sind Kreuze, wie im Protokoll
  for (const [x, y] of punkte) {
    const [a, b] = P(x, y);
    for (const s of [-1, 1]) g.line(a - 1.5, b - s * 1.5, a + 1.5, b + s * 1.5, 'ink', 0.55);
  }
  if (f && r) {
    // Ablesen: Punkt auf der Kurve verschieben. In der Nähe von Nullstellen, Hoch- und Tiefpunkten rastet er ein
    let bei = clamp(num(p, 'bei', (ax.von + ax.bis) / 2), ax.von, ax.bis);
    const f0 = f;
    for (const s of stellen.length > 12 ? [] : stellen) {
      const q = P(s.x, f0(s.x));
      if (q[1] <= Y0 + H + 2 && q[1] >= Y0 - 2) g.circle(q[0], q[1], 1.1, { fill: 'paper', c: 'electric', w: 0.45 });
    }
    const nahe = stellen.filter((s) => Math.abs(s.x - bei) < 0.014 * (ax.bis - ax.von)).sort((a, b) => Math.abs(a.x - bei) - Math.abs(b.x - bei));
    // Wo sich beides trifft, zählt der Hoch- oder Tiefpunkt
    const rast = nahe.find((s) => s.art !== 'Nullstelle') ?? nahe[0];
    if (rast) bei = rast.x;
    // Liegt der Punkt gerade außerhalb des Bildes, rückt er bis an den Rand der Kurve
    if (p.frei) for (let i = 0; i < 200 && !(f0(bei) >= ay.von && f0(bei) <= ay.bis); i++) bei -= (Math.sign(bei) * (ax.bis - ax.von)) / 400;
    const y = f(bei);
    if (Number.isFinite(y) && y >= ay.von && y <= ay.bis) {
      const [a, b] = P(bei, y);
      g.line(a, nullY, a, b, 'faint', 0.35, { dash: true });
      g.line(nullX, b, a, b, 'faint', 0.35, { dash: true });
      g.circle(a, b, 1.5, { fill: 'electric' });
      g.handle(a, b, 2.6, 'x', (q) => ({ bei: ax.von + ((q - X0) / B) * (ax.bis - ax.von) }));
      g.text(X0 + B + (gerade ? 12 : 0), Y0 + H + (gerade ? 14 : 8), `${rast ? `${t(rast.art)}   ` : ''}$${kuerzel(nx)}$ = ${ohneNullen(bei)}   $${kuerzel(ny)}$ = ${ohneNullen(Math.abs(y) < 1e-9 ? 0 : y)}`, { size: 4.2, c: 'electric', align: 'right' });
    }
    // Wie die Funktion mit den Reglern gerade heißt
    if (gerade) g.text(X0 - 14, Y0 + H + 14, gerade, { size: 4.6, bold: true, align: 'left' });
  } else if (gleichung) g.text(X0 + B, Y0 + H + 8, `$${kuerzel(ny)} \\approx ${gleichung}$`, { size: 4.4, bold: true, c: 'electric', align: 'right' });
  return { look: '' };
};
/** Aus „$t$ in s“ wird „t“. */
const kuerzel = (t: string): string => /\$([^$]+)\$/.exec(t)?.[1] ?? t;
const kurz = (v: number): string => {
  const h = v ? Math.floor(Math.log10(Math.abs(v))) : 0;
  return h > 4 || h < -3 ? `$${texZahl(v)}$` : de(v, clamp(2 - h, 0, 4));
};
/** Beim Ablesen steht „2,5“ und nicht „2,50“. */
const ohneNullen = (v: number): string => kurz(v).replace(/^(-?\d+[.,]\d*?)0+$/, '$1').replace(/[.,]$/, '');
/** Sehr große und kleine Zahlen bekommen ihre Zehnerpotenz an die Achse geschrieben. */
const zehner = (bis: number, von: number): number => {
  const h = Math.floor(Math.log10(Math.max(Math.abs(bis), Math.abs(von)) || 1));
  return h > 3 || h < -2 ? h : 0;
};
const stufe = (v: number, schritt: number, z: number): string => de(v / 10 ** z, clamp(-Math.floor(Math.log10(schritt / 10 ** z) + 1e-9), 0, 4));
const mitZehner = (name: string, z: number): string => (z ? `${name} · $10^{${z}}$` : name);

/** Achsen mit Zahlen. Zurück kommt, wo ein Punkt auf der Zeichnung liegt. */
function zeichneAchsen(g: Pen, ax: Achse, ay: Achse, nx: string, ny: string): { P: (x: number, y: number) => Pt; nullX: number; nullY: number } {
  const P = lageIn(ax, ay);
  const [nullX, nullY] = [P(clamp(0, ax.von, ax.bis), 0)[0], P(0, clamp(0, ay.von, ay.bis))[1]];
  const [zx, zy] = [zehner(ax.bis, ax.von), zehner(ay.bis, ay.von)];
  for (let v = ax.von; v <= ax.bis + ax.schritt / 2; v += ax.schritt) {
    const x = P(v, 0)[0];
    g.line(x, nullY - 1, x, nullY + 1, 'soft', 0.4);
    if (Math.abs(v) > ax.schritt / 2) g.text(x, nullY - 4, stufe(v, ax.schritt, zx), { size: 3.6, c: 'soft' });
  }
  for (let v = ay.von; v <= ay.bis + ay.schritt / 2; v += ay.schritt) {
    const y = P(0, v)[1];
    g.line(nullX - 1, y, nullX + 1, y, 'soft', 0.4);
    if (Math.abs(v) > ay.schritt / 2) g.text(nullX - 2.4, y, stufe(v, ay.schritt, zy), { size: 3.6, c: 'soft', align: 'right' });
  }
  g.text(nullX - 2.4, nullY - 4, '0', { size: 3.6, c: 'soft', align: 'right' });
  g.arrow(X0, nullY, B + 9, 0, 'ink', '', { w: 0.5 });
  g.arrow(nullX, Y0, 0, H + 9, 'ink', '', { w: 0.5 });
  g.text(X0 + B + 12, nullY - (nx.length > 6 ? 9 : 4.4), mitZehner(nx, zx), { size: 4.4, bold: true, align: 'right' });
  g.text(nullX + 3, Y0 + H + 8, mitZehner(ny, zy), { size: 4.4, bold: true, align: 'left' });
  return { P, nullX, nullY };
}

/** Kurven eines Ablaufs über der Zeit, dazu ein Punkt zum Ablesen. */
interface Zeitbild {
  kurven: Punkt[][];
  ax: Achse;
  ay: Achse;
}
const zeitbilder = new Map<string, Zeitbild>();
function zeitbild(p: ParamValues): Zeitbild {
  const key = `${p.verlauf}#${p.davor ?? ''}`;
  let b = zeitbilder.get(key);
  if (!b) {
    const lies = (t: unknown): Punkt[][] => (t ? String(t).split('|').map(entpacke) : []);
    const kurven = lies(p.verlauf);
    // Auch die Kurve von vorher passt ins Bild, sonst sieht man den Unterschied nicht
    const ys = [0, ...[...kurven, ...lies(p.davor)].flat().map((q) => q[1])];
    b = { kurven, ax: achse(0, Math.max(...kurven.flat().map((q) => q[0]))), ay: achse(Math.min(...ys), Math.max(...ys) || (Math.min(...ys) ? 0 : 1), 5) };
    if (zeitbilder.size > 40) zeitbilder.clear();
    zeitbilder.set(key, b);
  }
  return b;
}
const dazwischen = (k: readonly Punkt[], x: number): number | null => {
  const i = k.findIndex((q) => q[0] >= x);
  if (i < 0 || !k.length) return null;
  if (!i) return k[0][1];
  const [[x1, y1], [x2, y2]] = [k[i - 1], k[i]];
  return y1 + ((y2 - y1) * (x - x1)) / (x2 - x1 || 1);
};
/** Wo die Kurven zur Zeit `t` stehen, als Anteil von Breite und Höhe des Bildes. */
export function stellen(p: ParamValues, t: number): Array<[number, number]> {
  const { kurven, ax, ay } = zeitbild(p);
  const P = lageIn(ax, ay);
  return kurven.flatMap((k) => {
    const y = dazwischen(k, t);
    if (y === null) return [];
    const [a, b] = P(t, y);
    return [[a / 160, 1 - b / 100]];
  });
}
function zeichneVerlauf(g: Pen, p: ParamValues, nx: string, ny: string): { look: string } {
  const { kurven, ax, ay } = zeitbild(p);
  const { P, nullX, nullY } = zeichneAchsen(g, ax, ay, nx, ny);
  const namen = String(p.namen ?? '').split('|');
  if (p.davor) for (const k of String(p.davor).split('|').map(entpacke)) g.path(k.filter((q) => q[0] <= ax.bis).map(([x, y]) => P(x, y)), { c: 'soft', w: 0.4, dash: true });
  const belegt: Pt[] = [];
  kurven.forEach((k, i) => {
    const c = FARBEN[i % FARBEN.length];
    const pts = k.map(([x, y]) => P(x, y));
    g.path(pts, { c, w: 0.95 });
    if (kurven.length < 2) return;
    // Der Name steht dort an der Kurve, wo er von allen anderen am weitesten weg ist
    let [best, wo]: [number, Pt] = [-Infinity, pts[pts.length - 1]];
    for (let j = 6; j < pts.length - 3; j += 3) {
      for (const h of [5, -5, 8, -8]) {
        const q: Pt = [pts[j][0], pts[j][1] + h];
        if (q[1] < Y0 + 2 || q[1] > Y0 + H + 1 || q[0] < X0 + 8) continue;
        const frei = Math.min(...kurven.flatMap((a) => a.map(([x, y]) => P(x, y))).map((r) => Math.hypot((r[0] - q[0]) * 0.62, (r[1] - q[1]) * 1.3)), ...belegt.map((r) => Math.hypot(r[0] - q[0], r[1] - q[1]) / 2.4), Math.abs(q[1] - nullY) * 0.9);
        if (frei > best) [best, wo] = [frei, q];
      }
    }
    belegt.push(wo);
    g.text(wo[0], wo[1], `$${namen[i]}$`, { size: 4.4, bold: true, c });
  });
  if (p.lebt) return { look: '' };
  const ende = Math.max(...kurven.map((k) => k[k.length - 1][0]));
  const bei = clamp(num(p, 'bei', ende / 2), 0, ende);
  const werte = kurven.map((k) => dazwischen(k, bei) ?? 0);
  const x = P(bei, 0)[0];
  g.line(x, nullY, x, P(0, werte.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a), 0))[1], 'faint', 0.35, { dash: true });
  if (werte.length === 1) g.line(nullX, P(0, werte[0])[1], x, P(0, werte[0])[1], 'faint', 0.35, { dash: true });
  for (const [i, y] of werte.entries()) g.circle(x, P(0, y)[1], 1.5, { fill: FARBEN[i % FARBEN.length] });
  g.handle(x, P(0, werte[0])[1], 2.6, 'x', (q) => ({ bei: ax.von + ((q - X0) / B) * (ax.bis - ax.von) }));
  g.text(X0 + B, Y0 + H + 8, [`$${kuerzel(nx)}$ = ${kurz(bei)}`, ...werte.map((y, i) => `$${namen[i]}$ = ${kurz(y)}`)].join('   '), { size: 4.2, c: 'electric', align: 'right' });
  return { look: '' };
}
const FARBEN = ['electric', 'ink', 'soft'] as const;

function zeichneSkizze(g: Pen, kurve: Punkt[], p: ParamValues): { look: string } {
  const [X0, Y0, B, H] = [22, 14, 116, 70];
  const oy = clamp(num(p, 'nullY', 0), 0, 1);
  g.arrow(X0, Y0 + oy * H, B + 9, 0, 'ink', '', { w: 0.5 });
  g.arrow(X0, Y0, 0, H + 9, 'ink', '', { w: 0.5 });
  if (p.xName) g.text(X0 + B + 11, Y0 + oy * H - 4.6, String(p.xName), { size: 4.8, bold: true, align: 'right' });
  if (p.yName) g.text(X0 + 3, Y0 + H + 8, String(p.yName), { size: 4.8, bold: true, align: 'left' });
  // Mehrere Kurven sind durch einen Sprung nach links getrennt
  let zug: Pt[] = [];
  const male = (): void => {
    if (zug.length > 1) g.path(zug, { c: 'electric', w: 0.95 });
    zug = [];
  };
  let vor = -Infinity;
  for (const [x, y] of kurve) {
    if (x < vor - 1e-6) male();
    zug.push([X0 + x * B, Y0 + y * H]);
    vor = x;
  }
  male();
  return { look: '' };
}

/** Diagramme und Mathe brauchen keine Zeit, nur ihre Werte. */
export const stillerLauf = (id: string): ExperimentRuntime => ({ reset: () => undefined, step: () => undefined, snapshot: () => ({ experimentId: id, time: 0, bodies: [], vectors: [], metrics: {} }) }) as unknown as ExperimentRuntime;
// Die Bühne sucht hier nach, was man ziehen darf
EXPERIMENT_BY_ID[DIAGRAMM] ??= { id: DIAGRAMM, shortTitle: 'Diagramm', title: 'Diagramm', formulas: [], params: [{ key: 'bei', label: '', kind: 'range', unit: '', defaultValue: 0, min: -1e30, max: 1e30 }] } as unknown as ExperimentSpec;

/** Die Werte für ein Diagramm aus einer Formel, fertig für den Kasten auf der Seite. */
export function ausFormel(tex: string, r: Rechnung, x: string, bis: number, werte: Readonly<Record<string, number>>, einheiten: Readonly<Record<string, string>>): Record<string, number | string> {
  const name = (n: string): string => (einheiten[n] ? `$${n}$ in ${einheiten[n]}` : `$${n}$`);
  const p: Record<string, number | string> = { formel: tex, x, x0: x, bis, n_bis: bis, bei: bis / 2, xName: name(x), yName: name(r.links) };
  for (const g of r.groessen) {
    if (einheiten[g]) p[`e_${g}`] = einheiten[g];
    p[wertKey(g)] = p[`n_${g}`] = g === x ? bis / 2 : werte[g];
  }
  return p;
}
