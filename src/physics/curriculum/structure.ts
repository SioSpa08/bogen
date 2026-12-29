import type { DomainId } from './catalogTypes';

/**
 * Didaktische Ordnung der Bibliothek: Fachbereich -> Kapitel -> Versuche in Lernreihenfolge.
 * Diese Datei ist die einzige Quelle für Reihenfolge, Kapitelnamen und Schwierigkeitsstufe.
 * Sie importiert bewusst nichts aus dem Katalog, damit dieser sich danach sortieren kann.
 */
export type ExperimentLevel = 'grund' | 'kern' | 'vertiefung' | 'anwendung' | 'komplett' | 'spezial';

export const LEVEL_META: Record<ExperimentLevel, { label: string; hint: string }> = {
  grund: { label: 'Grundlage', hint: 'Hier anfangen. Braucht kein Vorwissen aus der Oberstufe.' },
  kern: { label: 'Kernversuch', hint: 'Das musst du können. Klassiker aus dem Unterricht.' },
  vertiefung: { label: 'Vertiefung', hint: 'Für alle, die es genauer wissen wollen.' },
  anwendung: { label: 'Anwendung', hint: 'Dieselbe Physik in Technik und Alltag.' },
  komplett: { label: 'Alles zusammen', hint: 'Mehrere Themen spielen in einem System zusammen.' },
  spezial: { label: 'Spezialthema', hint: 'Über den Schulstoff hinaus.' },
};

export interface Chapter {
  id: string;
  domain: DomainId;
  title: string;
  /** Der eine Gedanke, der alle Versuche des Kapitels verbindet. */
  idea: string;
  items: ReadonlyArray<readonly [id: string, level: ExperimentLevel]>;
}

export const CHAPTERS: readonly Chapter[] = [
  // Mechanik
  {
    id: 'mech-bewegung',
    domain: 'ef',
    title: 'Bewegungen beschreiben',
    idea: 'Geschwindigkeit sagt, wie schnell sich der Ort ändert. Beschleunigung sagt, wie schnell sich die Geschwindigkeit ändert.',
    items: [
      ['found-uniform-motion', 'grund'],
      ['ef-track', 'kern'],
      ['ef-fall', 'kern'],
      ['ef-throw', 'kern'],
    ],
  },
  {
    id: 'mech-kraft',
    domain: 'ef',
    title: 'Kräfte und ihre Wirkung',
    idea: 'Eine Kraft ändert die Bewegung oder die Form. Heben sich alle Kräfte auf, bleibt alles, wie es ist.',
    items: [
      ['found-forces-3d', 'grund'],
      ['found-hooke', 'grund'],
      ['found-lever-torque', 'grund'],
      ['ef-incline', 'kern'],
    ],
  },
  {
    id: 'mech-erhaltung',
    domain: 'ef',
    title: 'Energie und Impuls',
    idea: 'Zwei Größen gehen nie verloren. Wer vorher und nachher vergleicht, kann Ergebnisse vorhersagen, ohne jede Einzelheit zu kennen.',
    items: [
      ['found-energy-skate', 'grund'],
      ['ef-collision', 'kern'],
      ['ef-looping', 'vertiefung'],
      ['app-crumple-zone', 'anwendung'],
    ],
  },
  {
    id: 'mech-drehung',
    domain: 'ef',
    title: 'Drehbewegungen',
    idea: 'Alles aus der geraden Bewegung kehrt beim Drehen wieder: aus Kraft wird Drehmoment, aus Impuls wird Drehimpuls.',
    items: [
      ['ef-rotation', 'vertiefung'],
      ['ef-gyroscope', 'vertiefung'],
      ['ef-coriolis', 'vertiefung'],
    ],
  },
  {
    id: 'mech-gravitation',
    domain: 'ef',
    title: 'Gravitation',
    idea: 'Dieselbe Kraft lässt den Apfel fallen und hält den Mond auf seiner Bahn. Doppelter Abstand bedeutet ein Viertel der Kraft.',
    items: [
      ['ef-circle-kepler', 'kern'],
      ['ef-cavendish', 'vertiefung'],
      ['ef-grav-potential', 'vertiefung'],
    ],
  },
  {
    id: 'mech-komplett',
    domain: 'ef',
    title: 'Alles zusammen: Mechanik',
    idea: 'Ein Auto braucht jedes Kapitel gleichzeitig: Beschleunigung, Reibung, Energie und Kurvenkräfte.',
    items: [
      ['cap-car-highway', 'komplett'],
      ['th-car-brake', 'spezial'],
    ],
  },
  // Relativität
  {
    id: 'rel-raumzeit',
    domain: 'rel',
    title: 'Raum und Zeit',
    idea: 'Licht ist für alle gleich schnell. Damit das stimmt, müssen Zeit und Länge vom Beobachter abhängen.',
    items: [
      ['ef-lightclock', 'kern'],
      ['rel-lorentz-muons', 'kern'],
      ['rel-minkowski', 'vertiefung'],
      ['app-gps-relativity', 'anwendung'],
    ],
  },
  {
    id: 'rel-energie',
    domain: 'rel',
    title: 'Energie und Masse',
    idea: 'Masse ist gespeicherte Energie. Je näher man an die Lichtgeschwindigkeit kommt, desto weniger bringt zusätzliche Energie an Tempo.',
    items: [['rel-energy-mass', 'kern']],
  },
  // Elektrizität & Magnetismus
  {
    id: 'em-stromkreis',
    domain: 'if1',
    title: 'Der Stromkreis',
    idea: 'Spannung treibt an, Strom fließt, Widerstand bremst. Ladung geht dabei nie verloren.',
    items: [
      ['found-ohm-water', 'grund'],
      ['found-current', 'grund'],
      ['found-circuit-2d', 'grund'],
      ['em-kirchhoff', 'vertiefung'],
    ],
  },
  {
    id: 'em-efeld',
    domain: 'if1',
    title: 'Elektrisches Feld',
    idea: 'Eine Ladung verändert den Raum um sich herum. Andere Ladungen spüren das als Kraft.',
    items: [
      ['em-coulomb', 'kern'],
      ['em-capacitor', 'kern'],
      ['em-millikan', 'kern'],
      ['em-rc-rl', 'kern'],
    ],
  },
  {
    id: 'em-bfeld',
    domain: 'if1',
    title: 'Magnetfeld',
    idea: 'Bewegte Ladung erzeugt ein Magnetfeld, und ein Magnetfeld wirkt auf bewegte Ladung. Die Kraft steht immer quer.',
    items: [
      ['found-magnet', 'grund'],
      ['em-leiterschaukel', 'kern'],
      ['em-hall-coil', 'kern'],
    ],
  },
  {
    id: 'em-teilchen',
    domain: 'if1',
    title: 'Teilchen in Feldern',
    idea: 'Das E-Feld macht schneller und lenkt auf Parabeln. Das B-Feld lenkt nur um und führt auf Kreise.',
    items: [
      ['em-braun', 'kern'],
      ['em-fadenstrahl', 'kern'],
      ['em-mass-spec', 'vertiefung'],
      ['em-cyclotron', 'kern'],
      ['em-electron-microscope', 'anwendung'],
    ],
  },
  {
    id: 'em-induktion',
    domain: 'if1',
    title: 'Induktion',
    idea: 'Ändert sich der magnetische Fluss, entsteht eine Spannung. Sie wehrt sich immer gegen die Änderung.',
    items: [
      ['em-induction', 'kern'],
      ['em-thomson-ring', 'kern'],
      ['em-transformer', 'kern'],
      ['em-bldc-motor', 'anwendung'],
      ['app-induction-cooktop', 'anwendung'],
      ['app-ice-brake', 'anwendung'],
    ],
  },
  {
    id: 'em-elektronik',
    domain: 'if1',
    title: 'Wechselstrom und Elektronik',
    idea: 'Mit wenigen Bauteilen lässt sich Strom filtern, gleichrichten und schalten. Daraus besteht jeder Computer.',
    items: [
      ['em-rlc-ac', 'vertiefung'],
      ['elec-pn-diode', 'vertiefung'],
      ['elec-transistor', 'vertiefung'],
      ['em-superconductor', 'vertiefung'],
    ],
  },
  {
    id: 'em-komplett',
    domain: 'if1',
    title: 'Alles zusammen: Elektrizität',
    idea: 'E-Auto, Stromnetz und Polarlicht: große Systeme aus Feldern, Strömen und Induktion.',
    items: [
      ['cap-ev-powertrain', 'komplett'],
      ['cap-powergrid', 'komplett'],
      ['cap-aurora', 'komplett'],
    ],
  },
  // Schwingungen & Wellen
  {
    id: 'wel-schwingung',
    domain: 'if2',
    title: 'Schwingungen',
    idea: 'Eine Kraft zurück zur Mitte und ein träger Körper genügen: Schon schwingt es, egal ob Pendel oder Stromkreis.',
    items: [
      ['wave-pendulum', 'kern'],
      ['wave-pohl', 'kern'],
      ['wave-coupled', 'vertiefung'],
      ['wave-oscillator', 'kern'],
    ],
  },
  {
    id: 'wel-wellen',
    domain: 'if2',
    title: 'Wellen verstehen',
    idea: 'Viele gekoppelte Schwinger ergeben eine Welle. Sie trägt Energie weiter, aber kein Material.',
    items: [
      ['found-wave-basics', 'grund'],
      ['wave-ripple', 'kern'],
      ['wave-standing-pol', 'kern'],
      ['wave-doppler', 'kern'],
    ],
  },
  {
    id: 'wel-schall',
    domain: 'if2',
    title: 'Schall',
    idea: 'Jeder Klang ist eine Summe einfacher Töne. Wer Wellen addieren kann, kann Klänge bauen oder auslöschen.',
    items: [
      ['wave-fourier', 'vertiefung'],
      ['app-anc-headphones', 'anwendung'],
    ],
  },
  {
    id: 'wel-strahlen',
    domain: 'if2',
    title: 'Licht als Strahl',
    idea: 'Solange alles viel größer als die Wellenlänge ist, läuft Licht geradeaus und knickt nur an Grenzflächen.',
    items: [
      ['found-optics-lens', 'grund'],
      ['wave-fiber-optics', 'anwendung'],
      ['wave-optical-instruments', 'vertiefung'],
    ],
  },
  {
    id: 'wel-licht',
    domain: 'if2',
    title: 'Licht als Welle',
    idea: 'Trifft Licht auf Strukturen in der Größe seiner Wellenlänge, zeigt es Interferenz. Der Umweg entscheidet zwischen hell und dunkel.',
    items: [
      ['wave-optics', 'kern'],
      ['wave-michelson', 'kern'],
      ['wave-thin-film', 'vertiefung'],
      ['app-em-wave-3d', 'vertiefung'],
      ['wave-brewster', 'vertiefung'],
    ],
  },
  {
    id: 'wel-komplett',
    domain: 'if2',
    title: 'Alles zusammen: Wellen',
    idea: 'Ein Interferometer, kilometergroß: So hört man schwarze Löcher zusammenstoßen.',
    items: [
      ['cap-ligo', 'komplett'],
      ['elec-nyquist', 'spezial'],
      ['elec-pid', 'spezial'],
    ],
  },
  // Quanten
  {
    id: 'qua-licht',
    domain: 'if3',
    title: 'Licht als Teilchen',
    idea: 'Licht gibt Energie nur in ganzen Portionen ab. Die Farbe bestimmt, wie groß eine Portion ist.',
    items: [
      ['q-photo', 'kern'],
      ['app-led-diode', 'anwendung'],
      ['q-xray', 'kern'],
      ['q-compton', 'vertiefung'],
      ['app-solar-led', 'anwendung'],
    ],
  },
  {
    id: 'qua-materie',
    domain: 'if3',
    title: 'Teilchen als Wellen',
    idea: 'Auch Elektronen zeigen Interferenz. Die Welle beschreibt, wo man sie wahrscheinlich findet.',
    items: [
      ['q-bragg', 'kern'],
      ['q-doubleslit', 'kern'],
      ['q-machzehnder', 'kern'],
    ],
  },
  {
    id: 'qua-zustand',
    domain: 'if3',
    title: 'Tunneln und Spin',
    idea: 'Aus der Wellennatur folgen Effekte, für die es im Alltag kein Vorbild gibt.',
    items: [
      ['q-tunnel', 'vertiefung'],
      ['q-stm', 'anwendung'],
      ['q-stern-gerlach', 'vertiefung'],
      ['q-bb84', 'spezial'],
    ],
  },
  // Atom & Kern
  {
    id: 'atm-huelle',
    domain: 'if4',
    title: 'Atommodell und Spektren',
    idea: 'Atome haben nur bestimmte Energiestufen. Jeder Sprung sendet oder verschluckt genau eine Farbe.',
    items: [
      ['nuc-rutherford', 'kern'],
      ['nuc-bohr', 'kern'],
      ['nuc-spectroscopy', 'kern'],
      ['nuc-franck-hertz', 'kern'],
      ['nuc-well', 'kern'],
      ['nuc-laser', 'vertiefung'],
    ],
  },
  {
    id: 'atm-radio',
    domain: 'if4',
    title: 'Radioaktivität',
    idea: 'Wann ein einzelner Kern zerfällt, ist reiner Zufall. Bei sehr vielen Kernen wird daraus ein genaues Gesetz.',
    items: [
      ['nuc-radiation', 'kern'],
      ['nuc-decay', 'kern'],
      ['nuc-cloud-chamber', 'vertiefung'],
    ],
  },
  {
    id: 'atm-energie',
    domain: 'if4',
    title: 'Kernenergie',
    idea: 'Mittelgroße Kerne sind am festesten gebunden. Wer sich ihnen nähert, setzt Energie frei, durch Spalten oder durch Verschmelzen.',
    items: [
      ['nuc-fission', 'kern'],
      ['nuc-fusion', 'kern'],
    ],
  },
  {
    id: 'atm-medizin',
    domain: 'if4',
    title: 'Elementarteilchen und Medizin',
    idea: 'Was als Grundlagenforschung begann, steht heute in jedem größeren Krankenhaus.',
    items: [
      ['nuc-standard-model', 'vertiefung'],
      ['app-mri-pet', 'anwendung'],
      ['app-mrt-scanner', 'anwendung'],
      ['cap-medical-imaging', 'komplett'],
      ['cap-cern-detector', 'komplett'],
    ],
  },
  // Thermodynamik
  {
    id: 'thm-teilchen',
    domain: 'thermo',
    title: 'Temperatur und Teilchen',
    idea: 'Temperatur ist Bewegung im Kleinen. Druck, Schmelzen und Wärmeleitung folgen daraus.',
    items: [
      ['found-heat-conduction', 'grund'],
      ['th-ideal-gas', 'kern'],
      ['th-phase-diagram', 'vertiefung'],
      ['th-heat-transfer', 'anwendung'],
    ],
  },
  {
    id: 'thm-hauptsatz',
    domain: 'thermo',
    title: 'Hauptsätze',
    idea: 'Energie bleibt erhalten, aber Wärme fließt von selbst nur von warm nach kalt.',
    items: [
      ['th-pv-process', 'kern'],
      ['th-heat-pump', 'anwendung'],
      ['th-entropy', 'vertiefung'],
    ],
  },
  {
    id: 'thm-klima',
    domain: 'thermo',
    title: 'Strahlung und Klima',
    idea: 'Alles Warme strahlt. Die Temperatur der Erde ergibt sich daraus, wie viel hereinkommt und wie viel hinausdarf.',
    items: [
      ['th-blackbody', 'kern'],
      ['th-greenhouse', 'kern'],
      ['cap-climate-albedo', 'komplett'],
    ],
  },
  // Astrophysik
  {
    id: 'ast-raumfahrt',
    domain: 'astro',
    title: 'Raumfahrt',
    idea: 'Im All gibt es nichts zum Abstoßen und nichts zum Bremsen. Es zählen nur Impuls und Gravitation.',
    items: [
      ['ast-rocket', 'kern'],
      ['ast-hohmann', 'vertiefung'],
      ['ast-swingby-lagrange', 'vertiefung'],
      ['cap-rocket-orbit', 'komplett'],
    ],
  },
  {
    id: 'ast-sterne',
    domain: 'astro',
    title: 'Sterne und Planeten',
    idea: 'Wir können nicht hinfliegen. Alles, was wir wissen, steckt im Licht und in der Bewegung.',
    items: [
      ['ast-tides-roche', 'vertiefung'],
      ['ast-exoplanet', 'vertiefung'],
      ['ast-hrd', 'vertiefung'],
    ],
  },
  {
    id: 'ast-kosmos',
    domain: 'astro',
    title: 'Kosmologie',
    idea: 'Der Raum ist keine starre Bühne. Er dehnt sich aus und wird von Massen gekrümmt.',
    items: [
      ['ast-redshift', 'vertiefung'],
      ['ast-blackhole', 'vertiefung'],
    ],
  },
  // Strömung
  {
    id: 'str-druck',
    domain: 'aero',
    title: 'Druck und Strömung',
    idea: 'Druckunterschiede schieben Körper und Flüssigkeiten. Wo es schneller strömt, ist der Druck kleiner.',
    items: [
      ['fluid-archimedes', 'kern'],
      ['fluid-venturi', 'kern'],
      ['fluid-reynolds', 'vertiefung'],
    ],
  },
  {
    id: 'str-fliegen',
    domain: 'aero',
    title: 'Fliegen',
    idea: 'Wer Luft nach unten lenkt, wird selbst nach oben gedrückt.',
    items: [
      ['aero-airfoil', 'kern'],
      ['fluid-magnus', 'anwendung'],
    ],
  },
  {
    id: 'str-komplett',
    domain: 'aero',
    title: 'Alles zusammen: Strömung',
    idea: 'Windrad, Schnellzug und Raumkapsel haben denselben Gegner und denselben Helfer: die Luft.',
    items: [
      ['cap-wind-turbine', 'komplett'],
      ['cap-highspeed-train', 'komplett'],
      ['cap-reentry', 'komplett'],
      ['aero-ground-effect', 'spezial'],
      ['aero-flight-stability', 'spezial'],
      ['aero-turbofan', 'spezial'],
      ['aero-supersonic', 'spezial'],
      ['aero-rto-brake', 'spezial'],
    ],
  },
];

export interface StructurePlace {
  chapter: Chapter;
  level: ExperimentLevel;
  /** Position in der gesamten Lernreihenfolge. */
  order: number;
}

export const STRUCTURE_BY_ID: Readonly<Record<string, StructurePlace>> = (() => {
  const out: Record<string, StructurePlace> = {};
  let order = 0;
  for (const chapter of CHAPTERS) {
    for (const [id, level] of chapter.items) {
      out[id] = { chapter, level, order: order++ };
    }
  }
  return out;
})();

export function getLevel(id: string): ExperimentLevel {
  return STRUCTURE_BY_ID[id]?.level ?? 'spezial';
}

export function getChapter(id: string): Chapter | undefined {
  return STRUCTURE_BY_ID[id]?.chapter;
}

export function getChaptersOf(domain: DomainId): Chapter[] {
  return CHAPTERS.filter((c) => c.domain === domain);
}

/** Vorheriger und nächster Versuch in Lernreihenfolge; Spezialthemen werden übersprungen. */
export function getNeighbours(id: string): { prev?: string; next?: string } {
  const path = CHAPTERS.flatMap((c) => c.items.filter(([, l]) => l !== 'spezial').map(([i]) => i));
  const idx = path.indexOf(id);
  if (idx === -1) return {};
  return { prev: path[idx - 1], next: path[idx + 1] };
}
