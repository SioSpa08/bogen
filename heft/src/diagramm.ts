import { EXPERIMENT_BY_ID } from '../../src/physics/curriculum/catalog';
import type { ExperimentSpec } from '../../src/physics/curriculum/catalogTypes';
import type { ExperimentRuntime, ParamDef, ParamValues } from '../../src/physics/simulations/types';
import { graph } from '../../src/vis2d/parts';
import { clamp, de, num, type Pen, type Pt } from '../../src/vis2d/pen';
import type { Scene } from '../../src/vis2d/scenes';
import { liesGleichung, type Rechnung } from './rechnen';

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
/** Regler im Fenster: bei Messreihen die Kurve, bei Formeln jede Größe außer der auf der Achse. */
export function diagrammRegler(p: ParamValues): ParamDef[] {
  if (p.punkte) return [{ key: 'art', label: 'Kurve', kind: 'select', unit: '', defaultValue: 'gerade', options: (Object.keys(ARTEN) as Art[]).filter((a) => a === 'keine' || gleicheAus(entpacke(p.punkte), a)).map((value) => ({ value, label: ARTEN[value] })) }];
  const r = rechnungZu(p);
  if (!r) return [];
  const max = achse(0, Math.abs(num(p, 'n_bis', 10)) * 2, 1).bis;
  return [
    ...r.groessen.filter((g) => g !== p.x).map((g): ParamDef => {
      const v = num(p, `n_${g}`, num(p, wertKey(g), 1)) || 1;
      return { key: wertKey(g), label: `$${g}$`, kind: 'range', unit: String(p[`e_${g}`] ?? ''), defaultValue: v, min: Math.min(0, 2 * v), max: Math.max(0, 2 * v), step: 10 ** (Math.floor(Math.log10(Math.abs(v))) - 1) };
    }),
    { key: 'bis', label: `$${String(p.x)}$ bis`, kind: 'range', unit: String(p[`e_${String(p.x)}`] ?? ''), defaultValue: 10, min: max / 20, max, step: max / 20 },
  ];
}

/** Platz der Achsen auf der Zeichenfläche von 160 mal 100. */
const [X0, Y0, B, H] = [22, 17, 118, 66];
type Achse = ReturnType<typeof achse>;
const lageIn = (ax: Achse, ay: Achse) => (x: number, y: number): Pt => [X0 + (B * (x - ax.von)) / (ax.bis - ax.von), Y0 + (H * (y - ay.von)) / (ay.bis - ay.von)];

export const diagrammSzene: Scene = (g, p) => {
  const [nx, ny] = [String(p.xName ?? 'x'), String(p.yName ?? 'y')];
  const r = rechnungZu(p);
  const punkte = entpacke(p.punkte);
  const kurve = entpacke(p.kurve);
  let f: ((x: number) => number) | null = null;
  let gleichung = '';
  let [x1, x2] = [0, 1];
  if (r) {
    const werte = Object.fromEntries(r.groessen.map((q) => [q, num(p, wertKey(q), 1)]));
    f = (x) => r.rechne({ ...werte, [String(p.x)]: x });
    x2 = num(p, 'bis', 10) || 1;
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

  const ax = achse(x1, x2);
  const n = 160;
  const roh = f ? Array.from({ length: n + 1 }, (_, i) => f!(ax.von + ((ax.bis - ax.von) * i) / n)).filter(Number.isFinite) : [];
  // Bei 1/x läuft die Kurve ins Unendliche, die Achse richtet sich dann nach dem Großteil der Werte
  const sortiert = [...roh].map(Math.abs).sort((a, b) => a - b);
  const grenze = punkte.length ? Math.max(...punkte.map((q) => Math.abs(q[1]))) * 1.25 : (sortiert[Math.floor(sortiert.length * 0.9)] ?? 1) * 1.6;
  const ys = [...(punkte.length ? punkte.map((q) => q[1]) : roh.filter((v) => Math.abs(v) <= grenze || sortiert[sortiert.length - 1] <= grenze * 1.6)), 0];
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
    // Ablesen: Punkt auf der Kurve verschieben
    const bei = clamp(num(p, 'bei', (ax.von + ax.bis) / 2), ax.von, ax.bis);
    const y = f(bei);
    if (Number.isFinite(y) && y >= ay.von && y <= ay.bis) {
      const [a, b] = P(bei, y);
      g.line(a, nullY, a, b, 'faint', 0.35, { dash: true });
      g.line(nullX, b, a, b, 'faint', 0.35, { dash: true });
      g.circle(a, b, 1.5, { fill: 'electric' });
      g.handle(a, b, 2.6, 'x', (q) => ({ bei: ax.von + ((q - X0) / B) * (ax.bis - ax.von) }));
      g.text(X0 + B, Y0 + H + 8, `$${kuerzel(nx)}$ = ${kurz(bei)}   $${kuerzel(ny)}$ = ${kurz(y)}`, { size: 4.2, c: 'electric', align: 'right' });
    }
  } else if (gleichung) g.text(X0 + B, Y0 + H + 8, `$${kuerzel(ny)} \\approx ${gleichung}$`, { size: 4.4, bold: true, c: 'electric', align: 'right' });
  return { look: '' };
};
/** Aus „$t$ in s“ wird „t“. */
const kuerzel = (t: string): string => /\$([^$]+)\$/.exec(t)?.[1] ?? t;
const kurz = (v: number): string => {
  const h = v ? Math.floor(Math.log10(Math.abs(v))) : 0;
  return h > 4 || h < -3 ? `$${texZahl(v)}$` : de(v, clamp(2 - h, 0, 4));
};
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
  const p: Record<string, number | string> = { formel: tex, x, bis, n_bis: bis, bei: bis / 2, xName: name(x), yName: name(r.links) };
  for (const g of r.groessen) {
    if (einheiten[g]) p[`e_${g}`] = einheiten[g];
    if (g !== x) p[wertKey(g)] = p[`n_${g}`] = werte[g];
  }
  return p;
}
