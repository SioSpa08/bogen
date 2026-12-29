import type { ExperimentSnapshot, ParamValues } from '../../physics/simulations/types';
import { num } from '../pen';
import { type SceneOut, tx } from './index';

/** Der einfache Satz und die Rechnung unter den 3D-Versuchen (das Bild selbst kommt aus der 3D-Bühne). */
export const TEXTS_3D: Record<string, (p: ParamValues, s: ExperimentSnapshot) => SceneOut> = {
  'ef-gyroscope': (p, s) => {
    const { angMomentum: L = 1, omegaPrec = 0 } = s.metrics;
    const M = num(p, 'massKg', 1) * 9.81 * (num(p, 'armCm', 12) / 100);
    return {
      look: 'Der Kreisel kippt nicht um, sondern weicht zur Seite aus. Je schneller er sich dreht, desto langsamer wandert er im Kreis.',
      calc: `\\Omega = \\frac{m g a}{L} = \\frac{${tx(M, 2)}\\,Nm}{${tx(L, 3)}\\,Nms} = ${tx(omegaPrec, 2)}\\,\\tfrac{1}{s}`,
    };
  },
  'em-leiterschaukel': (p, s) => {
    const F = Math.abs(s.metrics.fL ?? 0);
    const [I, B, l] = [num(p, 'current', 0), num(p, 'bField', 0), num(p, 'wireLenCm', 0)];
    return {
      look: F < 1e-4 ? 'Ohne Strom oder ohne Magnetfeld passiert nichts. Es braucht beides.' : 'Strom und Magnetfeld zusammen drücken den Leiter zur Seite. Dreh den Strom um, dann schwingt er in die andere Richtung.',
      calc: `F = I \\cdot B \\cdot l = ${tx(Math.abs(I))}\\,A \\cdot ${tx(B / 1000, 3)}\\,T \\cdot ${tx(l / 100, 2)}\\,m = ${tx(F * 1000)}\\,mN`,
    };
  },
  'em-induction': (p, s) => {
    const { uMax = 0, omega = 0 } = s.metrics;
    if (p.indMode !== 'generator') return { look: 'Spannung entsteht nur, solange sich das Magnetfeld in der Spule ändert. Steht alles still, ist sie weg.' };
    return {
      look: 'Die Schleife dreht sich im Magnetfeld. Dadurch ändert sich ständig, wie viel Feld hindurchgeht, und genau das erzeugt die Spannung.',
      calc: `U_{max} = n \\cdot B \\cdot A \\cdot \\omega = ${tx(num(p, 'turns'), 0)} \\cdot ${tx(num(p, 'bField') / 1000, 2)}\\,T \\cdot ${tx(num(p, 'areaCm2') / 1e4, 4)}\\,m^2 \\cdot ${tx(omega, 2)}\\,\\tfrac{1}{s} = ${tx(uMax, 2)}\\,V`,
    };
  },
  'em-fadenstrahl': (p, s) => {
    const { rCm = 0, v0 = 0, uHeater = 6 } = s.metrics;
    if (uHeater < 2.2) return { look: 'Der Glühdraht ist zu kalt, es kommen keine Elektronen heraus.' };
    if (p.beamMode === 'wien') return { look: 'Elektrische und magnetische Kraft ziehen in entgegengesetzte Richtungen. Nur bei einem Tempo fliegen die Elektronen geradeaus.', calc: `v = \\frac{E}{B} = ${tx((s.metrics.vWien ?? 0) / 1e6, 2)} \\cdot 10^6\\,\\tfrac{m}{s}` };
    return {
      look: 'Das Magnetfeld zieht die Elektronen immer genau zur Seite. So werden sie nicht schneller, sondern fliegen im Kreis.',
      calc: `r = \\frac{m\\,v}{e\\,B} = \\frac{9{,}11 \\cdot 10^{-31}\\,kg \\cdot ${tx(v0 / 1e6, 2)} \\cdot 10^6\\,\\frac{m}{s}}{1{,}60 \\cdot 10^{-19}\\,C \\cdot ${tx(num(p, 'bField'), 2)}\\,mT} = ${tx(rCm)}\\,cm`,
    };
  },
  'em-braun': (p, s) => {
    const { v0 = 0, uHeater = 6, collided = 0 } = s.metrics;
    if (uHeater < 2.2) return { look: 'Der Glühdraht ist zu kalt, es kommen keine Elektronen heraus.' };
    return {
      look: collided > 0.5 ? 'Die Spannung ist zu groß, der Strahl trifft die Platte. Nimm weniger Ablenkspannung.' : 'Zwischen den Platten wird der Strahl zur positiven Seite gezogen. Danach fliegt er geradeaus weiter bis zum Schirm.',
      calc: `v_0 = \\sqrt{\\frac{2 e\\,U}{m}} = \\sqrt{\\frac{2 \\cdot 1{,}60 \\cdot 10^{-19}\\,C \\cdot ${tx(num(p, 'uAccel'), 0)}\\,V}{9{,}11 \\cdot 10^{-31}\\,kg}} = ${tx(v0 / 1e6)} \\cdot 10^6\\,\\tfrac{m}{s}`,
    };
  },
  'em-superconductor': (_p, s) => {
    const { isSuper = 0, tempK = 77, levHeightMm = 0, fieldQuenched = 0 } = s.metrics;
    return {
      look: isSuper > 0.5 ? `Bei ${tx(tempK, 0)} Kelvin hat die Scheibe keinen Widerstand mehr. Sie verdrängt das Magnetfeld, deshalb schwebt der Magnet ${tx(levHeightMm, 0)} mm hoch.` : fieldQuenched > 0.5 ? 'Das Magnetfeld ist zu stark und zerstört die Supraleitung. Der Magnet fällt.' : 'Die Scheibe ist zu warm. Kühle sie ab, bis der Widerstand plötzlich verschwindet.',
    };
  },
  'q-bragg': (p, s) => {
    const { lambdaPm = 0, uHeater = 6 } = s.metrics;
    if (uHeater < 2.2) return { look: 'Der Glühdraht ist zu kalt, es kommen keine Elektronen heraus.' };
    const U = num(p, 'uAccelKv') * 1000;
    return {
      look: 'Elektronen machen Ringe wie Lichtwellen. Das beweist: Auch Teilchen verhalten sich wie Wellen. Mehr Spannung macht die Ringe kleiner.',
      calc: `\\lambda = \\frac{h}{\\sqrt{2 m e\\,U}} = \\frac{1226\\,pm}{\\sqrt{${tx(U, 0)}}} = ${tx(lambdaPm)}\\,pm`,
    };
  },
  'app-em-wave-3d': (p, s) => {
    const { ePhotonEv = 0, transmittedFrac = 1 } = s.metrics;
    const nm = num(p, 'lambdaNm', 532);
    return {
      look: p.hasPolarizer ? `Der Filter lässt nur eine Schwingrichtung durch. Hier kommen ${tx(transmittedFrac * 100, 0)} % des Lichts hindurch.`.replace('{,}', ',') : 'Elektrisches Feld und Magnetfeld schwingen quer zueinander und quer zur Flugrichtung. Zusammen sind sie Licht.',
      calc: `E = \\frac{h c}{\\lambda} = \\frac{1240\\,eV\\,nm}{${tx(nm, 0)}\\,nm} = ${tx(ePhotonEv, 2)}\\,eV`,
    };
  },
  'nuc-fusion': (_p, s) => {
    const { ignited = 0, deltaMU = 0, qValueMeV = 0, tempMK = 0 } = s.metrics;
    return {
      look: ignited > 0.5 ? `Bei ${tx(tempMK, 0)} Millionen Grad sind die Kerne schnell genug, um trotz Abstoßung zu verschmelzen. Magnete halten das heiße Gas von der Wand fern.` : 'Noch verschmelzen zu wenige Kerne. Es muss heißer, dichter oder besser eingeschlossen sein.',
      calc: `E = \\Delta m\\,c^2 = ${tx(deltaMU, 4)}\\,u \\cdot 931{,}5\\,\\tfrac{MeV}{u} = ${tx(qValueMeV)}\\,MeV`,
    };
  },
  'aero-turbofan': (p, s) => {
    const F = s.metrics.thrustKn ?? 0;
    const v = s.view2D as { turbofanTs?: { mCore: number; mBypass: number; vCoreExit: number; vBypassExit: number; vInMs: number } } | undefined;
    const q = v?.turbofanTs;
    const m = q ? q.mCore + q.mBypass : 0;
    return {
      look: p.engineType === 'turbofan' ? 'Das Triebwerk drückt Luft nach hinten und wird dadurch nach vorn geschoben. Das meiste davon macht der große Propeller vorn, nicht das Feuer.' : 'Das Triebwerk drückt Luft nach hinten und wird dadurch nach vorn geschoben.',
      calc: m > 0 ? `F = \\dot m \\cdot \\Delta v = ${tx(m, 0)}\\,\\tfrac{kg}{s} \\cdot ${tx((F * 1000) / m, 0)}\\,\\tfrac{m}{s} = ${tx(F, 0)}\\,kN` : undefined,
    };
  },
  'cap-highspeed-train': (p, s) => {
    const { vKmh = 0, fAeroKn = 0, curveOverSpeed = 0 } = s.metrics;
    const E = 0.5 * num(p, 'massT', 450) * 1000 * (vKmh / 3.6) ** 2;
    return {
      look: curveOverSpeed > 0.5 ? 'Zu schnell für diese Kurve. Die Schienen müssten stärker geneigt sein.' : fAeroKn > 6 ? 'Bei diesem Tempo kämpft der Zug fast nur noch gegen die Luft. Doppeltes Tempo heißt vierfacher Luftwiderstand.' : 'Beim Anfahren braucht der Zug die Kraft vor allem, um seine große Masse schneller zu machen.',
      calc: `E = \\tfrac{1}{2} m v^2 = \\tfrac{1}{2} \\cdot ${tx(num(p, 'massT', 450), 0)}\\,t \\cdot (${tx(vKmh / 3.6)}\\,\\tfrac{m}{s})^2 = ${tx(E / 1e6)}\\,MJ`,
    };
  },
};
