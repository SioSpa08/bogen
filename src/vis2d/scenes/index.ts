import type { ExperimentSnapshot, ParamValues } from '../../physics/simulations/types';
import type { Pen } from '../pen';

export interface SceneOut {
  /** Ein einfacher Satz: Worauf soll man achten? */
  look: string;
  /** Eine Rechnung mit den Zahlen von gerade eben (KaTeX, ohne $). */
  calc?: string;
}
export type Scene = (g: Pen, p: ParamValues, s: ExperimentSnapshot) => SceneOut;
export type Scenes = Record<string, Scene>;

/**
 * Versuche, bei denen der Raum selbst etwas erklärt. Alle anderen haben genau eine 2D-Szene.
 * Die Begründung steht hier, damit die Entscheidung nachvollziehbar bleibt.
 */
export const IN_3D: Record<string, string> = {
  'ef-gyroscope': 'Achse, Drehmoment und Ausweichen stehen senkrecht aufeinander',
  'em-leiterschaukel': 'Strom, Magnetfeld und Kraft zeigen in drei Raumrichtungen',
  'em-induction': 'die Schleife dreht sich im Feld, die Fläche ändert sich räumlich',
  'em-fadenstrahl': 'Kreisbahn im Glaskolben zwischen zwei Spulen',
  'em-braun': 'Strahl wird im Rohr hoch, runter und zur Seite gelenkt',
  'em-superconductor': 'der Magnet schwebt frei über der Scheibe',
  'q-bragg': 'Beugungsringe sind Kegel im Raum',
  'app-em-wave-3d': 'E-Feld und B-Feld schwingen senkrecht zueinander',
  'nuc-fusion': 'Ringform des Plasmas im Tokamak',
  'aero-turbofan': 'Triebwerk zum Drehen und Zerlegen',
  'cap-highspeed-train': 'ICE-Modell mit Fahrwerk und Luftströmung',
};

const FILES = {
  mechanik: () => import('./mechanik'),
  bewegung: () => import('./bewegung'),
  relativ: () => import('./relativ'),
  waerme: () => import('./waerme'),
  strom: () => import('./strom'),
  felder: () => import('./felder'),
  wellen: () => import('./wellen'),
  optik: () => import('./optik'),
  quanten: () => import('./quanten'),
  atome: () => import('./atome'),
  teilchen: () => import('./teilchen'),
  weltall: () => import('./weltall'),
  stroemung: () => import('./stroemung'),
} satisfies Record<string, () => Promise<{ SCENES: Scenes }>>;

const IDS: Record<keyof typeof FILES, string> = {
  mechanik: 'found-uniform-motion ef-track ef-fall ef-throw found-forces-3d found-hooke found-lever-torque ef-incline found-energy-skate ef-collision ef-looping',
  bewegung: 'app-crumple-zone ef-rotation ef-coriolis ef-circle-kepler ef-cavendish ef-grav-potential cap-car-highway',
  relativ: 'ef-lightclock rel-lorentz-muons rel-minkowski app-gps-relativity rel-energy-mass',
  waerme: 'th-car-brake found-heat-conduction th-ideal-gas th-phase-diagram th-heat-transfer th-pv-process th-heat-pump th-entropy th-blackbody th-greenhouse cap-climate-albedo',
  strom: 'found-ohm-water found-current found-circuit-2d em-kirchhoff em-rc-rl em-rlc-ac wave-oscillator elec-pn-diode elec-transistor cap-ev-powertrain cap-powergrid',
  felder: 'em-coulomb em-capacitor em-millikan found-magnet em-hall-coil em-mass-spec em-cyclotron em-electron-microscope em-thomson-ring em-transformer em-bldc-motor app-induction-cooktop app-ice-brake cap-aurora',
  wellen: 'wave-pendulum wave-pohl wave-coupled found-wave-basics wave-ripple wave-standing-pol wave-doppler wave-fourier app-anc-headphones elec-nyquist elec-pid',
  optik: 'found-optics-lens wave-fiber-optics wave-optical-instruments wave-optics wave-michelson wave-thin-film wave-brewster cap-ligo',
  quanten: 'q-photo app-led-diode q-xray q-compton app-solar-led q-doubleslit q-machzehnder q-tunnel q-stm q-stern-gerlach q-bb84',
  atome: 'nuc-rutherford nuc-bohr nuc-spectroscopy nuc-franck-hertz nuc-well nuc-laser nuc-radiation nuc-decay nuc-fission',
  teilchen: 'nuc-cloud-chamber nuc-standard-model app-mri-pet app-mrt-scanner cap-medical-imaging cap-cern-detector',
  weltall: 'ast-rocket ast-hohmann ast-swingby-lagrange cap-rocket-orbit ast-tides-roche ast-exoplanet ast-hrd ast-redshift ast-blackhole',
  stroemung: 'fluid-archimedes fluid-venturi fluid-reynolds aero-airfoil fluid-magnus cap-wind-turbine cap-reentry aero-ground-effect aero-flight-stability aero-supersonic aero-rto-brake',
};

const FILE_OF = new Map<string, keyof typeof FILES>();
for (const file of Object.keys(IDS) as Array<keyof typeof FILES>) {
  for (const id of IDS[file].split(' ').filter(Boolean)) FILE_OF.set(id, file);
}
export const SCENE_IDS: readonly string[] = [...FILE_OF.keys()];

export const hasScene = (id: string): boolean => FILE_OF.has(id);
/** Jeder Versuch hat genau eine Ansicht. */
export const viewOf = (id: string): '2d' | '3d' => (FILE_OF.has(id) ? '2d' : '3d');

export async function loadScene(id: string): Promise<Scene | null> {
  const file = FILE_OF.get(id);
  if (!file) return null;
  return (await FILES[file]()).SCENES[id] ?? null;
}

/** Zahl für KaTeX mit deutschem Komma. */
export const tx = (v: number, digits = 1): string => (Number.isFinite(v) ? v : 0).toFixed(digits).replace('.', '{,}');
/** Wie tx, negative Zahlen in Klammern (für Produkte und Summen). */
export const txn = (v: number, digits = 1): string => (v < 0 ? `(${tx(v, digits)})` : tx(v, digits));

/** Lage eines Körpers aus der Simulation. */
export const bodyPos = (s: ExperimentSnapshot, id: string): readonly [number, number, number] => s.bodies.find((b) => b.id === id)?.position ?? [0, 0, 0];
