/**
 * Stellt Schulformeln nach einer Größe um und prüft jedes Ergebnis mit Zahlen nach.
 *
 * Der Weg ist derselbe wie auf Papier: Alles, was um die gesuchte Größe herum steht, wird Schritt für
 * Schritt auf die andere Seite gebracht. Kommt die Größe mehrmals vor, wird nach ihr sortiert.
 * Klappt das nicht oder stimmt die Probe nicht, kommt `null` zurück und nichts wird behauptet.
 */

type Term =
  | { k: 'zahl'; v: number; tex: string }
  | { k: 'sym'; tex: string }
  | { k: 'summe'; t: Array<{ s: 1 | -1; e: Term }> }
  | { k: 'prod'; num: Term[]; den: Term[] }
  | { k: 'pot'; b: Term; e: Term }
  | { k: 'wurzel'; b: Term; n: number }
  | { k: 'fkt'; f: Fkt; a: Term }
  | { k: 'betrag'; a: Term };
type Fkt = 'sin' | 'cos' | 'tan' | 'arcsin' | 'arccos' | 'arctan' | 'ln' | 'exp';

export interface Umstellung {
  latex: string;
  schritte: Array<{ op: string; latex: string }>;
}

const zahl = (v: number, tex = String(v).replace('.', '{,}')): Term => ({ k: 'zahl', v, tex });
const EINS = zahl(1);
const istZahl = (t: Term, v: number): boolean => t.k === 'zahl' && t.v === v;

/* ---------- Bauen ---------- */
function prod(num: Term[], den: Term[] = []): Term {
  const oben: Term[] = [];
  const unten: Term[] = [];
  const dazu = (t: Term, o: Term[], u: Term[]): void => {
    if (t.k === 'prod') {
      for (const q of t.num) dazu(q, o, u);
      for (const q of t.den) dazu(q, u, o);
    } else if (!istZahl(t, 1)) o.push(t);
  };
  for (const t of num) dazu(t, oben, unten);
  for (const t of den) dazu(t, unten, oben);
  // Gleiche Faktoren kürzen
  for (let i = oben.length - 1; i >= 0; i--) {
    const j = unten.findIndex((q) => tex(q) === tex(oben[i]));
    if (j < 0) continue;
    unten.splice(j, 1);
    oben.splice(i, 1);
  }
  // Ein Minus in einem Faktor gehört vor das ganze Produkt
  let s: 1 | -1 = 1;
  for (const liste of [oben, unten]) {
    liste.forEach((q, i) => {
      if (q.k !== 'summe' || q.t.length !== 1) return;
      s = (s * q.t[0].s) as 1 | -1;
      liste[i] = q.t[0].e;
    });
  }
  if (s < 0) return { k: 'summe', t: [{ s, e: prod(oben, unten) }] };
  if (!unten.length && oben.length === 1) return oben[0];
  if (!unten.length && !oben.length) return EINS;
  return { k: 'prod', num: oben, den: unten };
}
/** Potenz mit ganzer Zahl, gleich auf die Faktoren verteilt: (T/2π)² wird T²/(4·π²). */
function hoch(b: Term, n: number): Term {
  if (b.k === 'prod') return prod(b.num.map((q) => hoch(q, n)), b.den.map((q) => hoch(q, n)));
  if (b.k === 'zahl' && Number.isInteger(b.v)) return zahl(b.v ** n);
  if (b.k === 'wurzel' && b.n === n) return b.b;
  if (b.k === 'pot' && b.e.k === 'zahl') return { k: 'pot', b: b.b, e: zahl(b.e.v * n) };
  if (b.k === 'summe' && b.t.length === 1 && n % 2 === 0) return hoch(b.t[0].e, n);
  return { k: 'pot', b, e: zahl(n) };
}
function summe(t: Array<{ s: 1 | -1; e: Term }>): Term {
  const out: Array<{ s: 1 | -1; e: Term }> = [];
  for (const q of t) {
    if (istZahl(q.e, 0)) continue;
    if (q.e.k === 'summe') for (const r of q.e.t) out.push({ s: (r.s * q.s) as 1 | -1, e: r.e });
    else out.push(q);
  }
  if (!out.length) return zahl(0);
  // Positives nach vorn, das liest sich leichter
  out.sort((a, b) => b.s - a.s);
  return out.length === 1 && out[0].s === 1 ? out[0].e : { k: 'summe', t: out };
}
const minus = (t: Term): Term => summe([{ s: -1, e: t }]);

/* ---------- Schreiben ---------- */
const klammer = (s: string): string => `\\left(${s}\\right)`;
const istNegativ = (t: Term): boolean => t.k === 'summe' && t.t[0].s < 0;
function faktor(t: Term): string {
  return t.k === 'summe' ? klammer(tex(t)) : tex(t);
}
function tex(t: Term): string {
  switch (t.k) {
    case 'zahl':
    case 'sym':
      return t.tex;
    case 'summe':
      return t.t.map((q, i) => `${q.s < 0 ? (i ? ' - ' : '-') : i ? ' + ' : ''}${q.e.k === 'summe' ? klammer(tex(q.e)) : tex(q.e)}`).join('');
    case 'prod': {
      const sort = (a: Term[]): Term[] => [...a.filter((q) => q.k === 'zahl'), ...a.filter((q) => q.k !== 'zahl')];
      const mal = (a: Term[]): string => (a.length === 1 ? tex(a[0]) : sort(a).map(faktor).join(' \\cdot '));
      if (!t.den.length) return sort(t.num).map(faktor).join(' \\cdot ');
      return `\\frac{${t.num.length ? mal(t.num) : '1'}}{${mal(t.den)}}`;
    }
    case 'pot': {
      const einfach = (t.b.k === 'sym' && !/[\^']/.test(t.b.tex)) || (t.b.k === 'zahl' && t.b.v >= 0);
      return `${einfach ? tex(t.b) : klammer(tex(t.b))}^{${tex(t.e)}}`;
    }
    case 'wurzel':
      return t.n === 2 ? `\\sqrt{${tex(t.b)}}` : `\\sqrt[${t.n}]{${tex(t.b)}}`;
    case 'fkt':
      return t.f === 'exp' ? `e^{${tex(t.a)}}` : `\\${t.f}${klammer(tex(t.a))}`;
    case 'betrag':
      return `\\left|${tex(t.a)}\\right|`;
  }
}

/* ---------- Lesen ---------- */
const GRIECHISCH = 'alpha|beta|gamma|delta|varepsilon|epsilon|zeta|eta|theta|vartheta|kappa|lambda|mu|nu|xi|pi|rho|sigma|tau|varphi|phi|chi|psi|omega|Gamma|Delta|Theta|Lambda|Xi|Pi|Sigma|Phi|Psi|Omega|hbar|ell';
const GRUPPE = '\\{(?:[^{}]|\\{(?:[^{}]|\\{[^{}]*\\})*\\})*\\}';
const KERN = `(?:\\\\(?:${GRIECHISCH})(?![A-Za-z])|\\\\(?:dot|bar|vec|text|mathrm|hat)\\s*${GRUPPE}|[A-Za-z])`;
const ANHANG = `(?:_(?:${GRUPPE}|\\\\[a-z]+|[A-Za-z0-9*]))?'*`;
const SYMBOL = new RegExp(`^(?:\\\\Delta\\s*)?${KERN}${ANHANG}`);
/** Ein Zusatz wie R(T) oder y(t) sagt nur, wovon die Größe abhängt, und gehört zum Namen. */
const ABHAENGIG = /^\s*\((?:[A-Za-z]|\\[a-z]+)\)/;

class Leser {
  private i = 0;
  constructor(private readonly s: string, private readonly eigene: readonly string[]) {}

  static lies(s: string, eigene: readonly string[]): Term {
    const l = new Leser(s, eigene);
    const t = l.summe();
    l.luft();
    if (l.i < l.s.length) throw new Error(`Rest: ${l.s.slice(l.i)}`);
    return t;
  }
  private luft(): void {
    const m = /^(?:\s|\\[,;!: ]|\\q?quad)+/.exec(this.s.slice(this.i));
    if (m) this.i += m[0].length;
  }
  private nimm(re: RegExp): string | null {
    this.luft();
    const m = re.exec(this.s.slice(this.i));
    if (!m || m.index) return null;
    this.i += m[0].length;
    return m[0];
  }
  private gruppe(): Term {
    this.luft();
    if (this.s[this.i] !== '{') {
      if (this.s[this.i] === '\\') return this.grund();
      const c = this.s[this.i++];
      return /\d/.test(c) ? zahl(Number(c)) : { k: 'sym', tex: c };
    }
    const start = ++this.i;
    for (let tiefe = 1; tiefe; this.i++) {
      if (this.i >= this.s.length) throw new Error('Klammer offen');
      if (this.s[this.i] === '{') tiefe++;
      else if (this.s[this.i] === '}') tiefe--;
    }
    return Leser.lies(this.s.slice(start, this.i - 1), this.eigene);
  }
  private summe(): Term {
    const t: Array<{ s: 1 | -1; e: Term }> = [];
    let s: 1 | -1 = this.nimm(/^-/) ? -1 : 1;
    for (;;) {
      t.push({ s, e: this.produkt() });
      const z = this.nimm(/^[+-]/);
      if (!z) break;
      s = z === '+' ? 1 : -1;
    }
    return t.length === 1 && t[0].s === 1 ? t[0].e : { k: 'summe', t };
  }
  private produkt(): Term {
    const f = [this.hoch()];
    const durch: Term[] = [];
    for (;;) {
      if (this.nimm(/^\//)) {
        durch.push(this.hoch());
        continue;
      }
      const mal = this.nimm(/^(?:\\cdot|\\times)(?![A-Za-z])/);
      this.luft();
      const rest = this.s.slice(this.i);
      if (!mal && (!rest || /^(?:[+\-)}|=,]|\\right)/.test(rest))) break;
      f.push(this.hoch());
    }
    return prod(f, durch);
  }
  private hoch(): Term {
    let t = this.grund();
    while (this.nimm(/^\^/)) {
      const e = this.gruppe();
      // e hoch etwas ist die Eulersche Zahl, außer bei e², das ist die Elementarladung
      t = t.k === 'sym' && t.tex === 'e' && e.k !== 'zahl' ? { k: 'fkt', f: 'exp', a: e } : { k: 'pot', b: t, e };
    }
    return t;
  }
  private grund(): Term {
    this.luft();
    const rest = this.s.slice(this.i);
    const eigen = this.eigene.find((q) => rest.startsWith(q) && !(/[A-Za-z]$/.test(q) && q.startsWith('\\') && /^[A-Za-z]/.test(rest.slice(q.length))));
    if (eigen) {
      this.i += eigen.length;
      // Der Index gehört noch zum Namen: Wer nur „F“ sucht, meint nicht den Anfang von F_N
      const mehr = eigen.includes('_') ? null : this.nimm(new RegExp(`^${ANHANG}`));
      return { k: 'sym', tex: eigen + (mehr ?? '') + (this.nimm(ABHAENGIG)?.trim() ?? '') };
    }
    const grad = this.nimm(/^\d+\^(?:\\circ|\{\\circ\})/);
    if (grad) return zahl(Number.parseInt(grad, 10), grad);
    const z = this.nimm(/^\d+(?:(?:\{,\}|\.)\d+)?/);
    if (z) return zahl(Number(z.replace('{,}', '.')), z.replace('.', '{,}'));
    if (this.nimm(/^\\[dt]?frac(?![A-Za-z])/)) {
      const oben = this.gruppe();
      return prod([oben], [this.gruppe()]);
    }
    if (this.nimm(/^\\sqrt(?![A-Za-z])/)) {
      const n = this.nimm(/^\[\d+\]/);
      return { k: 'wurzel', b: this.gruppe(), n: n ? Number(n.slice(1, -1)) : 2 };
    }
    const f = this.nimm(/^\\(?:arcsin|arccos|arctan|sin|cos|tan|ln|exp)(?![A-Za-z])/);
    if (f) {
      const hoch = this.nimm(/^\^/) ? this.gruppe() : null;
      const t: Term = { k: 'fkt', f: f.slice(1) as Fkt, a: this.argument() };
      return hoch ? { k: 'pot', b: t, e: hoch } : t;
    }
    if (this.nimm(/^(?:\\left)?\s*\(/)) {
      const t = this.summe();
      if (!this.nimm(/^(?:\\right)?\s*\)/)) throw new Error('Klammer fehlt');
      return t;
    }
    if (this.nimm(/^(?:\\left)?\s*\|/)) {
      const t = this.summe();
      if (!this.nimm(/^(?:\\right)?\s*\|/)) throw new Error('Betrag offen');
      return { k: 'betrag', a: t };
    }
    const s = this.nimm(SYMBOL);
    if (s) return { k: 'sym', tex: s.trim() + (this.nimm(ABHAENGIG)?.trim() ?? '') };
    throw new Error(`Unbekannt: ${rest.slice(0, 20)}`);
  }
  /** Ohne Klammer gehört nur die nächste Größe zur Winkelfunktion. */
  private argument(): Term {
    this.luft();
    return this.grund();
  }
}

/* ---------- Umstellen ---------- */
const hat = (t: Term, x: string): number => {
  switch (t.k) {
    case 'zahl': return 0;
    case 'sym': return t.tex === x ? 1 : 0;
    case 'summe': return t.t.reduce((n, q) => n + hat(q.e, x), 0);
    case 'prod': return [...t.num, ...t.den].reduce((n, q) => n + hat(q, x), 0);
    case 'pot': return hat(t.b, x) + hat(t.e, x);
    case 'wurzel': return hat(t.b, x);
    case 'fkt':
    case 'betrag': return hat(t.a, x);
  }
};
const UMKEHR: Record<Fkt, Fkt> = { sin: 'arcsin', cos: 'arccos', tan: 'arctan', arcsin: 'sin', arccos: 'cos', arctan: 'tan', ln: 'exp', exp: 'ln' };

/** Zerlegt t in a·x + b. Geht das nicht, ist die Größe nicht linear enthalten. */
function linear(t: Term, x: string): { a: Term; b: Term } | null {
  if (!hat(t, x)) return { a: zahl(0), b: t };
  if (t.k === 'sym') return { a: EINS, b: zahl(0) };
  if (t.k === 'summe') {
    const teile = t.t.map((q) => ({ s: q.s, l: linear(q.e, x) }));
    if (teile.some((q) => !q.l)) return null;
    return { a: summe(teile.map((q) => ({ s: q.s, e: q.l!.a }))), b: summe(teile.map((q) => ({ s: q.s, e: q.l!.b }))) };
  }
  if (t.k === 'prod') {
    const mit = t.num.filter((q) => hat(q, x));
    if (mit.length !== 1 || t.den.some((q) => hat(q, x))) return null;
    const l = linear(mit[0], x);
    const rest = t.num.filter((q) => q !== mit[0]);
    const mal = (q: Term): Term => (istZahl(q, 0) ? q : prod([q, ...rest], t.den));
    return l && { a: mal(l.a), b: mal(l.b) };
  }
  return null;
}

/** Die Funktion, in der jedes Vorkommen der Größe steht, sonst `null`. */
function huelle(t: Term, x: string): Term | null {
  const da = new Map<string, Term>();
  let frei = false;
  const geh = (q: Term): void => {
    if (!hat(q, x)) return;
    if (q.k === 'fkt') da.set(tex(q), q);
    else if (q.k === 'sym') frei = true;
    else if (q.k === 'summe') for (const w of q.t) geh(w.e);
    else if (q.k === 'prod') for (const w of [...q.num, ...q.den]) geh(w);
    else if (q.k === 'pot' || q.k === 'wurzel') geh(q.b);
    else frei = true;
  };
  geh(t);
  return !frei && da.size === 1 ? [...da.values()][0] : null;
}
function ersetze(t: Term, was: string, durch: string): Term {
  if (t.k === 'fkt' && tex(t) === was) return { k: 'sym', tex: durch };
  const e = (q: Term): Term => ersetze(q, was, durch);
  switch (t.k) {
    case 'summe': return { k: 'summe', t: t.t.map((q) => ({ s: q.s, e: e(q.e) })) };
    case 'prod': return { k: 'prod', num: t.num.map(e), den: t.den.map(e) };
    case 'pot': return { ...t, b: e(t.b) };
    case 'wurzel': return { ...t, b: e(t.b) };
    default: return t;
  }
}

function loese(links: Term, rechts: Term, x: string): Umstellung | null {
  // `u` enthält die gesuchte Größe, `r` ist alles andere
  let [u, r] = hat(links, x) ? [links, rechts] : [rechts, links];
  const schritte: Umstellung['schritte'] = [];
  const merke = (op: string): void => void schritte.push({ op, latex: `${tex(r)} = ${tex(u)}` });
  for (let i = 0; i < 24; i++) {
    if (u.k === 'sym' && u.tex === x) {
      const latex = `${x} = ${tex(r)}`;
      if (schritte.length) schritte[schritte.length - 1].latex = latex;
      return { latex, schritte };
    }
    if (hat(u, x) > 1) {
      // Mehrfach enthalten: Wurzel oder Quadrat zuerst weg, dann mit dem Nenner malnehmen und sortieren
      if (u.k === 'wurzel') {
        const { n } = u;
        r = hoch(r, n);
        u = u.b;
        merke(`(\\ldots)^{${n}}`);
        continue;
      }
      if (u.k === 'pot' && u.e.k === 'zahl' && !hat(u.e, x)) {
        r = { k: 'wurzel', b: r, n: u.e.v };
        u = u.b;
        merke('\\sqrt{\\ldots}');
        continue;
      }
      const [oben, unten] = u.k === 'prod' ? [prod(u.num), prod(u.den)] : [u, EINS];
      const [o, n] = [linear(oben, x), linear(unten, x)];
      if (!o || !n) {
        // Steht die Größe immer in derselben Funktion, etwa tan(β), wird erst nach dieser aufgelöst
        const teil = huelle(u, x);
        if (!teil) return null;
        const neu = 'Z_{0}';
        const l = loese(ersetze(u, tex(teil), neu), r, neu);
        if (!l) return null;
        const rechts2 = Leser.lies(l.latex.slice(l.latex.indexOf('=') + 1), [...namen(u), ...namen(r)].filter((q) => q.length > 1).sort((a, b) => b.length - a.length));
        const weiter = loese(teil, rechts2, x);
        return weiter && { latex: weiter.latex, schritte: [...schritte, { op: 'Nenner beseitigen und sortieren', latex: `${tex(teil)} = ${tex(rechts2)}` }, ...weiter.schritte] };
      }
      // (a·x + b) = r·(c·x + d)  →  x = (r·d − b) / (a − r·c)
      const mal = (q: Term): Term => (istZahl(q, 0) ? q : prod([r, q]));
      const [z, q] = [summe([{ s: 1, e: mal(n.b) }, { s: -1, e: o.b }]), summe([{ s: 1, e: o.a }, { s: -1, e: mal(n.a) }])];
      if (istZahl(q, 0)) return null;
      const beide = istNegativ(z) && istNegativ(q);
      const latex = `${x} = ${tex(prod([beide ? minus(z) : z], [beide ? minus(q) : q]))}`;
      return { latex, schritte: [...schritte, { op: 'Nenner beseitigen und sortieren', latex }] };
    }
    switch (u.k) {
      case 'summe': {
        const mit = u.t.find((q) => hat(q.e, x))!;
        const rest = u.t.filter((q) => q !== mit);
        const neu = summe([{ s: 1, e: r }, ...rest.map((q) => ({ s: -q.s as 1 | -1, e: q.e }))]);
        r = mit.s < 0 ? minus(neu) : neu;
        u = mit.e;
        merke(rest.length ? rest.map((q) => `${q.s > 0 ? '-' : '+'}\\, ${faktor(q.e)}`).join('\\;') : '\\cdot (-1)');
        break;
      }
      case 'prod': {
        const oben = u.num.find((q) => hat(q, x));
        if (oben) {
          const rest = u.num.filter((q) => q !== oben);
          const op = [...u.den.map((q) => `\\cdot ${faktor(q)}`), ...(rest.length ? [`: ${rest.length > 1 ? klammer(tex(prod(rest))) : faktor(rest[0])}`] : [])].join('\\;');
          r = prod([r, ...u.den], rest);
          u = oben;
          merke(op);
        } else {
          const unten = u.den.find((q) => hat(q, x))!;
          const rest = u.den.filter((q) => q !== unten);
          const op = `\\cdot ${faktor(unten)}\\;: ${faktor(prod([r, ...rest]))}`;
          r = prod(u.num, [r, ...rest]);
          u = unten;
          merke(op);
        }
        break;
      }
      case 'pot':
        if (hat(u.e, x) || u.e.k === 'summe') return null;
        if (u.e.k === 'zahl') r = { k: 'wurzel', b: r, n: u.e.v };
        else r = { k: 'pot', b: r, e: prod([EINS], [u.e]) };
        u = u.b;
        merke('\\sqrt{\\ldots}');
        break;
      case 'wurzel':
        r = hoch(r, u.n);
        merke(`(\\ldots)^{${u.n}}`);
        u = u.b;
        schritte[schritte.length - 1].latex = `${tex(r)} = ${tex(u)}`;
        break;
      case 'fkt':
        r = { k: 'fkt', f: UMKEHR[u.f], a: r };
        merke(UMKEHR[u.f] === 'exp' ? 'e^{\\ldots}' : `\\${UMKEHR[u.f]}(\\ldots)`);
        u = u.a;
        schritte[schritte.length - 1].latex = `${tex(r)} = ${tex(u)}`;
        break;
      default:
        return null;
    }
  }
  return null;
}

/* ---------- Probe ---------- */
function wert(t: Term, w: ReadonlyMap<string, number>): number {
  switch (t.k) {
    case 'zahl': return t.v;
    case 'sym': return t.tex === '\\pi' ? Math.PI : (w.get(t.tex) ?? Number.NaN);
    case 'summe': return t.t.reduce((n, q) => n + q.s * wert(q.e, w), 0);
    case 'prod': return t.num.reduce((n, q) => n * wert(q, w), 1) / t.den.reduce((n, q) => n * wert(q, w), 1);
    case 'pot': return wert(t.b, w) ** wert(t.e, w);
    case 'wurzel': return wert(t.b, w) ** (1 / t.n);
    case 'betrag': return Math.abs(wert(t.a, w));
    case 'fkt': return Math[t.f === 'ln' ? 'log' : t.f === 'arcsin' ? 'asin' : t.f === 'arccos' ? 'acos' : t.f === 'arctan' ? 'atan' : t.f](wert(t.a, w));
  }
}
function namen(t: Term, da = new Set<string>()): Set<string> {
  if (t.k === 'sym') da.add(t.tex);
  else if (t.k === 'summe') for (const q of t.t) namen(q.e, da);
  else if (t.k === 'prod') for (const q of [...t.num, ...t.den]) namen(q, da);
  else if (t.k === 'pot') { namen(t.b, da); namen(t.e, da); }
  else if (t.k === 'wurzel') namen(t.b, da);
  else if (t.k === 'fkt' || t.k === 'betrag') namen(t.a, da);
  return da;
}

/**
 * Setzt zufällige Zahlen ein: Erfüllt das Ergebnis die Ausgangsgleichung, stimmt die Umstellung.
 * `true` heißt, mindestens drei Proben gingen auf und keine ging schief.
 */
function probe(l: Term, r: Term, x: string, ergebnis: Term): boolean {
  const alle = [...new Set([...namen(l), ...namen(r)])].filter((n) => n !== x);
  let keim = 7;
  const zufall = (): number => {
    keim = (keim * 16807) % 2147483647;
    return keim / 2147483647;
  };
  let gut = 0;
  for (let i = 0; i < 400 && gut < 6; i++) {
    const weite = [1, 3, 0.4][i % 3];
    const w = new Map(alle.map((n) => [n, 0.05 + zufall() * weite]));
    w.set(x, wert(ergebnis, w));
    const [a, b] = [wert(l, w), wert(r, w)];
    // Zufallszahlen können unmöglich sein, etwa eine negative Zahl unter der Wurzel
    if (!Number.isFinite(w.get(x)!) || !Number.isFinite(a) || !Number.isFinite(b)) continue;
    if (Math.abs(a - b) > 1e-7 * Math.max(Math.abs(a), Math.abs(b), 1e-6)) {
      if (w.get(x)! > 1e-9) return false;
      continue;
    }
    gut++;
  }
  return gut >= 3;
}

/* ---------- Namen zuordnen ---------- */
/** In den Listen steht mal „\\mu“, mal „mu“, mal „F_res“. Hier wird beides auf eine Form gebracht. */
const schlicht = (s: string): string =>
  s
    .replace(/\\(?:text|mathrm)\s*/g, '')
    .replace(/\\(dot|bar)\s*\{([^{}]*)\}/g, '$2$1')
    .replace(/\\Delta\s*/g, 'd')
    .replace(/\\var(?=phi|theta|epsilon)/g, '')
    .replace(/\\infty/g, 'inf')
    .replace(/[\\{}\s,]/g, '')
    .replace(/\([^)]*\)$/, '');
const nackt = (s: string): string => schlicht(s).replace(/_/g, '');

function finde(gesucht: string, da: readonly string[], andere: readonly string[]): string | null {
  const direkt = da.find((n) => n === gesucht) ?? da.find((n) => schlicht(n) === schlicht(gesucht)) ?? da.find((n) => nackt(n) === nackt(gesucht));
  if (direkt) return direkt;
  // „F“ für F_N ist eindeutig, solange keine andere Größe der Liste gemeint sein kann
  const frei = da.filter((n) => nackt(n).startsWith(nackt(gesucht)) && !andere.some((a) => nackt(a) === nackt(n)));
  return frei.length === 1 ? frei[0] : null;
}

/** Trennt „a = b, \\quad c = d“ und Ketten wie „a = b = c“ in einzelne Seiten. */
function gleichungen(latex: string): string[][] {
  return latex.split(/,\s*(?:\\q?quad|\\;|\\ )\s*/).map((g) => g.split('=').map((q) => q.trim()));
}

export function umstellen(latex: string, gesucht: string, variablen: readonly string[]): Umstellung | null {
  if (/[<>]|\\(?:sum|int|approx|propto|le|ge|leq|geq)(?![A-Za-z])/.test(latex)) return null;
  const eigene = [...new Set(variablen)].filter((v) => v.length > 1 && latex.includes(v)).sort((a, b) => b.length - a.length);
  for (const seiten of gleichungen(latex)) {
    if (seiten.length < 2) continue;
    try {
      const t = seiten.map((q) => Leser.lies(q, eigene));
      const da = [...new Set(t.flatMap((q) => [...namen(q)]))];
      const x = finde(gesucht, da, variablen.filter((v) => v !== gesucht));
      if (!x) continue;
      const mit = t.map((q, i) => ({ i, n: hat(q, x) })).filter((q) => q.n);
      if (!mit.length) continue;
      // In einer Kette reicht die einfachste Seite mit der Größe und eine ohne sie
      const u = mit.sort((a, b) => a.n - b.n || a.i - b.i)[0].i;
      const r = t.findIndex((q, i) => i !== u && !hat(q, x));
      const [a, b] = r < 0 ? [summe([{ s: 1, e: t[0] }, { s: -1, e: t[1] }]), zahl(0)] : [t[u], t[r]];
      const l = loese(a, b, x);
      if (!l) continue;
      const ergebnis = Leser.lies(l.latex.slice(l.latex.indexOf('=') + 1), eigene);
      if (hat(ergebnis, x) || !probe(a, b, x, ergebnis)) continue;
      return l;
    } catch {
      /* diese Schreibweise kann der Leser nicht, dann lieber nichts behaupten */
    }
  }
  return null;
}

/** Unter welchem Zeichen eine Größe in der Formel steht. */
export function zeichen(latex: string, gesucht: string, variablen: readonly string[]): string | null {
  const eigene = [...new Set(variablen)].filter((v) => v.length > 1 && latex.includes(v)).sort((a, b) => b.length - a.length);
  for (const seite of gleichungen(latex).flat()) {
    try {
      const x = finde(gesucht, [...namen(Leser.lies(seite, eigene))], variablen.filter((v) => v !== gesucht));
      if (x) return x;
    } catch {
      /* nicht lesbar */
    }
  }
  return null;
}

/** Alle Größen der rechten Seite und welche davon als Winkel in sin, cos oder tan stehen. */
export function groessen(latex: string, variablen: readonly string[]): { alle: string[]; winkel: string[] } {
  try {
    const t = Leser.lies(latex.slice(latex.indexOf('=') + 1).split('=')[0], variablen.filter((v) => v.length > 1 && latex.includes(v)).sort((a, b) => b.length - a.length));
    const winkel = new Set<string>();
    const geh = (q: Term): void => {
      if (q.k === 'fkt') {
        if (q.f === 'sin' || q.f === 'cos' || q.f === 'tan') namen(q.a, winkel);
        geh(q.a);
      } else if (q.k === 'summe') for (const w of q.t) geh(w.e);
      else if (q.k === 'prod') for (const w of [...q.num, ...q.den]) geh(w);
      else if (q.k === 'pot' || q.k === 'wurzel') geh(q.b);
    };
    geh(t);
    return { alle: [...namen(t)].filter((n) => n !== '\\pi'), winkel: [...winkel] };
  } catch {
    return { alle: [], winkel: [] };
  }
}

/** Rechnet die rechte Seite aus. `null`, wenn eine Größe fehlt oder das Ergebnis keine Zahl ist. */
export function rechne(latex: string, werte: Readonly<Record<string, number>>): number | null {
  const da = Object.keys(werte);
  const seite = latex.slice(latex.indexOf('=') + 1).split('=')[0];
  try {
    const t = Leser.lies(seite, da.filter((v) => v.length > 1 && latex.includes(v)).sort((a, b) => b.length - a.length));
    const w = new Map(da.map((n) => [n, werte[n]]));
    const v = wert(t, w);
    return Number.isFinite(v) ? v : null;
  } catch {
    return null;
  }
}

/** Prüft eine von Hand hinterlegte Umstellung gegen die Ausgangsformel. `null`: nicht prüfbar. */
export function stimmt(latex: string, umgestellt: string, variablen: readonly string[]): boolean | null {
  const eigene = [...new Set(variablen)].filter((v) => v.length > 1 && latex.includes(v)).sort((a, b) => b.length - a.length);
  let geprueft = false;
  for (const seiten of gleichungen(latex)) {
    try {
      const t = seiten.map((q) => Leser.lies(q, eigene));
      const [xl, ...rest] = umgestellt.split('=').map((q) => q.trim());
      const x = Leser.lies(xl, eigene);
      const erg = Leser.lies(rest[0], eigene);
      if (x.k !== 'sym' || t.length < 2 || !t.some((q) => hat(q, x.tex))) continue;
      const da = new Set(t.flatMap((q) => [...namen(q)]));
      if ([...namen(erg)].some((n) => !da.has(n))) continue;
      geprueft = true;
      // In einer Kette genügt es, wenn zwei der Seiten zusammenpassen
      for (let i = 0; i < t.length; i++) for (let j = 0; j < i; j++) if (hat(t[i], x.tex) + hat(t[j], x.tex) && probe(t[j], t[i], x.tex, erg)) return true;
    } catch {
      /* nicht lesbar */
    }
  }
  return geprueft ? false : null;
}

/**
 * Vergleicht zwei Umstellungen mit Zahlen: Sind sie immer gleich groß, sind sie gleichwertig,
 * egal in welcher Reihenfolge die Faktoren stehen. `null`: Die Eingabe ist nicht lesbar.
 */
export function gleichwertig(eingabe: string, loesung: string, variablen: readonly string[]): boolean | null {
  const rechts = (q: string): string => q.slice(q.indexOf('=') + 1);
  try {
    const eigene = (q: string): string[] => [...new Set(variablen)].filter((v) => v.length > 1 && q.includes(v)).sort((a, b) => b.length - a.length);
    const sauber = eingabe.replace(/\\(?:mleft|mright)/g, (m) => (m === '\\mleft' ? '\\left' : '\\right')).replace(/\\exponentialE/g, 'e').replace(/(?<!_)\*/g, '\\cdot ');
    const [a, b] = [Leser.lies(rechts(sauber), eigene(sauber)), Leser.lies(rechts(loesung), eigene(loesung))];
    // Jede Größe bekommt unabhängig von der Schreibweise dieselbe Zahl
    const alle = new Map<string, number>();
    const w = new Map<string, number>();
    let keim = 11;
    const zufall = (): number => {
      keim = (keim * 16807) % 2147483647;
      return 0.1 + (keim / 2147483647) * 2;
    };
    let gut = 0;
    for (let i = 0; i < 200 && gut < 6; i++) {
      alle.clear();
      for (const n of [...namen(b), ...namen(a)]) {
        const k = nackt(n);
        if (!alle.has(k)) alle.set(k, zufall());
        w.set(n, alle.get(k)!);
      }
      const [x, y] = [wert(a, w), wert(b, w)];
      if (!Number.isFinite(x) && !Number.isFinite(y)) continue;
      if (!(Math.abs(x - y) <= 1e-7 * Math.max(Math.abs(x), Math.abs(y), 1e-6))) return false;
      gut++;
    }
    return gut ? true : null;
  } catch {
    return null;
  }
}
