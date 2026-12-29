import { zahlen } from './sprache';
import { ABSTAND, alsSvg, EINHEIT, glyphe, keimVon, SCHRIFT, schreibe, tinte } from './schrift';

/**
 * Setzt LaTeX in Handschrift: Brüche, Wurzeln, Hoch- und Tiefgestelltes, Pfeile, Summen.
 * Was hier nicht vorkommt, ergibt `null`. Dann nimmt das Heft die gedruckte Fassung.
 */
interface Kasten {
  w: number;
  auf: number;
  ab: number;
  zuege: number[][];
  /** Rechenzeichen bekommen Luft, Funktionsnamen nur rechts. */
  art?: 'op' | 'mal' | 'fkt' | 'leer';
}
export interface HandSatz {
  w: number;
  h: number;
  /** Abstand der Grundlinie von oben. */
  grund: number;
  /** `bis` zwischen 0 und 1: So weit ist der Stift beim Schreiben schon gekommen. */
  male: (c: CanvasRenderingContext2D, x: number, y: number, farbe: string, bis?: number) => void;
}

/** Züge so weit, wie der Stift bei `bis` gekommen ist. Das Absetzen dazwischen dauert auch einen Moment. */
export function geschrieben(zuege: readonly number[][], bis: number): number[][] {
  const lang = zuege.map((q) => q.reduce((n, _, i) => (i % 2 || !i ? n : n + Math.hypot(q[i] - q[i - 2], q[i + 1] - q[i - 1])), 0));
  const ABSETZEN = 0.22;
  let rest = bis * lang.reduce((a, b) => a + b + ABSETZEN, 0);
  const aus: number[][] = [];
  for (const [nr, q] of zuege.entries()) {
    if (rest <= 0) break;
    if (rest >= lang[nr]) aus.push(q);
    else {
      const teil = [q[0], q[1]];
      let da = 0;
      for (let i = 2; i < q.length; i += 2) {
        const d = Math.hypot(q[i] - q[i - 2], q[i + 1] - q[i - 1]);
        const t = d ? Math.min(1, (rest - da) / d) : 1;
        teil.push(q[i - 2] + (q[i] - q[i - 2]) * t, q[i - 1] + (q[i + 1] - q[i - 1]) * t);
        if (t < 1) break;
        da += d;
      }
      aus.push(teil);
    }
    rest -= lang[nr] + ABSETZEN;
  }
  return aus;
}

const GRIECHISCH: Record<string, string> = {
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', vartheta: 'ϑ', iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', upsilon: 'υ', phi: 'φ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
  Delta: 'Δ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω', Gamma: 'Γ', Lambda: 'Λ', Theta: 'Θ', Sigma: 'Σ', hbar: 'ħ', ell: 'ℓ', partial: '∂', infty: '∞', circ: '°', dots: '…', ldots: '…', cdots: '…', '%': '%', '#': '#', '&': '&', '_': '_',
};
const ZEICHEN: Record<string, string> = {
  cdot: '·', perp: '⊥', cap: '∩', cup: '∪', times: '×', pm: '±', approx: '≈', neq: '≠', ne: '≠', leq: '≤', le: '≤', geq: '≥', ge: '≥', to: '→', rightarrow: '→', longrightarrow: '→', leftrightarrow: '↔', implies: '⇒', Rightarrow: '⇒', Longrightarrow: '⇒', iff: '⇔', Leftrightarrow: '⇔', propto: '∝', sim: '∼', parallel: '∥', gg: '>', ll: '<',
};
const FUNKTION = new Set(['sin', 'cos', 'tan', 'arcsin', 'arccos', 'arctan', 'ln', 'log', 'exp', 'max', 'min', 'cot']);
const LUFT: Record<string, number> = { ',': 0.16, ':': 0.22, ';': 0.26, ' ': 0.3, '!': 0, quad: 0.9, qquad: 1.7 };
const MATHE_ACHSE = 0.29;

const leer = (w: number): Kasten => ({ w, auf: 0, ab: 0, zuege: [], art: 'leer' });
/** Aus welchem Teil der Formel ein Zug stammt. So weiß man, welches Zeichen angetippt wurde. */
const herkunft = new WeakMap<readonly number[], number>();
const schiebe = (z: readonly number[][], dx: number, dy: number, k = 1): number[][] =>
  z.map((q) => {
    const neu = q.map((v, i) => v * k + (i % 2 ? dy : dx));
    const nr = herkunft.get(q);
    if (nr !== undefined) herkunft.set(neu, nr);
    return neu;
  });

class Setzer {
  private i = 0;
  private keim: number;
  constructor(private readonly t: string[], keim: number) {
    this.keim = keim;
  }
  private naechster = (): number => (this.keim += 29);

  /** Liest bis zur schließenden Klammer oder zum Ende. */
  reihe(bis = ''): Kasten {
    const teile: Kasten[] = [];
    while (this.i < this.t.length) {
      const z = this.t[this.i];
      if (z === bis || z === '\\right') break;
      if (z === '}' || z === '\\end') throw new Error('Klammer');
      if (z === '^' || z === '_') {
        const vor = teile.pop() ?? leer(0);
        teile.push(this.skripte(vor));
        continue;
      }
      this.i++;
      if (z.trim() === '') continue;
      // „N(t)“: Die Klammer soll das N nicht berühren
      if (z === '(' && teile.length && !teile[teile.length - 1].art) teile.push(leer(0.08));
      teile.push(this.atom(z));
      // „1, 2, 3“ braucht Luft, „2,5“ nicht
      if (z === ',' && this.t[this.i]?.trim() === '') teile.push(leer(0.3));
    }
    return this.nebeneinander(teile);
  }

  private nebeneinander(teile: Kasten[]): Kasten {
    const out: Kasten = { w: 0, auf: 0, ab: 0, zuege: [] };
    let x = 0;
    teile.forEach((k, i) => {
      const vorn = teile.slice(0, i).reverse().find((q) => q.art !== 'leer');
      // Ein Minus am Anfang gehört zur Zahl und braucht keinen Abstand
      const l = k.art === 'mal' ? 0.07 : k.art === 'op' && vorn && vorn.art !== 'op' ? 0.2 : 0;
      const r = k.art === 'mal' ? 0.17 : k.art === 'op' ? (vorn && vorn.art !== 'op' ? 0.3 : 0.12) : k.art === 'fkt' ? 0.16 : k.art === 'leer' ? 0 : ABSTAND * EINHEIT * 0.75;
      x += l;
      out.zuege.push(...schiebe(k.zuege, x, 0));
      x += k.w + (i < teile.length - 1 ? r : 0);
      out.auf = Math.max(out.auf, k.auf);
      out.ab = Math.max(out.ab, k.ab);
    });
    out.w = x;
    return out;
  }

  private gruppe(): Kasten {
    while (this.t[this.i]?.trim() === '') this.i++;
    const z = this.t[this.i++];
    if (z === undefined) throw new Error('Ende');
    if (z !== '{') return this.atom(z);
    const k = this.reihe('}');
    if (this.t[this.i] !== '}') throw new Error('Klammer offen');
    this.i++;
    return k;
  }
  private rohtext(): string {
    while (this.t[this.i]?.trim() === '') this.i++;
    if (this.t[this.i] !== '{') return this.t[this.i++];
    let tiefe = 0;
    let s = '';
    for (; this.i < this.t.length; this.i++) {
      const z = this.t[this.i];
      if (z === '{') tiefe++;
      else if (z === '}') {
        if (!--tiefe) {
          this.i++;
          return s;
        }
      } else s += z.startsWith('\\') ? (GRIECHISCH[z.slice(1)] ?? (/^\\[ ,;:]$/.test(z) ? ' ' : z.slice(1))) : z;
    }
    throw new Error('Text offen');
  }

  private text(t: string): Kasten {
    if (!t.trim()) return leer(0.3);
    const [vorn, hinten] = [/^\s/.test(t) ? 0.26 : 0, /\s$/.test(t) ? 0.26 : 0];
    const s = schreibe(t.trim(), this.naechster());
    return { w: s.w + vorn + hinten, auf: 0.76, ab: /[gjpqy,;()ß]/.test(t) ? 0.26 : 0, zuege: schiebe(s.zuege, vorn, 0) };
  }
  private zeichen(c: string, art?: Kasten['art']): Kasten {
    const g = glyphe(c, this.naechster());
    if (!g) throw new Error(`Kein Zeichen ${c}`);
    const zuege = g.zuege.map((q) => q.map((v, i) => (i % 2 ? v - 9 : v) * EINHEIT));
    for (const q of zuege) herkunft.set(q, this.i - 1);
    const ys = zuege.flatMap((q) => q.filter((_, i) => i % 2));
    return { w: g.w * EINHEIT, auf: Math.max(0.3, -Math.min(...ys)), ab: Math.max(0, Math.max(...ys)), zuege, art };
  }

  private atom(z: string): Kasten {
    if (z === '{') {
      this.i--;
      return this.gruppe();
    }
    if (z.startsWith('\\')) return this.befehl(z.slice(1));
    if ('+=<>−'.includes(z) || z === '-') return this.zeichen(z === '-' ? '−' : z, 'op');
    if (z === "'") return this.skript(leer(0), this.zeichen("'"), null);
    if (z === '~') return leer(0.3);
    if (z === '(' || z === '[') return this.klammer(z, z === '(' ? ')' : ']');
    // Betrag: Zwischen den Strichen und dem Inhalt muss Luft sein, sonst liest man sie als Buchstaben
    if (z === '|') return this.klammer('|', '|');
    // In Formeln müssen l und I verschieden aussehen, sonst liest man „I mal I“
    if (z === '*') return this.zeichen('·', 'mal');
    return this.zeichen(z === 'l' ? 'ℓ' : z === 'I' ? 'Ⅰ' : z);
  }

  /** Runde Klammern wachsen mit dem Inhalt, auch wenn nur ( ) dasteht. */
  private klammer(auf: string, zu: string): Kasten {
    const merk = this.i;
    let k: Kasten;
    try {
      k = this.reihe(zu);
    } catch {
      this.i = merk;
      return this.zeichen(auf);
    }
    if (this.t[this.i] !== zu) {
      this.i = merk;
      return this.zeichen(auf);
    }
    this.i++;
    const aus = this.umklammert(k, auf, zu);
    herkunft.set(aus.zuege[0], merk - 1);
    herkunft.set(aus.zuege[aus.zuege.length - 1], this.i - 1);
    return aus;
  }
  private umklammert(k: Kasten, auf: string, zu: string): Kasten {
    const h = Math.max(0.92, k.auf + k.ab + 0.14);
    const mitte = (k.ab - k.auf) / 2;
    const b = 0.13 + h * 0.07;
    const rand = (art: string, x: number, s: 1 | -1): number[][] => {
      const [o, u] = [mitte - h / 2, mitte + h / 2];
      if (art === '|') return [[x + b / 2, o, x + b / 2, u]];
      if (art === '[' || art === ']') return [s > 0 ? [x + b, o, x, o, x, u, x + b, u] : [x, o, x + b, o, x + b, u, x, u]];
      if (art === '.') return [];
      if (art !== '(' && art !== ')') throw new Error('Klammerart');
      const p = [[b, 0], [b * 0.35, 0.16], [0, 0.38], [0, 0.62], [b * 0.35, 0.84], [b, 1]];
      return [p.flatMap(([px, py]) => [x + (s > 0 ? px : b - px), o + py * h])];
    };
    const luft = auf === '|' ? 0.12 : 0.07;
    const x2 = b + luft + k.w + luft;
    return { w: x2 + b, auf: h / 2 - mitte, ab: h / 2 + mitte, zuege: [...rand(auf, 0, 1), ...schiebe(k.zuege, b + luft, 0), ...rand(zu, x2, -1)] };
  }

  private skripte(vor: Kasten): Kasten {
    let hoch: Kasten | null = null;
    let tief: Kasten | null = null;
    while (this.t[this.i] === '^' || this.t[this.i] === '_') {
      const z = this.t[this.i++];
      if (z === '^') hoch = this.gruppe();
      else tief = this.gruppe();
    }
    return this.skript(vor, hoch, tief);
  }
  private skript(vor: Kasten, hoch: Kasten | null, tief: Kasten | null): Kasten {
    const k = 0.66;
    const x = vor.w + 0.07;
    const out: Kasten = { ...vor, zuege: [...vor.zuege], art: vor.art === 'fkt' ? 'fkt' : undefined };
    if (hoch) {
      const y = -Math.max(0.42, vor.auf - 0.3) - Math.max(0, hoch.ab * k - 0.06);
      out.zuege.push(...schiebe(hoch.zuege, x, y, k));
      out.w = Math.max(out.w, x + hoch.w * k);
      out.auf = Math.max(out.auf, hoch.auf * k - y);
    }
    if (tief) {
      const y = Math.max(0.28, vor.ab + 0.1) + Math.max(0, tief.auf * k - 0.52);
      // Die Schrift ist geneigt, unten rückt alles nach links. Ohne Luft wird aus N₀ ein „Nb“
      const xt = x + 0.09;
      out.zuege.push(...schiebe(tief.zuege, xt, y, k));
      out.w = Math.max(out.w, xt + tief.w * k);
      out.ab = Math.max(out.ab, y + tief.ab * k);
    }
    return out;
  }

  private linie(x1: number, y1: number, x2: number, y2: number): number[] {
    const r = Math.sin(this.naechster()) * 0.012;
    return [x1, y1 + r, (x1 + x2) / 2, (y1 + y2) / 2 - 0.012, x2, y2 - r];
  }

  private befehl(b: string): Kasten {
    if (b in LUFT) return leer(LUFT[b]);
    if (GRIECHISCH[b]) return this.zeichen(GRIECHISCH[b]);
    if (ZEICHEN[b]) return this.zeichen(ZEICHEN[b], b === 'cdot' ? 'mal' : 'op');
    if (FUNKTION.has(b)) return { ...this.text(b), art: 'fkt' };
    switch (b) {
      case 'frac':
      case 'dfrac':
      case 'tfrac':
      case 'cfrac': {
        const [o, u] = [this.gruppe(), this.gruppe()];
        const k = b === 'tfrac' ? 0.75 : 0.94;
        const w = Math.max(o.w, u.w) * k + 0.22;
        const y1 = -MATHE_ACHSE - 0.13 - o.ab * k;
        const y2 = -MATHE_ACHSE + 0.17 + u.auf * k;
        return { w, auf: o.auf * k - y1, ab: y2 + u.ab * k, zuege: [...schiebe(o.zuege, (w - o.w * k) / 2, y1, k), this.linie(0, -MATHE_ACHSE, w, -MATHE_ACHSE), ...schiebe(u.zuege, (w - u.w * k) / 2, y2, k)] };
      }
      case 'sqrt': {
        let n: Kasten | null = null;
        if (this.t[this.i] === '[') {
          this.i++;
          n = this.reihe(']');
          this.i++;
        }
        const k = this.gruppe();
        const [o, u] = [-k.auf - 0.16, k.ab + 0.04];
        const v = n ? Math.max(0, n.w * 0.5 - 0.14) : 0;
        const x = v + 0.42;
        const haken = [v, (o + u) / 2 + 0.12, v + 0.1, (o + u) / 2 + 0.06, v + 0.22, u, v + 0.24, u, x - 0.02, o, x + 0.02, o, x + k.w + 0.1, o - 0.02];
        // Ecken bleiben eckig, wenn der Punkt doppelt dasteht
        return { w: x + k.w + 0.12, auf: -o, ab: Math.max(u, 0), zuege: [haken, ...schiebe(k.zuege, x + 0.03, 0), ...(n ? schiebe(n.zuege, v - n.w * 0.5 + 0.06, (o + u) / 2 - 0.08, 0.5) : [])] };
      }
      case 'left': {
        const auf = this.t[this.i++];
        const k = this.reihe();
        if (this.t[this.i++] !== '\\right') throw new Error('\\right fehlt');
        const zu = this.t[this.i++];
        return this.umklammert(k, auf.replace('\\', ''), zu.replace('\\', ''));
      }
      case 'vec':
      case 'bar':
      case 'overline':
      case 'hat':
      case 'dot':
      case 'ddot': {
        const k = this.gruppe();
        const y = -k.auf - 0.13;
        const m = k.w / 2 + 0.04;
        const zug =
          b === 'vec' ? [this.linie(m - Math.max(0.2, k.w / 2), y, m + Math.max(0.24, k.w / 2), y - 0.02), [m + Math.max(0.24, k.w / 2) - 0.14, y - 0.12, m + Math.max(0.24, k.w / 2), y - 0.02, m + Math.max(0.24, k.w / 2) - 0.13, y + 0.1]]
          : b === 'hat' ? [[m - 0.16, y + 0.06, m, y - 0.08, m + 0.16, y + 0.06]]
          : b === 'dot' ? [[m, y, m + 0.03, y + 0.03]]
          : b === 'ddot' ? [[m - 0.12, y, m - 0.09, y + 0.03], [m + 0.12, y, m + 0.15, y + 0.03]]
          : [this.linie(m - k.w / 2 - 0.02, y, m + k.w / 2, y)];
        return { ...k, auf: k.auf + 0.27, zuege: [...k.zuege, ...zug] };
      }
      case 'text':
      case 'mathrm':
      case 'textbf':
      case 'mathbf':
      case 'textit':
      case 'operatorname':
        return this.text(this.rohtext());
      case 'sum': {
        const s = this.zeichen('Σ');
        const gross: Kasten = { w: s.w * 1.35, auf: s.auf * 1.3 - 0.1, ab: 0.2, zuege: schiebe(s.zuege, 0, 0.16, 1.35) };
        return this.grenzen(gross);
      }
      case 'int': {
        const s = this.zeichen('∫');
        const k = this.skripte({ w: s.w * 1.25, auf: 1.05, ab: 0.45, zuege: schiebe(s.zuege, 0, 0.12, 1.3) });
        return { ...k, w: k.w + 0.16 };
      }
      case 'lim':
        return this.grenzen(this.text('lim'));
      case 'mid':
        return { w: 0.1, auf: 0.82, ab: 0.2, zuege: [this.linie(0.05, -0.8, 0.05, 0.18)], art: 'op' };
      case 'binom':
        return this.umklammert(this.stapel([this.gruppe(), this.gruppe()], 0.78, 0.34), '(', ')');
      case 'begin': {
        if (this.rohtext() !== 'pmatrix') throw new Error('Umgebung');
        const zeilen: string[][] = [[]];
        for (; this.t[this.i] !== '\\end'; this.i++) {
          if (this.i >= this.t.length) throw new Error('Umgebung offen');
          if (this.t[this.i] === '\\\\') zeilen.push([]);
          else zeilen[zeilen.length - 1].push(this.t[this.i]);
        }
        this.i++;
        this.rohtext();
        return this.umklammert(this.stapel(zeilen.map((z) => new Setzer(z.filter((q) => q.trim()), this.keim++).reihe()), 0.9, 0.22), '(', ')');
      }
      case '|':
        return this.zeichen('∥');
      case '{':
      case '}':
        return this.zeichen(b === '{' ? '(' : ')');
      case 'displaystyle':
      case 'textstyle':
      case 'limits':
      case 'nolimits':
      case 'big':
      case 'Big':
        return leer(0);
      default:
        throw new Error(`Befehl ${b}`);
    }
  }
  /** Zeilen übereinander, mittig um die Höhe des Bruchstrichs: Vektoren und „n über k“. */
  private stapel(z: Kasten[], k: number, luft: number): Kasten {
    const w = Math.max(...z.map((q) => q.w)) * k + 0.14;
    const hoch = z.map((q) => Math.max(0.7, q.auf) * k);
    const tief = z.map((q) => q.ab * k);
    const h = hoch.reduce((n, v, i) => n + v + tief[i], 0) + luft * (z.length - 1);
    let y = -MATHE_ACHSE - h / 2;
    const zuege: number[][] = [];
    z.forEach((q, i) => {
      y += hoch[i];
      zuege.push(...schiebe(q.zuege, (w - q.w * k) / 2, y, k));
      y += tief[i] + luft;
    });
    return { w, auf: MATHE_ACHSE + h / 2, ab: h / 2 - MATHE_ACHSE, zuege };
  }
  private grenzen(k: Kasten): Kasten {
    let [o, u]: [Kasten | null, Kasten | null] = [null, null];
    while (this.t[this.i] === '^' || this.t[this.i] === '_') {
      if (this.t[this.i++] === '^') o = this.gruppe();
      else u = this.gruppe();
    }
    const w = Math.max(k.w, (o?.w ?? 0) * 0.6, (u?.w ?? 0) * 0.6);
    const out: Kasten = { w, auf: k.auf, ab: k.ab, zuege: schiebe(k.zuege, (w - k.w) / 2, 0), art: 'fkt' };
    if (o) {
      out.zuege.push(...schiebe(o.zuege, (w - o.w * 0.6) / 2, -k.auf - 0.16, 0.6));
      out.auf += 0.16 + o.auf * 0.6;
    }
    if (u) {
      out.zuege.push(...schiebe(u.zuege, (w - u.w * 0.6) / 2, k.ab + 0.12 + u.auf * 0.6, 0.6));
      out.ab += 0.12 + (u.auf + u.ab) * 0.6;
    }
    return out;
  }
}

const zerlege = (tex: string): string[] => tex.match(/\\[A-Za-z]+|\\.|\s+|[^\s\\]/g) ?? [];

export function setzeFormel(tex: string, keim = keimVon(tex)): Kasten | null {
  try {
    // „2{,}5“ ist ein Komma ohne Lücke, „12 kg“ in \text behält seine Leerzeichen
    return new Setzer(zerlege(zahlen(tex).replace(/\{,\}/g, ',')), keim).reihe();
  } catch {
    return null;
  }
}

export interface Feld {
  /** Nummer in `teile`. */
  nr: number;
  l: number;
  r: number;
  o: number;
  u: number;
}
/** Eine Formel, bei der man jedes Zeichen einzeln antippen kann. `teile` ergeben aneinandergehängt wieder die Formel. */
export function formelTafel(tex: string): { satz: Kasten; teile: string[]; felder: Feld[] } | null {
  const [roh, gezeigt] = [tex, zahlen(tex)].map((q) => zerlege(q.replace(/\{,\}/g, ',')));
  // Auf Englisch heißen manche Indizes anders, dann gilt, was dasteht
  const teile = roh.length === gezeigt.length ? roh : gezeigt;
  const satz = setzeFormel(tex);
  if (!satz) return null;
  const felder = new Map<number, Feld>();
  for (const q of satz.zuege) {
    const nr = herkunft.get(q);
    if (nr === undefined) continue;
    const f = felder.get(nr) ?? { nr, l: Infinity, r: -Infinity, o: Infinity, u: -Infinity };
    for (let i = 0; i < q.length; i += 2) Object.assign(f, { l: Math.min(f.l, q[i]), r: Math.max(f.r, q[i]), o: Math.min(f.o, q[i + 1]), u: Math.max(f.u, q[i + 1]) });
    felder.set(nr, f);
  }
  return { satz, teile, felder: [...felder.values()].sort((a, b) => a.nr - b.nr) };
}

/** Formel in Handschrift, bereit zum Zeichnen. */
export function handFormel(tex: string, groesse: number, dicke = groesse * 0.1): HandSatz | null {
  const k = setzeFormel(tex);
  if (!k) return null;
  const rand = dicke;
  const zuege = schiebe(k.zuege, 0, 0);
  const weg = tinte(zuege, groesse, dicke);
  return {
    w: k.w * groesse + 2 * rand,
    h: (k.auf + k.ab) * groesse + 2 * rand,
    grund: k.auf * groesse + rand,
    male: (c, x, y, farbe, bis = 1) => {
      c.save();
      c.translate(x + rand, y + rand + k.auf * groesse);
      c.fillStyle = farbe;
      c.fill(bis < 1 ? tinte(geschrieben(zuege, bis), groesse, dicke) : weg);
      c.restore();
    },
  };
}

export interface AbsatzWunsch {
  groesse: number;
  /** Zeilenabstand, im Heft immer ganze Kästchen. */
  zeile: number;
  breite: number;
  dicke?: number;
}
/** Fließtext mit $Formeln$, Zeile für Zeile auf den Linien. Maße in Vielfachen der Schriftgröße. */
export function setzeAbsatz(text: string, o: AbsatzWunsch): Kasten & { zeilen: number } {
  const g = o.groesse;
  const max = o.breite / g;
  const alle: number[][] = [];
  const luecke = 0.4;
  let [x, y, breit, tief, hoch] = [0, 0, 0, 0, 0];
  const zeile = o.zeile / g;
  let keim = keimVon(text);
  let offen = false;
  const setze = (k: { w: number; auf: number; ab: number; zuege: number[][] }, eng: boolean): void => {
    if (x && !eng && x + luecke + k.w > max) {
      y += zeile * (1 + Math.ceil(Math.max(0, k.auf + tief - zeile) / zeile));
      x = 0;
      tief = 0;
    } else if (x) x += eng ? 0.09 : luecke;
    if (!y) hoch = Math.max(hoch, k.auf);
    alle.push(...schiebe(k.zuege, x, y));
    x += k.w;
    breit = Math.max(breit, x);
    tief = Math.max(tief, k.ab);
  };
  klartext(text).split(/(\$[^$]*\$)/).forEach((teil, n) => {
    keim += 101;
    if (n % 2) {
      const k = setzeFormel(teil.slice(1, -1), keim) ?? { ...schreibe(teil.slice(1, -1).replace(/[\\{}]/g, ''), keim), auf: 0.76, ab: 0.2 };
      // „(“ direkt vor der Formel bleibt an ihr dran
      setze(k, offen);
      return;
    }
    offen = /\($/.test(teil);
    const worte = teil.split(/[ \t\n]+/).filter(Boolean);
    worte.forEach((w, i) => {
      keim += 13;
      // Satzzeichen nach einer Formel stehen direkt daran
      const eng = i === 0 && n > 0 && /^[.,;:!?)]/.test(w) && !/^\s/.test(teil);
      setze({ ...schreibe(w, keim), auf: 0.76, ab: 0.24 }, eng);
    });
  });
  return { w: breit, auf: Math.max(hoch, 0.76), ab: y + Math.max(tief, 0.24), zuege: alle, zeilen: Math.round(y / zeile) + 1 };
}

export function handAbsatz(text: string, o: AbsatzWunsch): HandSatz & { zeilen: number } {
  const g = o.groesse;
  const dicke = o.dicke ?? g * 0.1;
  const k = setzeAbsatz(text, o);
  const oben = k.auf;
  const weg = tinte(k.zuege, g, dicke);
  return {
    zeilen: k.zeilen,
    w: k.w * g + 2 * dicke,
    h: (oben + k.ab) * g + 2 * dicke,
    grund: oben * g + dicke,
    male: (c, px, py, farbe) => {
      c.save();
      c.translate(px + dicke, py + dicke + oben * g);
      c.fillStyle = farbe;
      c.fill(weg);
      c.restore();
    },
  };
}

/** Dieselbe Schrift als SVG für die Oberfläche. Vorgelesen wird der normale Text. */
export function handSvg(text: string, o: Partial<AbsatzWunsch> & { groesse: number; label?: string }): SVGSVGElement {
  return alsSvg(setzeAbsatz(text, { zeile: o.groesse * 1.35, breite: 1e5, ...o }), o.groesse, o.label ?? text.replace(/\\cdot/g, '·').replace(/[$\\{}]/g, ''), o.dicke);
}
export function formelSvg(tex: string, groesse: number): SVGSVGElement | null {
  const k = setzeFormel(tex);
  return k && alsSvg(k, groesse, 'Formel');
}

/** Im Fließtext schreiben die Aufgaben „5\\%“ und meinen „5%“. */
const klartext = (t: string): string => t.replace(/\\([%&#_])/g, '$1');

/** Zeichen im Text, für die es keine Handschrift gibt. */
export const fehlende = (t: string): string[] => [...new Set([...klartext(t)].filter((c) => c.trim() && !SCHRIFT.has(c)))];
