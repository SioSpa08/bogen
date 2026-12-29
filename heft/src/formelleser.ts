import { type Glyphe, SCHRIFT } from './schrift';

/**
 * Liest handgeschriebene Formeln, ganz auf dem Gerät. Verglichen wird jeder Buchstabe mit der eigenen Schrift aus
 * „Meine Schrift“ und mit der Vorlage. Danach wird aus der Lage der Zeichen eine Formel: Brüche, Wurzeln, hoch, tief.
 */
export type Zug = readonly number[];
interface Kiste {
  l: number;
  r: number;
  o: number;
  u: number;
}
interface Muster {
  /** x, y und die Richtung des Strichs, je Punkt vier Zahlen. */
  p: Float64Array;
  form: number;
  striche: number;
  /** Maße im Raster der Vorlage: Grundlinie bei 9, Großbuchstaben 21 hoch. */
  hoch: number;
  unten: number;
  /** Mitte des Zeichens über der Grundlinie. */
  mitte: number;
  aufschlag: number;
  /** So viele Striche berühren keinen anderen, zum Beispiel der Punkt auf dem i. */
  lose: number;
}
/** Ein gelesenes Stück mit seinem Platz auf dem Papier. */
interface Stueck extends Kiste {
  tex: string;
  zeichen: string;
  /** Hier läge die Grundlinie, wenn es auf der Hauptzeile stünde. */
  grund: number;
  mass: number;
  flach: boolean;
  kosten: number;
  /** Mitte über der Grundlinie im Raster, damit man sieht, ob es hoch- oder tiefgestellt ist. */
  mitte?: number;
  zuege?: readonly Zug[];
  /** Bruch oder Wurzel: Der Inhalt wird erst am Ende gesetzt. */
  bau?: () => string;
  vektor?: boolean;
  /** Ein Klammerpaar mit Inhalt. Es steht immer auf der Zeile, nie tiefgestellt. */
  klammer?: boolean;
  /** Was es sonst noch sein könnte. */
  sonst?: Array<{ c: string; d: number; m: Muster }>;
}
type Ebene = 'zeile' | 'hoch' | 'tief';
export interface Gelesen {
  tex: string;
  /** Mittlere Abweichung je Zeichen, klein ist gut. */
  kosten: number;
  zeichen: number;
  /** Dasselbe mit einem Platzhalter je Zeichen, damit sich jedes einzeln prüfen lässt. */
  roh: string;
  stuecke: Array<{ zeichen: string; zuege: readonly Zug[]; mass: number; kosten: number }>;
}

const N = 32;
const HOCH = 21;
export const LESBAR = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZαβγδεηθλμνπρστφψωΔΦΨΩΣ∞ħ∂+/()<>≈→°∫';
const TEX: Record<string, string> = {
  α: '\\alpha', β: '\\beta', γ: '\\gamma', δ: '\\delta', ε: '\\varepsilon', η: '\\eta', θ: '\\theta', λ: '\\lambda', μ: '\\mu', ν: '\\nu', π: '\\pi', ρ: '\\rho', σ: '\\sigma', τ: '\\tau', φ: '\\varphi', ψ: '\\psi', ω: '\\omega',
  Δ: '\\Delta', Φ: '\\Phi', Ψ: '\\Psi', Ω: '\\Omega', Σ: '\\sum', '∞': '\\infty', ħ: '\\hbar', '∂': '\\partial', '−': '-', '·': '\\cdot', '≈': '\\approx', '→': '\\to', '°': '^{\\circ}', '∫': '\\int', '<': '<', '>': '>',
};
/** Was in Formeln selten ist, muss deutlicher zu sehen sein. */
const SELTEN: Record<string, number> = { ρ: 0.02, θ: 0.025, β: 0.015, Δ: 0.005, U: 0.01, G: 0.004, o: 0.05, O: 0.05, ħ: 0.03, '∂': 0.04, X: 0.03, Y: 0.02, Z: 0.02, K: 0.015, S: 0.015, ν: 0.02, ψ: 0.02, Ψ: 0.03, '∞': 0.03, η: 0.02, '≈': 0.02, '°': 0.03, '<': 0.02, '>': 0.02, '/': 0.02, ':': 0.02, J: 0.02, j: 0.02, l: 0.02, I: 0.012, '(': 0.012, ')': 0.012, C: 0.01, V: 0.01, W: 0.015, P: 0.01, σ: 0.015, δ: 0.02, ε: 0.015, w: 0.015, k: 0.005, y: 0.01, z: 0.015, u: 0.01, D: 0.01, q: 0.01, '∫': 0.03, i: 0.01, ',': 0 };

const kiste = (zuege: readonly Zug[]): Kiste => {
  const k = { l: Infinity, r: -Infinity, o: Infinity, u: -Infinity };
  for (const q of zuege)
    for (let i = 0; i < q.length; i += 2) {
      if (q[i] < k.l) k.l = q[i];
      if (q[i] > k.r) k.r = q[i];
      if (q[i + 1] < k.o) k.o = q[i + 1];
      if (q[i + 1] > k.u) k.u = q[i + 1];
    }
  return k;
};
const breit = (k: Kiste): number => k.r - k.l;
const hoch = (k: Kiste): number => k.u - k.o;
const mx = (k: Kiste): number => (k.l + k.r) / 2;
const my = (k: Kiste): number => (k.o + k.u) / 2;
const mitte = (z: number[]): number => [...z].sort((a, b) => a - b)[Math.floor(z.length / 2)] ?? 0;

/** Verteilt gleich viele Punkte auf alle Striche und bringt das Zeichen auf eine feste Größe. */
function merkmal(zuege: readonly Zug[]): { p: Float64Array; form: number } {
  const lang = zuege.map((q) => {
    let n = 0;
    for (let i = 2; i < q.length; i += 2) n += Math.hypot(q[i] - q[i - 2], q[i + 1] - q[i - 1]);
    return n;
  });
  const ganz = lang.reduce((a, b) => a + b, 0) || 1;
  const k = kiste(zuege);
  const s = 1 / Math.max(breit(k), hoch(k), 1e-6);
  const aus: number[] = [];
  let rest = N;
  zuege.forEach((q, nr) => {
    const n = nr === zuege.length - 1 ? rest : Math.max(2, Math.min(rest - 2 * (zuege.length - nr - 1), Math.round((N * lang[nr]) / ganz)));
    rest -= n;
    let i = 2;
    let bis = 0;
    let da = q.length > 2 ? Math.hypot(q[2] - q[0], q[3] - q[1]) : 0;
    for (let j = 0; j < n; j++) {
      const soll = (lang[nr] * j) / Math.max(1, n - 1);
      while (i < q.length - 2 && bis + da < soll) {
        bis += da;
        i += 2;
        da = Math.hypot(q[i] - q[i - 2], q[i + 1] - q[i - 1]);
      }
      const t = da ? Math.min(1, (soll - bis) / da) : 0;
      const [ax, ay, bx, by] = q.length > 2 ? [q[i - 2], q[i - 1], q[i], q[i + 1]] : [q[0], q[1], q[0], q[1]];
      const w = 2 * Math.atan2(by - ay, bx - ax);
      aus.push((ax + (bx - ax) * t - mx(k)) * s, (ay + (by - ay) * t - my(k)) * s, da ? Math.cos(w) : 0, da ? Math.sin(w) : 0);
    }
  });
  return { p: Float64Array.from(aus), form: Math.log((breit(k) * s + 0.12) / (hoch(k) * s + 0.12)) };
}

const HIN = new Float64Array(N * 2);
/** Wie verschieden sind zwei Zeichen? Jeder Punkt sucht sich den nächsten im anderen, in beide Richtungen. */
function abstand(a: Float64Array, b: Float64Array, grenze: number): number {
  let summe = 0;
  const [na, nb] = [a.length / 4, b.length / 4];
  const beste = new Float64Array(nb).fill(9);
  for (let i = 0; i < na; i++) {
    let min = 9;
    const [x, y, c, s] = [a[4 * i], a[4 * i + 1], a[4 * i + 2], a[4 * i + 3]];
    for (let j = 0; j < nb; j++) {
      const [dx, dy] = [x - b[4 * j], y - b[4 * j + 1]];
      const d = dx * dx + dy * dy + 0.018 * (1 - (c * b[4 * j + 2] + s * b[4 * j + 3]));
      if (d < min) min = d;
      if (d < beste[j]) beste[j] = d;
    }
    HIN[i] = Math.sqrt(min);
    summe += HIN[i] / na;
    if (summe > 2.2 * grenze) return 9;
  }
  for (let j = 0; j < nb; j++) {
    beste[j] = Math.sqrt(beste[j]);
    summe += beste[j] / nb;
  }
  // Ein fehlender Bogen fällt im Mittel kaum auf, unterscheidet aber e von c. Deshalb zählen die schlechtesten Stellen extra
  const schlimm = (q: Float64Array, n: number): number => {
    const z = q.slice(0, n).sort();
    return (z[n - 1] + z[n - 2] + z[n - 3] + z[n - 4]) / 4;
  };
  return 0.36 * summe + 0.14 * Math.max(schlimm(HIN, na), schlimm(beste, nb)) + 0.06 * Math.min(schlimm(HIN, na), schlimm(beste, nb));
}

/** Kleinster Abstand zweier Striche, gemessen an ihren Punkten und Teilstücken. */
function luecke(a: Zug, b: Zug): number {
  let min = Infinity;
  const zu = (q: Zug, z: Zug): void => {
    for (let i = 0; i < q.length; i += 2)
      for (let j = 0; j < z.length; j += 2) {
        const [ax, ay, bx, by] = [z[Math.max(0, j - 2)], z[Math.max(1, j - 1)], z[j], z[j + 1]];
        const l = (bx - ax) ** 2 + (by - ay) ** 2;
        const t = l ? Math.max(0, Math.min(1, ((q[i] - ax) * (bx - ax) + (q[i + 1] - ay) * (by - ay)) / l)) : 0;
        min = Math.min(min, (ax + t * (bx - ax) - q[i]) ** 2 + (ay + t * (by - ay) - q[i + 1]) ** 2);
      }
  };
  zu(a, b);
  zu(b, a);
  // Kreuzen sie sich, liegt kein Punkt nah genug, aber die Kästen überlappen in beide Richtungen
  if (min > 0 && kreuzt(a, b)) return 0;
  return Math.sqrt(min);
}
function kreuzt(a: Zug, b: Zug): boolean {
  const seite = (px: number, py: number, qx: number, qy: number, x: number, y: number): number => (qx - px) * (y - py) - (qy - py) * (x - px);
  for (let i = 2; i < a.length; i += 2)
    for (let j = 2; j < b.length; j += 2) {
      const [ax, ay, bx, by, cx, cy, dx, dy] = [a[i - 2], a[i - 1], a[i], a[i + 1], b[j - 2], b[j - 1], b[j], b[j + 1]];
      if (seite(ax, ay, bx, by, cx, cy) * seite(ax, ay, bx, by, dx, dy) < 0 && seite(cx, cy, dx, dy, ax, ay) * seite(cx, cy, dx, dy, bx, by) < 0) return true;
    }
  return false;
}
/** Zahl der Gruppen, die sich nicht berühren, minus eins. */
function lose(zuege: readonly Zug[], grenze: number, weit: (a: Zug, b: Zug) => number = luecke): number {
  const offen = [...zuege.slice(1)];
  let gruppen = 0;
  let drin = [zuege[0]];
  for (;;) {
    const i = offen.findIndex((a) => drin.some((b) => weit(a, b) < grenze));
    if (i >= 0) drin.push(...offen.splice(i, 1));
    else if (!offen.length) return gruppen;
    else {
      gruppen++;
      drin = offen.splice(0, 1);
    }
  }
}

export class Formelleser {
  private readonly muster = new Map<string, Muster[]>();
  private stuecke: Gelesen['stuecke'] = [];
  /** Zeichen, die auch die Texterkennung des iPads gesehen hat. Sie zählen mehr, alles andere weniger. Kleine Hochzahlen übersieht es, deshalb bleiben 2 und 3 fast frei. */
  private gesehen: ReadonlySet<string> | null = null;

  constructor(eigene: Readonly<Record<string, readonly Glyphe[]>> = {}) {
    for (const c of LESBAR) {
      const liste: Muster[] = [];
      const dazu = (g: Glyphe, aufschlag: number): void => {
        const k = kiste(g.zuege);
        liste.push({ ...merkmal(g.zuege), striche: g.zuege.length, hoch: Math.max(1, hoch(k)), unten: k.u, mitte: my(k) - 9, aufschlag, lose: lose(g.zuege, 1.6) });
      };
      for (const g of eigene[c] ?? []) dazu(g, 0);
      const vorlage = SCHRIFT.get(c);
      if (vorlage) dazu(vorlage, eigene[c]?.length ? 0.012 : 0);
      if (liste.length) this.muster.set(c, liste);
    }
  }

  /** Die ähnlichsten Zeichen. `mass` sagt, wie groß ein Rasterpunkt auf dieser Zeile ist, 0 heißt unbekannt. */
  /** @internal */
  vergleiche(zuege: readonly Zug[], mass: number, nur: string | undefined, frei: number, hoechstens = 0.3): Array<{ c: string; d: number; m: Muster }> {
    const { p, form } = merkmal(zuege);
    const h = hoch(kiste(zuege));
    // Zum i und j gehört ein Punkt, sonst sind es zwei Zeichen übereinander
    const punkt = zuege.some((q) => Math.max(breit(kiste([q])), hoch(kiste([q]))) < 0.3 * h);
    const aus: Array<{ c: string; d: number; m: Muster }> = [];
    let beste = hoechstens;
    for (const [c, liste] of this.muster) {
      if (nur && !nur.includes(c)) continue;
      let gut: { c: string; d: number; m: Muster } | null = null;
      for (const m of liste) {
        const df = Math.abs(form - m.form);
        // Pfeile sind breit, sonst liest man sie in jedes Gekritzel hinein
        if (df > 1.1 || (c === '→' && (form < 0.6 || frei || zuege.length > 3)) || (c === '≈' && form < 0.2)) continue;
        let extra = m.aufschlag + 0.05 * df + 0.018 * Math.abs(m.striche - zuege.length) + 0.11 * Math.max(0, frei - ('ij'.includes(c) && !punkt ? 0 : m.lose)) + (SELTEN[c] ?? 0) + (this.gesehen ? (this.gesehen.has(c) ? -0.03 : '23'.includes(c) ? 0.02 : 0.055) : 0);
        // Groß und klein, c und C: Das entscheidet die Größe. Hoch- und Tiefgestelltes darf kleiner sein
        if (mass && m.hoch > 6) {
          const f = Math.log(h / (m.hoch * mass));
          extra += 0.11 * Math.min(Math.abs(f), Math.abs(f - Math.log(0.68)) + 0.12);
        }
        if (extra > beste + 0.12) continue;
        const d = abstand(p, m.p, beste + 0.12 - extra) + extra;
        if (!gut || d < gut.d) gut = { c, d, m };
      }
      if (!gut) continue;
      beste = Math.min(beste, gut.d);
      aus.push(gut);
    }
    return aus.sort((a, b) => a.d - b.d).slice(0, 4);
  }

  /** Eine Formel aus Strichen, `null`, wenn nichts zu lesen ist. `text` ist, was das iPad selbst gelesen hat: Es kennt die Zeichen gut, aber nicht hoch und tief. */
  lies(zuege: readonly Zug[], nur?: string, text = ''): Gelesen | null {
    this.gesehen = zeichenAus(text);
    try {
      return this.liesAlles(zuege, nur);
    } finally {
      this.gesehen = null;
    }
  }
  private liesAlles(zuege: readonly Zug[], nur?: string): Gelesen | null {
    const alle = zuege.filter((q) => q.length >= 2);
    if (!alle.length) return null;
    const hoehen = alle.map((q) => kiste([q])).filter((k) => hoch(k) > 0.4 * breit(k) && hoch(k) > 5).map(hoch);
    const mass = (hoehen.length ? mitte(hoehen) : 30) / 16;
    const teile = this.zeile(alle, mass, nur);
    // Zweiter Durchgang: Jetzt ist bekannt, wie groß diese Zeile geschrieben ist
    const masse = teile.filter((t) => !t.flach && t.mass).map((t) => t.mass);
    const fertig = masse.length > 1 ? this.zeile(alle, mitte(masse), nur) : teile;
    if (!fertig.length) return null;
    this.stuecke = [];
    const roh = this.setze(fertig);
    const n = fertig.reduce((a, t) => a + (t.zeichen ? 1 : 2), 0);
    return { tex: roh.replace(PLATZ, (m) => { const { zeichen } = this.stuecke[m.charCodeAt(0) - 0xe000]; return TEX[zeichen] ?? zeichen; }), roh, stuecke: this.stuecke, kosten: fertig.reduce((a, t) => a + t.kosten, 0) / n, zeichen: alle.length };
  }

  private setze(teile: readonly Stueck[]): string {
    return setzeZusammen(teile, (t) => {
      let tex = t.bau?.() ?? t.tex;
      if (t.zuege) {
        this.stuecke.push({ zeichen: t.zeichen, zuege: t.zuege, mass: t.mass, kosten: t.kosten });
        tex = String.fromCharCode(0xe000 + this.stuecke.length - 1);
      }
      return t.vektor ? `\\vec{${tex}}` : tex;
    });
  }

  /**
   * Bekannte Formeln, die Strich für Strich zu dem passen, was da steht. Die beste zuerst, 0 heißt genau gleich.
   * Mit `anfang` reicht es, wenn die Formel so beginnt und noch etwas fehlt.
   */
  passende<T extends Bekannt>(g: Gelesen, liste: readonly T[], grenze = 0.3, anfang = false): Array<T & { d: number }> {
    const roh = kern(g.roh);
    const gemerkt = new Map<string, number>();
    const tausch = (a: string, b: string): number => {
      const nr = a.charCodeAt(0) - 0xe000;
      if (nr < 0 || nr >= g.stuecke.length) return a === b ? 0 : 1;
      const s = g.stuecke[nr];
      const c = VON_KERN.get(b);
      if (!c) return b === '|' && 'Il1/()'.includes(s.zeichen) ? 0.1 : 1;
      if (c === s.zeichen) return 0;
      const key = a + c;
      let d = gemerkt.get(key);
      if (d === undefined) {
        const [q] = this.vergleiche(s.zuege, 0, c, 0, 0.6);
        // Eine Fassung, die fast so gut passt wie die beste, kostet fast nichts
        d = q ? Math.min(1, 0.04 + Math.max(0, q.d - s.kosten) / 0.11) : 1;
        gemerkt.set(key, d);
      }
      return d;
    };
    const fehlt = (c: string): number => ('_^'.includes(c) ? 0.35 : c === '.' ? 0.3 : 1);
    return liste
      .filter((q) => (anfang ? q.kern.length > roh.length : Math.abs(q.kern.length - roh.length) < 0.4 * Math.max(roh.length, 4)))
      .map((q) => {
        const k = q.kern;
        let vor = Array.from({ length: k.length + 1 }, () => 0);
        for (let j = 1; j <= k.length; j++) vor[j] = vor[j - 1] + fehlt(k[j - 1]);
        for (let i = 1; i <= roh.length; i++) {
          const neu = [vor[0] + fehlt(roh[i - 1])];
          for (let j = 1; j <= k.length; j++) neu[j] = Math.min(vor[j] + fehlt(roh[i - 1]), neu[j - 1] + fehlt(k[j - 1]), vor[j - 1] + tausch(roh[i - 1], k[j - 1]));
          vor = neu;
        }
        // Beim Anfang zählt nur das Stück der Formel, das schon dasteht
        if (anfang) return { ...q, d: Math.min(...vor.slice(Math.max(1, roh.length - 2), k.length)) / Math.max(roh.length, 1) };
        return { ...q, d: vor[k.length] / Math.max(k.length, roh.length, 1) };
      })
      .filter((q) => q.d <= grenze)
      .sort((a, b) => a.d - b.d)
      .slice(0, anfang ? 12 : 3);
  }

  private zeile(zuege: Zug[], mass: number, nur?: string): Stueck[] {
    if (!zuege.length) return [];
    const k = zuege.map((q) => kiste([q]));
    const cap = HOCH * mass;
    const flach = (b: Kiste): boolean => breit(b) > 3.2 * hoch(b) && breit(b) > 0.35 * cap;

    // Bruchstrich: ein flacher Strich, über und unter dem etwas steht und den nichts kreuzt. Der längste zuerst
    if (!nur) {
      const striche = k.map((_, i) => i).filter((i) => flach(k[i])).sort((a, b) => breit(k[b]) - breit(k[a]));
      for (const i of striche) {
        const b = k[i];
        const [y, rand] = [my(b), 0.08 * breit(b) + 0.1 * cap];
        // Ein kleiner Punkt am Rand ist der Malpunkt daneben
        const drin = k.map((_, j) => j).filter((j) => j !== i && mx(k[j]) > b.l - (hoch(k[j]) < 0.25 * cap ? 0 : rand) && mx(k[j]) < b.r + (hoch(k[j]) < 0.25 * cap ? 0 : rand));
        if (drin.some((j) => k[j].o < y - 0.16 * cap && k[j].u > y + 0.16 * cap)) continue;
        const oben = drin.filter((j) => my(k[j]) < y);
        const unten = drin.filter((j) => my(k[j]) >= y);
        const echt = (l: number[]): boolean => l.some((j) => !flach(k[j]) && hoch(k[j]) > 0.25 * cap);
        // Beim Bruch liegt oben und unten Schrift, beim Gleichheitszeichen nur noch ein Strich
        if (!echt(oben) || !echt(unten)) continue;
        // Weit weg stehende Zeilen gehören nicht dazu
        if (y - Math.max(...oben.map((j) => k[j].u)) > 1.1 * cap || Math.min(...unten.map((j) => k[j].o)) - y > 1.1 * cap) continue;
        const rest = zuege.filter((_, j) => j !== i && !oben.includes(j) && !unten.includes(j));
        const [z, n] = [this.zeile(oben.map((j) => zuege[j]), mass), this.zeile(unten.map((j) => zuege[j]), mass)];
        const ganz = kiste([zuege[i], ...oben.map((j) => zuege[j]), ...unten.map((j) => zuege[j])]);
        const bruch: Stueck = { ...ganz, l: Math.min(b.l, ganz.l), r: Math.max(b.r, ganz.r), tex: '', bau: () => `\\frac{${this.setze(z)}}{${this.setze(n)}}`, zeichen: '', grund: y + 0.38 * cap, mass, flach: false, kosten: [...z, ...n].reduce((a, t) => a + t.kosten, 0) / Math.max(1, (z.length + n.length) / 2) };
        return this.mitRest(rest, [bruch], mass);
      }
      // Wurzel: Der Haken deckt mit seinem Dach andere Striche zu
      for (let i = 0; i < zuege.length; i++) {
        const b = k[i];
        if (breit(b) < 0.8 * cap || hoch(b) < 0.55 * cap || !istWurzel(zuege[i], b)) continue;
        const start = tiefsterPunkt(zuege[i]);
        const drin = k.map((_, j) => j).filter((j) => j !== i && mx(k[j]) > start && mx(k[j]) < b.r + 0.12 * cap && my(k[j]) > b.o && k[j].o > b.o - 0.12 * cap);
        if (!drin.length) continue;
        const innen = this.zeile(drin.map((j) => zuege[j]), mass);
        const rest = zuege.filter((_, j) => j !== i && !drin.includes(j));
        const ganz = kiste([zuege[i], ...drin.map((j) => zuege[j])]);
        const grund = innen.find((t) => !t.flach)?.grund ?? ganz.u;
        return this.mitRest(rest, [{ ...ganz, tex: '', bau: () => `\\sqrt{${this.setze(innen)}}`, zeichen: '', grund, mass, flach: false, kosten: innen.reduce((a, t) => a + t.kosten, 0) / innen.length * 2 }], mass);
      }
    }
    return (nur ? null : this.klammern(zuege, k, mass)) ?? this.reihe(zuege, mass, nur);
  }

  /** Klammern erkennt man an ihrer Form und daran, dass sie zu zweit sind. Der Inhalt wird für sich gelesen, sonst wird aus „(x“ leicht ein K. */
  private klammern(zuege: Zug[], k: Kiste[], mass: number): Stueck[] | null {
    const cap = HOCH * mass;
    // Wird der Bogen gekreuzt, ist es eher ein t oder ein f
    const art = zuege.map((q, i) => (zuege.some((p, j) => j !== i && kreuzt(p, q)) ? null : bogen(q, k[i], cap)));
    const nr = zuege.map((_, i) => i).sort((a, b) => mx(k[a]) - mx(k[b]));
    for (const [a, i] of nr.entries()) {
      if (art[i] !== '(') continue;
      let tief = 0;
      for (const j of nr.slice(a + 1)) {
        if (art[j] === '(') tief++;
        if (art[j] !== ')' || tief-- > 0) continue;
        const drin = nr.filter((q) => q !== i && q !== j && mx(k[q]) > mx(k[i]) && mx(k[q]) < mx(k[j]));
        const hoehe = Math.min(k[i].u, k[j].u) - Math.max(k[i].o, k[j].o);
        // Der Bauch vom D hängt mit beiden Enden an seinem Strich
        const bauch = drin.some((q) => enden(zuege[j]).every((e) => luecke(e, zuege[q]) < 0.1 * cap));
        if (!drin.length || bauch || hoehe < 0.5 * Math.max(hoch(k[i]), hoch(k[j]))) break;
        const innen = this.zeile(drin.map((q) => zuege[q]), mass);
        if (!innen.length) break;
        // Allein zwischen Klammern steht nie ein Rechenzeichen, das Plus ist dann ein t
        if (innen.length === 1 && innen[0].zeichen === '+') Object.assign(innen[0], { zeichen: 't', tex: 't', flach: false });
        const ganz = kiste([i, j, ...drin].map((q) => zuege[q]));
        const rest = zuege.filter((_, q) => q !== i && q !== j && !drin.includes(q));
        const grund = innen.find((t) => !t.flach)?.grund ?? ganz.u;
        return this.mitRest(rest, [{ ...ganz, tex: '', bau: () => `( ${this.setze(innen)} )`, zeichen: '', grund, mass, flach: false, klammer: true, kosten: (innen.reduce((n, t) => n + t.kosten, 0) / innen.length) * 2 }], mass);
      }
    }
    return null;
  }

  /** Setzt fertige Brüche und Wurzeln an ihren Platz zwischen die übrigen Zeichen. */
  private mitRest(rest: Zug[], fertig: Stueck[], mass: number): Stueck[] {
    const [f] = fertig;
    const [links, rechts] = [rest.filter((q) => mx(kiste([q])) < mx(f)), rest.filter((q) => mx(kiste([q])) >= mx(f))];
    return [...this.zeile(links, mass), f, ...this.zeile(rechts, mass)];
  }

  /** Zeichen nebeneinander: Welche Striche gehören zusammen? Gesucht ist die Aufteilung, die insgesamt am besten passt. */
  private reihe(zuege: Zug[], mass: number, nur?: string): Stueck[] {
    const cap = HOCH * mass;
    const pfeile: Array<{ q: Zug; k: Kiste }> = [];
    const da = zuege
      .map((q) => ({ q, k: kiste([q]) }))
      .sort((a, b) => mx(a.k) - mx(b.k) || a.k.l - b.k.l);
    // Ein flacher Strich oder Pfeil frei über einem Buchstaben macht daraus einen Vektor
    const bleibt = da.filter((a) => {
      if (nur || breit(a.k) < 0.25 * cap || breit(a.k) > 2 * cap || hoch(a.k) > 0.35 * breit(a.k) + 0.12 * cap) return true;
      const drunter = da.filter((b) => b !== a && mx(b.k) > a.k.l - 0.15 * cap && mx(b.k) < a.k.r + 0.15 * cap);
      if (!drunter.length || !drunter.every((b) => b.k.o > a.k.u - 0.02 * cap) || !drunter.some((b) => hoch(b.k) > 0.3 * cap)) return true;
      const luecke = Math.min(...drunter.map((b) => b.k.o)) - a.k.u;
      if (luecke < 0.05 * cap || luecke > 0.6 * cap) return true;
      pfeile.push(a);
      return false;
    });
    const n = bleibt.length;
    const punktig = (k: Kiste): boolean => Math.max(breit(k), hoch(k)) < 0.3 * cap;
    // Was sich berührt, gehört meistens zusammen
    const nah = new Map<string, number>();
    const weit = (i: number, j: number): number => {
      const key = i < j ? `${i}|${j}` : `${j}|${i}`;
      let d = nah.get(key);
      if (d === undefined) {
        const [a, b] = [bleibt[i].k, bleibt[j].k];
        d = Math.max(a.l - b.r, b.l - a.r, a.o - b.u, b.o - a.u) > 0.3 * cap ? 9e9 : luecke(bleibt[i].q, bleibt[j].q);
        nah.set(key, d);
      }
      return d;
    };
    const beste: Array<{ kosten: number; vor: number; s: Stueck | null }> = [{ kosten: 0, vor: -1, s: null }];
    for (let bis = 1; bis <= n; bis++) {
      let gut = { kosten: Infinity, vor: -1, s: null as Stueck | null };
      for (let g = 1; g <= Math.min(5, bis); g++) {
        const teil = bleibt.slice(bis - g, bis);
        const b = kiste(teil.map((t) => t.q));
        if (g > 1 && (breit(b) > 1.7 * cap || hoch(b) > 2 * cap || !haengtZusammen(teil.map((t) => t.k), 0.3 * cap))) continue;
        const nr = teil.map((_, i) => bis - g + i);
        const frei = g > 1 ? lose(nr.map((i) => bleibt[i].q), 0.12 * cap, (p, q) => weit(nr.find((i) => bleibt[i].q === p)!, nr.find((i) => bleibt[i].q === q)!)) : 0;
        const s = this.stueck(teil, b, mass, punktig, nur, frei);
        if (!s) continue;
        let riss = 0;
        for (const i of nr) for (let j = Math.max(0, bis - g - 4); j < bis - g; j++) if (weit(i, j) < 0.045 * cap) riss += 0.09;
        const kosten = beste[bis - g].kosten + s.kosten * (1 + 0.2 * (g - 1)) + 0.02 + riss;
        if (kosten < gut.kosten) gut = { kosten, vor: bis - g, s };
      }
      if (!gut.s) gut = { kosten: beste[bis - 1].kosten + 0.5, vor: bis - 1, s: null };
      beste.push(gut);
    }
    let aus: Stueck[] = [];
    for (let i = n; i > 0; i = beste[i].vor) if (beste[i].s) aus.unshift(beste[i].s!);
    if (!nur) aus = this.nachLage(aus, cap);
    for (const p of pfeile) {
      const t = aus.filter((q) => !q.flach && mx(q) > p.k.l - 0.2 * cap && mx(q) < p.k.r + 0.2 * cap).sort((a, b) => Math.abs(mx(a) - mx(p.k)) - Math.abs(mx(b) - mx(p.k)))[0];
      if (t) t.vektor = true;
    }
    return aus;
  }

  /** P oder p, 9 oder g: Das sieht man erst daran, wo das Zeichen auf der Zeile steht. */
  private nachLage(teile: Stueck[], cap: number): Stueck[] {
    if (teile.length < 2) return teile;
    const linie = mitte(teile.map((t) => t.grund));
    return teile.map((t) => {
      if (!t.sonst?.length) return t;
      const schief = (g: number): number => Math.min(...[0, -0.6, 0.37].map((w, i) => Math.abs((g - linie) / cap - w) + (i ? 0.05 : 0)));
      const eigen = t.kosten + 0.16 * schief(t.grund);
      let gut = { t, wert: eigen };
      for (const q of t.sonst) {
        if (q.d > t.kosten + 0.07 || '+≈→<>'.includes(q.c)) continue;
        const s = hoch(t) / q.m.hoch;
        const grund = t.u - (q.m.unten - 9) * s;
        const wert = q.d + 0.16 * schief(grund);
        if (wert < gut.wert) gut = { wert, t: { ...t, zeichen: q.c, tex: TEX[q.c] ?? q.c, grund, mass: q.m.hoch > 8 ? s : 0, mitte: q.m.mitte, sonst: [...t.sonst.filter((v) => v !== q), { c: t.zeichen, d: t.kosten, m: q.m }], kosten: q.d } };
      }
      return gut.t;
    });
  }

  private stueck(teil: Array<{ q: Zug; k: Kiste }>, b: Kiste, mass: number, punktig: (k: Kiste) => boolean, nur: string | undefined, frei: number): Stueck | null {
    const cap = HOCH * mass;
    const fest = (zeichen: string, kosten: number): Stueck => ({ ...b, zeichen, tex: TEX[zeichen] ?? zeichen, grund: my(b) + 0.38 * cap, mass: 0, flach: true, kosten });
    if (teil.length === 1 && punktig(b)) return fest('·', 0.03);
    if (teil.length === 2 && teil.every((t) => punktig(t.k)) && Math.abs(mx(teil[0].k) - mx(teil[1].k)) < 0.2 * cap) return nur && !nur.includes(':') ? null : fest(':', 0.03);
    const liegt = (k: Kiste): boolean => breit(k) > 2.6 * hoch(k) && breit(k) > 0.25 * cap;
    if (teil.length === 1 && liegt(b) && breit(b) < 1.6 * cap) return fest('−', 0.02 + (this.gesehen && !this.gesehen.has('−') ? 0.06 : 0) + 0.1 * Math.max(0, hoch(b) / breit(b) - 0.2));
    if (teil.length === 2 && teil.every((t) => liegt(t.k)) && Math.min(breit(teil[0].k), breit(teil[1].k)) > 0.5 * Math.max(breit(teil[0].k), breit(teil[1].k)) && Math.abs(my(teil[0].k) - my(teil[1].k)) < 0.65 * cap) return nur ? null : fest('=', 0.02);
    const [erstes, ...sonst] = this.vergleiche(teil.map((t) => t.q), mass, nur, frei);
    if (!erstes) return null;
    const { c, d, m } = erstes;
    if ('+−=<>≈→'.includes(c)) return fest(c, d);
    const s = hoch(b) / m.hoch;
    return { ...b, zeichen: c, tex: TEX[c] ?? c, grund: b.u - (m.unten - 9) * s, mass: m.hoch > 8 ? s : 0, flach: false, kosten: d, mitte: m.mitte, sonst, zuege: teil.map((t) => t.q) };
  }
}

function haengtZusammen(k: Kiste[], luecke: number): boolean {
  const offen = k.slice(1);
  const drin = [k[0]];
  while (offen.length) {
    const i = offen.findIndex((a) => drin.some((b) => Math.max(a.l - b.r, b.l - a.r) < luecke * 0.6 && Math.max(a.o - b.u, b.o - a.u) < luecke * 1.7));
    if (i < 0) return false;
    drin.push(...offen.splice(i, 1));
  }
  return true;
}
/** x der tiefsten Stelle, dort knickt der Haken nach oben. */
const enden = (q: Zug): [Zug, Zug] => [q.slice(0, 2), q.slice(-2)];
/** Hoch, schmal und nur zu einer Seite gewölbt: Das ist eine Klammer. */
function bogen(q: Zug, b: Kiste, cap: number): '(' | ')' | null {
  const [h, n] = [hoch(b), q.length];
  if (n < 6 || h < 0.75 * cap || h > 2.8 * cap || breit(b) > 0.5 * h) return null;
  const [oben, unten] = q[1] < q[n - 1] ? enden(q) : [q.slice(-2), q.slice(0, 2)];
  if (oben[1] > b.o + 0.12 * h || unten[1] < b.u - 0.12 * h) return null;
  let [links, rechts, lang] = [0, 0, 0];
  for (let i = 0; i < n; i += 2) {
    const x = q[i] - (oben[0] + ((unten[0] - oben[0]) * (q[i + 1] - oben[1])) / (unten[1] - oben[1]));
    links = Math.max(links, -x);
    rechts = Math.max(rechts, x);
    if (i) lang += Math.hypot(q[i] - q[i - 2], q[i + 1] - q[i - 1]);
  }
  if (lang > 1.4 * Math.hypot(unten[0] - oben[0], unten[1] - oben[1])) return null;
  if (links > 0.065 * h && rechts < 0.035 * h) return '(';
  return rechts > 0.09 * h && links < 0.035 * h ? ')' : null;
}
function tiefsterPunkt(q: Zug): number {
  let [x, y] = [q[0], -Infinity];
  for (let i = 0; i < q.length; i += 2) if (q[i + 1] > y) [x, y] = [q[i], q[i + 1]];
  return x;
}
function istWurzel(q: Zug, b: Kiste): boolean {
  const tief = tiefsterPunkt(q);
  if ((tief - b.l) / breit(b) > 0.45) return false;
  // Das Dach: ein langer, flacher Strich ganz oben, bis zum rechten Ende
  let von = Infinity;
  for (let i = 0; i < q.length; i += 2) if (q[i] > tief && q[i + 1] < b.o + 0.22 * hoch(b)) von = Math.min(von, q[i]);
  const ende = q[q.length - 2];
  return (b.r - von) / breit(b) > 0.4 && ende > b.l + 0.8 * breit(b) && q[q.length - 1] < b.o + 0.4 * hoch(b);
}

const ZIFFER = /[0-9]/;
/** Manche Zeichen meldet das iPad kyrillisch oder als Malkreuz. */
const GLEICH: Record<string, string> = { Е: 'E', е: 'e', х: 'x', Х: 'X', '×': 'x', о: 'o', О: 'O', а: 'a', А: 'A', с: 'c', С: 'C', р: 'p', Р: 'P', у: 'y', В: 'B', Н: 'H', М: 'M', Т: 'T', К: 'K', µ: 'μ', '∆': 'Δ' };
function zeichenAus(text: string): Set<string> | null {
  const z = new Set([...text].map((c) => GLEICH[c] ?? c).filter((c) => LESBAR.includes(c)));
  // Mit nur einem Zeichen ist wenig gesagt
  if (z.size < 2) return null;
  return /[-–−]/.test(text) ? z.add('−') : z;
}
/** Eine einzelne tiefe Zahl ist eher 0 als U, zwischen Ziffern steht eher 9 als q. */
function imZusammenhang(t: Stueck, wo: 'zeile' | 'hoch' | 'tief', vor?: Stueck, nach?: Stueck): Stueck {
  if (!t.sonst?.length || !t.zeichen) return t;
  const beiZahl = [vor, nach].some((q) => q && ZIFFER.test(q.zeichen));
  const nimm = (passt: (c: string) => boolean, spiel: number): Stueck => {
    if (passt(t.zeichen)) return t;
    const a = t.sonst!.find((q) => passt(q.c) && q.d < t.kosten + spiel);
    return a ? { ...t, zeichen: a.c, tex: TEX[a.c] ?? a.c } : t;
  };
  if (wo === 'tief') return 'UOoθuV'.includes(t.zeichen) ? nimm((c) => c === '0', 0.06) : 'IlΠ/'.includes(t.zeichen) ? nimm((c) => c === '1', 0.05) : t;
  if (wo === 'hoch') return ZIFFER.test(t.zeichen) ? t : 'zZsSβBUOoaαμωQΩ'.includes(t.zeichen) ? nimm((c) => ZIFFER.test(c), 0.05) : t;
  if (beiZahl && 'oOUqIlsSzZ'.includes(t.zeichen)) return nimm((c) => ZIFFER.test(c), 0.03);
  if (!beiZahl && t.zeichen === '9') return nimm((c) => c === 'q' || c === 'g', 0.04);
  if (!beiZahl && t.zeichen === '0' && (vor || nach) && vor?.zeichen !== '=') return nimm((c) => 'QUO'.includes(c), 0.01);
  return t;
}
const WORT = ['sin', 'cos', 'tan', 'ln', 'lim', 'log'];
const NAME = ['kin', 'pot', 'ges', 'max', 'min', 'res', 'rück', 'eff', 'ind', 'grenz', 'zentr', 'Gegen'];
type Skript = Array<[tex: string, zeichen: string]>;
/** Aus Zeichen und ihrer Höhe auf der Zeile wird LaTeX. */
function setzeZusammen(teile: readonly Stueck[], schreib: (t: Stueck) => string): string {
  if (!teile.length) return '';
  const fest = teile.filter((t) => !t.flach);
  const erstes = fest[0];
  if (!erstes) return teile.map((t) => (t.zeichen === '·' ? ',' : schreib(t))).join(' ');
  const masse = fest.filter((t) => t.mass).map((t) => t.mass);
  const cap = HOCH * (masse.length ? Math.max(erstes.mass || 0, mitte(masse)) : hoch(erstes) / HOCH);
  let grund = erstes.grund;
  const aus: Array<{ tex: string; zeichen: string; hoch: Skript; tief: Skript }> = [];
  let ebene = 'zeile' as Ebene;
  for (const [i, roh] of teile.entries()) {
    let t = roh;
    const vor = aus[aus.length - 1];
    const soll = t.flach || t.mitte === undefined ? grund - 0.38 * cap : grund + (t.mitte * cap) / HOCH;
    const ab = (t.zeichen ? my(t) - soll : t.grund - grund) / cap;
    let neu = 'zeile' as Ebene;
    if (vor && !'=≈→<>:'.includes(t.zeichen || ' ') && !(vor.zeichen && '+−=·:<>≈→/('.includes(vor.zeichen))) {
      if (t.klammer && hoch(t) > 0.7 * cap) neu = 'zeile';
      else if (t.zeichen === '·') neu = ebene !== 'zeile' && Math.abs(t.l - teile[i - 1].r) < 0.3 * cap && (ebene === 'hoch' ? ab < -0.28 : ab > 0.3) ? ebene : 'zeile';
      else if (ab < (ebene === 'hoch' ? -0.17 : -0.24)) neu = 'hoch';
      else if (ab > (ebene === 'tief' ? 0.12 : 0.2)) neu = 'tief';
    }
    // Ein Komma sitzt unten auf der Zeile, ein Malpunkt in der Mitte
    const linie = neu === 'zeile' ? grund : (teile[i - 1].grund - (teile[i - 1].flach ? 0.13 * cap : 0));
    const mal = t.zeichen === '·' ? (my(t) - linie) / cap < (neu === 'zeile' ? -0.2 : -0.12) : null;
    if (neu !== 'zeile' || t.sonst?.length) t = imZusammenhang(t, neu, teile[i - 1], teile[i + 1]);
    const tex = mal === null ? schreib(t) : mal ? '\\cdot' : ',';
    const zeichen = mal === null ? t.zeichen : mal ? '·' : ',';
    if (neu === 'zeile') {
      aus.push({ tex, zeichen, hoch: [], tief: [] });
      if (!t.flach && t.zeichen) grund = 0.5 * grund + 0.5 * t.grund;
    } else vor[neu].push([tex, zeichen]);
    ebene = neu;
  }
  const skript = (q: Skript): string => {
    const wort = q.map(([, c]) => c).join('');
    return NAME.includes(wort) ? `\\text{${wort}}` : q.map(([t]) => t).join(' ');
  };
  let tex = '';
  for (let i = 0; i < aus.length; i++) {
    const w = WORT.find((q) => aus.slice(i, i + q.length).map((a) => a.zeichen).join('') === q);
    const letztes = w ? aus[i + w.length - 1] : aus[i];
    // „1,5“ ist eine Zahl, die Ziffern bleiben zusammen
    const zahl = /[\d,]/.test(aus[i].zeichen) && i > 0 && /[\d,]/.test(aus[i - 1].zeichen) && !aus[i - 1].hoch.length;
    tex += `${zahl || !tex ? '' : ' '}${w ? `\\${w}` : letztes.tex}${letztes.tief.length ? `_{${skript(letztes.tief)}}` : ''}${letztes.hoch.length ? `^{${skript(letztes.hoch)}}` : ''}`;
    if (w) i += w.length - 1;
  }
  return tex;
}

/* ---------- Bekannte Formeln ---------- */

/** Gleiche Formel, anders geschrieben, soll gleich aussehen: ohne Malpunkte, Klammern um Skripte und Leerzeichen. */
export const kern = (tex: string): string =>
  tex
    .replace(/\\(?:text|mathrm|left|right|displaystyle|,|;|quad|qquad|!)/g, '')
    .replace(/\\d?frac/g, '÷')
    .replace(/\\varphi|\\phi/g, 'φ')
    .replace(/\\varepsilon|\\epsilon/g, 'ε')
    .replace(/\\cdot|\\times/g, '')
    .replace(/\\([A-Za-z]+)/g, (_, w: string) => String.fromCharCode(0x4e00 + [...w].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9000, 7)))
    .replace(/[{}\s]/g, '')
    .replace(/,/g, '.');

export interface Bekannt {
  tex: string;
  kern: string;
}
export const merkliste = (alle: Iterable<string>): Bekannt[] => [...new Map([...alle].map((tex) => [kern(tex), { tex, kern: kern(tex) }] as const)).values()];
const PLATZ = /[\ue000-\uefff]/g;
/** Von der Kurzform zurück zum Zeichen. */
const VON_KERN = new Map([...LESBAR].map((c) => [kern(TEX[c] ?? c), c] as const).filter(([k]) => k.length === 1));
