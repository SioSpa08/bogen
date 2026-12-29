import type { ParamDef, ParamValues } from '../../src/physics/simulations/types';
import { besterAusgleich, packe, type Punkt } from './diagramm';

/**
 * Was sich an einem Versuch wirklich messen lässt. Je Zeile: Versuch, Messwert aus der Rechnung, Zeichen, Einheit, Faktor,
 * dann die Größen, die man dafür verstellt. `zeit` läuft von selbst. `@a=b` gilt nur bei dieser Einstellung, `@a!b` überall sonst.
 * `f:` rechnet eine Wellenlänge in die Frequenz um, denn darüber trägt man beim Photoeffekt auf.
 */
const LISTE = `
found-uniform-motion | s1 | s_A | m | 1 | zeit=t
ef-track | s | s | m | 1 | zeit=t
ef-track | a | a | m/s² | 1 | hangMass=m_A mass=m_W mu=\\mu_G
ef-fall | fallen | s | m | 1 | zeit=t
ef-throw | range | s_W | m | 1 | angleDeg=\\alpha v0=v_0 height=h_0 dragCoeff=k
ef-incline | a | a | m/s² | 1 | angle=\\alpha mu=\\mu_G mass=m
found-hooke | sEq | s | cm | 100 | massG=m springD=D
ef-cavendish | fGrav | F_G | nN | 1e9 | distCm=r bigMass=M
ef-lightclock | gamma | \\gamma |  | 1 | beta=v
em-coulomb | forceMicroN | F | µN | 1 | distance=r q1=q_1 q2=q_2
em-capacitor | Q_nC | Q | nC | 1 | voltage=U @lockMode=U
em-capacitor | C_pF | C | pF | 1 | spacingMm=d insertFrac=x
em-rc-rl | uNow | U_C | V | 1 | zeit=t @circuitType=RC
em-rc-rl | tau | \\tau | s | 1 | resistance=R capacitanceMf=C inductanceH=L
em-millikan | uHover | U | V | 1 | nCharge=n radiusUm=r
em-leiterschaukel | fL | F_L | mN | 1000 | current=I bField=B wireLenCm=l
em-braun | yEndCm | y | cm | 1 | uDeflect=U_y uAccel=U_B plateD=d plateLen=l
em-fadenstrahl | rCm | r | cm | 1 | bField=B uAccel=U_B @beamMode!wien
em-hall-coil | uH_mV | U_H | mV | 1 | bField=B current=I thicknessMm=d
em-mass-spec | rFirstCm | r | cm | 1 | bAnalyzer=B_2 eWien=E bFilter=B_1
em-cyclotron | f0MHz | f | MHz | 1 | bField=B
em-induction | uMax | U_0 | V | 1 | freq=f bField=B turns=N areaCm2=A @indMode=generator
em-transformer | u2Eff | U_2 | V | 1 | n2=N_2 n1=N_1 u1=U_1
wave-pendulum | periodT | T | s | 1 | mass=m springD=D length=l
wave-pohl | ampSteady | A/A_0 |  | 1 | driveFreq=f damping=\\delta
wave-oscillator | periodMs | T | ms | 1 | capacitance=C inductance=L
wave-optics | deg1 | \\alpha_1 | ° | 1 | wavelengthNm=\\lambda slitDistUm=d
q-photo | eKinEv | E_{kin} | eV | 1 | wavelengthNm=f:f
q-photo | photocurrentMicroA | I | µA | 1 | counterVoltage=U_G intensity=I_L
q-bragg | r1Cm | r_1 | cm | 1 | uAccelKv=U_B @viewMode=debye
nuc-rutherford | thetaDeg | \\theta | ° | 1 | impactFm=b alphaMeV=E targetZ=Z
nuc-franck-hertz | iNow | I |  | 1 | uAccel=U_B
nuc-well | eEv | E | eV | 1 | quantumN=n wellWidthNm=L
q-xray | lambdaMinPm | \\lambda_{min} | pm | 1 | uAccelKv=U_B
nuc-radiation | tGamma | I/I_0 |  | 1 | thicknessMm=d @radType=gamma
`;

interface Groesse {
  key: string;
  tex: string;
  /** Aus der Wellenlänge in nm wird die Frequenz in 10¹⁴ Hz. */
  frequenz: boolean;
}
export interface Messung {
  metrik: string;
  tex: string;
  einheit: string;
  mal: number;
  x: Groesse[];
  gilt: (p: ParamValues) => boolean;
}
export const MESSUNGEN: ReadonlyMap<string, Messung[]> = (() => {
  const aus = new Map<string, Messung[]>();
  for (const z of LISTE.trim().split('\n')) {
    const [id, metrik, tex, einheit, mal, rest] = z.split(' | ').map((q) => q.trim());
    const x: Groesse[] = [];
    let gilt: Messung['gilt'] = () => true;
    for (const q of rest.split(' ')) {
      const m = /^@(\w+)([=!])(\w+)$/.exec(q);
      if (m) gilt = (p) => (String(p[m[1]]) === m[3]) === (m[2] === '=');
      else {
        const [key, zeichen] = q.split('=');
        x.push({ key, tex: zeichen.replace(/^f:/, ''), frequenz: zeichen.startsWith('f:') });
      }
    }
    aus.set(id, [...(aus.get(id) ?? []), { metrik, tex, einheit, mal: Number(mal), x, gilt }]);
  }
  return aus;
})();

export interface Schnappschuss {
  params: ParamValues;
  metrics: Readonly<Record<string, number>>;
  zeit: number;
}
/** Eine Messreihe: Eine Größe wird verstellt, alles andere bleibt gleich. Nur dann sagt das Diagramm etwas aus. */
export class Messreihe {
  private werte: Schnappschuss[] = [];
  private messung: Messung | null = null;
  private x: Groesse | null = null;

  constructor(private readonly id: string, private readonly defs: readonly ParamDef[]) {}

  /** Lässt sich hier gerade etwas messen? */
  static geht(id: string, p: ParamValues): boolean {
    return Boolean(MESSUNGEN.get(id)?.some((m) => m.gilt(p)));
  }
  get anzahl(): number {
    return this.werte.length;
  }

  /**
   * Nimmt einen Messwert auf. Zurück kommt, was dabei auffiel: `neu` heißt, es beginnt eine neue Reihe, weil noch etwas
   * anderes verstellt wurde, `gleich`, dass es diesen Punkt schon gibt, `nichts`, dass hier nichts zu messen ist.
   */
  miss(s: Schnappschuss, zuletzt?: string): 'ok' | 'neu' | 'gleich' | 'nichts' {
    const vor = this.werte[this.werte.length - 1];
    const anders = vor ? Object.keys(s.params).filter((k) => !k.startsWith('__') && s.params[k] !== vor.params[k]) : [];
    const moeglich = (MESSUNGEN.get(this.id) ?? []).filter((m) => m.gilt(s.params));
    const finde = (key: string): [Messung, Groesse] | undefined => {
      for (const m of moeglich) {
        const g = m.x.find((q) => q.key === key);
        if (g) return [m, g];
      }
      return undefined;
    };
    const jetzt = anders.length ? (anders.length === 1 ? finde(anders[0]) : undefined) : vor ? (finde('zeit') ?? finde(this.x!.key)) : ((zuletzt ? finde(zuletzt) : undefined) ?? (moeglich[0] && [moeglich[0], moeglich[0].x[0]]));
    // Etwas verstellt, das keine Messgröße ist, oder gleich mehreres: von vorn
    if (!jetzt && !anders.length) return 'nichts';
    const [m, x] = jetzt ?? (moeglich[0] ? ([moeglich[0], moeglich[0].x[0]] as const) : [null, null]);
    if (!m || !x) return 'nichts';
    if (!Number.isFinite(s.metrics[m.metrik]) || (m.metrik === 'eKinEv' && s.metrics[m.metrik] <= 0)) return 'nichts';
    const passt = Boolean(vor && jetzt) && (this.werte.length === 1 || (this.x!.key === x.key && this.messung === m));
    if (passt && this.werte.some((w) => Math.abs(wertBei(w, x) - wertBei(s, x)) < 1e-9)) return 'gleich';
    this.messung = m;
    this.x = x;
    this.werte = passt ? [...this.werte, s] : [s];
    return vor && !passt ? 'neu' : 'ok';
  }

  punkte(): Punkt[] {
    const { x, messung: m } = this;
    return x && m ? this.werte.map((w): Punkt => [wertBei(w, x), w.metrics[m.metrik] * m.mal]) : [];
  }
  /** Werte für den Kasten auf der Seite. */
  diagramm(): Record<string, string> | null {
    const { x, messung: m } = this;
    if (!x || !m) return null;
    const p = this.punkte();
    const einheit = x.key === 'zeit' ? 's' : x.frequenz ? '10¹⁴ Hz' : (this.defs.find((d) => d.key === x.key)?.unit ?? '');
    const name = (tex: string, e: string): string => `$${tex}$${e ? ` in ${e}` : ''}`;
    // Eine Kurve gibt es erst ab drei Punkten, und nur, wenn sie wirklich passt
    const a = p.length > 2 ? besterAusgleich(p) : null;
    return { punkte: packe(p), art: a && a.fehler < 0.02 ? a.art : 'keine', xName: name(x.tex, einheit), yName: name(m.tex, m.einheit) };
  }
}
const wertBei = (w: Schnappschuss, x: Groesse): number => {
  const v = x.key === 'zeit' ? w.zeit : Number(w.params[x.key]);
  return x.frequenz ? 2997.92458 / v : v;
};
