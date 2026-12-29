import type { ExperimentRuntime, ParamValues } from '../../src/physics/simulations/types';
import { packe, type Punkt } from './diagramm';

/** Eine Größe, die sich im Lauf eines Versuchs mit der Zeit ändert. */
export interface Verlauf {
  /** Zeichen an der Achse, zugleich der Name zum Auswählen. */
  tex: string;
  einheit: string;
  /** Messwerte aus der Rechnung mit ihrem eigenen Zeichen. Mehrere Kurven teilen sich ein Bild, wenn sie dieselbe Einheit haben. */
  kurven: ReadonlyArray<readonly [metrik: string, tex: string]>;
  mal?: number;
  gilt?: (p: ParamValues) => boolean;
}
interface Ablauf {
  /** So viele Sekunden der Rechnung zeigt das Bild. Fehlt die Angabe, geht es bis zum Ende des Ablaufs, höchstens `max`. */
  dauer?: (m: Readonly<Record<string, number>>) => number;
  max?: number;
  /** Der Schwingkreis läuft verlangsamt, der Zerfall im Zeitraffer. Hier steht, was eine Sekunde am Bildschirm wirklich ist. */
  uhr?: (p: ParamValues) => { mal: number; einheit: string };
  /** Bringt den Versuch in den Zustand, in dem der Ablauf anfängt. */
  vorher?: (rt: ExperimentRuntime, p: ParamValues) => void;
  groessen: Verlauf[];
}
const eine = (metrik: string, tex: string, einheit: string, mal = 1, gilt?: Verlauf['gilt']): Verlauf => ({ tex, einheit, kurven: [[metrik, tex]], mal, gilt });
const rc = (p: ParamValues): boolean => p.circuitType !== 'RL';
const faden = (p: ParamValues): boolean => p.pendulumKind === 'string';

/** Echte Halbwertszeiten, auf die der Zeitraffer umgerechnet wird. */
const HALBWERTSZEIT: Readonly<Record<string, readonly [number, string]>> = { C14: [5.73, '1000 Jahren'], I131: [8.02, 'Tagen'], Rn222: [3.82, 'Tagen'], Co60: [5.27, 'Jahren'] };

/** Alle Abläufe, deren Zeit in der Rechnung echte Zeit ist. Wo ein Versuch nur schneller oder langsamer gezeigt wird, steht er hier nicht. */
export const ABLAEUFE: Readonly<Record<string, Ablauf>> = {
  'found-uniform-motion': { dauer: () => 8, groessen: [{ tex: 's', einheit: 'm', kurven: [['s1', 's_1'], ['s2', 's_2']] }] },
  'ef-track': { max: 12, groessen: [eine('s', 's', 'm'), eine('vx', 'v', 'm/s'), eine('a', 'a', 'm/s²')] },
  'ef-fall': { max: 8, groessen: [eine('fallen', 's', 'm'), eine('v', 'v', 'm/s'), eine('aNow', 'a', 'm/s²')] },
  'ef-throw': { max: 12, groessen: [eine('yNow', 'y', 'm'), eine('xNow', 'x', 'm'), { tex: 'v', einheit: 'm/s', kurven: [['vx', 'v_x'], ['vyNow', 'v_y']] }] },
  'found-hooke': { dauer: () => 3, groessen: [eine('sNow', 's', 'cm', 100)] },
  'found-energy-skate': { dauer: () => 8, groessen: [{ tex: 'E', einheit: 'J', kurven: [['ePotJ', 'E_{pot}'], ['eKinJ', 'E_{kin}'], ['eThermJ', 'E_{th}']] }, eine('vNow', 'v', 'm/s')] },
  'em-rc-rl': {
    dauer: (m) => 5 * m.tau,
    // Entladen kann man nur, was vorher voll war
    vorher: (rt, p) => {
      if (p.switchClosed !== false) return;
      const an = { ...p, switchClosed: true };
      const { tau } = rt.snapshot(an).metrics;
      for (let i = 0; i < 400; i++) rt.step(tau / 25, an);
    },
    groessen: [eine('uNow', 'U_C', 'V', 1, rc), eine('iNow', 'I', 'mA', 1000)],
  },
  'em-induction': { dauer: (m) => (6 * Math.PI) / m.omega, groessen: [eine('uNow', 'U', 'V', 1, (p) => p.indMode === 'generator')] },
  'wave-pendulum': {
    dauer: (m) => 3 * m.periodT,
    groessen: [eine('yNow', 'y', 'm', 1, (p) => !faden(p)), eine('yNow', '\\varphi', '°', 1, faden), eine('vNow', 'v', 'm/s'), { tex: 'E', einheit: 'J', kurven: [['ePot', 'E_{pot}'], ['eKin', 'E_{kin}']] }],
  },
  'wave-oscillator': {
    dauer: (m) => (3 * m.periodMs) / 25,
    uhr: () => ({ mal: 25, einheit: 'ms' }),
    groessen: [{ tex: 'U,\\ I', einheit: '%', mal: 100, kurven: [['uRel', 'U'], ['strom', 'I']] }, { tex: 'E', einheit: '%', mal: 100, kurven: [['eEl', 'E_{el}'], ['eMag', 'E_{mag}']] }],
  },
  'nuc-decay': {
    dauer: (m) => 4 * m.halfLife,
    uhr: (p) => {
      const [T, einheit] = HALBWERTSZEIT[String(p.decayNuclide)] ?? [Number(p.halfLife), 's'];
      return { mal: T / Number(p.halfLife), einheit };
    },
    groessen: [eine('alive', 'N', '')],
  },
};
export const verlaeufe = (id: string, p: ParamValues): Verlauf[] => (ABLAEUFE[id]?.groessen ?? []).filter((g) => !g.gilt || g.gilt(p));

/** Stellt den Versuch an den Anfang seines Ablaufs. Zurück kommt der Stand seiner Uhr. */
export function vonVorn(id: string, rt: ExperimentRuntime, p: ParamValues): number {
  rt.reset(p);
  ABLAEUFE[id]?.vorher?.(rt, p);
  return rt.snapshot(p).time;
}

const PUNKTE = 120;
/** Rechnet den ganzen Ablauf auf einmal aus. So steht die Kurve sofort da und ändert sich mit jedem Regler. */
export function rechneVerlauf(id: string, rt: ExperimentRuntime, p: ParamValues, g: Verlauf): Record<string, string> {
  const a = ABLAEUFE[id];
  const { mal: uhr, einheit } = a.uhr?.(p) ?? { mal: 1, einheit: 's' };
  const t0 = vonVorn(id, rt, p);
  const lies = (t: number): { t: number; w: number[] } => {
    const s = rt.snapshot(p);
    return { t: t * uhr, w: g.kurven.map(([m]) => s.metrics[m] * (g.mal ?? 1)) };
  };
  let reihe = [lies(0)];
  if (a.dauer) {
    const dt = a.dauer(rt.snapshot(p).metrics) / PUNKTE;
    // Feine Schritte, damit auch schnelle Abläufe genau bleiben
    const fein = Math.max(4, Math.ceil(dt * 60));
    for (let i = 1; i <= PUNKTE; i++) {
      for (let k = 0; k < fein; k++) rt.step(dt / fein, p);
      reihe.push(lies(i * dt));
    }
  } else {
    // Bis der Versuch von selbst neu anfängt
    for (let vor = 0; ; ) {
      rt.step(1 / 120, p);
      rt.step(1 / 120, p);
      const t = rt.snapshot(p).time - t0;
      if (t < vor + 1e-6 || t > (a.max ?? 10)) break;
      reihe.push(lies(t));
      vor = t;
    }
    const jedes = Math.ceil(reihe.length / PUNKTE);
    reihe = reihe.filter((_, i) => i % jedes === 0 || i === reihe.length - 1);
  }
  // Was die ganze Zeit null ist, gehört nicht ins Bild
  const da = g.kurven.map((_, k) => k).filter((k) => g.kurven.length === 1 || reihe.some((r) => Math.abs(r.w[k]) > 1e-9));
  return {
    verlauf: da.map((k) => packe(reihe.map((r): Punkt => [r.t, r.w[k]]))).join('|'),
    namen: da.map((k) => g.kurven[k][1]).join('|'),
    xName: `$t$ in ${einheit}`,
    yName: `$${g.tex}$${g.einheit ? ` in ${g.einheit}` : ''}`,
  };
}
/** Wo der laufende Versuch auf der Zeitachse gerade steht. */
export const zeitJetzt = (id: string, p: ParamValues, t: number): number => t * (ABLAEUFE[id]?.uhr?.(p).mal ?? 1);
