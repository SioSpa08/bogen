import type { DomainId } from './catalogTypes';

/**
 * Formeldreiecke: oben steht das Produkt, unten stehen die beiden Faktoren.
 * Funktioniert ausschließlich für Gleichungen der Form  oben = links · rechts.
 */
export interface TriangleQuantity {
  /** LaTeX-Symbol, z. B. `F_{\\text{G}}` */
  tex: string;
  name: string;
  /** Einheit im Klartext, wie sie im Rechner steht. */
  unit: string;
  example: number;
}

export interface FormulaTriangle {
  id: string;
  title: string;
  domain: DomainId;
  top: TriangleQuantity;
  left: TriangleQuantity;
  right: TriangleQuantity;
  /** Merkspruch */
  mnemonic: string;
  /** Warum ist das ein Produkt? */
  why: string;
  /** Alltagsbeispiel zum Nachrechnen */
  everyday: string;
  /** Wo die Formel nicht mehr gilt. */
  limit?: string;
  experiments: string[];
}

export const TRIANGLES: readonly FormulaTriangle[] = [
  {
    id: 'svt',
    title: 'Geschwindigkeit',
    domain: 'ef',
    top: { tex: 's', name: 'Strecke', unit: 'm', example: 100 },
    left: { tex: 'v', name: 'Geschwindigkeit', unit: 'm/s', example: 5 },
    right: { tex: 't', name: 'Zeit', unit: 's', example: 20 },
    mnemonic: 'Oben der Weg, unten Tempo und Zeit.',
    why: 'Jede Sekunde kommt gleich viel Strecke dazu. Also nimmst du die Strecke pro Sekunde so oft, wie Sekunden vergehen.',
    everyday: 'Mit dem Rad 5 m/s, 20 Sekunden lang: 100 m.',
    limit: 'Nur bei gleichbleibendem Tempo. Wird etwas schneller oder langsamer, bekommst du die Durchschnittsgeschwindigkeit.',
    experiments: ['found-uniform-motion', 'ef-track'],
  },
  {
    id: 'vat',
    title: 'Beschleunigung',
    domain: 'ef',
    top: { tex: '\\Delta v', name: 'Tempoänderung', unit: 'm/s', example: 28 },
    left: { tex: 'a', name: 'Beschleunigung', unit: 'm/s²', example: 3.5 },
    right: { tex: 't', name: 'Zeit', unit: 's', example: 8 },
    mnemonic: 'Beschleunigung ist Tempo pro Sekunde.',
    why: 'Jede Sekunde kommt gleich viel Tempo dazu. Dasselbe Muster wie bei Weg und Geschwindigkeit, nur eine Stufe höher.',
    everyday: 'Ein Auto von 0 auf 100 km/h (28 m/s) in 8 Sekunden: 3,5 m/s².',
    limit: 'Nur bei gleichbleibender Beschleunigung.',
    experiments: ['ef-track', 'ef-fall'],
  },
  {
    id: 'fma',
    title: 'Kraft und Beschleunigung',
    domain: 'ef',
    top: { tex: 'F', name: 'Kraft', unit: 'N', example: 60 },
    left: { tex: 'm', name: 'Masse', unit: 'kg', example: 20 },
    right: { tex: 'a', name: 'Beschleunigung', unit: 'm/s²', example: 3 },
    mnemonic: 'Mehr Masse oder schneller schneller: mehr Kraft.',
    why: 'Doppelte Masse heißt doppelt so viel, das träge ist. Doppelte Beschleunigung heißt doppelt so viel Änderung. Beides kostet doppelte Kraft.',
    everyday: 'Einen 20-kg-Einkaufswagen mit 3 m/s² anschieben: 60 N.',
    limit: 'F ist die Summe aller Kräfte, nicht nur die, mit der du schiebst.',
    experiments: ['ef-track', 'ef-incline', 'found-forces-3d'],
  },
  {
    id: 'fgmg',
    title: 'Gewichtskraft',
    domain: 'ef',
    top: { tex: 'F_{\\text{G}}', name: 'Gewichtskraft', unit: 'N', example: 589 },
    left: { tex: 'm', name: 'Masse', unit: 'kg', example: 60 },
    right: { tex: 'g', name: 'Ortsfaktor', unit: 'N/kg', example: 9.81 },
    mnemonic: 'Masse bleibt, Gewicht reist mit.',
    why: 'Jedes Kilogramm wird mit rund 10 N gezogen. Auf dem Mond sind es nur 1,6 N, deine Masse ist dort aber dieselbe.',
    everyday: '60 kg wiegen auf der Erde 589 N, auf dem Mond nur 97 N.',
    experiments: ['ef-fall', 'ef-incline'],
  },
  {
    id: 'fds',
    title: 'Hookesches Gesetz',
    domain: 'ef',
    top: { tex: 'F', name: 'Kraft', unit: 'N', example: 4 },
    left: { tex: 'D', name: 'Federkonstante', unit: 'N/m', example: 40 },
    right: { tex: 's', name: 'Dehnung', unit: 'm', example: 0.1 },
    mnemonic: 'D wie „dick“: großes D, harte Feder.',
    why: 'Jeder Zentimeter Dehnung kostet gleich viel zusätzliche Kraft, weil jede Windung sich gleich weit verbiegt.',
    everyday: 'Eine Feder mit 40 N/m um 10 cm dehnen: 4 N, also etwa 400 g dranhängen.',
    limit: 'Nur bis zur Elastizitätsgrenze. Danach bleibt die Feder verbogen.',
    experiments: ['found-hooke', 'wave-pendulum'],
  },
  {
    id: 'mfr',
    title: 'Drehmoment und Hebel',
    domain: 'ef',
    top: { tex: 'M', name: 'Drehmoment', unit: 'N·m', example: 60 },
    left: { tex: 'F', name: 'Kraft', unit: 'N', example: 200 },
    right: { tex: 'r', name: 'Hebelarm', unit: 'm', example: 0.3 },
    mnemonic: 'Langer Hebel, wenig Kraft.',
    why: 'Weiter außen legt die Hand beim Drehen mehr Weg zurück. Für dieselbe Arbeit genügt deshalb weniger Kraft.',
    everyday: 'Radmutter mit 30-cm-Schlüssel und 200 N: 60 N·m.',
    limit: 'Der Hebelarm wird senkrecht zur Kraft gemessen.',
    experiments: ['found-lever-torque', 'ef-rotation'],
  },
  {
    id: 'wfs',
    title: 'Arbeit',
    domain: 'ef',
    top: { tex: 'W', name: 'Arbeit', unit: 'J', example: 150 },
    left: { tex: 'F', name: 'Kraft', unit: 'N', example: 50 },
    right: { tex: 's', name: 'Weg', unit: 'm', example: 3 },
    mnemonic: 'Wer nicht vorankommt, arbeitet nicht.',
    why: 'Doppelt so weit schieben kostet doppelt so viel Energie, doppelt so fest schieben auch.',
    everyday: 'Eine Kiste mit 50 N drei Meter schieben: 150 J.',
    limit: 'Nur die Kraft in Bewegungsrichtung zählt. Sonst kommt ein Kosinus dazu.',
    experiments: ['found-energy-skate', 'ef-incline'],
  },
  {
    id: 'wpt',
    title: 'Leistung',
    domain: 'ef',
    top: { tex: 'W', name: 'Energie', unit: 'J', example: 3000 },
    left: { tex: 'P', name: 'Leistung', unit: 'W', example: 50 },
    right: { tex: 't', name: 'Zeit', unit: 's', example: 60 },
    mnemonic: 'Leistung ist Arbeit gegen die Uhr.',
    why: 'Leistung sagt, wie viel Energie pro Sekunde fließt. Mal Sekunden ergibt die gesamte Energie.',
    everyday: 'Treppe hoch in 60 s mit 50 W: 3000 J. Dieselbe Treppe in 30 s braucht 100 W.',
    experiments: ['cap-car-highway', 'cap-wind-turbine'],
  },
  {
    id: 'pmv',
    title: 'Impuls',
    domain: 'ef',
    top: { tex: 'p', name: 'Impuls', unit: 'kg·m/s', example: 1.2 },
    left: { tex: 'm', name: 'Masse', unit: 'kg', example: 0.4 },
    right: { tex: 'v', name: 'Geschwindigkeit', unit: 'm/s', example: 3 },
    mnemonic: 'Impuls ist Wucht: viel Masse oder viel Tempo.',
    why: 'Zwei gleiche Wagen haben zusammen doppelt so viel Schwung wie einer, ein doppelt so schneller ebenfalls.',
    everyday: 'Fußball, 0,4 kg, 3 m/s: 1,2 kg·m/s.',
    experiments: ['ef-collision', 'ast-rocket'],
  },
  {
    id: 'mrhov',
    title: 'Dichte',
    domain: 'aero',
    top: { tex: 'm', name: 'Masse', unit: 'kg', example: 7.9 },
    left: { tex: '\\rho', name: 'Dichte', unit: 'kg/dm³', example: 7.9 },
    right: { tex: 'V', name: 'Volumen', unit: 'dm³', example: 1 },
    mnemonic: 'Dichte: Wie viel steckt in einem Würfel?',
    why: 'Die Dichte ist die Masse von einem Liter. Mal Anzahl der Liter ergibt die gesamte Masse.',
    everyday: 'Ein Liter Wasser wiegt 1 kg, ein Liter Eisen 7,9 kg.',
    experiments: ['fluid-archimedes'],
  },
  {
    id: 'fpa',
    title: 'Druck',
    domain: 'aero',
    top: { tex: 'F', name: 'Kraft', unit: 'N', example: 600 },
    left: { tex: 'p', name: 'Druck', unit: 'Pa', example: 15000 },
    right: { tex: 'A', name: 'Fläche', unit: 'm²', example: 0.04 },
    mnemonic: 'Kleine Fläche, großer Druck: der Stöckelschuh.',
    why: 'Druck ist Kraft auf einem Quadratmeter. Auf mehr Fläche wirkt derselbe Druck mit mehr Kraft.',
    everyday: '600 N auf zwei Schuhsohlen (0,04 m²): 15 000 Pa. Auf einem Absatz von 1 cm² sind es 6 Millionen.',
    experiments: ['fluid-archimedes', 'th-ideal-gas'],
  },
  {
    id: 'uri',
    title: 'Ohmsches Gesetz',
    domain: 'if1',
    top: { tex: 'U', name: 'Spannung', unit: 'V', example: 12 },
    left: { tex: 'R', name: 'Widerstand', unit: 'Ω', example: 60 },
    right: { tex: 'I', name: 'Stromstärke', unit: 'A', example: 0.2 },
    mnemonic: 'URI wie der Kanton: U = R · I.',
    why: 'Wie bei Wasser im Schlauch: Mehr Druck schiebt mehr durch, ein engerer Schlauch lässt weniger durch.',
    everyday: '12-V-Lämpchen mit 60 Ω: 0,2 A.',
    limit: 'Gilt nur, wenn R konstant ist. Glühlampe und Diode halten sich nicht daran.',
    experiments: ['found-ohm-water', 'found-current', 'found-circuit-2d'],
  },
  {
    id: 'pui',
    title: 'Elektrische Leistung',
    domain: 'if1',
    top: { tex: 'P', name: 'Leistung', unit: 'W', example: 2300 },
    left: { tex: 'U', name: 'Spannung', unit: 'V', example: 230 },
    right: { tex: 'I', name: 'Stromstärke', unit: 'A', example: 10 },
    mnemonic: 'PUI: P = U · I, puh, ist das warm.',
    why: 'Spannung ist Energie pro Ladung, Strom ist Ladung pro Sekunde. Zusammen ergibt das Energie pro Sekunde.',
    everyday: 'Föhn mit 2300 W an 230 V: 10 A.',
    experiments: ['found-ohm-water', 'em-transformer', 'cap-powergrid'],
  },
  {
    id: 'qit',
    title: 'Ladung und Strom',
    domain: 'if1',
    top: { tex: 'Q', name: 'Ladung', unit: 'C', example: 120 },
    left: { tex: 'I', name: 'Stromstärke', unit: 'A', example: 2 },
    right: { tex: 't', name: 'Zeit', unit: 's', example: 60 },
    mnemonic: 'Strom ist Ladung pro Sekunde.',
    why: 'Wie Wasser: Liter pro Sekunde mal Sekunden ergibt Liter.',
    everyday: 'Handy laden mit 2 A, eine Minute: 120 C.',
    experiments: ['found-current', 'em-rc-rl'],
  },
  {
    id: 'qcu',
    title: 'Kondensator',
    domain: 'if1',
    top: { tex: 'Q', name: 'Ladung', unit: 'C', example: 0.012 },
    left: { tex: 'C', name: 'Kapazität', unit: 'F', example: 0.001 },
    right: { tex: 'U', name: 'Spannung', unit: 'V', example: 12 },
    mnemonic: 'Kuh gleich Kuh: Q = C · U.',
    why: 'Mehr Spannung drückt mehr Ladung auf die Platten. C sagt, wie viel pro Volt draufpasst.',
    everyday: '1 mF an 12 V speichert 12 mC.',
    experiments: ['em-capacitor', 'em-rc-rl'],
  },
  {
    id: 'ued',
    title: 'Feld im Plattenkondensator',
    domain: 'if1',
    top: { tex: 'U', name: 'Spannung', unit: 'V', example: 200 },
    left: { tex: 'E', name: 'Feldstärke', unit: 'V/m', example: 10000 },
    right: { tex: 'd', name: 'Plattenabstand', unit: 'm', example: 0.02 },
    mnemonic: 'Spannung ist Höhe, Feld ist Steigung.',
    why: 'Das Feld ist überall gleich stark. Spannung sammelt sich also gleichmäßig über die Strecke an, wie Höhenmeter auf einer Rampe.',
    everyday: '200 V auf 2 cm: 10 000 V/m.',
    limit: 'Nur im homogenen Feld zwischen den Platten, nicht am Rand und nicht bei Punktladungen.',
    experiments: ['em-capacitor', 'em-millikan', 'em-braun'],
  },
  {
    id: 'fqe',
    title: 'Kraft im E-Feld',
    domain: 'if1',
    top: { tex: 'F_{\\text{el}}', name: 'elektrische Kraft', unit: 'N', example: 0.002 },
    left: { tex: 'q', name: 'Ladung', unit: 'C', example: 2e-7 },
    right: { tex: 'E', name: 'Feldstärke', unit: 'N/C', example: 10000 },
    mnemonic: 'Wie Fg = m · g, nur mit Ladung statt Masse.',
    why: 'Das Feld sagt, wie viel Kraft auf jedes Coulomb wirkt. Doppelte Ladung spürt doppelt so viel.',
    everyday: 'Geladenes Kügelchen mit 200 nC in 10 000 N/C: 2 mN.',
    experiments: ['em-coulomb', 'em-millikan', 'em-braun'],
  },
  {
    id: 'clf',
    title: 'Wellen',
    domain: 'if2',
    top: { tex: 'c', name: 'Ausbreitungstempo', unit: 'm/s', example: 340 },
    left: { tex: '\\lambda', name: 'Wellenlänge', unit: 'm', example: 0.773 },
    right: { tex: 'f', name: 'Frequenz', unit: 'Hz', example: 440 },
    mnemonic: 'Schrittlänge mal Schritte pro Sekunde.',
    why: 'Die Welle kommt pro Schwingung um eine Wellenlänge voran. Mal Schwingungen pro Sekunde ergibt das Tempo.',
    everyday: 'Kammerton a, 440 Hz, in Luft: Wellenlänge 77 cm.',
    experiments: ['found-wave-basics', 'wave-ripple', 'app-em-wave-3d'],
  },
  {
    id: 'tnt',
    title: 'Schwingungsdauer messen',
    domain: 'if2',
    top: { tex: 't', name: 'gesamte Zeit', unit: 's', example: 20 },
    left: { tex: 'n', name: 'Anzahl Schwingungen', unit: '', example: 10 },
    right: { tex: 'T', name: 'Schwingungsdauer', unit: 's', example: 2 },
    mnemonic: 'Zehn stoppen, durch zehn teilen.',
    why: 'Jede Schwingung dauert gleich lang. Misst man zehn auf einmal, wird der Fehler beim Drücken der Stoppuhr auf zehn verteilt.',
    everyday: '10 Schwingungen in 20 s: T = 2 s, Frequenz 0,5 Hz.',
    experiments: ['wave-pendulum'],
  },
  {
    id: 'lgt',
    title: 'Fadenpendel',
    domain: 'if2',
    top: { tex: 'l', name: 'Fadenlänge', unit: 'm', example: 0.994 },
    left: { tex: '\\left(\\frac{T}{2\\pi}\\right)^{2}', name: 'Dauer-Term (T/2π)²', unit: 's²', example: 0.1013 },
    right: { tex: 'g', name: 'Ortsfaktor', unit: 'm/s²', example: 9.81 },
    mnemonic: 'Vierfache Länge, doppelte Dauer. Die Masse fehlt, weil sie egal ist.',
    why: 'Aus $T = 2\\pi\\sqrt{l/g}$ wird durch Teilen und Quadrieren ein Produkt. Erst dann passt es ins Dreieck. Für T selbst am Ende Wurzel ziehen und mal 2π nehmen.',
    everyday: 'Ein Pendel mit T = 2 s ist fast genau 1 m lang.',
    limit: 'Nur bei kleinen Auslenkungen, bis etwa 10 Grad.',
    experiments: ['wave-pendulum'],
  },
  {
    id: 'mdt',
    title: 'Federpendel',
    domain: 'if2',
    top: { tex: 'm', name: 'Masse', unit: 'kg', example: 1.013 },
    left: { tex: '\\left(\\frac{T}{2\\pi}\\right)^{2}', name: 'Dauer-Term (T/2π)²', unit: 's²', example: 0.02533 },
    right: { tex: 'D', name: 'Federkonstante', unit: 'N/m', example: 40 },
    mnemonic: 'Schwer schwingt langsam, hart schwingt schnell. g fehlt: Auf dem Mond schwingt es gleich.',
    why: 'Aus $T = 2\\pi\\sqrt{m/D}$ wird durch Teilen und Quadrieren ein Produkt. Es ist dasselbe Dreieck wie beim Fadenpendel, nur mit m statt l und D statt g.',
    everyday: '1 kg an einer Feder mit 40 N/m schwingt in genau 1 s.',
    experiments: ['wave-pendulum'],
  },
  {
    id: 'ehf',
    title: 'Photon',
    domain: 'if3',
    top: { tex: 'E', name: 'Photonenenergie', unit: 'J', example: 3.98e-19 },
    left: { tex: 'h', name: 'Planck-Konstante', unit: 'J·s', example: 6.626e-34 },
    right: { tex: 'f', name: 'Frequenz', unit: 'Hz', example: 6e14 },
    mnemonic: 'Blau hat mehr Energie als Rot.',
    why: 'Die Energie wächst im gleichen Verhältnis wie die Frequenz. Der Umrechnungsfaktor ist überall im Universum derselbe.',
    everyday: 'Ein grünes Photon trägt etwa 4 · 10⁻¹⁹ J.',
    experiments: ['q-photo', 'app-led-diode', 'nuc-bohr'],
  },
  {
    id: 'hlp',
    title: 'Materiewelle',
    domain: 'if3',
    top: { tex: 'h', name: 'Planck-Konstante', unit: 'J·s', example: 6.626e-34 },
    left: { tex: '\\lambda', name: 'Wellenlänge', unit: 'm', example: 2e-11 },
    right: { tex: 'p', name: 'Impuls', unit: 'kg·m/s', example: 3.313e-23 },
    mnemonic: 'h bleibt immer oben: großer Impuls, kurze Welle.',
    why: 'Wellenlänge mal Impuls ergibt immer dieselbe Zahl. Wird das eine größer, muss das andere kleiner werden.',
    everyday: 'Elektron mit 3600 V beschleunigt: Wellenlänge 20 pm, kleiner als ein Atom.',
    experiments: ['q-bragg', 'q-doubleslit', 'em-electron-microscope'],
  },
];

export const TRIANGLE_BY_ID: Readonly<Record<string, FormulaTriangle>> = Object.fromEntries(
  TRIANGLES.map((t) => [t.id, t])
);

export function getTrianglesFor(experimentId: string): FormulaTriangle[] {
  return TRIANGLES.filter((t) => t.experiments.includes(experimentId));
}

export type TrianglePart = 'top' | 'left' | 'right';

/** Berechnet die verdeckte Größe aus den beiden anderen; null, wenn durch null geteilt würde. */
export function solveTriangle(hidden: TrianglePart, a: number, b: number): number | null {
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  if (hidden === 'top') return a * b;
  // a ist hier immer die obere Größe, b der verbleibende Faktor.
  return b === 0 ? null : a / b;
}

/** Merkhilfen ohne Dreieck: kurze Regeln, die man oft braucht. */
export interface MemoryRule {
  title: string;
  rule: string;
  why: string;
  experimentId: string;
}

export const MEMORY_RULES: readonly MemoryRule[] = [
  {
    title: 'km/h in m/s',
    rule: 'Durch 3,6 teilen. Zurück: mal 3,6.',
    why: 'Eine Stunde hat 3600 Sekunden, ein Kilometer 1000 Meter. 3600 durch 1000 ist 3,6.',
    experimentId: 'found-uniform-motion',
  },
  {
    title: 'Doppeltes Tempo, vierfacher Bremsweg',
    rule: '$E_{\\text{kin}} = \\frac{1}{2} m v^2$: Tempo geht quadratisch ein.',
    why: 'Doppelt so schnell heißt viermal so viel Energie, und die Bremse schafft pro Meter immer gleich viel weg.',
    experimentId: 'cap-car-highway',
  },
  {
    title: 'Drei-Finger-Regel',
    rule: 'Rechte Hand: Daumen ist Ursache (Strom), Zeigefinger ist Vermittlung (Magnetfeld), Mittelfinger ist Wirkung (Kraft). Für Elektronen die linke Hand.',
    why: 'Die drei Richtungen stehen immer senkrecht aufeinander. Elektronen fließen entgegen der technischen Stromrichtung, darum die andere Hand.',
    experimentId: 'em-leiterschaukel',
  },
  {
    title: 'Lenzsche Regel',
    rule: 'Der Induktionsstrom wehrt sich immer gegen seine Ursache.',
    why: 'Würde er sie verstärken, bekäme man Energie aus dem Nichts.',
    experimentId: 'em-thomson-ring',
  },
  {
    title: 'Reihe und Parallel',
    rule: 'Reihe: gleicher Strom, Widerstände addieren. Parallel: gleiche Spannung, Ströme addieren.',
    why: 'In der Reihe gibt es nur einen Weg, da muss alles durch. Parallel hat der Strom mehrere Wege, also wird es leichter.',
    experimentId: 'found-circuit-2d',
  },
  {
    title: 'Interferenz',
    rule: 'Umweg eine ganze Welle: hell. Umweg eine halbe Welle: dunkel.',
    why: 'Nach einer ganzen Welle trifft Berg auf Berg, nach einer halben Berg auf Tal.',
    experimentId: 'wave-ripple',
  },
  {
    title: 'ROGGBIV',
    rule: 'Rot, Orange, Gelb, Grün, Blau, Indigo, Violett: von langer Welle zu kurzer, von wenig Energie zu viel.',
    why: 'Kürzere Welle heißt höhere Frequenz, und $E = h \\cdot f$.',
    experimentId: 'nuc-spectroscopy',
  },
  {
    title: 'Vorsilben in Tausenderschritten',
    rule: 'Kilo, Mega, Giga nach oben. Milli, Mikro, Nano, Piko nach unten. Jeder Schritt ist Faktor 1000.',
    why: 'Bei Flächen gilt der Schritt zweimal, bei Volumen dreimal: 1 m³ sind 1 000 000 cm³.',
    experimentId: 'found-hooke',
  },
];
