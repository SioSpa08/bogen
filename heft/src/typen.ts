import type { Farben } from './tinte';

/** Maße in Papierpunkten: Auf einem iPad mit 132 pt pro Zoll ist ein Kästchen 5 mm und das Blatt echtes A4. */
export const KARO = 26;
export const BREITE = 1092;
export const HOEHE = 1544;
export const RAND = 10 * KARO;

export const FAECHER = ['Mechanik', 'Elektrizität', 'Wellen', 'Quanten', 'Atome', 'Wärme', 'Mathe'] as const;
export type Fach = (typeof FAECHER)[number];
/** Eine eigene Seite gehört zu einem Heft. Ohne genaueres Thema steht hier nur das Gebiet. */
export type SeitenFach = Fach | 'Physik' | 'Frei';
/** Wozu ein Heft gehört. Danach richtet sich, welches Lab es dazu gibt. Leer heißt: einfach zum Schreiben. */
export const GEBIETE = ['Physik', 'Mathe', ''] as const;
export type Gebiet = (typeof GEBIETE)[number];
export const gebietVon = (f: string): Gebiet => (f === 'Mathe' ? 'Mathe' : f === 'Frei' || !f ? '' : 'Physik');
interface Behaelter {
  id: string;
  name: string;
  fach: Gebiet;
  erstellt: number;
  geaendert: number;
  geloescht?: number;
}
export const PAPIERE = ['karo', 'punkte', 'linien', 'blanko'] as const;
export type Papier = (typeof PAPIERE)[number];
export interface Heft extends Behaelter {
  art: 'heft';
  /** Das zuletzt gewählte Papier. Neue Seiten in diesem Heft sehen genauso aus. */
  papier?: Papier;
  /** Ein Heft zum Blättern: Alle Seiten gehören zusammen. Ohne das sind es lose Blätter. */
  durch?: true;
  /** Welcher der vier Umschläge. */
  farbe: number;
  ordner?: string;
}
export interface Ordner extends Behaelter {
  art: 'ordner';
}
export type Werkzeug = 'stift' | 'bleistift' | 'marker' | 'radierer' | 'lasso';

export type Linie = 'strich' | 'punkt';

export interface Strich {
  t: 's';
  mit: Exclude<Werkzeug, 'radierer' | 'lasso'>;
  /** x, y, Druck hintereinander */
  p: number[];
  /** Ohne echten Stiftdruck wird die Strichdicke aus dem Tempo geschätzt. */
  ohneDruck?: boolean;
  /** Dicker oder feiner als normal. */
  dicke?: number;
  /** Eine andere Tinte: Name aus `TINTEN` oder `LEUCHTER`, sonst eine eigene als #rrggbb. */
  farbe?: string;
  /** Gestrichelt oder gepunktet statt durchgezogen. */
  linie?: Linie;
  /** Schon beruhigt, wird genau so gezeichnet, wie die Punkte liegen. */
  glatt?: boolean;
  /** Beim Prüfen nachgetragen, steht in der Korrekturfarbe da. */
  korrektur?: boolean;
  /** Ein Kästchen an der Randlinie: Das ist noch unklar oder inzwischen geklärt. Es zählt nicht als Schrift. */
  frage?: 'offen' | 'klar';
}
export interface Formel {
  t: 'f';
  x: number;
  y: number;
  w: number;
  h: number;
  tex: string;
  /** In der Farbe, in der sie geschrieben war. */
  farbe?: string;
  /** Getippter Text statt einer Formel, `tex` ist dann leer. Er steht in Handschrift auf den Linien. */
  text?: { inhalt: string; breite: number; zeile: number };
}
export interface Versuch {
  t: 'v';
  x: number;
  y: number;
  w: number;
  h: number;
  id: string;
  params: Record<string, number | string | boolean>;
  /** Der eingefrorene Moment als Bild, für helles und dunkles Papier. Leer heißt: beim Zeigen neu zeichnen. */
  bild: string;
  bildDunkel?: string;
  /** Nur eine Zeichnung ohne Beschriftung, sie läuft nicht und verrät nichts. */
  stumm?: boolean;
  /** So viele Sekunden lief der Versuch bis zu diesem Moment. */
  zeit?: number;
}
export interface Foto {
  t: 'b';
  x: number;
  y: number;
  w: number;
  h: number;
  bild: string;
  /** Schrift auf weißem Papier: Sie steht wie Tinte auf dem Heftpapier, nicht als weißer Kasten. */
  zettel?: boolean;
}
export type Ding = Strich | Formel | Versuch | Foto;
export type Kasten = Formel | Versuch | Foto;

/** Vorgedrucktes in Handschrift auf Übungsblättern. */
export interface Druck {
  /** Erst zeigen, wenn aufgedeckt ist: Merkwörter im Rand verschwinden, je sicherer man wird. */
  spaeter?: boolean;
  /** Die Zeichnung des Versuchs. Läuft er gerade selbst auf dem Blatt, wird sie weggelassen. */
  versuch?: boolean;
  /** Gehört zu dieser Frage und erscheint erst, wenn sie an der Reihe ist. */
  frage?: number;
  male: (c: CanvasRenderingContext2D, f: Farben) => void;
}
/** Was der Bogen auf einem Übungsblatt wissen muss. Fehlt der Plan, sucht er die Fragen im Rand. */
export interface Plan {
  stops: number[];
  ende: number;
  /** Hier rastet er beim Ziehen ein: unter jeder Zeile der Lösung. */
  raster: number[];
  /** Liegt auf dem Bogen selbst, zum Beispiel die Zeichnung ohne Beschriftung. */
  drauf?: (c: CanvasRenderingContext2D) => void;
  /** Stichworte zu jeder Frage, als Tipp und zum Vergleichen. */
  tipps?: string[][];
  /** Erst ab hier gibt es einen Rand, darüber liegt der Versuch über die ganze Breite. */
  randAb?: number;
}

export interface Aufgabe {
  text: string;
  loesung: Array<{ label: string; latex: string }>;
}

export interface Seite {
  id: string;
  fach: SeitenFach;
  /** Kennung des Hefts, in dem die Seite liegt. */
  heft?: string;
  /** Selbst gewähltes Papier. Ohne eigene Wahl entscheidet das Fach. */
  papier?: Papier;
  art: 'mitschrift' | 'aufgabe';
  titel: string;
  erstellt: number;
  geaendert: number;
  dinge: Ding[];
  /** Doppelte Messpunkte aus der ersten Fassung sind schon entfernt. */
  heil?: boolean;
  /** Höhe des Kopfs mit Titel und Aufgabentext, immer ganze Kästchen. Er wird nie zugedeckt. */
  kopf: number;
  aufgabe?: Aufgabe;
  /** Fragen, die ein Lernzettel in den Rand gestellt hat. Die Antworten daneben sind die eigenen. */
  rand?: Array<{ y: number; text: string }>;
  /** Die Klausuraufgabe, an der man hier schreibt. Aus der Saat entstehen immer dieselben Zahlen. `punkte`: selbst vergeben, eine Zahl je Zeile im Erwartungsbogen. */
  klausur?: { id: string; saat: number; /** Rechenblatt: die Aufgaben mit ihren gewürfelten Zahlen. */ blatt?: Aufgabe[]; punkte?: Array<number | null>; fertig?: [erreicht: number, von: number] };
  /** Kennung des Lernzettels, den man hier aus dem Kopf aufschreibt. */
  zu?: string;
  /** Ein eigener Lernzettel, geschrieben oder importiert. */
  eigen?: boolean;
  /** Aus dem Kopf entstanden und noch nicht geprüft. */
  pruefen?: boolean;
  /** Gemeinsame Kennung aller Seiten einer Mitschrift. Sie werden zusammen durchgeblättert, ausgegeben und geprüft. */
  stapel?: string;
  urteile?: Urteil[];
  /** Nur auf fertigen Übungsblättern, wird nie gespeichert. */
  druck?: Druck[];
  plan?: Plan;
  /** Wiederholen: Stufe 0 bis 3 und der Tag, an dem die Seite wieder dran ist. */
  stufe: number;
  faellig: string;
  /** Was die Schrifterkennung gelesen hat, nur zum Suchen. */
  text?: string;
  /** Zu diesem Stand der Seite gehört der erkannte Text. */
  gelesen?: number;
  gewusst?: [number, number];
  geuebt?: number;
  geloescht?: number;
}

/** Ein angefangenes Blatt: bei welcher Frage man war und was man schon geschrieben hat. */
export interface Halb {
  id: string;
  nr: number;
  gewusst: number;
  /** Was zu jeder Frage auf dem Bogen stand, gemessen ab der Oberkante der Frage. */
  jeFrage: Strich[][];
  zeit: number;
}

/** Wie gut ein Übungsblatt sitzt. */
/** So steht eine Frage des Lernzettels auf der eigenen Seite. */
export type Urteil = 'stimmt' | 'falsch' | 'fehlt';
export interface Fehler {
  frage: string;
  art: Exclude<Urteil, 'stimmt'>;
  /** An so vielen Tagen saß es seitdem, zuletzt an diesem. */
  gut: number;
  tag?: string;
}
export interface Stand extends Pick<Seite, 'stufe' | 'faellig' | 'gewusst' | 'geuebt'> {
  id: string;
  /** Nur auf dem Fehlerzettel: was noch nicht sitzt. */
  fehler?: Fehler[];
}

/** Mathe steht von allein auf Punkten, alles andere auf Karo. So sieht man jeder Seite an, wohin sie gehört. */
export const papierVon = (s: { fach: string; papier?: Papier }): Papier => (s.papier && PAPIERE.includes(s.papier) ? s.papier : s.fach === 'Mathe' ? 'punkte' : 'karo');
