import type { Vorschlag } from './aufgaben';
import { binom, binomBis, kritisch } from './mathe';

/** Rechenaufgaben für Mathe. Jede kommt mit neuen Zahlen, die so gewählt sind, dass man sie von Hand schafft. */
type Zufall = () => number;
type Rechnung = [label: string, latex: string];

/** Zahl für LaTeX, mit Dezimalkomma und echtem Minus. */
export const t = (v: number, stellen = 2): string => String(Math.abs(v) < 1e-9 ? 0 : Number(v.toFixed(stellen))).replace('.', '{,}');
/** „+ 3“ oder „- 3“ */
const p = (v: number): string => (v < 0 ? `- ${t(-v)}` : `+ ${t(v)}`);
const kl = (v: number): string => (v < 0 ? `(${t(v)})` : t(v));
const gleich = (v: number, stellen = 2): string => (Math.abs(v - Number(v.toFixed(stellen))) < 1e-9 ? '=' : '\\approx');
const vek = (v: readonly number[]): string => `\\begin{pmatrix} ${v.map((q) => t(q)).join(' \\\\ ')} \\end{pmatrix}`;
const punkt = (v: readonly number[]): string => `(${v.map((q) => t(q)).join(' \\mid ')})`;
/** Im Fließtext stehen Punkte ohne Formel, sonst bricht die Zeile an der falschen Stelle. */
const ort = (v: readonly number[]): string => `(${v.map((q) => t(q).replace('{,}', ',').replace('-', '−')).join(' | ')})`;
/** Polynom aus den Vorfaktoren, höchster Exponent zuerst. */
export function poly(k: readonly number[], x = 'x'): string {
  const teile = k.flatMap((v, i) => {
    const n = k.length - 1 - i;
    if (!v) return [];
    const zahl = Math.abs(v) === 1 && n ? '' : t(Math.abs(v));
    return [`${v < 0 ? '- ' : '+ '}${zahl}${n ? x : ''}${n > 1 ? `^${n}` : ''}`];
  });
  return (teile.join(' ') || '0').replace(/^\+ /, '').replace(/^- /, '-');
}
/** Anteile einer Ebenengleichung. */
const ebene = (n: readonly number[], d: number): string => `${poly([...n, 0]).length ? n.flatMap((v, i) => (v ? [`${v < 0 ? '- ' : '+ '}${Math.abs(v) === 1 ? '' : Math.abs(v)}x_${i + 1}`] : [])).join(' ').replace(/^\+ /, '').replace(/^- /, '-') : ''} = ${t(d)}`;
const skalar = (a: readonly number[], b: readonly number[]): number => a.reduce((n, v, i) => n + v * b[i], 0);
const plus = (a: readonly number[], b: readonly number[], k = 1): number[] => a.map((v, i) => v + k * b[i]);
const betrag = (a: readonly number[]): number => Math.sqrt(skalar(a, a));

type Bau = (z: { ganz: (a: number, b: number) => number; aus: <T>(l: readonly T[]) => T; ungleichNull: (a: number, b: number) => number }) => { titel: string; text: string; schritte: Rechnung[] };

const BAU: Record<string, Bau> = {
  'm-potenz': ({ ungleichNull, aus }) => {
    const [art, a, b] = [aus(['gerade', 'ungerade', 'keine'] as const), ungleichNull(-3, 3), ungleichNull(-6, 6)];
    const k = art === 'gerade' ? [a, 0, b, 0, ungleichNull(-4, 4)] : art === 'ungerade' ? [a, 0, b, 0] : [a, b, 0, 0];
    return {
      titel: 'Symmetrie prüfen',
      text: `Prüfe, ob $f(x) = ${poly(k)}$ symmetrisch ist, und beschreibe, wohin die Kurve rechts außen läuft.`,
      schritte: [['Minus x einsetzen', `f(-x) = ${poly(k.map((v, i) => ((k.length - 1 - i) % 2 ? -v : v)))}`], ['Vergleich', art === 'gerade' ? 'f(-x) = f(x)' : art === 'ungerade' ? 'f(-x) = -f(x)' : '\\text{weder f(x) noch } -f(x)'], ['Symmetrie', art === 'gerade' ? '\\text{zur y-Achse}' : art === 'ungerade' ? '\\text{zum Ursprung}' : '\\text{keine von beiden}'], ['Rechts außen', `${poly([a, ...Array<number>(k.length - 1).fill(0)])} \\text{ entscheidet: nach ${a > 0 ? 'oben' : 'unten'}}`]],
    };
  },
  'm-nullstellen': ({ ungleichNull }) => {
    const a = ungleichNull(-5, 5);
    let b = ungleichNull(-5, 5);
    if (b === a) b = -a;
    const [q, c] = [-(a + b), a * b];
    return {
      titel: 'Nullstellen berechnen',
      text: `Berechne alle Nullstellen von $f(x) = ${poly([1, q, c, 0])}$.`,
      schritte: [['x ausklammern', `x \\cdot (${poly([1, q, c])}) = 0`], ['Die erste', 'x_1 = 0'], ['pq-Formel', `x_{2/3} = ${t(-q / 2)} \\pm \\sqrt{${t((q * q) / 4)} ${p(-c)}} = ${t(-q / 2)} \\pm ${t(Math.abs(a - b) / 2)}`], ['Die anderen', `x_2 = ${t(Math.max(a, b))}, \\quad x_3 = ${t(Math.min(a, b))}`]],
    };
  },
  'm-verschieben': ({ ganz, aus }) => {
    const [d, a, T] = [ganz(5, 12), ganz(1, 4), aus([4, 6, 8, 10, 12, 24])];
    return {
      titel: 'Sinusfunktion aufstellen',
      text: `Der Wasserstand schwankt zwischen ${d - a} m und ${d + a} m und wiederholt sich alle ${T} Stunden. Bei t = 0 ist er in der Mitte und steigt. Stelle die Funktion auf.`,
      schritte: [['Ausschlag', `a = \\frac{${d + a} - ${d - a}}{2} = ${a}`], ['Mitte', `d = \\frac{${d + a} + ${d - a}}{2} = ${d}`], ['Periode', `b = \\frac{2\\pi}{${T}} \\approx ${t((2 * Math.PI) / T, 3)}`], ['Funktion', `f(t) = ${a === 1 ? '' : `${a} \\cdot `}\\sin\\left(\\frac{2\\pi}{${T}} \\cdot t\\right) + ${d}`]],
    };
  },
  'm-sekante': ({ ganz }) => {
    const [a, v, w] = [ganz(1, 3), ganz(0, 2), ganz(3, 5)];
    const f = (x: number): number => a * x * x;
    return {
      titel: 'Mittlere und lokale Änderungsrate',
      text: `Eine Kugel rollt in t Sekunden $s(t) = ${poly([a, 0, 0], 't')}$ Meter weit. Wie schnell ist sie im Mittel zwischen ${v} s und ${w} s, und wie schnell genau bei ${w} s?`,
      schritte: [['Mittel', `\\frac{s(${w}) - s(${v})}{${w} - ${v}} = \\frac{${f(w)} - ${f(v)}}{${w - v}} = ${t((f(w) - f(v)) / (w - v))}`], ['Ableitung', `s'(t) = ${poly([2 * a, 0], 't')}`], [`Bei ${w} s`, `s'(${w}) = ${2 * a * w}`], ['Einheit', '\\text{beides in Meter pro Sekunde}']],
    };
  },
  'm-ableiten': ({ ganz, ungleichNull }) => {
    const [a, b, x0] = [ganz(1, 2), ungleichNull(-6, 6), ungleichNull(-2, 2)];
    const [y, m] = [a * x0 ** 3 + b * x0, 3 * a * x0 ** 2 + b];
    return {
      titel: 'Tangente aufstellen',
      text: `Bestimme die Tangente an $f(x) = ${poly([a, 0, b, 0])}$ an der Stelle x = ${ort([x0]).slice(1, -1)}.`,
      schritte: [['Punkt', `f(${t(x0)}) = ${t(y)}`], ['Ableitung', `f'(x) = ${poly([3 * a, 0, b])}`], ['Steigung', `f'(${t(x0)}) = ${t(m)}`], ['Tangente', `t(x) = ${kl(m)} \\cdot (x ${p(-x0)}) ${p(y)} = ${poly([m, y - m * x0])}`]],
    };
  },
  'm-extrema': ({ ganz }) => {
    const a = ganz(-3, 1);
    const b = a + 2 * ganz(1, 2);
    const [q, c] = [-1.5 * (a + b), 3 * a * b];
    const f = (x: number): number => x ** 3 + q * x * x + c * x;
    return {
      titel: 'Extrempunkte berechnen',
      text: `Berechne die Extrempunkte von $f(x) = ${poly([1, q, c, 0])}$.`,
      schritte: [['Ableiten', `f'(x) = ${poly([3, 2 * q, c])}, \\quad f''(x) = ${poly([6, 2 * q])}`], ['Null setzen', `f'(x) = 0 \\Rightarrow x_1 = ${t(a)}, \\quad x_2 = ${t(b)}`], ['Bei $x_1$ prüfen', `f''(${t(a)}) = ${t(6 * a + 2 * q)} < 0 \\Rightarrow H${punkt([a, f(a)])}`], ['Bei $x_2$ prüfen', `f''(${t(b)}) = ${t(6 * b + 2 * q)} > 0 \\Rightarrow T${punkt([b, f(b)])}`]],
    };
  },
  'm-wendepunkt': ({ ungleichNull }) => {
    const [w, c] = [ungleichNull(-2, 2), ungleichNull(-5, 5)];
    return {
      titel: 'Wendepunkt berechnen',
      text: `Berechne den Wendepunkt von $f(x) = ${poly([1, -3 * w, 0, c])}$ und die Steigung dort.`,
      schritte: [['Ableiten', `f'(x) = ${poly([3, -6 * w, 0])}, \\quad f''(x) = ${poly([6, -6 * w])}`], ['Null setzen', `f''(x) = 0 \\Rightarrow x = ${t(w)}`], ['Prüfen', `f'''(x) = 6 \\neq 0`], ['Punkt', `W${punkt([w, -2 * w ** 3 + c])}`], ['Steigung', `f'(${t(w)}) = ${t(-3 * w * w)}`]],
    };
  },
  'm-vektor': ({ ganz, aus }) => {
    const v = aus([[1, 2, 2], [2, 3, 6], [4, 4, 7], [1, 4, 8], [2, 6, 9], [2, 2, 1], [6, 2, 3]]).map((q) => q * aus([1, -1]));
    const A = [ganz(-3, 4), ganz(-3, 4), ganz(0, 5)];
    return {
      titel: 'Abstand zweier Punkte',
      text: `Berechne den Vektor von A${ort(A)} nach B${ort(plus(A, v))} und den Abstand der beiden Punkte.`,
      schritte: [['Vektor', `\\vec{AB} = \\vec{b} - \\vec{a} = ${vek(v)}`], ['Länge', `|\\vec{AB}| = \\sqrt{${v.map((q) => t(q * q)).join(' + ')}} = \\sqrt{${skalar(v, v)}} = ${t(betrag(v))}`]],
    };
  },
  'm-gerade': ({ ganz, aus, ungleichNull }) => {
    const [A, u, k, daneben] = [[ganz(-2, 4), ganz(-2, 4), ganz(0, 4)], [ungleichNull(-3, 3), ungleichNull(-3, 3), ungleichNull(-3, 3)], ganz(2, 4), aus([true, false])];
    const P = plus(A, u, k);
    if (daneben) P[2] += u[2];
    const r = P.map((v, i) => (v - A[i]) / u[i]);
    return {
      titel: 'Punktprobe',
      text: `Die Gerade g startet bei A${ort(A)} und hat die Richtung ${ort(u)}. Liegt P${ort(P)} auf g?`,
      schritte: [['Ansatz', `${vek(P)} = ${vek(A)} + r \\cdot ${vek(u)}`], ['Drei Zeilen', r.map((v, i) => `r_${i + 1} = ${t(v)}`).join(', \\quad ')], ['Antwort', daneben ? '\\text{Nein, r ist nicht überall gleich.}' : `\\text{Ja, überall ist } r = ${k}`]],
    };
  },
  'm-lage': ({ ganz, aus }) => {
    const [u, v] = aus([[[1, 2, 1], [-1, 1, 1]], [[2, 1, 1], [1, -1, 1]], [[1, 1, 2], [2, -1, 1]], [[1, -1, 2], [1, 2, 1]]]);
    const [S, r, s] = [[ganz(0, 4), ganz(0, 4), ganz(2, 5)], ganz(1, 3), ganz(1, 2)];
    const [A, B] = [plus(S, u, -r), plus(S, v, -s)];
    return {
      titel: 'Schnittpunkt zweier Geraden',
      text: `g startet bei ${ort(A)} mit der Richtung ${ort(u)}, h bei ${ort(B)} mit der Richtung ${ort(v)}. Wo schneiden sie sich?`,
      schritte: [['Gleichsetzen', `${vek(A)} + r \\cdot ${vek(u)} = ${vek(B)} + s \\cdot ${vek(v)}`], ['Zwei Zeilen lösen', `r = ${r}, \\quad s = ${s}`], ['Probe in Zeile 3', `${t(A[2])} + ${r} \\cdot ${kl(u[2])} = ${t(B[2])} + ${s} \\cdot ${kl(v[2])} = ${t(S[2])}`], ['Schnittpunkt', `S${punkt(S)}`]],
    };
  },
  'm-zaun': ({ ganz }) => {
    const L = 4 * ganz(4, 25);
    return {
      titel: 'Größte Fläche',
      text: `Du hast ${L} m Zaun für eine rechteckige Wiese an einer Wand. An der Wand brauchst du keinen Zaun. Wie groß kann sie höchstens werden?`,
      schritte: [['Bedingung', `2x + y = ${L} \\Rightarrow y = ${L} - 2x`], ['Zielfunktion', `A(x) = x \\cdot (${L} - 2x) = ${poly([-2, L, 0])}`], ['Ableitung', `A'(x) = ${poly([-4, L])} = 0 \\Rightarrow x = ${L / 4}`], ['Prüfen', "A''(x) = -4 < 0"], ['Fläche', `A(${L / 4}) = ${t((L * L) / 8)}\\,\\text{m}^2`]],
    };
  },
  'm-steckbrief': ({ aus, ungleichNull, ganz }) => {
    const [a, x, y] = [aus([-1, -2, -0.5]), 2 * ungleichNull(-2, 2), ganz(2, 9)];
    const [b, c] = [-2 * a * x, y + a * x * x];
    return {
      titel: 'Parabel aus zwei Angaben',
      text: `Eine Parabel hat den Hochpunkt ${ort([x, y])} und geht durch ${ort([0, c])}. Bestimme ihre Gleichung.`,
      schritte: [['Ansatz', "f(x) = a \\cdot x^2 + b \\cdot x + c, \\quad f'(x) = 2a \\cdot x + b"], ['Punkt bei 0', `c = ${t(c)}`], ['Hochpunkt', `${t(x * x)}a ${p(x)}b ${p(c)} = ${t(y)}, \\quad ${t(2 * x)}a + b = 0`], ['Lösen', `a = ${t(a)}, \\quad b = ${t(b)}`], ['Ergebnis', `f(x) = ${poly([a, b, c])}`]],
    };
  },
  'm-schar': ({ ganz }) => {
    const m = ganz(1, 4);
    return {
      titel: 'Tiefpunkte einer Schar',
      text: `Gegeben ist $f_k(x) = x^2 - ${2 * m}k \\cdot x$. Bestimme den Tiefpunkt in Abhängigkeit von k und die Kurve, auf der alle Tiefpunkte liegen.`,
      schritte: [['Ableiten', `f_k'(x) = 2x - ${2 * m}k = 0 \\Rightarrow x = ${m === 1 ? '' : m}k`], ['Prüfen', "f_k''(x) = 2 > 0"], ['Tiefpunkt', `T_k(${m === 1 ? '' : m}k \\mid -${m * m === 1 ? '' : m * m}k^2)`], ['k ersetzen', `k = ${m === 1 ? 'x' : `\\frac{x}{${m}}`} \\Rightarrow y = -x^2`]],
    };
  },
  'm-efunktion': ({ ganz, aus }) => {
    const [a, b, c] = [ganz(2, 6), aus([1.5, 2, 3, 1.2]), ganz(5, 40)];
    return {
      titel: 'Exponentialgleichung',
      text: `Löse die Gleichung $${a} \\cdot ${t(b)}^x = ${a * c}$.`,
      schritte: [[`Durch ${a} teilen`, `${t(b)}^x = ${c}`], ['ln auf beiden Seiten', `x \\cdot \\ln(${t(b)}) = \\ln(${c})`], ['Nach x', `x = \\frac{\\ln(${c})}{\\ln(${t(b)})} \\approx ${t(Math.log(c) / Math.log(b))}`]],
    };
  },
  'm-kette': ({ aus, ungleichNull }) => {
    const [a, k] = [ungleichNull(-4, 4), aus([-2, -1, -0.5, 0.5, 2])];
    const e = `e^{${k === -1 ? '-' : t(k)}x}`;
    return {
      titel: 'Ableiten mit Produkt- und Kettenregel',
      text: `Leite $f(x) = (x ${p(a)}) \\cdot ${e}$ ab und berechne die Extremstelle.`,
      schritte: [['Teile ableiten', `u' = 1, \\quad v' = ${t(k)} \\cdot ${e}`], ['Produktregel', `f'(x) = 1 \\cdot ${e} + (x ${p(a)}) \\cdot ${kl(k)} \\cdot ${e}`], ['Ausklammern', `f'(x) = (${poly([k, k * a + 1])}) \\cdot ${e}`], ['Klammer null', `x = ${t(-a - 1 / k)}`]],
    };
  },
  'm-wachstum': ({ ganz, aus }) => {
    const [n, f, h] = [100 * ganz(1, 9), aus([2, 3, 4, 5, 8]), ganz(2, 6)];
    const k = Math.log(f) / h;
    return {
      titel: 'Wachstum bestimmen',
      text: `Am Anfang sind es ${n} Bakterien, nach ${h} Stunden ${n * f}. Stelle die Funktion auf und berechne die Verdopplungszeit.`,
      schritte: [['Ansatz', `${n * f} = ${n} \\cdot e^{${h}k}`], ['Nach k', `k = \\frac{\\ln(${f})}{${h}} \\approx ${t(k, 3)}`], ['Funktion', `f(t) = ${n} \\cdot e^{${t(k, 3)} \\cdot t}`], ['Verdopplung', `T = \\frac{\\ln(2)}{k} ${gleich(Math.LN2 / k)} ${t(Math.LN2 / k)}\\,\\text{h}`]],
    };
  },
  'm-umkehr': ({ ganz }) => {
    const [a, b, c] = [ganz(2, 5), ganz(1, 6), ganz(2, 20)];
    return {
      titel: 'Gleichung mit e lösen',
      text: `Löse die Gleichung $e^{${a}x} - ${b} = ${c}$.`,
      schritte: [['Umstellen', `e^{${a}x} = ${b + c}`], ['ln auf beiden Seiten', `${a}x = \\ln(${b + c})`], ['Nach x', `x = \\frac{\\ln(${b + c})}{${a}} \\approx ${t(Math.log(b + c) / a, 3)}`]],
    };
  },
  'm-summe': ({ ganz }) => {
    const [m, c, T] = [ganz(1, 4), ganz(1, 5), 2 * ganz(2, 6)];
    return {
      titel: 'Vom Zufluss zur Menge',
      text: `In ein leeres Becken fließen $f(t) = ${poly([m, c], 't')}$ Liter pro Minute. Wie viel ist nach ${T} Minuten darin?`,
      schritte: [['Ansatz', `V = \\int_{0}^{${T}} (${poly([m, c], 't')})\\,dt`], ['Stammfunktion', `F(t) = ${poly([m / 2, c, 0], 't')}`], ['Einsetzen', `V = F(${T}) - F(0) = ${t((m / 2) * T * T)} + ${c * T}`], ['Ergebnis', `V = ${t((m / 2) * T * T + c * T)}\\,\\text{Liter}`]],
    };
  },
  'm-hauptsatz': ({ ganz, ungleichNull }) => {
    const [a, b, c, u, o] = [ganz(1, 2), ungleichNull(-3, 3), ungleichNull(-5, 5), ganz(-1, 1), ganz(2, 3)];
    const F = (x: number): number => a * x ** 3 + b * x * x + c * x;
    return {
      titel: 'Integral berechnen',
      text: `Berechne das Integral von $f(x) = ${poly([3 * a, 2 * b, c])}$ in den Grenzen von ${ort([u]).slice(1, -1)} bis ${o}.`,
      schritte: [['Stammfunktion', `F(x) = ${poly([a, b, c, 0])}`], ['Obere Grenze', `F(${o}) = ${t(F(o))}`], ['Untere Grenze', `F(${t(u)}) = ${t(F(u))}`], ['Ergebnis', `F(${o}) - F(${t(u)}) = ${t(F(o))} ${p(-F(u))} = ${t(F(o) - F(u))}`]],
    };
  },
  'm-zwischen': ({ ganz }) => {
    const a = ganz(-3, 0);
    const b = a + ganz(2, 5);
    const w = (b - a) ** 3 / 6;
    return {
      titel: 'Fläche zwischen zwei Kurven',
      text: `Berechne die Fläche zwischen $f(x) = x^2$ und $g(x) = ${poly([a + b, -a * b])}$.`,
      schritte: [['Gleichsetzen', `${poly([1, -(a + b), a * b])} = 0`], ['Schnittstellen', `x_1 = ${t(a)}, \\quad x_2 = ${t(b)}`], ['Oben minus unten', `A = \\int_{${t(a)}}^{${t(b)}} (${poly([-1, a + b, -a * b])})\\,dx`], ['Ergebnis', `A ${gleich(w)} ${t(w)}`]],
    };
  },
  'm-rotation': ({ ganz, aus }) => {
    const [m, b] = [aus([0.5, 1, 2]), ganz(2, 6)];
    const v = (m * m * b ** 3) / 3;
    return {
      titel: 'Rotationsvolumen',
      text: `Die Gerade $f(x) = ${poly([m, 0])}$ dreht sich von 0 bis ${b} um die x-Achse. Welches Volumen hat der Körper?`,
      schritte: [['Ansatz', `V = \\pi \\cdot \\int_{0}^{${b}} (${poly([m, 0])})^2\\,dx`], ['Quadrat', `V = \\pi \\cdot \\int_{0}^{${b}} ${poly([m * m, 0, 0])}\\,dx`], ['Stammfunktion', `V = \\pi \\cdot \\left[\\frac{${poly([m * m, 0, 0, 0])}}{3}\\right]_{0}^{${b}}`], ['Ergebnis', `V \\approx ${t(v * Math.PI)}`]],
    };
  },
  'm-unendlich': ({ aus }) => {
    const k = aus([0.5, 2, 3, 4, 0.1]);
    return {
      titel: 'Fläche ohne rechte Grenze',
      text: `Wie groß ist die Fläche unter $f(x) = e^{-${t(k)}x}$ ab x = 0?`,
      schritte: [['Bis b', `\\int_{0}^{b} e^{-${t(k)}x}\\,dx = \\frac{1}{${t(k)}} \\cdot (1 - e^{-${t(k)}b})`], ['b wird riesig', `e^{-${t(k)}b} \\to 0`], ['Ergebnis', `A = \\frac{1}{${t(k)}} ${gleich(1 / k)} ${t(1 / k)}`]],
    };
  },
  'm-skalar': ({ ganz, ungleichNull }) => {
    const [a, b] = [[ungleichNull(-4, 4), ganz(-4, 4), ganz(-3, 4)], [ganz(-3, 4), ungleichNull(-4, 4), ganz(-4, 4)]];
    const [s, w] = [skalar(a, b), Math.acos(Math.max(-1, Math.min(1, skalar(a, b) / (betrag(a) * betrag(b))))) * (180 / Math.PI)];
    return {
      titel: 'Winkel zwischen zwei Vektoren',
      text: `Berechne den Winkel zwischen den Vektoren ${ort(a)} und ${ort(b)}.`,
      schritte: [['Skalarprodukt', `${a.map((v, i) => `${kl(v)} \\cdot ${kl(b[i])}`).join(' + ')} = ${t(s)}`], ['Längen', `\\sqrt{${skalar(a, a)}} \\quad \\text{und} \\quad \\sqrt{${skalar(b, b)}}`], ['Kosinus', `\\cos(\\alpha) = \\frac{${t(s)}}{\\sqrt{${skalar(a, a)}} \\cdot \\sqrt{${skalar(b, b)}}} ${gleich(Math.cos((w * Math.PI) / 180), 3)} ${t(Math.cos((w * Math.PI) / 180), 3)}`], ['Winkel', `\\alpha \\approx ${t(w, 1)}^\\circ`]],
    };
  },
  'm-ebene': ({ ganz, ungleichNull, aus }) => {
    const [n, A] = [[ungleichNull(-3, 3), ungleichNull(-3, 3), ungleichNull(-3, 3)], [ganz(-3, 4), ganz(-3, 4), ganz(-3, 4)]];
    const d = skalar(n, A);
    const P = plus(plus(A, [n[1], -n[0], 0]), [0, 0, aus([0, 1])]);
    const e = skalar(n, P);
    return {
      titel: 'Ebenengleichung aufstellen',
      text: `Eine Ebene geht durch A${ort(A)} und hat den Normalenvektor ${ort(n)}. Stelle ihre Gleichung auf. Liegt P${ort(P)} darin?`,
      schritte: [['Ansatz', ebene(n, 0).replace(/= 0$/, '= d')], ['A einsetzen', `d = ${n.map((v, i) => `${kl(v)} \\cdot ${kl(A[i])}`).join(' + ')} = ${t(d)}`], ['Gleichung', ebene(n, d)], ['P einsetzen', `${n.map((v, i) => `${kl(v)} \\cdot ${kl(P[i])}`).join(' + ')} = ${t(e)}`], ['Antwort', e === d ? '\\text{Ja, P liegt in der Ebene.}' : `\\text{Nein, } ${t(e)} \\neq ${t(d)}`]],
    };
  },
  'm-durchstoss': ({ ganz, ungleichNull }) => {
    const [n, S, r] = [[ganz(1, 3), ungleichNull(-2, 2), ungleichNull(-2, 2)], [ganz(-1, 5), ganz(-1, 5), ganz(-1, 5)], ungleichNull(-3, 3)];
    let u = [ungleichNull(-3, 3), ungleichNull(-3, 3), ganz(-2, 2)];
    if (!skalar(n, u)) u = [u[0], u[1], u[2] + 1];
    const A = plus(S, u, -r);
    return {
      titel: 'Gerade schneidet Ebene',
      text: `Die Gerade startet bei ${ort(A)} mit der Richtung ${ort(u)}. In welchem Punkt trifft sie die Ebene $${ebene(n, skalar(n, S))}$?`,
      schritte: [['Einsetzen', n.map((v, i) => `${kl(v)} \\cdot (${t(A[i])} ${p(u[i])}r)`).join(' + ') + ` = ${t(skalar(n, S))}`], ['Zusammenfassen', `${t(skalar(n, A))} ${p(skalar(n, u))}r = ${t(skalar(n, S))} \\Rightarrow r = ${t(r)}`], ['Schnittpunkt', `S${punkt(S)}`]],
    };
  },
  'm-abstand': ({ ganz, aus, ungleichNull }) => {
    const n = aus([[2, 1, 2], [1, 2, 2], [2, -1, 2], [2, 3, 6], [1, -2, 2], [4, 4, 7]]);
    const [F, k, L] = [[ganz(-2, 4), ganz(-2, 4), ganz(-2, 4)], ungleichNull(-2, 2), betrag(n)];
    const [P, d] = [plus(F, n, k), skalar(n, F)];
    return {
      titel: 'Abstand Punkt und Ebene',
      text: `Wie weit ist P${ort(P)} von der Ebene $${ebene(n, d)}$ entfernt? Bestimme auch den Lotfußpunkt.`,
      schritte: [['Lot durch P', `\\vec{x} = ${vek(P)} + r \\cdot ${vek(n)}`], ['Einsetzen', `${t(skalar(n, P))} + ${t(L * L)}r = ${t(d)} \\Rightarrow r = ${t(-k)}`], ['Fußpunkt', `F${punkt(F)}`], ['Abstand', `d = |r| \\cdot |\\vec{n}| = ${Math.abs(k)} \\cdot ${t(L)} = ${t(Math.abs(k) * L)}`]],
    };
  },
  'm-baum': ({ ganz, aus }) => {
    const [a, b, c] = [aus([1, 2, 5, 10, 20]) / 100, ganz(85, 99) / 100, ganz(2, 10) / 100];
    const pos = a * b + (1 - a) * c;
    return {
      titel: 'Positiver Test',
      text: `${t(a * 100)} % sind krank. Ein Test erkennt ${t(b * 100)} % der Kranken und schlägt bei ${t(c * 100)} % der Gesunden falsch an. Wie wahrscheinlich ist man bei positivem Test wirklich krank?`,
      schritte: [['Krank und positiv', `${t(a)} \\cdot ${t(b)} = ${t(a * b, 4)}`], ['Gesund und positiv', `${t(1 - a)} \\cdot ${t(c)} = ${t((1 - a) * c, 4)}`], ['Positiv insgesamt', `P = ${t(pos, 4)}`], ['Bedingt', `\\frac{${t(a * b, 4)}}{${t(pos, 4)}} \\approx ${t((100 * a * b) / pos, 1)}\\,\\%`]],
    };
  },
  'm-erwartung': ({ ganz, aus }) => {
    const [g1, g2, p1, p2] = [ganz(5, 20), ganz(1, 4), aus([5, 10, 20]) / 100, aus([20, 25, 30, 40]) / 100];
    const mu = g1 * p1 + g2 * p2;
    const v = p1 * (g1 - mu) ** 2 + p2 * (g2 - mu) ** 2 + (1 - p1 - p2) * mu ** 2;
    return {
      titel: 'Fairer Einsatz',
      text: `Ein Spiel zahlt zu ${t(p1 * 100)} % ${g1} € aus, zu ${t(p2 * 100)} % ${g2} €, sonst nichts. Wie hoch wäre ein fairer Einsatz, und wie groß ist die Standardabweichung der Auszahlung?`,
      schritte: [['Erwartungswert', `\\mu = ${t(p1)} \\cdot ${g1} + ${t(p2)} \\cdot ${g2} = ${t(mu)}`], ['Fairer Einsatz', `${t(mu)}\\,\\text{Euro}`], ['Varianz', `${t(p1)} \\cdot ${t((g1 - mu) ** 2, 4)} + ${t(p2)} \\cdot ${t((g2 - mu) ** 2, 4)} + ${t(1 - p1 - p2)} \\cdot ${t(mu * mu, 4)} ${gleich(v)} ${t(v)}`], ['Streuung', `\\sigma \\approx ${t(Math.sqrt(v))}`]],
    };
  },
  'm-binomial': ({ ganz, aus }) => {
    const [n, q] = [ganz(5, 12), aus([0.1, 0.2, 0.25, 0.3, 0.4, 0.5])];
    const k = Math.max(1, Math.min(n - 1, Math.round(n * q) + ganz(0, 1)));
    return {
      titel: 'Treffer zählen',
      text: `Du versuchst es ${n}-mal, jedes Mal mit einer Chance von ${t(q * 100)} %. Wie wahrscheinlich sind genau ${k} Treffer, und wie wahrscheinlich ist mindestens einer?`,
      schritte: [['Modell', `n = ${n}, \\quad p = ${t(q)}`], [`Genau ${k}`, `\\binom{${n}}{${k}} \\cdot ${t(q)}^{${k}} \\cdot ${t(1 - q)}^{${n - k}} \\approx ${t(100 * binom(n, q, k), 1)}\\,\\%`], ['Keiner', `${t(1 - q)}^{${n}} \\approx ${t(100 * (1 - q) ** n, 1)}\\,\\%`], ['Mindestens einer', `1 - ${t(1 - q)}^{${n}} \\approx ${t(100 * (1 - (1 - q) ** n), 1)}\\,\\%`]],
    };
  },
  'm-sigma': ({ ganz, aus }) => {
    const [n, q] = [100 * ganz(1, 9), aus([0.2, 0.25, 0.3, 0.4, 0.5, 0.6])];
    const [mu, sg] = [n * q, Math.sqrt(n * q * (1 - q))];
    return {
      titel: 'Bereich vorhersagen',
      text: `Bei ${n} Versuchen liegt die Chance jedes Mal bei ${t(q * 100)} %. In welchem Bereich liegt die Trefferzahl mit etwa 95 % Wahrscheinlichkeit?`,
      schritte: [['Mitte', `\\mu = ${n} \\cdot ${t(q)} = ${t(mu)}`], ['Streuung', `\\sigma = \\sqrt{${n} \\cdot ${t(q)} \\cdot ${t(1 - q)}} ${gleich(sg)} ${t(sg)}`], ['Bereich', `${t(mu)} \\pm 1{,}96 \\cdot ${t(sg)}`], ['Ganze Zahlen', `${Math.ceil(mu - 1.96 * sg)} \\leq X \\leq ${Math.floor(mu + 1.96 * sg)}`]],
    };
  },
  'm-testen': ({ aus }) => {
    const [n, q] = [aus([20, 25, 30, 40, 50, 100]), aus([0.2, 0.3, 0.4, 0.5])];
    const K = kritisch(n, q, 0.05);
    const w = (k: number): string => `${t(100 * (1 - binomBis(n, q, k - 1)), 1)}\\,\\%`;
    return {
      titel: 'Ablehnungsbereich bestimmen',
      text: `Behauptet wird, dass der Anteil höchstens ${t(q * 100)} % ist. Du prüfst ${n}-mal und willst höchstens 5 % Fehler 1. Art. Ab wie vielen Treffern verwirfst du?`,
      schritte: [['Bedingung', 'P(X \\geq K) \\leq 0{,}05'], [`Ab ${K - 1}`, `P(X \\geq ${K - 1}) \\approx ${w(K - 1)}`], [`Ab ${K}`, `P(X \\geq ${K}) \\approx ${w(K)}`], ['Regel', `\\text{Verwerfen ab } ${K} \\text{ Treffern}`]],
    };
  },
  'm-normal': ({ ganz, aus }) => {
    const [mu, sg, k] = [10 * ganz(5, 50), ganz(2, 9), aus([1, 2])];
    const [innen, rest] = k === 1 ? [68.3, 15.85] : [95.4, 2.3];
    return {
      titel: 'Normalverteilung ohne Rechner',
      text: `Eine Größe ist normalverteilt mit µ = ${mu} und σ = ${sg}. Welcher Anteil liegt über ${mu + k * sg}?`,
      schritte: [['Abstand', `\\frac{${mu + k * sg} - ${mu}}{${sg}} = ${k}`], [`Innerhalb von ${k === 1 ? '' : k}σ`, `P \\approx ${t(innen)}\\,\\%`], ['Außerhalb', `100\\,\\% - ${t(innen)}\\,\\% = ${t(100 - innen)}\\,\\%`], ['Nur oben', `P(X > ${mu + k * sg}) \\approx ${t(rest, 1)}\\,\\%`]],
    };
  },
  'm-konfidenz': ({ ganz, aus }) => {
    const n = aus([200, 400, 500, 1000]);
    const h = ganz(20, 80) / 100;
    const d = 1.96 * Math.sqrt((h * (1 - h)) / n);
    return {
      titel: 'Umfrage auswerten',
      text: `${t(h * n)} von ${n} Befragten sagen Ja. Berechne das 95-%-Konfidenzintervall für den Anteil in der ganzen Bevölkerung.`,
      schritte: [['Anteil', `h = \\frac{${t(h * n)}}{${n}} = ${t(h)}`], ['Spielraum', `1{,}96 \\cdot \\sqrt{\\frac{${t(h)} \\cdot ${t(1 - h)}}{${n}}} \\approx ${t(d, 3)}`], ['Intervall', `[${t(h - d, 3)}; ${t(h + d, 3)}]`]],
    };
  },
};
export const MATHE_AUFGABEN: readonly string[] = Object.keys(BAU);

export function matheAufgabe(id: string, zufall: Zufall = Math.random): Vorschlag[] {
  const bau = BAU[id];
  if (!bau) return [];
  const ganz = (a: number, b: number): number => a + Math.floor(zufall() * (b - a + 1));
  const ungleichNull = (a: number, b: number): number => {
    let v = 0;
    while (!v) v = ganz(a, b);
    return v;
  };
  const { titel, text, schritte } = bau({ ganz, ungleichNull, aus: (l) => l[Math.floor(zufall() * l.length)] });
  return [{ titel, stufe: 'Grundlage', text: text.replace(/x = (−?\d)/g, 'x = $1'), loesung: schritte.map(([label, latex]) => ({ label, latex })) }];
}
