import { wahrscheinlich } from './zeichenrat';
import { type Glyphe, SCHRIFT } from './schrift';
import { KLASSE } from './zeichennetz';

/**
 * Liest handgeschriebene Formeln, ganz auf dem Gerät. Ein kleines Netz sagt für jedes Stück, welches Zeichen es sein
 * könnte, dazu kommt der Vergleich mit der eigenen Schrift. Welche Striche zusammengehören, was hoch oder tief steht und
 * welches Zeichen gemeint ist, entscheidet sich gemeinsam: Gesucht ist die Zeile, die als Ganzes am besten passt.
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
  /** Maße im Raster der Vorlage: Grundlinie bei 9, Großbuchstaben 21 hoch. */
  hoch: number;
  unten: number;
  eigen: boolean;
  /** Beim Verbessern gemerkt: Sieht wieder etwas genau so aus, ist es dasselbe Zeichen. */
  gelernt: boolean;
}
type Ebene = 'zeile' | 'hoch' | 'tief';
/** Ein Zeichen, das ein Stück sein könnte. */
interface Wahl {
  c: string;
  d: number;
}
/** Ein Strich oder ein fertiger Bruch oder eine Wurzel. */
interface Teil {
  k: Kiste;
  q: Zug | null;
  bau?: () => string;
  /** Hier läge die Grundlinie. */
  grund?: number;
  kosten?: number;
  zahl?: number;
}
/** Ein gelesenes Zeichen auf seinem Platz. */
interface Marke {
  vor: Marke | null;
  c: string;
  d: number;
  ebene: Ebene;
  k: Kiste;
  teile: readonly Teil[];
  mass: number;
  grund: number;
}
/** Ein Weg durch die Zeile: was bisher gelesen ist und was es gekostet hat. */
interface Weg {
  kosten: number;
  marke: Marke | null;
  /** Das letzte Zeichen auf der Hauptzeile, an ihm hängen Hochzahlen und Indizes. */
  basis: Marke | null;
  skript: boolean;
  grund: number;
  mass: number;
  grund2: number;
  mass2: number;
  offen: number;
  wort: string;
}
interface Zeile {
  marken: Marke[];
  /** Andere Lesarten, die fast so gut passen. */
  andere: Marke[][];
  pfeile: Kiste[];
  kosten: number;
  zahl: number;
}
export interface Gelesen {
  tex: string;
  /** Mittlere Abweichung je Zeichen, klein ist gut. */
  kosten: number;
  zeichen: number;
  /** Dasselbe mit einem Platzhalter je Zeichen, damit sich jedes einzeln prüfen lässt. */
  roh: string;
  stuecke: Array<{ zeichen: string; zuege: readonly Zug[]; mass: number; grund: number; kosten: number; sonst: string[] }>;
  /** Was es sonst heißen könnte, das Wahrscheinlichste zuerst. */
  andere: string[];
}

const N = 32;
const HOCH = 21;
export const LESBAR = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZαβγδεηθλμνπρστφψωΔΦΨΩΣ∞ħ∂+/()<>≈→°∫';
const TEX: Record<string, string> = {
  α: '\\alpha', β: '\\beta', γ: '\\gamma', δ: '\\delta', ε: '\\varepsilon', η: '\\eta', θ: '\\theta', λ: '\\lambda', μ: '\\mu', ν: '\\nu', π: '\\pi', ρ: '\\rho', σ: '\\sigma', τ: '\\tau', φ: '\\varphi', ψ: '\\psi', ω: '\\omega',
  Δ: '\\Delta', Φ: '\\Phi', Ψ: '\\Psi', Ω: '\\Omega', Σ: '\\sum', '∞': '\\infty', ħ: '\\hbar', '∂': '\\partial', '−': '-', '·': '\\cdot', '≈': '\\approx', '→': '\\to', '°': '^{\\circ}', '∫': '\\int', '<': '<', '>': '>',
};
/** Was in Formeln selten ist, muss deutlicher zu sehen sein. */
const SELTEN: Record<string, number> = { ρ: 0.05, θ: 0.01, β: 0.025, U: 0.004, o: 0.05, O: 0.05, '°': 0.03, ħ: 0.03, '∂': 0.03, X: 0.03, Y: 0.015, Z: 0.02, K: 0.015, S: 0.01, ν: 0.045, V: 0.006, W: 0.006, ψ: 0.01, Ψ: 0.02, '∞': 0.01, η: 0.015, '≈': 0.01, '<': 0.02, '>': 0.02, '/': 0.02, J: 0.02, j: 0.02, l: 0.022, I: 0.016, C: 0.008, P: 0.006, σ: 0.01, δ: 0.025, λ: 0.008, ε: 0.02, α: 0.01, γ: 0.012, τ: 0.02, φ: 0.006, μ: 0.006, k: 0.004, y: 0.002, z: 0.008, u: 0.008, D: 0.008, q: 0.008, '∫': 0.03, i: 0.012, Σ: 0.02, Q: 0.006, B: 0.004, d: 0.004, r: 0.006, t: 0.004, A: 0.006, w: 0.012, Ω: 0.008 };
/** Manche schreiben das mit Schlaufe nach unten, andere bleiben auf der Zeile: andere Höhe, andere Unterkante. */
const AUCH: Record<string, ReadonlyArray<[hoch: number, unten: number]>> = { f: [[21, 9], [26, 15]], z: [[14, 9], [20, 15]], Z: [[21, 9]], β: [[21, 9], [28, 16]], φ: [[21, 13], [28, 16]], y: [[21, 16], [18, 13]], g: [[21, 16], [18, 13]], j: [[26, 16]], t: [[21, 9], [17, 9]], ħ: [[21, 9]], '7': [[21, 9]], '9': [[21, 9], [25, 14]] };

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
  private gemerkt = new Map<string, Wahl[]>();
  private nummer = new Map<Zug, number>();
  private readonly gerechnet = new WeakMap<readonly Zug[], Float32Array>();
  /** Zeichen, die auch die Texterkennung des iPads gesehen hat. Sie zählen mehr, alles andere weniger. Kleine Hochzahlen übersieht es, deshalb bleiben 2 und 3 fast frei. */
  private gesehen: ReadonlySet<string> | null = null;

  constructor(eigene: Readonly<Record<string, readonly Glyphe[]>> = {}, gelernt: Readonly<Record<string, readonly Glyphe[]>> = {}) {
    for (const c of LESBAR) {
      const liste: Muster[] = [];
      const dazu = (g: Glyphe, eigen: boolean, neu = false): void => {
        const k = kiste(g.zuege);
        liste.push({ ...merkmal(g.zuege), hoch: Math.max(1, hoch(k)), unten: k.u, eigen, gelernt: neu });
      };
      for (const g of eigene[c] ?? []) dazu(g, true);
      for (const g of gelernt[c] ?? []) dazu(g, liste.length > 0, true);
      const vorlage = SCHRIFT.get(c);
      if (vorlage) dazu(vorlage, false);
      if (liste.length) this.muster.set(c, liste);
    }
  }

  /** Die ähnlichsten Zeichen, das beste zuerst. Mit `nur` kommen allein diese in Frage. */
  /** @internal */
  vergleiche(zuege: readonly Zug[], nur?: string, hoechstens = 0.3): Wahl[] {
    let w = this.gerechnet.get(zuege);
    if (!w) this.gerechnet.set(zuege, (w = wahrscheinlich(zuege)));
    const aus: Wahl[] = [];
    let m: ReturnType<typeof merkmal> | null = null;
    const gemeint = { c: '', nah: 0.07 };
    for (const [c, liste] of this.muster) {
      if (nur && !nur.includes(c)) continue;
      const netz = -0.03 * Math.log(Math.max(w[KLASSE.get(c) ?? 0], 5e-5));
      let d = netz;
      // Wer seine Buchstaben gezeigt hat, wird auch an ihnen gemessen
      if (netz < 0.27 && liste[0].eigen) {
        m ??= merkmal(zuege);
        let nah = 0.2;
        for (const q of liste) if (q.eigen && Math.abs(q.form - m.form) < 1.1) nah = Math.min(nah, abstand(m.p, q.p, nah) + 0.03 * Math.abs(q.form - m.form));
        d = 0.5 * Math.min(netz, 0.2) + 0.9 * Math.max(0, nah - 0.035);
      }
      for (const q of liste) {
        if (!q.gelernt) continue;
        m ??= merkmal(zuege);
        const nah = Math.abs(q.form - m.form) < 0.5 ? abstand(m.p, q.p, gemeint.nah) + 0.03 * Math.abs(q.form - m.form) : 1;
        if (nah < gemeint.nah) Object.assign(gemeint, { c, nah });
        if (nah < 0.07) d = Math.min(d, 0.9 * Math.max(0, nah - 0.035));
      }
      d += SELTEN[c] ?? 0;
      if (this.gesehen) d += this.gesehen.has(c) ? -0.012 : '23'.includes(c) ? 0.01 : 0.03;
      if (d < hoechstens) aus.push({ c, d: Math.max(0, d) });
    }
    // So sah schon einmal ein verbessertes Zeichen aus: Alles andere rückt nach hinten
    if (gemeint.c) for (const w of aus) if (w.c !== gemeint.c) w.d += 0.1 * (1 - gemeint.nah / 0.07);
    return aus.sort((a, b) => a.d - b.d).slice(0, nur ? 4 : 7);
  }

  /** Eine Formel aus Strichen, `null`, wenn nichts zu lesen ist. `text` ist, was das iPad selbst gelesen hat: Es kennt die Zeichen gut, aber nicht hoch und tief. */
  lies(zuege: readonly Zug[], nur?: string, text = ''): Gelesen | null {
    this.gesehen = zeichenAus(text);
    this.gemerkt = new Map();
    this.nummer = new Map(zuege.map((q, i) => [q, i]));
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
    let mass = (hoehen.length ? mitte(hoehen) : 30) / 16;
    let z = this.zeile(alle, mass, nur);
    // Zweiter Durchgang: Jetzt ist bekannt, wie groß diese Zeile geschrieben ist
    const masse = z.marken.filter((t) => t.ebene === 'zeile' && t.mass).map((t) => t.mass);
    if (masse.length > 1 && Math.abs(Math.log(mitte(masse) / mass)) > 0.08) {
      mass = mitte(masse);
      z = this.zeile(alle, mass, nur);
    }
    if (!z.marken.length) return null;
    const fuelle = (roh: string): string => roh.replace(PLATZ, (m) => {
      const { zeichen } = this.stuecke[m.charCodeAt(0) - 0xe000];
      return TEX[zeichen] ?? zeichen;
    });
    const andere = z.andere.map((marken) => {
      this.stuecke = [];
      return fuelle(this.setze({ ...z, marken }));
    });
    this.stuecke = [];
    const roh = this.setze(z);
    const tex = fuelle(roh);
    return { tex, andere: [...new Set(andere)].filter((q) => q !== tex), roh, stuecke: this.stuecke, kosten: z.kosten / Math.max(1, z.zahl), zeichen: alle.length };
  }

  /** Aus den gelesenen Zeichen wird LaTeX. */
  private setze({ marken, pfeile }: Zeile): string {
    const aus: Array<{ tex: string; zeichen: string; hoch: Skript; tief: Skript }> = [];
    const vektor = new Set<Marke>();
    for (const p of pfeile) {
      const t = marken.filter((q) => !FLACH.includes(q.c) && mx(q.k) > p.l - 0.3 * breit(p) && mx(q.k) < p.r + 0.3 * breit(p)).sort((a, b) => Math.abs(mx(a.k) - mx(p)) - Math.abs(mx(b.k) - mx(p)))[0];
      if (t) vektor.add(t);
    }
    for (const t of marken) {
      let tex = t.teile[0].bau?.() ?? TEX[t.c] ?? t.c;
      if (!t.teile[0].bau && !FLACH.includes(t.c)) {
        this.stuecke.push({ zeichen: t.c, zuege: t.teile.map((q) => q.q!), mass: t.mass, grund: t.grund, kosten: t.d, sonst: this.auch(t.teile, t.c) });
        tex = String.fromCharCode(0xe000 + this.stuecke.length - 1);
      }
      if (vektor.has(t)) tex = `\\vec{${tex}}`;
      if (t.ebene === 'zeile') aus.push({ tex, zeichen: t.c, hoch: [], tief: [] });
      else aus[aus.length - 1][t.ebene].push([tex, t.c]);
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
      tex += `${zahl || !tex || letztes.zeichen === "'" ? '' : ' '}${w ? `\\${w}` : letztes.tex}${letztes.tief.length ? `_{${skript(letztes.tief)}}` : ''}${letztes.hoch.length ? `^{${skript(letztes.hoch)}}` : ''}`;
      if (w) i += w.length - 1;
    }
    return tex;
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
        const [q] = this.vergleiche(s.zuege, c, 0.6);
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

  /** Sucht zuerst Brüche und Wurzeln. Sie werden für sich gelesen und stehen danach als ein Stück in der Zeile. */
  private zeile(zuege: readonly Zug[], mass: number, nur?: string, vorher: readonly Teil[] = [], zahl = false): Zeile {
    const cap = HOCH * mass;
    let rest: Array<{ q: Zug; k: Kiste }> = zuege.map((q) => ({ q, k: kiste([q]) }));
    const fertig: Teil[] = [...vorher];
    const flach = (b: Kiste): boolean => breit(b) > 3.2 * hoch(b) && breit(b) > 0.35 * cap;
    const fuege = (drin: ReadonlyArray<{ q: Zug; k: Kiste }>, innen: Zeile[], bau: () => string, grund: number): void => {
      rest = rest.filter((t) => !drin.includes(t));
      fertig.push({ k: kiste(drin.map((t) => t.q)), q: null, bau, grund, kosten: innen.reduce((a, z) => a + z.kosten, 0), zahl: innen.reduce((a, z) => a + z.zahl, 0) });
    };
    if (!nur) {
      // Bruchstrich: ein flacher Strich, über und unter dem etwas steht und den nichts kreuzt. Der längste zuerst
      for (const s of rest.filter((t) => flach(t.k)).sort((a, b) => breit(b.k) - breit(a.k))) {
        if (!rest.includes(s)) continue;
        const b = s.k;
        const [y, rand] = [my(b), 0.08 * breit(b) + 0.1 * cap];
        // Ein kleiner Punkt am Rand ist der Malpunkt daneben
        const drin = rest.filter((t) => t !== s && mx(t.k) > b.l - (hoch(t.k) < 0.25 * cap ? 0 : rand) && mx(t.k) < b.r + (hoch(t.k) < 0.25 * cap ? 0 : rand));
        if (drin.some((t) => t.k.o < y - 0.16 * cap && t.k.u > y + 0.16 * cap)) continue;
        const [oben, unten] = [drin.filter((t) => my(t.k) < y), drin.filter((t) => my(t.k) >= y)];
        const echt = (l: typeof drin): boolean => l.some((t) => !flach(t.k) && hoch(t.k) > 0.25 * cap);
        // Beim Bruch liegt oben und unten Schrift, beim Gleichheitszeichen nur noch ein Strich
        if (!echt(oben) || !echt(unten)) continue;
        // Weit weg stehende Zeilen gehören nicht dazu
        if (y - Math.max(...oben.map((t) => t.k.u)) > 1.1 * cap || Math.min(...unten.map((t) => t.k.o)) - y > 1.1 * cap) continue;
        const n = this.zeile(unten.map((t) => t.q), mass);
        // Über einer Zahl steht meistens auch eine Zahl, zum Beispiel ½
        const z = this.zeile(oben.map((t) => t.q), mass, undefined, [], n.marken.every((m) => ZIFFER.test(m.c)));
        fuege([s, ...drin], [z, n], () => `\\frac{${this.setze(z)}}{${this.setze(n)}}`, y + 0.38 * cap);
      }
      // Wurzel: Der Haken deckt mit seinem Dach andere Striche zu
      for (const s of [...rest]) {
        const b = s.k;
        if (!rest.includes(s) || breit(b) < 0.8 * cap || hoch(b) < 0.55 * cap || !istWurzel(s.q, b)) continue;
        const start = tiefsterPunkt(s.q);
        const unterm = (k: Kiste): boolean => mx(k) > start && mx(k) < b.r + 0.12 * cap && my(k) > b.o && k.o > b.o - 0.12 * cap;
        const drin = rest.filter((t) => t !== s && unterm(t.k));
        const bruch = fertig.filter((t) => unterm(t.k));
        if (!drin.length && !bruch.length) continue;
        const innen = this.zeile(drin.map((t) => t.q), mass, undefined, bruch);
        for (const t of bruch) fertig.splice(fertig.indexOf(t), 1);
        fuege([s, ...drin], [innen], () => `\\sqrt{${this.setze(innen)}}`, bruch[0]?.grund ?? b.u);
        const k = fertig[fertig.length - 1].k;
        for (const t of bruch) Object.assign(k, { l: Math.min(k.l, t.k.l), r: Math.max(k.r, t.k.r), o: Math.min(k.o, t.k.o), u: Math.max(k.u, t.k.u) });
      }
    }
    return this.reihe([...rest, ...fertig], mass, nur, zahl);
  }

  /** Was könnte dieses Stück sein? Flache Striche und Punkte erkennt man an ihrer Größe, alles andere am Netz. */
  private wahl(teile: readonly Teil[], b: Kiste, cap: number, nur?: string): Wahl[] {
    const zuege = teile.map((t) => t.q!);
    const key = zuege.map((q) => this.nummer.get(q)).join();
    let netz = this.gemerkt.get(key);
    if (!netz) this.gemerkt.set(key, (netz = this.vergleiche(zuege, nur)));
    const gross = Math.max(breit(b), hoch(b));
    const aus: Wahl[] = [];
    const liegt = (k: Kiste): boolean => breit(k) > 2.4 * hoch(k) && breit(k) > 0.22 * cap;
    if (teile.length === 1) {
      if (gross < 0.34 * cap) aus.push({ c: '·', d: 0.02 + 0.2 * Math.max(0, gross / cap - 0.18) });
      if (gross < 0.5 * cap && breit(b) < 0.3 * cap) aus.push({ c: ',', d: 0.02 + 0.1 * Math.max(0, gross / cap - 0.3) });
      if (!nur && gross > 0.1 * cap && gross < 0.55 * cap && hoch(b) > 1.2 * breit(b)) aus.push({ c: "'", d: 0.03 + 0.05 * (breit(b) / hoch(b)) });
      if (liegt(b) && breit(b) < 1.7 * cap) aus.push({ c: '−', d: 0.012 + (this.gesehen && !this.gesehen.has('−') ? 0.03 : 0) + 0.12 * Math.max(0, hoch(b) / breit(b) - 0.18) });
      if (gross < 0.2 * cap) return aus;
    }
    if (teile.length === 2 && !nur) {
      const [p, q] = teile.map((t) => t.k);
      if (liegt(p) && liegt(q) && Math.min(breit(p), breit(q)) > 0.45 * Math.max(breit(p), breit(q)) && Math.abs(my(p) - my(q)) < 0.7 * cap && Math.abs(my(p) - my(q)) > 0.05 * cap && Math.abs(mx(p) - mx(q)) < 0.5 * Math.max(breit(p), breit(q))) return [{ c: '=', d: 0.008 }];
      if ([p, q].every((k) => Math.max(breit(k), hoch(k)) < 0.3 * cap) && Math.abs(mx(p) - mx(q)) < 0.2 * cap && Math.abs(my(p) - my(q)) > 0.2 * cap && luecke(zuege[0], zuege[1]) > 0.08 * cap) return [{ c: ':', d: 0.03 }];
    }
    return [...aus, ...netz].sort((a, c) => a.d - c.d);
  }

  /** Zeichen nebeneinander. Viele Wege werden zugleich verfolgt, am Ende gewinnt der, der als Ganzes am besten passt. */
  private reihe(alle: readonly Teil[], mass: number, nur?: string, zahl = false): Zeile {
    const cap = HOCH * mass;
    const pfeile: Kiste[] = [];
    // Ein flacher Strich oder Pfeil frei über einem Buchstaben macht daraus einen Vektor
    const da = alle
      .filter((a) => {
        if (nur || !a.q || breit(a.k) < 0.25 * cap || breit(a.k) > 2 * cap || hoch(a.k) > 0.35 * breit(a.k) + 0.12 * cap) return true;
        const drunter = alle.filter((b) => b !== a && mx(b.k) > a.k.l - 0.15 * cap && mx(b.k) < a.k.r + 0.15 * cap);
        if (!drunter.length || !drunter.every((b) => b.k.o > a.k.u - 0.02 * cap) || !drunter.some((b) => hoch(b.k) > 0.3 * cap)) return true;
        // Der obere Strich vom Gleichheitszeichen ist kein Pfeil
        if (drunter.some((b) => hoch(b.k) < 0.35 * breit(b.k) && breit(b.k) > 0.5 * breit(a.k) && breit(b.k) < 2 * breit(a.k))) return true;
        const frei = Math.min(...drunter.map((b) => b.k.o)) - a.k.u;
        if (frei < 0.05 * cap || frei > 0.6 * cap) return true;
        pfeile.push(a.k);
        return false;
      })
      .sort((a, b) => mx(a.k) - mx(b.k) || a.k.l - b.k.l);
    const n = da.length;
    // Was sich berührt, gehört meistens zusammen
    const nah = new Map<number, number>();
    const weit = (i: number, j: number): number => {
      const [a, b] = [da[i], da[j]];
      if (!a.q || !b.q) return 9e9;
      const key = Math.min(i, j) * n + Math.max(i, j);
      let d = nah.get(key);
      if (d === undefined) nah.set(key, (d = Math.max(a.k.l - b.k.r, b.k.l - a.k.r, a.k.o - b.k.u, b.k.o - a.k.u) > 0.3 * cap ? 9e9 : luecke(a.q, b.q)));
      return d;
    };
    const wege: Weg[][] = Array.from({ length: n + 1 }, () => []);
    wege[0].push({ kosten: 0, marke: null, basis: null, skript: false, grund: 0, mass, grund2: 0, mass2: 0, offen: 0, wort: '' });
    for (let von = 0; von < n; von++) {
      const hier = kuerze(wege[von]);
      wege[von] = hier;
      if (!hier.length) continue;
      for (let g = 1; g <= Math.min(5, n - von); g++) {
        const teile = da.slice(von, von + g);
        if (g > 1 && teile.some((t) => !t.q)) break;
        const k = g > 1 ? kiste(teile.map((t) => t.q!)) : teile[0].k;
        if (g > 1 && (breit(k) > 1.7 * cap || hoch(k) > 2 * cap || !haengtZusammen(teile.map((t) => t.k), 0.3 * cap))) continue;
        let extra = 0.016 + 0.004 * (g - 1);
        let frei = 0;
        // Hier endet ein Zeichen, obwohl der nächste Strich es berührt
        for (let i = von; i < von + g; i++) for (let j = von + g; j < Math.min(n, von + g + 4); j++) if (weit(i, j) < 0.045 * cap) extra += 0.05;
        if (g > 1) {
          const lose1 = lose(teile.map((t) => t.q!), 0.12 * cap, (p, q) => weit(von + teile.findIndex((t) => t.q === p), von + teile.findIndex((t) => t.q === q)));
          frei = lose1;
        }
        const liste = teile[0].bau ? [{ c: '□', d: 0 }] : this.wahl(teile, k, cap, nur);
        for (const w of liste) for (const weg of hier) this.weiter(weg, w, k, teile, extra + (zahl && istBuchstabe(w.c) ? 0.03 : 0) + frei * (LOSE.includes(w.c) ? 0.003 : 0.026) + 0.06 * Math.max(0, g - (STRICHE[w.c] ?? 2)), nur, wege[von + g]);
      }
      // Ein Strich, der zu nichts passt, bleibt notfalls liegen
      for (const weg of hier) wege[von + 1].push({ ...weg, kosten: weg.kosten + 0.45 });
    }
    const ende = wege[n].map((w) => {
      const c = w.marke?.c ?? '';
      return { w, wert: w.kosten + 0.12 * w.offen + ('+−·:'.includes(c) && c ? 0.03 : c === ',' ? 0.1 : c === "'" ? 0.2 : 0) };
    });
    const [marken = [], ...andere] = ende
      .sort((a, b) => a.wert - b.wert)
      .filter((q) => q.wert < ende[0].wert + 0.09)
      .slice(0, 6)
      .map(({ w }) => {
        const aus: Marke[] = [];
        for (let m = w.marke; m; m = m.vor) aus.unshift(m);
        return aus;
      });
    return { marken, andere, pfeile, kosten: marken.reduce((a, m) => a + m.d + (m.teile[0].kosten ?? 0), 0), zahl: marken.reduce((a, m) => a + (m.teile[0].zahl ?? 1), 0) };
  }

  /** Hängt ein Zeichen an, auf der Zeile, hoch oder tief, und rechnet aus, wie gut das passt. */
  private weiter(weg: Weg, w: Wahl, k: Kiste, teile: readonly Teil[], extra: number, nur: string | undefined, ziel: Weg[]): void {
    const { c } = w;
    const flach = FLACH.includes(c);
    const klammer = c === '(' || c === ')';
    const letzte = weg.marke;
    const abstandX = letzte ? k.l - letzte.k.r : 0;
    for (const ebene of nur ? (['zeile'] as const) : EBENEN) {
      if (ebene !== 'zeile' && !weg.basis) continue;
      const dran = letzte?.ebene === ebene;
      const regel = nur ? (c === ',' && (!letzte || !ZIFFER.test(letzte.c)) ? 0.2 : 0) : grammatik(weg, c, ebene);
      if (regel > 0.28) continue;
      const imSkript = ebene !== 'zeile' && dran;
      const [G, M] = imSkript ? [weg.grund2, weg.mass2] : [weg.grund, weg.mass];
      const cap = HOCH * M;
      let lage = 0;
      let [grund, mass] = [G, M];
      if (teile[0].bau) {
        grund = teile[0].grund!;
        const r = weg.basis ? (G - grund) / cap : 0;
        lage = ebene === 'zeile' ? 0.15 * Math.max(0, Math.abs(r) - 0.2) : 0.05 + 0.3 * Math.max(0, ebene === 'hoch' ? 0.35 - r : r + 0.15);
      } else if (flach || klammer) {
        if (weg.basis) {
          const soll = c === ',' ? -0.02 : c === "'" ? 0.95 : klammer ? 0.43 : 0.38;
          const hoehe = (G - my(k)) / cap;
          const frei = klammer ? 0.2 : c === "'" ? 0.25 : 0.13;
          const wo = ebene === 'zeile' || imSkript ? soll : ebene === 'hoch' ? 0.95 : -0.1;
          lage = 0.35 * Math.max(0, Math.abs(hoehe - wo) - (ebene === 'zeile' ? frei : 0.25));
        } else if (flach) grund = my(k) + 0.38 * cap;
        if (klammer) {
          lage += 0.05 * Math.max(0, Math.abs(Math.log(hoch(k) / (26 * M))) - 0.35);
          if (!weg.basis) grund = k.u - (4 / 26) * hoch(k);
        }
      } else {
        // Welche Fassung dieses Zeichens passt am besten auf die Zeile?
        lage = Infinity;
        for (const [h, unten] of this.masse(c)) {
          const s = hoch(k) / h;
          const gr = k.u - (unten - 9) * s;
          const [r, q] = [(G - gr) / cap, Math.log(s / M)];
          let v: number;
          if (!weg.basis) v = 0.03 * Math.max(0, Math.abs(q) - 0.2);
          else if (ebene === 'zeile') v = 0.34 * Math.max(0, Math.abs(r) - 0.07) + 0.13 * Math.max(0, Math.abs(q) - 0.14);
          else if (imSkript) v = 0.24 * Math.max(0, Math.abs(r) - 0.12) + 0.09 * Math.max(0, Math.abs(q) - 0.2);
          else if (ebene === 'hoch') v = 0.004 + 0.34 * Math.max(0, 0.3 - r, r - 1.05) + 0.13 * Math.max(0, q + 0.12, -1.15 - q);
          else v = 0.008 + 0.34 * Math.max(0, r + 0.1, -0.6 - r) + 0.13 * Math.max(0, q + 0.12, -1.15 - q);
          if (v < lage) [lage, grund, mass] = [v, gr, h > 6 ? s : M];
        }
      }
      // Hochzahl und Index stehen dicht an ihrem Zeichen
      if (ebene !== 'zeile') lage += 0.1 * Math.max(0, abstandX / (HOCH * weg.mass) - 0.35);
      const marke: Marke = { vor: letzte, c, d: w.d, ebene, k, teile, mass: flach || klammer || teile[0].bau ? 0 : mass, grund };
      const neu: Weg = { ...weg, kosten: weg.kosten + w.d + extra + lage + regel, marke };
      if (ebene === 'zeile') {
        neu.basis = marke;
        neu.skript = false;
        neu.wort = `${weg.wort}${c}`.slice(-12);
        if (c === '(') neu.offen++;
        if (c === ')') neu.offen = Math.max(0, neu.offen - 1);
        if (!weg.basis) [neu.grund, neu.mass] = [grund, flach || klammer ? M : 0.35 * M + 0.65 * mass];
        else if (!flach && !klammer) [neu.grund, neu.mass] = [0.5 * G + 0.5 * grund, teile[0].bau ? M : 0.7 * M + 0.3 * mass];
      } else {
        neu.skript = true;
        [neu.grund2, neu.mass2] = imSkript ? (flach || klammer ? [G, M] : [0.5 * G + 0.5 * grund, 0.6 * M + 0.4 * mass]) : flach ? [my(k) + 0.38 * HOCH * 0.62 * weg.mass, 0.62 * weg.mass] : [grund, Math.min(mass, weg.mass)];
      }
      ziel.push(neu);
    }
  }
  /** Die nächstbesten Zeichen für dieses Stück. */
  private auch(teile: readonly Teil[], c: string): string[] {
    const alle = this.gemerkt.get(teile.map((t) => this.nummer.get(t.q!)).join()) ?? [];
    return alle.filter((w) => w.c !== c && w.d < alle[0].d + 0.14).map((w) => w.c);
  }
  private readonly masseVon = new Map<string, ReadonlyArray<[number, number]>>();
  private masse(c: string): ReadonlyArray<[number, number]> {
    let m = this.masseVon.get(c);
    if (!m) this.masseVon.set(c, (m = [...(this.muster.get(c) ?? []).map((q): [number, number] => [q.hoch, q.unten]), ...(AUCH[c] ?? [])]));
    return m;
  }
}

const EBENEN = ['zeile', 'hoch', 'tief'] as const;
/** Diese Zeichen haben keine eigene Größe, an ihnen lässt sich die Zeile nicht ablesen. */
const FLACH = "−=·:,'";
/** Aus so vielen Strichen besteht das Zeichen höchstens, sonst sind es zwei. Alle anderen brauchen einen oder zwei. */
const STRICHE: Record<string, number> = { E: 4, Φ: 4, F: 3, H: 3, A: 3, I: 3, K: 3, k: 3, M: 3, N: 3, m: 3, π: 3, '→': 3, R: 3, B: 3, Y: 3, Σ: 3, '−': 1, '(': 1, ')': 1, c: 1, C: 1, o: 1, O: 1, '0': 2, e: 1, l: 1, L: 1, s: 1, S: 1, '2': 1, '3': 1, '6': 1 };
/** Bei diesen Zeichen berühren sich die Striche oft nicht. */
const LOSE = 'ij=:≈5EFHIJKTkπθψΨ→ħΦΩB';
const ZIFFER = /^[0-9]$/;
const RECHEN = '+−·:/';
const VERGLEICH = '=<>≈→';
const WORT = ['sin', 'cos', 'tan', 'ln', 'lim', 'log'];
const NAME = ['kin', 'pot', 'ges', 'max', 'min', 'res', 'rück', 'eff', 'ind', 'grenz', 'zentr', 'Gegen'];
type Skript = Array<[tex: string, zeichen: string]>;
const istBuchstabe = (c: string): boolean => /^[a-zA-Zα-ωΔΦΨΩħ∂□∞]$/.test(c);

/** Was in einer Formel aufeinander folgen kann. 0 heißt ganz normal, ab 0,3 kommt es nicht vor. */
function grammatik(weg: Weg, c: string, ebene: Ebene): number {
  const p = weg.basis?.c ?? '';
  const [ziffer, rechen, vergleich] = [ZIFFER.test(c), RECHEN.includes(c), VERGLEICH.includes(c)];
  if (ebene !== 'zeile') {
    const letzte = weg.marke!;
    if (vergleich && c !== '→') return 1;
    if (c === "'" || c === ':' || c === '°' || c === '∫' || c === 'Σ') return 1;
    if (ebene === 'tief' && !(istBuchstabe(p) && p !== '□') && p !== 'Σ' && p !== '∫') return 1;
    if (ebene === 'hoch' && !istBuchstabe(p) && !ZIFFER.test(p) && p !== ')' && p !== 'Σ' && p !== '∫') return 1;
    if (letzte.ebene === ebene) {
      if (c === ',') return ZIFFER.test(letzte.c) ? 0.03 : 0.12;
      if (rechen && RECHEN.includes(letzte.c)) return 0.2;
      if (c === ')') return 0.12;
      if (ziffer && istBuchstabe(letzte.c)) return 0.05;
      return c === '·' ? 0.03 : ziffer ? 0 : rechen ? 0.012 : 0.006;
    }
    // Ein neuer Index oder eine neue Hochzahl
    if (c === ',' || c === '·' || c === ')' || c === '/') return 0.3;
    const wechsel = weg.skript ? 0.03 : 0;
    if (ebene === 'tief') return wechsel + (ziffer ? 0 : rechen || c === '(' ? 0.12 : 0.008);
    return wechsel + (ziffer ? (ZIFFER.test(p) ? 0.03 : 0) : c === '−' ? 0.012 : c === '+' ? 0.05 : c === '(' ? 0.06 : !/[eaqbx\d)□]/.test(p) ? 0.06 : 'xntyk'.includes(c) ? 0.012 : 0.03);
  }
  const s = weg.wort;
  const nachWort = WORT.some((w) => s.endsWith(w));
  // sin, cos, ln … als Ganzes zählen mehr als einzelne Buchstaben
  // Nach einer Hochzahl wie „⁻“ fehlt noch etwas
  if (weg.skript && RECHEN.includes(weg.marke!.c)) return 0.2;
  const bonus = WORT.some((w) => `${s}${c}`.endsWith(w)) ? -0.09 : 0;
  // Wer ein x schreibt, meint beim nächsten Mal wieder x
  const wieder = istBuchstabe(c) && s.includes(c) ? -0.014 : c !== '□' && istBuchstabe(c) && (s.includes(c.toLowerCase()) || s.includes(c.toUpperCase())) ? 0.012 : 0;
  if (!p) return rechen && c !== '−' ? 0.13 : vergleich ? 0.03 : c === ')' || c === ',' || c === "'" || c === '°' ? 0.3 : 0;
  if (c === ',') return ZIFFER.test(p) && !weg.skript ? 0 : 0.3;
  if (p === ',') return ziffer ? 0 : 0.3;
  if (c === "'") return 'fghuvFGHsy'.includes(p) && !weg.skript ? 0.004 : 0.3;
  if (p === "'") return c === '(' || c === '=' ? 0 : c === "'" ? 0.02 : 0.15;
  if (c === '°') return ZIFFER.test(p) && !weg.skript ? 0 : 0.25;
  if (c === ')') return weg.offen ? ('(+−·:/='.includes(p) ? 0.25 : 0) : 0.16;
  if (rechen || vergleich) {
    if (p === '(') return c === '−' ? 0 : 0.2;
    if (VERGLEICH.includes(p)) return c === '−' ? 0 : 0.2;
    if (RECHEN.includes(p)) return c === '−' && (p === '·' || p === ':') ? 0.03 : 0.2;
    // In einer Klammer steht kein Gleichheitszeichen
    if (c === '=' && weg.offen) return 0.12;
    // „5 = …“ schreibt fast niemand, „s = …“ jeder
    if (c === '=' && /^\d+$/.test(s)) return 0.05;
    return c === '·' ? 0.004 : c === '/' ? 0.02 : 0;
  }
  if (ziffer) {
    if (nachWort) return 0;
    // „x 2“ gibt es nicht: Die Ziffer ist dann eine Hochzahl oder ein Index
    if (istBuchstabe(p)) return p === '□' ? 0.08 : 0.17;
    if (p === ')') return 0.12;
    if (p === '·' && istBuchstabe(s[s.length - 2] ?? '')) return 0.03;
    return ZIFFER.test(p) && weg.skript ? 0.14 : 0;
  }
  if (c === '(') return istBuchstabe(p) && !weg.skript ? -0.012 : 0;
  // f(x): In der Klammer hinter f steht fast immer x oder t
  const variable = /[fghuvFGHNsvaEUIPy]'?\($/.test(s) ? ('xt'.includes(c) ? -0.02 : 0.012) : 0;
  // In einer Funktion von x kommen außer x fast nur a, b, c … vor
  const fremd = /^([fghy]'*\((x|t)\)|y)=/.exec(s);
  const passt = fremd && istBuchstabe(c) && c !== '□' && c !== (fremd[2] ?? 'x') && !'abcdemknrπ'.includes(c) ? 0.022 : 0;
  return bonus + wieder + variable + passt + (istBuchstabe(p) && !nachWort ? 0.004 : 0);
}

/** Behält nur die aussichtsreichsten Wege. Wege, die ab hier gleich weitergehen, zählen einmal. */
function kuerze(wege: Weg[]): Weg[] {
  const da = new Set<string>();
  const aus: Weg[] = [];
  for (const w of wege.sort((a, b) => a.kosten - b.kosten)) {
    if (aus.length >= 36 || (aus.length && w.kosten > aus[0].kosten + 0.24)) break;
    const key = `${w.wort.slice(-4)}|${w.marke?.ebene}|${w.marke?.c}|${w.offen}|${Math.round(w.grund / (2 * w.mass))}`;
    if (da.has(key)) continue;
    da.add(key);
    aus.push(w);
  }
  return aus;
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

/** Manche Zeichen meldet das iPad kyrillisch oder als Malkreuz. */
const GLEICH: Record<string, string> = { Е: 'E', е: 'e', х: 'x', Х: 'X', '×': 'x', о: 'o', О: 'O', а: 'a', А: 'A', с: 'c', С: 'C', р: 'p', Р: 'P', у: 'y', В: 'B', Н: 'H', М: 'M', Т: 'T', К: 'K', µ: 'μ', '∆': 'Δ' };
function zeichenAus(text: string): Set<string> | null {
  const z = new Set([...text].map((c) => GLEICH[c] ?? c).filter((c) => LESBAR.includes(c)));
  // Mit nur einem Zeichen ist wenig gesagt
  if (z.size < 2) return null;
  return /[-–−]/.test(text) ? z.add('−') : z;
}

/** So steht ein gelesenes Zeichen in LaTeX. */
export const alsTex = (c: string): string => TEX[c] ?? c;
const VON_TEX = new Map(Object.entries(TEX).map(([c, tex]) => [tex, c]));
/** Und umgekehrt. Leer, wenn das kein einzelnes lesbares Zeichen ist. */
export const ausTex = (t: string): string => VON_TEX.get(t) ?? (t === '\\phi' ? 'φ' : t === '\\epsilon' ? 'ε' : t === '\\circ' ? '°' : t.length === 1 && (LESBAR.includes(t) || t === '-') ? t : '');

/**
 * Was wirklich gemeint war, steht jetzt fest. Daraus werden Schriftproben für die Zeichen, die falsch oder nur unsicher
 * gelesen wurden. Stimmt die Anzahl nicht überein, ist unklar, was wozu gehört, dann wird nichts gemerkt.
 */
export function lerneAus(g: Pick<Gelesen, 'stuecke'>, tex: string): Record<string, Glyphe> {
  const soll = (tex.replace(/\\(?:sin|cos|tan|ln|lim|log)(?![a-zA-Z])/g, (w) => [...w.slice(1)].join(' ')).match(/\\[a-zA-Z]+|[^\s\\{}^_]/g) ?? []).map((t) => (t === '\\sum' ? 'Σ' : ausTex(t))).filter((c) => c && !FLACH.includes(c) && c !== '-');
  if (soll.length !== g.stuecke.length) return {};
  const aus: Record<string, Glyphe> = {};
  const r = (v: number): number => Math.round(v * 100) / 100;
  for (const [i, s] of g.stuecke.entries()) {
    const c = soll[i];
    if (!s.mass || (c === s.zeichen && s.kosten < 0.05)) continue;
    const k = kiste(s.zuege);
    // Viel zu groß oder viel zu breit: Dann ist beim Trennen etwas schiefgegangen
    if (hoch(k) > 45 * s.mass || breit(k) > 40 * s.mass) continue;
    aus[c] = { w: r(breit(k) / s.mass), zuege: s.zuege.map((q) => q.map((v, j) => r(j % 2 ? (v - s.grund) / s.mass + 9 : (v - k.l) / s.mass))) };
  }
  return aus;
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

/** Was von Hand gleich aussieht, ist hier gleich: großes und kleines x, 1 und l. Solche Lesarten muss man nicht einzeln anbieten. */
export const aussehen = (tex: string): string => (tex.match(/\\[a-zA-Z]+|[^\s{}]/g) ?? []).map((q) => KLASSE.get(ausTex(q)) ?? q).join(' ');

export interface Bekannt {
  tex: string;
  kern: string;
}
export const merkliste = (alle: Iterable<string>): Bekannt[] => [...new Map([...alle].map((tex) => [kern(tex), { tex, kern: kern(tex) }] as const)).values()];
const PLATZ = /[\ue000-\uefff]/g;
/** Von der Kurzform zurück zum Zeichen. */
const VON_KERN = new Map([...LESBAR].map((c) => [kern(TEX[c] ?? c), c] as const).filter(([k]) => k.length === 1));
