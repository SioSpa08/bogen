/** Vorschläge für Unterrichtsreihen. Jede Stunde hat genau einen Versuch und ein Ziel. */
export interface SeriesLesson {
  experimentId: string;
  title: string;
  /** Was die Klasse am Ende kann oder weiß. */
  goal: string;
}

export interface TeachingSeries {
  id: string;
  title: string;
  level: 'Mittelstufe' | 'EF' | 'Q1' | 'Q2';
  /** Die Frage, die sich durch die ganze Reihe zieht. */
  question: string;
  lessons: readonly SeriesLesson[];
}

export const TEACHING_SERIES: readonly TeachingSeries[] = [
  {
    id: 'ms-kraft',
    title: 'Bewegung und Kraft',
    level: 'Mittelstufe',
    question: 'Was ändert eigentlich eine Bewegung?',
    lessons: [
      { experimentId: 'found-uniform-motion', title: 'Was ist Tempo?', goal: 'Tempo als Steigung im s-t-Diagramm ablesen und mit dem Dreieck rechnen.' },
      { experimentId: 'found-hooke', title: 'Kräfte messen', goal: 'Kraft und Dehnung sind proportional, die Federkonstante aus Messwerten bestimmen.' },
      { experimentId: 'found-forces-3d', title: 'Kräfte zusammensetzen', goal: 'Zwei Kräfte zeichnerisch zu einer Gesamtkraft addieren.' },
      { experimentId: 'found-lever-torque', title: 'Der Hebel', goal: 'Das Gleichgewicht mit Kraft mal Hebelarm vorhersagen.' },
      { experimentId: 'found-energy-skate', title: 'Energie umwandeln', goal: 'Lage- und Bewegungsenergie als Balken verfolgen.' },
    ],
  },
  {
    id: 'ms-strom',
    title: 'Der Stromkreis',
    level: 'Mittelstufe',
    question: 'Was treibt den Strom an, und was bremst ihn?',
    lessons: [
      { experimentId: 'found-current', title: 'Strom fließt im Kreis', goal: 'Geschlossener Kreis, Unterbrechung und Kurzschluss unterscheiden.' },
      { experimentId: 'found-ohm-water', title: 'Spannung, Strom, Widerstand', goal: 'Das Ohmsche Gesetz mit dem Wassermodell erklären und damit rechnen.' },
      { experimentId: 'found-circuit-2d', title: 'Reihe und Parallel', goal: 'Messgeräte richtig anschließen und Teilspannungen vorhersagen.' },
      { experimentId: 'found-magnet', title: 'Strom macht Magnetfeld', goal: 'Das Feld einer Spule beschreiben und verstärken.' },
    ],
  },
  {
    id: 'ef-mechanik',
    title: 'Von der Bewegung zur Kraft',
    level: 'EF',
    question: 'Warum fällt ein geworfener Ball auf einer Parabel?',
    lessons: [
      { experimentId: 'ef-track', title: 'Gleichmäßig schneller', goal: 'a = F/m aus der Messung am Wagen begründen.' },
      { experimentId: 'ef-fall', title: 'Freier Fall', goal: 'Erklären, warum die Masse im Vakuum keine Rolle spielt.' },
      { experimentId: 'ef-throw', title: 'Der Wurf', goal: 'Waagerechte und senkrechte Bewegung getrennt betrachten.' },
      { experimentId: 'ef-incline', title: 'Schiefe Ebene', goal: 'Gewichtskraft zerlegen und Reibung einbeziehen.' },
      { experimentId: 'cap-car-highway', title: 'Alles zusammen: Autofahrt', goal: 'Bremsweg und Kurvenfahrt mit Kräften und Energie erklären.' },
    ],
  },
  {
    id: 'ef-erhaltung',
    title: 'Energie und Impuls',
    level: 'EF',
    question: 'Was bleibt gleich, wenn sich alles ändert?',
    lessons: [
      { experimentId: 'found-energy-skate', title: 'Energie zählen', goal: 'Den Energieerhaltungssatz mit und ohne Reibung anwenden.' },
      { experimentId: 'ef-collision', title: 'Stöße', goal: 'Elastische und unelastische Stöße mit der Impulserhaltung vergleichen.' },
      { experimentId: 'app-crumple-zone', title: 'Warum Knautschzonen retten', goal: 'Mit Kraft mal Zeit gleich Impulsänderung argumentieren.' },
      { experimentId: 'ef-looping', title: 'Looping', goal: 'Die Mindesthöhe aus Energie und Zentripetalkraft herleiten.' },
    ],
  },
  {
    id: 'ef-weltall',
    title: 'Himmelskörper und Raumzeit',
    level: 'EF',
    question: 'Warum fällt der Mond nicht herunter?',
    lessons: [
      { experimentId: 'ef-circle-kepler', title: 'Ständig fallen', goal: 'Umlaufbahnen aus der Gravitationskraft erklären.' },
      { experimentId: 'ef-cavendish', title: 'Die Erde wiegen', goal: 'Verstehen, wie man G und damit die Erdmasse bestimmt.' },
      { experimentId: 'ast-rocket', title: 'Ins All kommen', goal: 'Rückstoß und Stufenprinzip begründen.' },
      { experimentId: 'ef-lightclock', title: 'Bewegte Uhren', goal: 'Die Zeitdilatation geometrisch herleiten.' },
    ],
  },
  {
    id: 'q1-felder',
    title: 'Elektronen in Feldern',
    level: 'Q1',
    question: 'Wie lenkt man etwas, das man nicht sehen kann?',
    lessons: [
      { experimentId: 'em-coulomb', title: 'Das elektrische Feld', goal: 'Feldlinien deuten und Feldstärke als Kraft pro Ladung erklären.' },
      { experimentId: 'em-capacitor', title: 'Homogenes Feld', goal: 'Zusammenhang von U, d, E und C am Plattenkondensator anwenden.' },
      { experimentId: 'em-millikan', title: 'Die kleinste Ladung', goal: 'Aus dem Schwebezustand auf e schließen.' },
      { experimentId: 'em-braun', title: 'Ablenkung im E-Feld', goal: 'Die Parabel mit dem waagerechten Wurf vergleichen.' },
      { experimentId: 'em-leiterschaukel', title: 'Kraft im Magnetfeld', goal: 'Die Richtung der Lorentzkraft mit der Drei-Finger-Regel bestimmen.' },
      { experimentId: 'em-fadenstrahl', title: 'Kreisbahn', goal: 'e/m aus Radius, Spannung und Feldstärke berechnen.' },
      { experimentId: 'em-mass-spec', title: 'Anwendung: Massen trennen', goal: 'Geschwindigkeitsfilter und Trennung nach Masse kombinieren.' },
    ],
  },
  {
    id: 'q1-induktion',
    title: 'Induktion',
    level: 'Q1',
    question: 'Wie wird aus Bewegung Strom?',
    lessons: [
      { experimentId: 'em-hall-coil', title: 'Magnetfelder messen', goal: 'Die Hallspannung als Kräftegleichgewicht erklären.' },
      { experimentId: 'em-induction', title: 'Spannung durch Flussänderung', goal: 'Das Induktionsgesetz an Schleife und Generator anwenden.' },
      { experimentId: 'em-thomson-ring', title: 'Lenzsche Regel', goal: 'Die Richtung des Induktionsstroms begründen.' },
      { experimentId: 'em-transformer', title: 'Strom über weite Wege', goal: 'Erklären, warum Fernleitungen Hochspannung brauchen.' },
      { experimentId: 'app-induction-cooktop', title: 'Anwendung: Kochfeld', goal: 'Wirbelströme als erwünschte Wärmequelle beschreiben.' },
    ],
  },
  {
    id: 'q1-wellen',
    title: 'Schwingungen und Wellen',
    level: 'Q1',
    question: 'Wie kann Licht plus Licht Dunkelheit ergeben?',
    lessons: [
      { experimentId: 'wave-pendulum', title: 'Harmonische Schwingung', goal: 'Von der Rückstellkraft zur Differentialgleichung kommen.' },
      { experimentId: 'wave-pohl', title: 'Resonanz', goal: 'Resonanzkurve und Phasenverschiebung deuten.' },
      { experimentId: 'wave-oscillator', title: 'Elektrischer Schwingkreis', goal: 'Die Analogie zum Federpendel tabellarisch ausarbeiten.' },
      { experimentId: 'wave-ripple', title: 'Wasserwellen überlagern', goal: 'Bedingungen für Verstärkung und Auslöschung über den Gangunterschied formulieren.' },
      { experimentId: 'wave-optics', title: 'Doppelspalt und Gitter', goal: 'Die Wellenlänge aus dem Interferenzmuster bestimmen.' },
      { experimentId: 'wave-michelson', title: 'Messen mit Licht', goal: 'Weglängen aus dem Wechsel der Ringe bestimmen.' },
    ],
  },
  {
    id: 'q2-quanten',
    title: 'Quantenphysik',
    level: 'Q2',
    question: 'Ist Licht nun Welle oder Teilchen?',
    lessons: [
      { experimentId: 'q-photo', title: 'Licht in Portionen', goal: 'Die Einsteinsche Gleichung aus der Gegenspannung ableiten.' },
      { experimentId: 'q-xray', title: 'Umkehrung: Röntgenlicht', goal: 'Die kurzwellige Grenze mit der Energieerhaltung erklären.' },
      { experimentId: 'q-bragg', title: 'Elektronen als Wellen', goal: 'Die De-Broglie-Wellenlänge aus Beugungsringen bestimmen.' },
      { experimentId: 'q-doubleslit', title: 'Einzelne Teilchen am Doppelspalt', goal: 'Zufall im Einzelfall und Muster in der Menge unterscheiden.' },
      { experimentId: 'q-machzehnder', title: 'Welcher Weg?', goal: 'Komplementarität am Interferometer begründen.' },
    ],
  },
  {
    id: 'q2-atom',
    title: 'Atom und Kern',
    level: 'Q2',
    question: 'Woher kennt jedes Element seine eigenen Farben?',
    lessons: [
      { experimentId: 'nuc-rutherford', title: 'Das Atom ist fast leer', goal: 'Aus der Streuung auf einen kleinen Kern schließen.' },
      { experimentId: 'nuc-bohr', title: 'Energiestufen', goal: 'Spektrallinien als Übergänge berechnen.' },
      { experimentId: 'nuc-franck-hertz', title: 'Stufen mit Elektronen nachweisen', goal: 'Die Strom-Spannungs-Kurve deuten.' },
      { experimentId: 'nuc-radiation', title: 'Strahlungsarten', goal: 'Alpha, Beta und Gamma an Ablenkung und Reichweite unterscheiden.' },
      { experimentId: 'nuc-decay', title: 'Zerfallsgesetz', goal: 'Halbwertszeit bestimmen und den Zufall dahinter erklären.' },
      { experimentId: 'nuc-fission', title: 'Energie aus dem Kern', goal: 'Den Massendefekt berechnen und Kettenreaktionen beurteilen.' },
    ],
  },
];
