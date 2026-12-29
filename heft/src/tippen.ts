import { setzeFormel } from './formelschrift';

const GRIECHISCH = new Set('alpha beta gamma delta epsilon eta theta lambda mu nu pi rho sigma tau phi psi omega Delta Phi Psi Omega Sigma Lambda'.split(' '));
const FUNKTION = new Set(['sin', 'cos', 'tan', 'ln', 'log']);
const RECHNEN: Record<string, string> = { '=': '=', '<': '<', '>': '>', '≈': '\\approx', '~': '\\approx', '+': '+', '-': '-', '−': '-' };

/**
 * Macht aus schnell Getipptem richtiges LaTeX: „r = m*v/(e*B)“, „v0 = sqrt(2*g*h)“, „Ekin = 1/2 m v^2“.
 * Wer LaTeX kann, tippt einfach LaTeX. Ergibt es noch keine Formel, kommt `null` zurück.
 */
export function ausGetipptem(t: string): string | null {
  const roh = t.trim();
  if (!roh) return null;
  if (roh.includes('\\')) return setzeFormel(roh) ? roh : null;
  // „f(x) = …“ und „N(t) = …“ sind Funktionen, kein Mal
  const f = /^([A-Za-z]'?)\s*\(\s*([a-z])\s*\)\s*=(.+)$/.exec(roh);
  if (f) {
    const rechts = ausGetipptem(f[3]);
    return rechts && `${f[1]}(${f[2]}) = ${rechts}`;
  }
  const z = roh.match(/\d+(?:[.,]\d+)?|[A-Za-z]+|\S/g) ?? [];
  let i = 0;
  const wort = (w: string): string => {
    if (GRIECHISCH.has(w)) return `\\${w}`;
    // UB, FG, WA meinen U_B, F_G, W_A. LC und RC sind Produkte.
    if (/^[A-Z]{2}$/.test(w) && !['LC', 'RC', 'RI', 'UI', 'IB'].includes(w)) return `${w[0]}_{${w[1]}}`;
    if (/^[A-Z][a-z]{2,}$/.test(w)) return `${w[0]}_{\\text{${w.slice(1)}}}`;
    return [...w].join(' \\cdot ');
  };
  /** Klammern um einen ganzen Zähler oder Nenner braucht der Bruchstrich nicht. */
  const ohne = (s: string): string => (/^\\left\(((?:(?!\\left\(|\\right\)).)*)\\right\)$/.exec(s)?.[1] ?? s);
  const klammer = (): string => {
    i++;
    const s = summe();
    if (z[i++] !== ')') throw new Error('Klammer');
    return s;
  };
  const kern = (): string => {
    const q = z[i];
    if (q === undefined) throw new Error('Ende');
    if (q === '(') return `\\left(${klammer()}\\right)`;
    i++;
    if (/^\d/.test(q)) return q.replace(/[.,]/, '{,}');
    if (/^[A-Za-z]/.test(q)) {
      if ((q === 'sqrt' || q === 'wurzel') && z[i] === '(') return `\\sqrt{${klammer()}}`;
      if (FUNKTION.has(q)) return z[i] === '(' ? `\\${q}(${klammer()})` : `\\${q} ${kern()}`;
      // „v0“ und „F1“ meinen eine kleine Zahl unten
      const s = wort(q);
      return /^\d+$/.test(z[i] ?? '') && !/_/.test(s) ? `${s}_{${z[i++]}}` : s;
    }
    if (/^[^\s=+*/^_()<>~≈·×−-]$/.test(q)) return q;
    throw new Error(q);
  };
  const potenz = (): string => {
    let s = kern();
    while (z[i] === '^' || z[i] === '_') {
      const op = z[i++];
      const minus = z[i] === '-' ? z[i++] : '';
      const q = z[i] === '(' ? klammer() : op === '_' && /^[A-Za-z]{2,}$/.test(z[i] ?? '') ? `\\text{${z[i++]}}` : kern();
      s += `${op}{${minus}${q}}`;
    }
    return s;
  };
  const produkt = (): string => {
    let vorn = '';
    if (z[i] === '-' || z[i] === '−') {
      vorn = '-';
      i++;
    }
    let s = potenz();
    while (i < z.length) {
      if (z[i] === '/') {
        i++;
        s = `\\frac{${ohne(s)}}{${ohne(potenz())}}`;
      } else if (z[i] === '*' || z[i] === '·' || z[i] === '×') {
        i++;
        s = `${s} \\cdot ${potenz()}`;
      } else if (z[i] === ')' || z[i] in RECHNEN) break;
      else s = `${s} \\cdot ${potenz()}`;
    }
    return vorn + s;
  };
  const summe = (): string => {
    let s = produkt();
    while (z[i] in RECHNEN) s += ` ${RECHNEN[z[i++]]} ${produkt()}`;
    return s;
  };
  try {
    const s = summe();
    return i === z.length && setzeFormel(s) ? s : null;
  } catch {
    return null;
  }
}

/** Der Rückweg: LaTeX so, wie man es tippen würde. Was sich nicht einfach tippen lässt, bleibt LaTeX. */
export function alsGetipptes(tex: string): string {
  const z = tex.replace(/\\(?:left|right)/g, '').match(/\\[A-Za-z]+|\S/g) ?? [];
  let i = 0;
  const gruppe = (): string => {
    if (z[i] !== '{') return stueck();
    i++;
    let s = '';
    while (z[i] !== '}') {
      if (z[i] === undefined) throw new Error('Ende');
      s += stueck();
    }
    i++;
    return s;
  };
  const eng = (s: string): string => (/^(?:\d+|[A-Za-z]\d*|[a-zA-Z]+_\w+)$/.test(s) ? s : `(${s.trim()})`);
  const stueck = (): string => {
    const q = z[i++];
    if (q === '\\frac') {
      const oben = eng(gruppe());
      return `${oben}/${eng(gruppe())}`;
    }
    if (q === '\\sqrt') return `sqrt(${gruppe().trim()})`;
    if (q === '\\cdot') return '*';
    if (q === '\\text' || q === '\\mathrm') return gruppe();
    if (q === '^' || q === '_') return q + eng(gruppe()).replace(/^\((-?\w+)\)$/, (m, k: string) => (q === '_' || !k.startsWith('-') ? k : m));
    if (q === '{') {
      i--;
      return gruppe();
    }
    if (/^[=+-]$/.test(q)) return ` ${q} `;
    if (q[0] !== '\\') return q;
    const name = q.slice(1);
    if (GRIECHISCH.has(name) || FUNKTION.has(name)) return ` ${name} `;
    throw new Error(q);
  };
  try {
    let s = '';
    while (i < z.length) s += stueck();
    const t = s.replace(/\s+/g, ' ').replace(/ ?([*/^_()]) ?/g, '$1').replace(/ ?([=+]) ?/g, ' $1 ').trim();
    return ausGetipptem(t) ? t : tex;
  } catch {
    return tex;
  }
}
