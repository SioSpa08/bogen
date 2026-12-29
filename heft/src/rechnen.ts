/** Rechnet mit Formeln in LaTeX: welche Größen kommen vor, und welcher Wert kommt heraus? */
export type Werte = Readonly<Record<string, number>>;
type Knoten = (w: Werte) => number;
export interface Rechnung {
  /** Die Größe links vom Gleichheitszeichen. */
  links: string;
  /** Alles, wofür man einen Wert braucht, ohne feste Naturkonstanten. */
  groessen: string[];
  rechne: Knoten;
}
/** Feste Werte in SI-Einheiten. */
export const FEST: Readonly<Record<string, number>> = { '\\pi': Math.PI, g: 9.81, c: 299792458, h: 6.62607015e-34, '\\hbar': 1.054571817e-34, G: 6.6743e-11, '\\varepsilon_{0}': 8.8541878128e-12, '\\mu_{0}': 1.25663706212e-6 };
const E_LADUNG = 1.602176634e-19;
const FUNKTION: Record<string, (v: number) => number> = { sin: Math.sin, cos: Math.cos, tan: Math.tan, ln: Math.log, log: Math.log10, exp: Math.exp };

class Leser {
  private i = 0;
  /** Gerade im Sinus? Dann stehen Winkel in Grad da. */
  private grad = false;
  readonly groessen: string[] = [];
  constructor(private readonly t: string[], private readonly fest: ReadonlySet<string>) {}
  private get da(): string | undefined {
    return this.t[this.i];
  }
  summe(bis?: string): Knoten {
    let k = this.produkt(bis);
    while (this.da === '+' || this.da === '-') {
      const minus = this.t[this.i++] === '-';
      const [a, b] = [k, this.produkt(bis)];
      k = minus ? (w) => a(w) - b(w) : (w) => a(w) + b(w);
    }
    return k;
  }
  private produkt(bis?: string): Knoten {
    if (this.da === '-' || this.da === '+') {
      const minus = this.t[this.i++] === '-';
      const a = this.produkt(bis);
      return minus ? (w) => -a(w) : a;
    }
    let k = this.potenz();
    while (this.da !== undefined && this.da !== bis && !'+-)}='.includes(this.da)) {
      const op = this.da;
      if (op === '\\cdot' || op === '\\times' || op === '*' || op === '/') this.i++;
      const [a, b] = [k, this.potenz()];
      k = op === '/' ? (w) => a(w) / b(w) : (w) => a(w) * b(w);
    }
    return k;
  }
  private potenz(): Knoten {
    const euler = this.da === 'e' && this.t[this.i + 1] === '^';
    if (euler) this.i++;
    const a: Knoten = euler ? () => Math.E : this.atom();
    if (this.da !== '^') return a;
    this.i++;
    const b = this.gruppe();
    return (w) => a(w) ** b(w);
  }
  private gruppe(): Knoten {
    if (this.da !== '{') return this.atom();
    this.i++;
    const k = this.summe('}');
    if (this.t[this.i++] !== '}') throw new Error('Klammer');
    return k;
  }
  private name(kopf: string): string {
    let n = kopf;
    if (this.da !== '_') return n;
    this.i++;
    if (this.t[this.i] !== '{') return `${n}_{${this.t[this.i++]}}`;
    let tiefe = 0;
    let inhalt = '';
    do {
      const z = this.t[this.i++];
      if (z === undefined) throw new Error('Ende');
      tiefe += z === '{' ? 1 : z === '}' ? -1 : 0;
      if (z !== '{' && z !== '}' && z !== '\\text' && z !== '\\mathrm') inhalt += z;
    } while (tiefe);
    n += `_{${inhalt}}`;
    return n;
  }
  private atom(): Knoten {
    const z = this.t[this.i++];
    if (z === undefined) throw new Error('Ende');
    if (/^\d/.test(z)) {
      const v = Number(z.replace(',', '.'));
      return () => v;
    }
    if (z === '(' || z === '\\left(') {
      const k = this.summe(')');
      if (!this.t[this.i++]?.endsWith(')')) throw new Error('Klammer');
      return k;
    }
    if (z === '{') {
      this.i--;
      return this.gruppe();
    }
    if (z === '\\frac') {
      const [a, b] = [this.gruppe(), this.gruppe()];
      return (w) => a(w) / b(w);
    }
    if (z === '\\sqrt') {
      const a = this.gruppe();
      return (w) => Math.sqrt(a(w));
    }
    const f = FUNKTION[z.slice(1)];
    if (f && z[0] === '\\') {
      // sin(x) und sin x, bei „sin ωt“ gehört alles bis zum nächsten Rechenzeichen dazu
      const vorher = this.grad;
      this.grad = /^\\(?:sin|cos|tan)$/.test(z);
      const a = this.da === '(' || this.da === '{' || this.da === '\\left(' ? this.atom() : this.produkt();
      this.grad = vorher;
      return (w) => f(a(w));
    }
    if (!/^(\\[a-zA-Z]+|[A-Za-z])$/.test(z)) throw new Error(`Zeichen ${z}`);
    if (z === '\\vec') return this.gruppe();
    // Δt ist eine Größe, nicht Δ mal t
    const name = z === '\\Delta' ? `\\Delta ${this.name(this.t[this.i++] ?? '')}` : this.name(z);
    if (this.fest.has(name)) {
      const v = name === 'e' ? E_LADUNG : FEST[name];
      return () => v;
    }
    if (!this.groessen.includes(name)) this.groessen.push(name);
    const mal = this.grad && WINKEL.includes(name.replace(/_\{.*/, '')) ? Math.PI / 180 : 1;
    return (w) => (w[name] ?? Number.NaN) * mal;
  }
  fertig(): void {
    if (this.i < this.t.length) throw new Error('Rest');
  }
}
const teile = (tex: string): string[] =>
  tex
    .replace(/\{,\}/g, ',')
    .replace(/\\(?:left|right|displaystyle|quad|qquad|,|;|!)/g, '')
    .match(/\\[a-zA-Z]+|\d+(?:[.,]\d+)?|[^\s\\]/g) ?? [];

/** Größen in der Reihenfolge, in der man sie am ehesten auf die waagerechte Achse legt. */
const ACHSE = ['t', '\\Delta t', 'x', 's', 'v', 'r', 'd', 'f', 'U', 'I', '\\lambda', 'l', 'h', 'm'];
export const nachAchse = (g: readonly string[]): string[] => [...g].sort((a, b) => (ACHSE.indexOf(a) + 1 || 99) - (ACHSE.indexOf(b) + 1 || 99));

/** „f(x) = …“ oder „y = …“ mit x: Das ist eine Funktion, auch wenn sie in einem Physikheft steht. */
export const istFunktion = (tex: string): boolean => /^\s*[a-zA-Z]'*\s*\(\s*x\s*\)\s*=/.test(tex) || (/^\s*y\s*=/.test(tex) && /x/.test(tex) && !/\\(?:alpha|omega|lambda|varphi)|[A-Zghrstuv]/.test(tex.replace(/\\[a-zA-Z]+/g, (w) => (/^\\(?:frac|sqrt|cdot|sin|cos|tan|ln|log|pi|left|right)$/.test(w) ? ' ' : w))));

/** Liest „y = …“. Steht links keine einzelne Größe, kommt `null` zurück. */
export function liesGleichung(tex: string, frei: readonly string[] = []): Rechnung | null {
  const seiten = tex.split('=').map((q) => q.trim());
  if (seiten.length < 2 || seiten.some((q) => !q)) return null;
  const links = seiten[0].replace(/\s*\(\s*[a-z]\s*\)$/, '').replace(/\\vec\s*\{([^}]*)\}/, '$1');
  if (!/^(?:\\Delta\s*)?(?:\\[a-zA-Z]+|[A-Za-z])(?:_\{.*\}|_\w)?'*$/.test(links)) return null;
  const rechts = seiten[seiten.length - 1];
  const kopf = links.replace(/_(\w)$/, '_{$1}').replace(/\\text\{(.*?)\}/, '$1');
  const fest = new Set([...Object.keys(FEST), 'e'].filter((k) => k !== kopf && !frei.includes(k) && !(k === 'h' && istHoehe(tex))));
  try {
    const l = new Leser(teile(rechts), fest);
    const rechne = l.summe();
    l.fertig();
    return l.groessen.length && !l.groessen.includes(kopf) ? { links: kopf, groessen: l.groessen, rechne } : null;
  } catch {
    return null;
  }
}

/** „v_0 = 20 m/s“ oder „B = 1,4 · 10^{-3} T“: Name, Wert und was dahinter steht. */
export function liesWert(tex: string): { name: string; wert: number; einheit: string } | null {
  const m = /^\s*((?:\\Delta\s*)?(?:\\[a-zA-Z]+|[A-Za-z])(?:\s*_\s*(?:\{[^}]*\}|\w))?)\s*=\s*(-?)\s*(\d+(?:\s*(?:\{,\}|[.,])\s*\d+)?)(?:\s*\\cdot\s*10\s*\^\s*\{?\s*(-?)\s*(\d+)\s*\}?)?\s*(.*)$/.exec(tex.replace(/\\text\{([^}]*)\}/g, '$1').replace(/(\d) (?=\d)/g, '$1'));
  if (!m || /[=+]/.test(m[6])) return null;
  const zahl = Number(m[3].replace(/\s/g, '').replace('{,}', '.').replace(',', '.'));
  const hoch = m[5] ? Number(m[4] + m[5]) : 0;
  return { name: m[1].replace(/\s*_\s*\{?\s*([^}]*?)\s*\}?$/, '_{$1}').replace(/\\Delta\s*/, '\\Delta '), wert: Number(`${m[2]}${zahl}e${hoch}`), einheit: m[6].replace(/\\cdot|\\,|\s/g, '') };
}

/** „20 · 3,5 =“: nur Zahlen, dann steht das Ergebnis fest. */
export function rechneZahl(tex: string): number | null {
  const t = tex.replace(/=\s*$/, '').split('=').pop()!.trim();
  if (!/\d/.test(t) || !/\\cdot|\\frac|\\sqrt|[+\-/^]/.test(t)) return null;
  try {
    const l = new Leser(teile(t), new Set());
    const k = l.summe();
    l.fertig();
    const v = l.groessen.length ? Number.NaN : k({});
    return Number.isFinite(v) ? v : null;
  } catch {
    return null;
  }
}
/** Drei gültige Ziffern, wie man ein Ergebnis hinschreibt. */
export function alsErgebnis(v: number): string {
  const h = v ? Math.floor(Math.log10(Math.abs(v))) : 0;
  if (h > 5 || h < -3) return `${(v / 10 ** h).toFixed(2).replace(/\.?0+$/, '').replace('.', '{,}')} \\cdot 10^{${h}}`;
  return String(Number(v.toFixed(Math.max(0, 2 - h)))).replace('.', '{,}');
}

/* ---------- Einheiten ---------- */

const VORSATZ: Record<string, number> = { G: 1e9, M: 1e6, k: 1e3, c: 1e-2, m: 1e-3, µ: 1e-6, μ: 1e-6, n: 1e-9, p: 1e-12 };
const GRUND = ['m/s²', 'm/s^2', 'm/s', '1/s', 'N/m', 'N/C', 'V/m', 'Hz', 'Js', 'eV', 'V', 'A', 'N', 'J', 'W', 'C', 'F', 'H', 'T', 'Ω', 'm', 's', 'kg'];
const BESONDERS: Record<string, [number, string]> = { 'km/h': [1 / 3.6, 'm/s'], g: [1e-3, 'kg'], mg: [1e-6, 'kg'], t: [1e3, 'kg'], h: [3600, 's'], min: [60, 's'], '°': [1, '°'], 'm^2': [1, 'm²'], 'cm²': [1e-4, 'm²'], 'cm^2': [1e-4, 'm²'], 'm²': [1, 'm²'], '%': [0.01, ''] };
/** Rechnet in die Grundeinheit um. Unbekannte Einheiten bleiben, wie sie sind. */
export function inSI(wert: number, einheit: string): { wert: number; einheit: string } {
  const e = einheit.replace(/\\Omega/g, 'Ω').replace(/\\mu/g, 'µ').replace(/\^\{(-?\d)\}/g, '^$1').replace(/\s/g, '');
  const mal = (f: number, zu: string) => ({ wert: Number((wert * f).toPrecision(12)), einheit: zu });
  if (BESONDERS[e]) return mal(...BESONDERS[e]);
  if (e === 'eV') return mal(E_LADUNG, 'J');
  if (GRUND.includes(e)) return mal(1, e.replace('^2', '²'));
  const v = VORSATZ[e[0]];
  const rest = e.slice(1);
  if (v && rest === 'eV') return mal(v * E_LADUNG, 'J');
  return v && GRUND.includes(rest) && rest !== 'kg' ? mal(v, rest.replace('^2', '²')) : mal(1, e);
}
const EINHEIT_VON: Record<string, string> = { t: 's', s: 'm', x: 'm', y: 'm', d: 'm', l: 'm', r: 'm', v: 'm/s', a: 'm/s²', g: 'm/s²', m: 'kg', F: 'N', U: 'V', I: 'A', Q: 'C', q: 'C', f: 'Hz', T: 's', B: 'T', P: 'W', D: 'N/m', W: 'J', L: 'H', '\\omega': '1/s' };
/** Übliche Einheit einer Größe. Leer, wenn der Buchstabe Verschiedenes heißen kann. */
export function einheitVon(name: string, tex: string): string {
  const kopf = name.replace(/^\\Delta /, '').replace(/_\{.*/, '');
  if (istWinkel(name, tex)) return '°';
  const zerfall = /e\s*\^/.test(tex) && !/[UI]/.test(tex);
  if (kopf === '\\lambda') return zerfall || /\bA\b|N/.test(tex) ? '1/s' : 'm';
  if (kopf === 'R') return /[UIC]/.test(tex) ? 'Ω' : '';
  if (kopf === 'C') return 'F';
  if (kopf === 'I' && /\\mu/.test(tex)) return '';
  if (kopf === 'E') return /E_/.test(name) || /\bm\b|h/.test(tex.replace(/\\[a-zA-Z]+/g, ' ')) ? 'J' : '';
  if (kopf === 'h') return istHoehe(tex) ? 'm' : 'Js';
  if (kopf === 'L' && !/[CUQ]/.test(tex)) return '';
  if (kopf === 'T' && /\bk\b/.test(tex)) return '';
  return EINHEIT_VON[kopf] ?? '';
}
const WINKEL = ['\\alpha', '\\beta', '\\varphi', '\\theta'];
/** Winkel im Sinus gibt man in Grad an. */
export const istWinkel = (name: string, tex: string): boolean => WINKEL.includes(name.replace(/_\{.*/, '')) && /\\(?:sin|cos|tan)/.test(tex);
/** h ist die Höhe, außer es geht um Licht und Teilchen. */
export function istHoehe(tex: string): boolean {
  const t = tex.replace(/_\{[^}]*\}|_\w/g, '');
  const ohne = t.replace(/\\[a-zA-Z]+/g, ' ');
  return ohne.includes('g') || (!/[fcpW]/.test(ohne) && !/\\(?:lambda|nu)/.test(t));
}

/** „0,5“, „72 km/h“ oder „6 · 10^-7 m“, wie man es eintippt. */
export function liesEingabe(t: string): { wert: number; einheit: string } | null {
  const m = /^\s*(-?\d+(?:[.,]\d+)?)(?:\s*(?:[·*x×]\s*10\s*\^?\s*(-?\d+)|e(-?\d+)))?\s*([a-zA-ZµμΩ°%][^\d]*[²2]?)?\s*$/.exec(t.replace(/[−–]/g, '-').replace(/[⁻⁰¹²³⁴-⁹]+/g, (q) => (/^²$/.test(q) ? q : [...q].map((c) => '⁻⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c)).map((i) => (i ? String(i - 1) : '-')).join(''))));
  if (!m) return null;
  const wert = Number(`${m[1].replace(',', '.')}e${m[2] ?? m[3] ?? 0}`);
  return Number.isFinite(wert) ? inSI(wert, m[4] ?? '') : null;
}
