import type { Fach } from './typen';

/** Formeln, die man im Unterricht schreibt, auch wenn sie auf keinem Lernzettel stehen. Damit liest und ergänzt das Heft besser. */
const TEXT: Partial<Record<Fach, string>> = {
  Mechanik: String.raw`
gleichförmige bewegung: s = v \cdot t ; v = \frac{\Delta s}{\Delta t} ; s = s_0 + v \cdot t ; v = \frac{s}{t}
gleichmäßig beschleunigte bewegung beschleunigung: v = a \cdot t ; v = v_0 + a \cdot t ; s = \frac{1}{2} \cdot a \cdot t^2 ; s = v_0 \cdot t + \frac{1}{2} \cdot a \cdot t^2 ; a = \frac{\Delta v}{\Delta t} ; v^2 = v_0^2 + 2 \cdot a \cdot s ; v = \sqrt{2 \cdot a \cdot s}
freier fall wurf: h = \frac{1}{2} \cdot g \cdot t^2 ; v = g \cdot t ; v = \sqrt{2 \cdot g \cdot h} ; t = \sqrt{\frac{2 \cdot h}{g}} ; y = v_0 \cdot t - \frac{1}{2} \cdot g \cdot t^2 ; x = v_0 \cdot t
kräfte newton reibung hang federkraft: F = m \cdot a ; F_G = m \cdot g ; F_H = m \cdot g \cdot \sin(\alpha) ; F_N = m \cdot g \cdot \cos(\alpha) ; F_R = \mu \cdot F_N ; F = D \cdot s
energie arbeit leistung energieerhaltung: E_{kin} = \frac{1}{2} \cdot m \cdot v^2 ; E_{pot} = m \cdot g \cdot h ; E_{Spann} = \frac{1}{2} \cdot D \cdot s^2 ; W = F \cdot s ; P = \frac{W}{t} ; P = \frac{\Delta E}{\Delta t}
impuls stoß: p = m \cdot v ; F = \frac{\Delta p}{\Delta t} ; m_1 \cdot v_1 + m_2 \cdot v_2 = (m_1 + m_2) \cdot u
kreisbewegung zentripetalkraft: v = \frac{2\pi \cdot r}{T} ; \omega = \frac{2\pi}{T} ; v = \omega \cdot r ; F_Z = \frac{m \cdot v^2}{r} ; F_Z = m \cdot \omega^2 \cdot r ; a_Z = \frac{v^2}{r} ; f = \frac{1}{T}
gravitation planeten satelliten: F = G \cdot \frac{m_1 \cdot m_2}{r^2} ; g = G \cdot \frac{M}{r^2} ; v = \sqrt{\frac{G \cdot M}{r}}
relativität zeitdilatation: \gamma = \frac{1}{\sqrt{1 - \frac{v^2}{c^2}}} ; t = \gamma \cdot t_0 ; l = \frac{l_0}{\gamma} ; E = m \cdot c^2`,
  Elektrizität: String.raw`
elektrisches feld ladung: E = \frac{F}{q} ; F = q \cdot E ; E = \frac{U}{d} ; F = \frac{1}{4\pi \cdot \varepsilon_0} \cdot \frac{Q_1 \cdot Q_2}{r^2} ; E = \frac{1}{4\pi \cdot \varepsilon_0} \cdot \frac{Q}{r^2}
spannung elektronen beschleunigen: U = \frac{W}{q} ; W = q \cdot U ; e \cdot U = \frac{1}{2} \cdot m \cdot v^2 ; v = \sqrt{\frac{2 \cdot e \cdot U}{m}}
kondensator kapazität entladen laden: C = \frac{Q}{U} ; C = \varepsilon_0 \cdot \frac{A}{d} ; C = \varepsilon_0 \cdot \varepsilon_r \cdot \frac{A}{d} ; E = \frac{1}{2} \cdot C \cdot U^2 ; \tau = R \cdot C ; U(t) = U_0 \cdot e^{-\frac{t}{R \cdot C}} ; I(t) = I_0 \cdot e^{-\frac{t}{R \cdot C}}
strom widerstand: U = R \cdot I ; R = \frac{U}{I} ; I = \frac{\Delta Q}{\Delta t} ; P = U \cdot I
magnetfeld lorentzkraft spule fadenstrahlrohr: F = B \cdot I \cdot l ; F_L = q \cdot v \cdot B ; F_L = e \cdot v \cdot B ; r = \frac{m \cdot v}{q \cdot B} ; r = \frac{m \cdot v}{e \cdot B} ; \frac{e}{m} = \frac{2 \cdot U}{B^2 \cdot r^2} ; B = \mu_0 \cdot \frac{N \cdot I}{l} ; B = \mu_0 \cdot \mu_r \cdot \frac{N \cdot I}{l}
hall effekt wienfilter: U_H = B \cdot b \cdot v ; v = \frac{E}{B} ; q \cdot v \cdot B = q \cdot E
zyklotron massenspektrometer: f = \frac{q \cdot B}{2\pi \cdot m} ; T = \frac{2\pi \cdot m}{q \cdot B}
induktion fluss selbstinduktion transformator: \Phi = B \cdot A ; \Phi = B \cdot A \cdot \cos(\alpha) ; U_{ind} = -N \cdot \frac{\Delta \Phi}{\Delta t} ; U_{ind} = B \cdot l \cdot v ; U_{ind} = -L \cdot \frac{\Delta I}{\Delta t} ; L = \mu_0 \cdot \frac{N^2 \cdot A}{l} ; E = \frac{1}{2} \cdot L \cdot I^2 ; \frac{U_1}{U_2} = \frac{N_1}{N_2}`,
  Wellen: String.raw`
schwingung pendel feder: T = 2\pi \cdot \sqrt{\frac{m}{D}} ; T = 2\pi \cdot \sqrt{\frac{l}{g}} ; s(t) = s_0 \cdot \sin(\omega \cdot t) ; f = \frac{1}{T} ; \omega = 2\pi \cdot f
schwingkreis: T = 2\pi \cdot \sqrt{L \cdot C} ; f = \frac{1}{2\pi \cdot \sqrt{L \cdot C}}
wellen licht: c = \lambda \cdot f ; \lambda = \frac{c}{f} ; v = \lambda \cdot f
doppelspalt gitter interferenz beugung: \sin(\alpha) = \frac{k \cdot \lambda}{d} ; d \cdot \sin(\alpha) = k \cdot \lambda ; \Delta s = k \cdot \lambda`,
  Quanten: String.raw`
photoeffekt photonen licht: E = h \cdot f ; E = \frac{h \cdot c}{\lambda} ; E_{kin} = h \cdot f - W_A ; e \cdot U = h \cdot f - W_A ; f_G = \frac{W_A}{h}
teilchen wellen elektronenbeugung materiewellen: \lambda = \frac{h}{p} ; p = \frac{h}{\lambda} ; \lambda = \frac{h}{m \cdot v} ; \lambda = \frac{h}{\sqrt{2 \cdot m \cdot e \cdot U}}`,
  Atome: String.raw`
atom energiestufen linien wasserstoff: \Delta E = h \cdot f ; \Delta E = E_m - E_n ; \frac{1}{\lambda} = R \cdot \left(\frac{1}{n^2} - \frac{1}{m^2}\right)
potentialtopf quantenmodell: E_n = \frac{h^2}{8 \cdot m \cdot L^2} \cdot n^2 ; \lambda = \frac{2 \cdot L}{n}
röntgenstrahlung: \lambda_{min} = \frac{h \cdot c}{e \cdot U}
zerfallsgesetz radioaktivität halbwertszeit absorption: N(t) = N_0 \cdot e^{-\lambda \cdot t} ; A = \lambda \cdot N ; A(t) = A_0 \cdot e^{-\lambda \cdot t} ; \lambda = \frac{\ln(2)}{T} ; T = \frac{\ln(2)}{\lambda} ; I = I_0 \cdot e^{-\mu \cdot d}
kernspaltung fusion massendefekt bindungsenergie: E = \Delta m \cdot c^2 ; E = m \cdot c^2`,
  Wärme: String.raw`
wärme temperatur erwärmen wärmekapazität: Q = c \cdot m \cdot \Delta T ; Q = m \cdot q ; T = \frac{m_1 \cdot T_1 + m_2 \cdot T_2}{m_1 + m_2}
wärmestrom leitung dämmung: P = \lambda \cdot A \cdot \frac{\Delta T}{l} ; P = U \cdot A \cdot \Delta T ; R = \frac{d}{\lambda}
gas druck volumen: p \cdot V = n \cdot R \cdot T ; p = \frac{F}{A} ; p_1 \cdot V_1 = p_2 \cdot V_2 ; \frac{p_1}{T_1} = \frac{p_2}{T_2} ; \frac{V_1}{T_1} = \frac{V_2}{T_2}
hauptsatz arbeit wirkungsgrad entropie: \Delta U = Q + W ; W = -p \cdot \Delta V ; \eta = 1 - \frac{T_{kalt}}{T_{warm}} ; \Delta S = \frac{Q}{T}
strahlung klima: P = \sigma \cdot A \cdot T^4 ; \lambda_{max} = \frac{b}{T}`,
};
export const SAMMLUNG = Object.entries(TEXT).flatMap(([fach, t]) =>
  t
    .trim()
    .split('\n')
    .flatMap((z) => {
      const i = z.indexOf(':');
      return z.slice(i + 1).split(' ; ').map((tex) => ({ fach, worte: z.slice(0, i), tex: tex.trim() }));
    })
);
