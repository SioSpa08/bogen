import type { ParamDef, ParamValues } from '../../src/physics/simulations/types';
import { istMathe, MATHE } from './mathe';
import type { Fach } from './typen';

export interface Eintrag {
  id: string;
  name: string;
  stufe: 'EF' | 'Q1' | 'Q2';
  /** Welche Regler das Mini-Fenster zeigt; `a@b=c` nur, wenn b auf c steht, `a@b!c,d` nur, wenn nicht, `a!x` ohne die Auswahl x. */
  regler: string[];
}

const liste = (stufe: Eintrag['stufe'], s: string): Eintrag[] =>
  s
    .trim()
    .split('\n')
    .map((z) => {
      const [id, name, regler] = z.trim().split(' | ');
      return { id, name, stufe, regler: regler.split(' ') };
    });

/**
 * Schulphysik der Oberstufe, Grundkurs und Leistungskurs zusammen.
 * In der Reihenfolge, in der die Themen aufeinander aufbauen. Alles andere aus dem Physik Lab bleibt hier draußen.
 */
export const VERSUCHE: Record<Fach, Eintrag[]> = {
  Mechanik: liste('EF', `
    found-uniform-motion | Gleichförmige Bewegung | v1 v2 lead
    ef-track | Luftkissenbahn | hangMass mass mu
    ef-fall | Freier Fall | height medium gravity
    ef-throw | Wurf | angleDeg v0 height dragCoeff
    found-forces-3d | Kräfte addieren | f1N ang1Deg f2N ang2Deg
    ef-incline | Schiefe Ebene | angle muStatic mu mass
    found-hooke | Feder und Hooke | massG springD
    found-energy-skate | Energieerhaltung | startX massKg friction
    ef-collision | Stoß | m1 m2 v1 v2 restitution
    ef-looping | Kreisbewegung im Looping | startHeightR radiusM muRoll
    ef-circle-kepler | Kepler und Gravitation | radius vFactor system
    ef-cavendish | Drehwaage von Cavendish | bigMass distCm massSide
    ef-lightclock | Lichtuhr | beta`),
  Elektrizität: liste('Q1', `
    em-coulomb | Elektrisches Feld | q1 q2 distance
    em-capacitor | Plattenkondensator | voltage spacingMm dielectric lockMode insertFrac@dielectric!air
    em-rc-rl | Kondensator und Spule schalten | circuitType voltage resistance capacitanceMf@circuitType=RC inductanceH@circuitType=RL
    em-millikan | Millikan-Versuch | voltage nCharge radiusUm
    found-magnet | Magnetfeld | setup strength sepFrac
    em-leiterschaukel | Leiterschaukel | current bField wireLenCm polarity
    em-braun | Elektronen im E-Feld | uDeflect uAccel plateD plateLen
    em-fadenstrahl | Fadenstrahlrohr und Wien-Filter | beamMode!massSpec uAccel bField eWien@beamMode=wien
    em-hall-coil | Hall-Effekt | current bField thicknessMm carrier
    em-mass-spec | Massenspektrometer | isotopePair bAnalyzer eWien bFilter
    em-cyclotron | Zyklotron | bField uDee particleKind
    em-induction | Induktion und Generator | indMode freq bField turns areaCm2
    em-thomson-ring | Thomsonscher Ringversuch | ringKind coilCurrent coilPower
    em-transformer | Transformator | u1 n1 n2 rLoad
    cap-powergrid | Strom übertragen | gridKv loadMw windMw solarMw`),
  Wellen: liste('Q1', `
    wave-pendulum | Federpendel und Fadenpendel | pendulumKind mass springD length amplitude angleDeg damping
    wave-pohl | Dämpfung und Resonanz | driveFreq damping
    wave-oscillator | Schwingkreis | inductance capacitance damping
    found-wave-basics | Quer- und Längswelle | waveType freqHz lambdaM ampM
    wave-ripple | Wellenwanne | waveMode wavelength slitDist@waveMode!refraction,parabolic
    wave-standing-pol | Stehende Welle und Polarisation | harmonic polAngle
    wave-optics | Doppelspalt und Gitter | opticMode wavelengthNm slitDistUm@opticMode!single slitWidthUm whiteLight
    wave-michelson | Michelson-Interferometer | wavelengthNm mirrorShiftUm
    app-em-wave-3d | Elektromagnetische Welle | lambdaNm polAngleDeg hasPolarizer polarizerAngleDeg@hasPolarizer=true`),
  Quanten: liste('Q1', `
    q-photo | Photoeffekt | wavelengthNm cathode counterVoltage intensity
    q-doubleslit | Doppelspalt mit einzelnen Photonen | slitDistUm wavelengthNm rate whichWay
    q-bragg | Elektronenbeugung und Bragg | viewMode uAccelKv angleDeg@viewMode=bragg latticePm@viewMode=bragg
    q-machzehnder | Delayed Choice | bs2Inserted pathDetector quantumEraser@pathDetector=true phaseShiftDeg`),
  Atome: liste('Q2', `
    nuc-rutherford | Streuversuch von Rutherford | impactFm alphaMeV targetZ
    nuc-spectroscopy | Linienspektren | mode!mystery element
    nuc-bohr | Energiestufen im Wasserstoff | transitionMode nUpper nLower
    nuc-franck-hertz | Franck-Hertz-Versuch | gas uAccel uRetard
    nuc-well | Potentialtopf | quantumN wellWidthNm
    q-xray | Röntgenröhre | uAccelKv anode aluFilterMm
    nuc-radiation | Alpha, Beta und Gamma | radType absorber thicknessMm@absorber!none bField
    nuc-decay | Radioaktiver Zerfall | decayNuclide halfLife@decayNuclide=custom runSeed
    nuc-standard-model | Betazerfall und Quarks | reaction!invalid
    nuc-fission | Kernspaltung | controlRods moderator nuclide
    nuc-fusion | Kernfusion | tempMK`),
  Wärme: liste('Q1', `
    found-heat-conduction | Wärmeleitung | material tHotC tColdC
    th-car-brake | Bremsen macht warm | driveMode v0Kmh@driveMode=emergency pedalPct@driveMode=accelBrake massKg discMassKg@driveMode=emergency
    th-phase-diagram | Wasser und CO₂ | substance tempC pressBar
    th-heat-transfer | Haus dämmen | wallType wallCm insulCm tInC tOutC thermalBridge
    th-ideal-gas | Gas im Zylinder | tempK volFrac molN
    th-pv-process | Zustandsänderungen | process v2L@process!isochor heatRatio@process=isochor
    th-heat-pump | Wärmepumpe | tColdC tHotC wElKw qualityFrac
    th-entropy | Entropie | nParticles gateOpen demonActive
    th-blackbody | Glühende Körper | tempK showClassical
    th-greenhouse | Treibhauseffekt | co2Ppm albedo solarWm2`),
  Mathe: MATHE.map(({ id, name, stufe, params }) => ({ id, name, stufe, regler: params.map((p) => p.key) })),
};
export const ALLE_VERSUCHE: readonly Eintrag[] = Object.values(VERSUCHE).flat();
/** Die Leiste neben dem Papier gehört zur Physik. */
export const ALLE_PHYSIK: readonly Eintrag[] = ALLE_VERSUCHE.filter((e) => !istMathe(e.id));
export const EINTRAG: ReadonlyMap<string, Eintrag> = new Map(ALLE_VERSUCHE.map((e) => [e.id, e]));

/** Die Regler für das Mini-Fenster, passend zur aktuellen Einstellung. */
/** Kurze, richtige Namen für die Regler im Heft. Was in Klammern steht, fällt ohnehin weg. */
const REGLER: ReadonlyArray<readonly [string, string]> = [
  ['Apparatur-Modus', 'Aufbau'], ['Magnet-Aufbau', 'Aufbau'], ['Schaltungstyp', 'Schaltung'], ['Schaltungszustand', 'Schaltung'], ['Induktionsversuch', 'Versuch'],
  ['Ring-Ausführung', 'Ring'], ['Spulen-Schalter', 'Schalter'], ['Reales Nuklid', 'Nuklid'], ['Medium / Gas in Röhre', 'Gas in der Röhre'], ['Einschub / Schichtdicke', 'Einschub'],
  ['Polabstand / Sonde', 'Polabstand'], ['Frequenz / Tempo', 'Frequenz'], ['Stadt- & Industrielast', 'Verbrauch'], ['2. Strahlteiler BS2 eingesetzt', 'Zweiter Strahlteiler'],
  ['Spektral-Modus', 'Spektrum'], ['Element / Quelle', 'Quelle'], ['Spektralprozess', 'Vorgang'], ['Licht-Wellenlänge', 'Wellenlänge'], ['Laser-Wellenlänge', 'Wellenlänge'],
  ['Ohmscher Verlust', 'Widerstand'], ['Oberschwingung n', 'Zahl der Bäuche n'], ['Spulen-$B_0$', 'Spulenfeld $B_0$'], ['Linearer Polfilter', 'Polfilter'], ['Spalt-/Gitterkonstante', 'Spaltabstand'],
  ['Weißlicht-Spektrum', 'Weißes Licht'], ['Kathodenmaterial', 'Metall'], ['Ionen-Probe', 'Ionen'], ['Welcher-Weg-Detektor', 'Weg messen'], ['Teilchensorte', 'Teilchen'],
];
const reglerName = (t: string): string => {
  const [alt, neu] = REGLER.find(([a]) => t.startsWith(a)) ?? ['', ''];
  return (neu + t.slice(alt.length)).replace(/\s*\([^)]*\)$/, '');
};

export function reglerVon(id: string, defs: readonly ParamDef[], werte: ParamValues): ParamDef[] {
  const sichtbar = (d: ParamDef): boolean => Object.entries(d.visibleWhen ?? {}).every(([k, v]) => (Array.isArray(v) ? v.includes(werte[k] as string | boolean) : werte[k] === v));
  const plan = EINTRAG.get(id)?.regler;
  const benannt = (d: ParamDef): ParamDef => ({ ...d, label: reglerName(d.label) });
  if (!plan) return defs.filter(sichtbar).map(benannt);
  return plan.flatMap((r) => {
    const [, key, ohne, wo, art, was] = /^(\w+)(?:!(\w+))?(?:@(\w+)([=!])([\w,]+))?$/.exec(r)!;
    const d = defs.find((q) => q.key === key);
    if (!d || !sichtbar(d) || (wo && was.split(',').includes(String(werte[wo])) !== (art === '='))) return [];
    return [benannt(ohne ? { ...d, options: d.options?.filter((o) => o.value !== ohne) } : d)];
  });
}
