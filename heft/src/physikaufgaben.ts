import { zahl as z, type Vorschlag } from './aufgaben';

type Zufall = () => number;
interface Wuerfel {
  /** Ein Wert aus der Liste. */
  aus: <T>(l: readonly T[]) => T;
}
interface Bau {
  titel: string;
  text: string;
  schritte: Array<[label: string, latex: string]>;
}
/** Zahl im Text, nicht in einer Formel. */
const n = (v: number): string => String(Number(v.toPrecision(6))).replace('.', ',').replace('-', '−');
const e = (einheit: string): string => `\\,\\text{${einheit}}`;
const grad = (T: number): string => `${T} °C`.replace('-', '−');

/** Je Versuch eine Aufgabe mit wechselnden Zahlen. Alle Werte bleiben in einem Bereich, der wirklich vorkommt. */
const BAU: Readonly<Record<string, (w: Wuerfel) => Bau>> = {
  'ef-looping': ({ aus }) => {
    const r = aus([4, 5, 6, 8, 10, 12]);
    return {
      titel: 'Looping',
      text: `Ein Looping hat den Radius ${r} m. Wie schnell muss der Wagen oben mindestens sein, damit er nicht fällt? Aus welcher Höhe muss er ohne Reibung starten?`,
      schritte: [['Grenzfall oben', 'm \\cdot g = \\frac{m \\cdot v^2}{r}'], ['Tempo', `v = \\sqrt{g \\cdot r} = \\sqrt{9{,}81 \\cdot ${r}} = ${z(Math.sqrt(9.81 * r))}${e('m/s')}`], ['Energie', 'm \\cdot g \\cdot h = m \\cdot g \\cdot 2r + \\frac{1}{2} \\cdot m \\cdot g \\cdot r'], ['Starthöhe', `h = 2{,}5 \\cdot r = ${z(2.5 * r)}${e('m')}`]],
    };
  },
  'ef-cavendish': ({ aus }) => {
    const [a, b, r] = [aus([50, 80, 100, 150]), aus([0.5, 1, 2]), aus([10, 15, 20, 25])];
    return {
      titel: 'Anziehung zweier Kugeln',
      text: `Zwei Bleikugeln mit ${n(a)} kg und ${n(b)} kg haben den Abstand ${r} cm von Mitte zu Mitte. Wie stark ziehen sie sich an?`,
      schritte: [['Gesetz', 'F = G \\cdot \\frac{m_1 \\cdot m_2}{r^2}'], ['Einsetzen', `F = 6{,}67 \\cdot 10^{-11} \\cdot \\frac{${z(a)} \\cdot ${z(b)}}{${z(r / 100)}^2} = ${z((6.674e-11 * a * b) / (r / 100) ** 2)}${e('N')}`]],
    };
  },
  'ef-circle-kepler': ({ aus }) => {
    const h = aus([400, 600, 800, 1200, 20200, 35786]);
    const r = 6371 + h;
    const v = Math.sqrt((6.674e-11 * 5.972e24) / (r * 1e3));
    const T = (2 * Math.PI * r * 1e3) / v;
    return {
      titel: 'Satellit',
      text: `Ein Satellit kreist ${h} km über dem Boden um die Erde (Radius 6371 km, Masse $5{,}97 \\cdot 10^{24}$ kg). Wie schnell ist er, und wie lange braucht er für eine Runde?`,
      schritte: [['Kraft', '\\frac{m \\cdot v^2}{r} = G \\cdot \\frac{m \\cdot M}{r^2}'], ['Tempo', `v = \\sqrt{\\frac{G \\cdot M}{r}} = \\sqrt{\\frac{6{,}67 \\cdot 10^{-11} \\cdot 5{,}97 \\cdot 10^{24}}{${z(r * 1e3, 4)}}} = ${z(v / 1e3)}${e('km/s')}`], ['Umlaufzeit', `T = \\frac{2\\pi \\cdot r}{v} = ${z(T / 3600)}${e('h')}`]],
    };
  },
  'em-mass-spec': ({ aus }) => {
    const [name, u] = aus([['Neon-20', 20], ['Neon-22', 22], ['Kohlenstoff-12', 12], ['Kohlenstoff-14', 14]] as const);
    const [v, B] = [aus([1e5, 1.5e5, 2e5]), aus([0.2, 0.25, 0.4])];
    const m = u * 1.6605e-27;
    return {
      titel: 'Massenspektrometer',
      text: `Einfach geladene Ionen von ${name} (${u} u) fliegen mit ${v / 1000} km/s senkrecht in ein Magnetfeld mit ${n(B)} T. Welchen Radius hat ihre Bahn?`,
      schritte: [['Kreisbahn', 'q \\cdot v \\cdot B = \\frac{m \\cdot v^2}{r}'], ['Nach r', 'r = \\frac{m \\cdot v}{q \\cdot B}'], ['Masse', `m = ${u} \\cdot 1{,}661 \\cdot 10^{-27}${e('kg')} = ${z(m)}${e('kg')}`], ['Einsetzen', `r = \\frac{${z(m)} \\cdot ${z(v)}}{1{,}602 \\cdot 10^{-19} \\cdot ${z(B)}} = ${z(((m * v) / (1.602e-19 * B)) * 100)}${e('cm')}`]],
    };
  },
  'em-cyclotron': ({ aus }) => {
    const [B, r] = [aus([0.5, 0.8, 1, 1.2, 1.5]), aus([20, 30, 40])];
    const [q, m] = [1.602e-19, 1.6726e-27];
    return {
      titel: 'Zyklotron',
      text: `In einem Zyklotron laufen Protonen bei ${n(B)} T bis zum Radius ${r} cm. Mit welcher Frequenz muss die Spannung wechseln? Wie viel Energie haben die Protonen am Ende?`,
      schritte: [['Frequenz', `f = \\frac{q \\cdot B}{2\\pi \\cdot m} = ${z((q * B) / (2 * Math.PI * m) / 1e6)}${e('MHz')}`], ['Tempo am Ende', `v = \\frac{q \\cdot B \\cdot r}{m} = ${z((q * B * r) / 100 / m)}${e('m/s')}`], ['Energie', `E = \\frac{1}{2} \\cdot m \\cdot v^2 = ${z((0.5 * m * ((q * B * r) / 100 / m) ** 2) / q / 1e6)}${e('MeV')}`]],
    };
  },
  'em-induction': ({ aus }) => {
    const [N, A, B, t] = [aus([100, 200, 300, 500]), aus([10, 20, 40]), aus([20, 50, 80]), aus([10, 20, 50])];
    return {
      titel: 'Induzierte Spannung',
      text: `Eine Spule mit ${N} Windungen und ${A} cm² Fläche steht senkrecht zum Magnetfeld. Das Feld steigt in ${t} ms gleichmäßig von 0 auf ${B} mT. Wie groß ist die Spannung?`,
      schritte: [['Gesetz', '|U| = N \\cdot \\frac{\\Delta \\Phi}{\\Delta t} = N \\cdot A \\cdot \\frac{\\Delta B}{\\Delta t}'], ['Einsetzen', `|U| = ${N} \\cdot ${z(A * 1e-4)} \\cdot \\frac{${z(B / 1e3)}}{${z(t / 1e3)}} = ${z((N * A * 1e-4 * B) / t)}${e('V')}`]],
    };
  },
  'em-thomson-ring': ({ aus }) => {
    const [L, I, t] = [aus([0.2, 0.5, 1.5, 2]), aus([0.5, 1, 2]), aus([5, 10, 20])];
    return {
      titel: 'Selbstinduktion',
      text: `Durch eine Spule mit ${n(L)} H fließen ${n(I)} A. Beim Ausschalten sinkt der Strom in ${t} ms gleichmäßig auf null. Welche Spannung entsteht dabei?`,
      schritte: [['Gesetz', '|U| = L \\cdot \\frac{\\Delta I}{\\Delta t}'], ['Einsetzen', `|U| = ${z(L)} \\cdot \\frac{${z(I)}}{${z(t / 1e3)}} = ${z((L * I * 1e3) / t)}${e('V')}`]],
    };
  },
  'em-transformer': ({ aus }) => {
    const [N1, N2, P] = [aus([600, 1000, 1200]), aus([30, 50, 60]), aus([20, 40, 60])];
    const U = (230 * N2) / N1;
    return {
      titel: 'Transformator',
      text: `Ein Transformator hängt an 230 V und hat ${N1} und ${N2} Windungen. Welche Spannung gibt er ab? Welcher Strom fließt bei ${P} W auf beiden Seiten, wenn nichts verloren geht?`,
      schritte: [['Spannung', `U_2 = U_1 \\cdot \\frac{N_2}{N_1} = 230 \\cdot \\frac{${N2}}{${N1}} = ${z(U)}${e('V')}`], ['Strom hinten', `I_2 = \\frac{P}{U_2} = ${z(P / U)}${e('A')}`], ['Strom vorn', `I_1 = \\frac{P}{U_1} = ${z(P / 230)}${e('A')}`]],
    };
  },
  'cap-powergrid': ({ aus }) => {
    const [P, U, R] = [aus([20, 40, 60]), aus([110, 220, 380]), aus([4, 5, 8])];
    const I = (P * 1e3) / U;
    return {
      titel: 'Verluste im Stromnetz',
      text: `Eine Leitung mit ${R} Ω überträgt ${P} MW bei ${U} kV. Wie viel Leistung geht in der Leitung verloren? Was wäre bei halber Spannung?`,
      schritte: [['Strom', `I = \\frac{P}{U} = ${z(I)}${e('A')}`], ['Verlust', `P_V = R \\cdot I^2 = ${z((R * I * I) / 1e3)}${e('kW')}`], ['Halbe Spannung', `I' = 2 \\cdot I \\Rightarrow P_V' = 4 \\cdot P_V = ${z((4 * R * I * I) / 1e3)}${e('kW')}`]],
    };
  },
  'nuc-fission': ({ aus }) => {
    const m = aus([1, 2, 5, 10]);
    const N = (m / 235) * 6.022e23;
    const E = N * 200e6 * 1.602e-19;
    return {
      titel: 'Energie aus Uran',
      text: `Bei jeder Spaltung von Uran-235 werden rund 200 MeV frei. Wie viel Energie steckt in ${m} g Uran-235? Gib sie auch in kWh an.`,
      schritte: [['Zahl der Kerne', `N = \\frac{${m}}{235} \\cdot 6{,}022 \\cdot 10^{23} = ${z(N)}`], ['Energie', `E = N \\cdot 200 \\cdot 10^6 \\cdot 1{,}602 \\cdot 10^{-19}${e('J')} = ${z(E)}${e('J')}`], ['In kWh', `E = \\frac{${z(E)}}{3{,}6 \\cdot 10^6} = ${z(E / 3.6e6)}${e('kWh')}`]],
    };
  },
  'nuc-fusion': ({ aus }) => {
    const [name, dm] = aus([['Deuterium und Tritium zu Helium-4 und einem Neutron', 0.01888], ['zwei Deuteriumkernen zu Helium-3 und einem Neutron', 0.00351], ['Deuterium und Helium-3 zu Helium-4 und einem Proton', 0.0197]] as const);
    return {
      titel: 'Energie aus dem Massendefekt',
      text: `Bei der Fusion von ${name} fehlen danach ${n(dm)} u an Masse. Wie viel Energie wird frei, in MeV und in J?`,
      schritte: [['In MeV', `E = ${String(dm).replace('.', '{,}')} \\cdot 931{,}5${e('MeV')} = ${z(dm * 931.494)}${e('MeV')}`], ['In Joule', `E = ${z(dm * 931.494)} \\cdot 10^6 \\cdot 1{,}602 \\cdot 10^{-19}${e('J')} = ${z(dm * 931.494 * 1.602e-13)}${e('J')}`]],
    };
  },
  'found-heat-conduction': ({ aus }) => {
    const [A, d, T] = [aus([0.8, 1.2, 1.5, 2]), aus([4, 5, 6]), aus([1, 2, 3])];
    return {
      titel: 'Wärmestrom durch Glas',
      text: `Eine Glasscheibe ist ${n(A)} m² groß und ${d} mm dick. Innen ist das Glas ${T} K wärmer als außen. Wie viel Wärme geht pro Sekunde hindurch? Glas leitet mit 1,0 W/(m·K).`,
      schritte: [['Gesetz', 'P = \\lambda \\cdot A \\cdot \\frac{\\Delta T}{l}'], ['Einsetzen', `P = 1{,}0 \\cdot ${z(A)} \\cdot \\frac{${T}}{${z(d / 1e3)}} = ${z((A * T * 1e3) / d)}${e('W')}`]],
    };
  },
  'th-car-brake': ({ aus }) => {
    const [m, v, s] = [aus([1000, 1200, 1500, 1800]), aus([72, 90, 108, 126]), aus([16, 20, 24])];
    const E = 0.5 * m * (v / 3.6) ** 2;
    return {
      titel: 'Heiße Bremsen',
      text: `Ein Auto mit ${m} kg bremst aus ${v} km/h bis zum Stehen. Die Bremsscheiben aus Eisen wiegen zusammen ${s} kg. Um wie viel Grad werden sie höchstens wärmer? Eisen braucht 450 J je Kilogramm und Kelvin.`,
      schritte: [['Bewegungsenergie', `E = \\frac{1}{2} \\cdot ${m} \\cdot ${v / 3.6}^2 = ${E / 1e3}${e('kJ')}`], ['Gleichsetzen', 'E = c \\cdot m_S \\cdot \\Delta T'], ['Nach dem Unterschied', `\\Delta T = \\frac{${E}}{450 \\cdot ${s}} = ${z(E / (450 * s))}${e('K')}`]],
    };
  },
  'th-phase-diagram': ({ aus }) => {
    const [m, T] = [aus([200, 300, 500, 800]), aus([20, 40, 60, 80])];
    const [a, b] = [(m / 1e3) * 334, (m / 1e3) * 4.19 * T];
    return {
      titel: 'Eis schmelzen und erwärmen',
      text: `${m} g Eis mit 0 °C sollen schmelzen und danach ${T} °C warm werden. Wie viel Energie braucht man? Schmelzen: 334 kJ je Kilogramm, Wasser: 4,19 kJ je Kilogramm und Kelvin.`,
      schritte: [['Schmelzen', `Q_1 = m \\cdot q = ${z(m / 1e3)} \\cdot 334 = ${z(a)}${e('kJ')}`], ['Erwärmen', `Q_2 = c \\cdot m \\cdot \\Delta T = 4{,}19 \\cdot ${z(m / 1e3)} \\cdot ${T} = ${z(b)}${e('kJ')}`], ['Zusammen', `Q = ${z(a + b)}${e('kJ')}`]],
    };
  },
  'th-heat-transfer': ({ aus }) => {
    const [A, U, ta] = [aus([12, 20, 30, 40]), aus([0.2, 0.25, 0.8, 1.4]), aus([-10, -5, 0, 5])];
    const P = U * A * (20 - ta);
    return {
      titel: 'Wärmeverlust einer Wand',
      text: `Eine Außenwand ist ${A} m² groß und hat den U-Wert ${n(U)} W/(m²·K). Innen sind 20 °C, außen ${grad(ta)}. Wie groß ist der Wärmestrom, und wie viele kWh sind das am Tag?`,
      schritte: [['Wärmestrom', `P = U \\cdot A \\cdot \\Delta T = ${z(U)} \\cdot ${A} \\cdot ${20 - ta} = ${z(P)}${e('W')}`], ['Am Tag', `E = P \\cdot 24${e('h')} = ${z((P * 24) / 1e3)}${e('kWh')}`]],
    };
  },
  'th-ideal-gas': ({ aus }) => {
    const [V, p, T] = [aus([5, 10, 12, 50]), aus([20, 100, 200]), aus([15, 20, 25])];
    return {
      titel: 'Gas in der Flasche',
      text: `In einer Flasche mit ${V} L steht Luft unter ${p} bar bei ${T} °C. Wie viele Mol sind das? Wie groß wäre das Volumen bei 1 bar und gleicher Temperatur?`,
      schritte: [['Umrechnen', `V = ${z(V / 1e3)}${e('m³')}, \\quad p = ${z(p * 1e5)}${e('Pa')}, \\quad T = ${T + 273}${e('K')}`], ['Stoffmenge', `n = \\frac{p \\cdot V}{R \\cdot T} = \\frac{${z(p * 1e5)} \\cdot ${z(V / 1e3)}}{8{,}31 \\cdot ${T + 273}} = ${z((p * 1e5 * V) / 1e3 / (8.314 * (T + 273)))}${e('mol')}`], ['Gleiche Temperatur', `p_1 \\cdot V_1 = p_2 \\cdot V_2 \\Rightarrow V_2 = ${p * V}${e('L')}`]],
    };
  },
  'th-pv-process': ({ aus }) => {
    const [Q, p, V] = [aus([400, 600, 800, 1000]), aus([1, 1.5, 2]), aus([1, 2])];
    const W = p * 1e5 * V * 1e-3;
    return {
      titel: 'Erster Hauptsatz',
      text: `Ein Gas nimmt ${Q} J Wärme auf und dehnt sich bei ${n(p)} bar um ${V} L aus. Wie viel Arbeit gibt es ab, und wie ändert sich seine innere Energie?`,
      schritte: [['Arbeit', `W = -p \\cdot \\Delta V = -${z(p * 1e5)} \\cdot ${z(V / 1e3)} = -${W}${e('J')}`], ['Innere Energie', `\\Delta U = Q + W = ${Q} - ${W} = ${Q - W}${e('J')}`]],
    };
  },
  'th-heat-pump': ({ aus }) => {
    const [Q, warm, kalt, g] = [aus([40, 60, 80]), aus([35, 45, 55]), aus([-5, 0, 5]), aus([45, 50])];
    const max = (warm + 273) / (warm - kalt);
    const cop = (max * g) / 100;
    return {
      titel: 'Strom für die Wärmepumpe',
      text: `Ein Haus braucht am Tag ${Q} kWh Wärme. Die Wärmepumpe heizt mit ${warm} °C, draußen sind ${grad(kalt)}. Sie erreicht ${g} % der besten Leistungszahl. Wie viel Strom braucht sie?`,
      schritte: [['Beste Leistungszahl', `\\varepsilon_{max} = \\frac{T_{warm}}{T_{warm} - T_{kalt}} = \\frac{${warm + 273}}{${warm - kalt}} = ${z(max)}`], ['Wirklich', `\\varepsilon = ${z(g / 100)} \\cdot ${z(max)} = ${z(cop)}`], ['Strom', `W = \\frac{Q}{\\varepsilon} = ${z(Q / cop)}${e('kWh')}`]],
    };
  },
  'th-entropy': ({ aus }) => {
    const [Q, warm, kalt] = [aus([600, 1200, 2400]), aus([400, 500, 600]), aus([200, 240, 300])];
    return {
      titel: 'Entropie beim Wärmefluss',
      text: `${Q} J Wärme fließen von einem Körper mit ${warm} K zu einem mit ${kalt} K. Beide sind so groß, dass sich ihre Temperatur kaum ändert. Wie viel Entropie entsteht?`,
      schritte: [['Heißer Körper', `\\Delta S_1 = -\\frac{${Q}}{${warm}} = -${z(Q / warm)}${e('J/K')}`], ['Kalter Körper', `\\Delta S_2 = \\frac{${Q}}{${kalt}} = ${z(Q / kalt)}${e('J/K')}`], ['Zusammen', `\\Delta S = ${z(Q / kalt - Q / warm)}${e('J/K')}`]],
    };
  },
  'th-blackbody': ({ aus }) => {
    const [name, l] = aus([['Sirius', 292], ['Wega', 302], ['Arktur', 676], ['Beteigeuze', 806]] as const);
    const T = 2.898e-3 / (l * 1e-9);
    return {
      titel: 'Temperatur eines Sterns',
      text: `Der Stern ${name} strahlt bei ${l} nm am stärksten. Wie heiß ist seine Oberfläche? Wie viel Leistung strahlt jeder Quadratmeter ab?`,
      schritte: [['Verschiebungsgesetz', `T = \\frac{b}{\\lambda_{max}} = \\frac{2{,}898 \\cdot 10^{-3}}{${l} \\cdot 10^{-9}} = ${z(T)}${e('K')}`], ['Leistung', `\\frac{P}{A} = \\sigma \\cdot T^4 = 5{,}67 \\cdot 10^{-8} \\cdot (${z(T)})^4 = ${z((5.670374e-8 * T ** 4) / 1e6)}${e('MW/m²')}`]],
    };
  },
  'th-greenhouse': ({ aus }) => {
    const [name, S, a] = aus([['Der Mars', 586, 0.25], ['Die Venus', 2601, 0.76], ['Der Mond', 1361, 0.11]] as const);
    const T = ((S * (1 - a)) / (4 * 5.670374e-8)) ** 0.25;
    return {
      titel: 'Temperatur ohne Treibhauseffekt',
      text: `${name} bekommt ${S} W/m² von der Sonne und wirft ${Math.round(a * 100)} % davon zurück. Welche mittlere Temperatur ergibt sich ohne Treibhauseffekt?`,
      schritte: [['Gleichgewicht', '(1 - \\alpha) \\cdot S_0 = 4 \\cdot \\sigma \\cdot T^4'], ['Nach T', `T = \\left(\\frac{${z(1 - a)} \\cdot ${S}}{4 \\cdot 5{,}67 \\cdot 10^{-8}}\\right)^{\\frac{1}{4}} = ${z(T)}${e('K')}`], ['In Celsius', `\\vartheta = ${z(T)} - 273 = ${z(Math.round(T) - 273)}${e('°C')}`]],
    };
  },
};
export const PHYSIK_AUFGABEN: readonly string[] = Object.keys(BAU);

export function physikAufgabe(id: string, zufall: Zufall = Math.random): Vorschlag[] {
  const bau = BAU[id];
  if (!bau) return [];
  const { titel, text, schritte } = bau({ aus: (l) => l[Math.floor(zufall() * l.length)] });
  return [{ titel, stufe: 'Klausur', text, loesung: schritte.map(([label, latex]) => ({ label, latex })) }];
}
