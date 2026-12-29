/** Grundprinzipien, die quer durch alle Fachbereiche immer wieder auftauchen. */
export interface BigIdea {
  id: string;
  title: string;
  /** Das Prinzip in einem Satz. */
  core: string;
  /** Warum gilt das überhaupt? */
  why: string;
  /** Wie es sich durch die Themen zieht: [Versuch, was man dort davon sieht]. */
  thread: ReadonlyArray<readonly [experimentId: string, note: string]>;
}

export const BIG_IDEAS: readonly BigIdea[] = [
  {
    id: 'energie',
    title: 'Energie geht nie verloren',
    core: 'Energie wechselt nur die Form. Zählt man alles zusammen, ist es vorher und nachher gleich viel.',
    why: 'Die Naturgesetze sind heute dieselben wie gestern. Daraus folgt mathematisch, dass die Energie erhalten bleibt (Satz von Emmy Noether).',
    thread: [
      ['found-energy-skate', 'Höhe wird zu Tempo und wieder zu Höhe.'],
      ['wave-pendulum', 'Das Pendel tauscht im Takt zwischen Lage und Bewegung.'],
      ['wave-oscillator', 'Dasselbe elektrisch: E-Feld gegen B-Feld.'],
      ['em-braun', 'Spannung mal Ladung wird zu Bewegungsenergie.'],
      ['q-photo', 'Photonenenergie gleich Austrittsarbeit plus Rest.'],
      ['th-pv-process', 'Arbeit und Wärme landen in der inneren Energie.'],
      ['nuc-fission', 'Auch Masse zählt mit: Fehlende Masse ist frei gewordene Energie.'],
    ],
  },
  {
    id: 'impuls',
    title: 'Impuls bleibt erhalten',
    core: 'Schwung kann man weitergeben, aber nicht erzeugen. Was einer gewinnt, verliert ein anderer.',
    why: 'Kräfte treten immer paarweise auf. Drückt A auf B, drückt B gleich stark zurück, also heben sich die Änderungen auf.',
    thread: [
      ['ef-collision', 'Vorher gleich nachher, auch wenn es kracht.'],
      ['ast-rocket', 'Gas nach hinten, Rakete nach vorn.'],
      ['ast-swingby-lagrange', 'Die Sonde borgt sich Schwung vom Planeten.'],
      ['aero-airfoil', 'Luft nach unten, Flugzeug nach oben.'],
      ['q-compton', 'Sogar Licht stößt wie eine Billardkugel.'],
      ['app-mri-pet', 'Zwei Photonen fliegen genau entgegengesetzt weg.'],
    ],
  },
  {
    id: 'kraft-beschleunigung',
    title: 'Kraft ändert Bewegung',
    core: 'Ohne Kraft bleibt alles, wie es ist. Entscheidend ist, wie die Kraft zur Bewegung steht.',
    why: 'Zieht sie längs, ändert sich das Tempo. Zieht sie quer, ändert sich nur die Richtung. Konstant quer zu einer Richtung ergibt eine Parabel, immer quer zur Bewegung ergibt einen Kreis.',
    thread: [
      ['ef-track', 'Kraft längs: gleichmäßig schneller.'],
      ['ef-throw', 'Konstante Kraft nach unten: Parabel.'],
      ['em-braun', 'Konstante elektrische Kraft: dieselbe Parabel.'],
      ['ef-circle-kepler', 'Kraft immer zur Mitte: Kreis oder Ellipse.'],
      ['em-fadenstrahl', 'Lorentzkraft immer quer: Kreis.'],
      ['em-mass-spec', 'Schwerere Teilchen fliegen den größeren Kreis.'],
    ],
  },
  {
    id: 'schwingung',
    title: 'Zurück zur Mitte: Schwingungen',
    core: 'Wo eine Rückstellkraft auf Trägheit trifft, schwingt es, und zwar immer nach derselben Gleichung.',
    why: 'Zurück zieht eine Kraft, die mit dem Abstand wächst. Vorbei geht es wegen der Trägheit. Mehr Rückstellung macht schneller, mehr Trägheit macht langsamer.',
    thread: [
      ['found-hooke', 'Die Kraft wächst mit der Auslenkung.'],
      ['wave-pendulum', 'Daraus wird eine Sinusschwingung.'],
      ['wave-pohl', 'Im passenden Takt angestoßen: Resonanz.'],
      ['wave-oscillator', 'C ist die Feder, L die Masse.'],
      ['app-mrt-scanner', 'Kernspins antworten nur auf ihre eigene Frequenz.'],
    ],
  },
  {
    id: 'ueberlagerung',
    title: 'Wellen überlagern sich',
    core: 'Treffen sich zwei Wellen, addieren sie sich. Der Umweg entscheidet: ganze Welle verstärkt, halbe löscht aus.',
    why: 'Jeder Ort kann nur eine Auslenkung haben, nämlich die Summe. Berg plus Berg ist ein hoher Berg, Berg plus Tal ist nichts.',
    thread: [
      ['wave-ripple', 'Im Wasser kann man es direkt sehen.'],
      ['app-anc-headphones', 'Lärm plus Gegenlärm ist Stille.'],
      ['wave-optics', 'Licht plus Licht kann dunkel sein.'],
      ['wave-thin-film', 'So bekommt die Seifenblase ihre Farben.'],
      ['q-doubleslit', 'Auch einzelne Elektronen zeigen es.'],
      ['cap-ligo', 'Damit misst man das Beben der Raumzeit.'],
    ],
  },
  {
    id: 'feld',
    title: 'Felder: Kraft ohne Berührung',
    core: 'Masse und Ladung verändern den Raum um sich. Wer dort hineinkommt, spürt eine Kraft.',
    why: 'Von einem Punkt aus verteilt sich die Wirkung auf immer größere Kugelflächen. Doppelter Abstand heißt vierfache Fläche, also ein Viertel der Stärke.',
    thread: [
      ['ef-cavendish', 'Schon zwei Bleikugeln ziehen sich an.'],
      ['ef-grav-potential', 'Das Schwerefeld als Trichter.'],
      ['em-coulomb', 'Dieselbe Formel mit Ladung statt Masse.'],
      ['em-capacitor', 'Zwei Platten machen das Feld gleichmäßig.'],
      ['nuc-rutherford', 'Das Feld des Kerns verrät seine Größe.'],
    ],
  },
  {
    id: 'aenderung',
    title: 'Änderung erzeugt Gegenwehr',
    core: 'Ändert sich ein Magnetfeld, entsteht eine Spannung, die sich gegen die Änderung stellt.',
    why: 'Sonst würde sich jede kleine Änderung selbst verstärken. Das wäre Energie aus dem Nichts.',
    thread: [
      ['em-induction', 'Spule drehen, Spannung bekommen.'],
      ['em-thomson-ring', 'Der Ring springt vor der Änderung davon.'],
      ['em-transformer', 'Wechselstrom springt ohne Kabel über.'],
      ['app-ice-brake', 'Gegenwehr als Bremse.'],
      ['cap-powergrid', 'Unser gesamtes Stromnetz lebt davon.'],
    ],
  },
  {
    id: 'portionen',
    title: 'Die Natur zählt in Portionen',
    core: 'Im Kleinen gibt es Energie, Ladung und Spin nur in festen Stufen.',
    why: 'Teilchen verhalten sich wie Wellen. Eingesperrte Wellen müssen in ihren Käfig passen, also sind nur bestimmte erlaubt, wie bei einer Gitarrensaite.',
    thread: [
      ['wave-standing-pol', 'Die Saite: Nur passende Wellen überleben.'],
      ['nuc-well', 'Dasselbe mit einem eingesperrten Elektron.'],
      ['nuc-bohr', 'Im Atom werden daraus Energiestufen.'],
      ['em-millikan', 'Auch Ladung gibt es nur stückweise.'],
      ['q-photo', 'Licht gibt Energie nur portionsweise ab.'],
      ['th-blackbody', 'Ohne Portionen würde jeder Ofen UV strahlen.'],
    ],
  },
  {
    id: 'zufall',
    title: 'Viel Zufall ergibt Gesetz',
    core: 'Einzelne Teilchen sind unberechenbar, sehr viele zusammen sind es nicht.',
    why: 'Bei großen Zahlen mitteln sich die Ausreißer weg. Übrig bleibt der Zustand, für den es die meisten Möglichkeiten gibt.',
    thread: [
      ['th-ideal-gas', 'Milliarden Stöße ergeben einen gleichmäßigen Druck.'],
      ['th-entropy', 'Unordnung ist einfach wahrscheinlicher.'],
      ['nuc-decay', 'Zufällige Zerfälle, genaue Halbwertszeit.'],
      ['q-doubleslit', 'Zufällige Treffer, festes Muster.'],
    ],
  },
];

/** Gegenüberstellungen: gleiche Mathematik, andere Größen. */
export interface Analogy {
  id: string;
  title: string;
  left: { name: string; experimentId: string };
  right: { name: string; experimentId: string };
  rows: ReadonlyArray<readonly [label: string, left: string, right: string]>;
  punchline: string;
}

export const ANALOGIES: readonly Analogy[] = [
  {
    id: 'feder-lc',
    title: 'Federpendel und Schwingkreis',
    left: { name: 'Federpendel', experimentId: 'wave-pendulum' },
    right: { name: 'LC-Schwingkreis', experimentId: 'wave-oscillator' },
    rows: [
      ['Was schwingt?', 'Auslenkung $s$', 'Ladung $Q$'],
      ['Tempo', 'Geschwindigkeit $v$', 'Stromstärke $I$'],
      ['Trägheit', 'Masse $m$', 'Induktivität $L$'],
      ['Rückstellung', 'Federkonstante $D$', 'Kehrwert $1/C$'],
      ['Ruhende Energie', '$\\frac{1}{2} D s^2$', '$\\frac{1}{2} \\frac{Q^2}{C}$'],
      ['Bewegte Energie', '$\\frac{1}{2} m v^2$', '$\\frac{1}{2} L I^2$'],
      ['Dauer', '$T = 2\\pi\\sqrt{m/D}$', '$T = 2\\pi\\sqrt{L C}$'],
    ],
    punchline: 'Wer das Federpendel verstanden hat, kann den Schwingkreis schon.',
  },
  {
    id: 'wurf-braun',
    title: 'Waagerechter Wurf und Elektronenstrahl',
    left: { name: 'Wurf', experimentId: 'ef-throw' },
    right: { name: 'Ablenkröhre', experimentId: 'em-braun' },
    rows: [
      ['Kraft', '$F_{\\text{G}} = m g$', '$F_{\\text{el}} = e E$'],
      ['Beschleunigung', '$g$', '$a = \\frac{e E}{m}$'],
      ['Waagerecht', '$x = v_0 t$', '$x = v_0 t$'],
      ['Senkrecht', '$y = \\frac{1}{2} g t^2$', '$y = \\frac{1}{2} \\frac{e E}{m} t^2$'],
      ['Bahn', 'Parabel', 'Parabel, danach gerade'],
    ],
    punchline: 'Ersetze $g$ durch $\\frac{eE}{m}$, und aus dem Wurf wird der Elektronenstrahl.',
  },
  {
    id: 'gravitation-coulomb',
    title: 'Gravitation und elektrisches Feld',
    left: { name: 'Gravitation', experimentId: 'ef-circle-kepler' },
    right: { name: 'E-Feld', experimentId: 'em-coulomb' },
    rows: [
      ['Verursacher', 'Masse $M$', 'Ladung $Q$'],
      ['Kraft', '$G \\frac{M m}{r^2}$', '$\\frac{1}{4\\pi\\varepsilon_0} \\frac{Q q}{r^2}$'],
      ['Feldstärke', '$g = \\frac{F}{m}$', '$E = \\frac{F}{q}$'],
      ['Richtung', 'zieht immer an', 'zieht an oder stößt ab'],
      ['Abschirmen', 'unmöglich', 'mit Metall möglich'],
    ],
    punchline: 'Gleiche Formel. Der große Unterschied: Es gibt keine negative Masse.',
  },
  {
    id: 'gerade-drehung',
    title: 'Gerade Bewegung und Drehung',
    left: { name: 'Geradeaus', experimentId: 'ef-track' },
    right: { name: 'Drehung', experimentId: 'ef-rotation' },
    rows: [
      ['Ort', 'Strecke $s$', 'Winkel $\\varphi$'],
      ['Tempo', '$v$', '$\\omega$'],
      ['Trägheit', 'Masse $m$', 'Trägheitsmoment $J$'],
      ['Ursache', 'Kraft $F = m a$', 'Drehmoment $M = J \\alpha$'],
      ['Schwung', '$p = m v$', '$L = J \\omega$'],
      ['Energie', '$\\frac{1}{2} m v^2$', '$\\frac{1}{2} J \\omega^2$'],
    ],
    punchline: 'Beim Drehen zählt nicht nur, wie viel Masse da ist, sondern auch, wie weit außen sie sitzt.',
  },
  {
    id: 'wasser-strom',
    title: 'Wasserkreislauf und Stromkreis',
    left: { name: 'Wasser', experimentId: 'fluid-venturi' },
    right: { name: 'Strom', experimentId: 'found-ohm-water' },
    rows: [
      ['Antrieb', 'Pumpe', 'Batterie'],
      ['Wie stark?', 'Druckunterschied', 'Spannung $U$'],
      ['Was fließt?', 'Liter pro Sekunde', 'Ampere $I$'],
      ['Bremse', 'enges Rohr', 'Widerstand $R$'],
      ['Speicher', 'Wasserturm', 'Kondensator'],
    ],
    punchline: 'Wo es hinkt: Schneidet man ein Rohr durch, läuft es aus. Ein durchgeschnittenes Kabel stoppt den Strom.',
  },
];

export function getIdeasFor(experimentId: string): Array<{ idea: BigIdea; note: string }> {
  return BIG_IDEAS.flatMap((idea) => {
    const hit = idea.thread.find(([id]) => id === experimentId);
    return hit ? [{ idea, note: hit[1] }] : [];
  });
}

export function getAnalogiesFor(experimentId: string): Analogy[] {
  return ANALOGIES.filter((a) => a.left.experimentId === experimentId || a.right.experimentId === experimentId);
}
