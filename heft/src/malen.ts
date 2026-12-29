import { katexToHtml } from '../../src/ui/katexHelper';
import { reich, t as uebersetzt } from './sprache';
import { fehlende, handAbsatz, handFormel, type HandSatz } from './formelschrift';
import { komma, type Satz, setze } from './satz';
import { beiNeuerSchrift, inVorlage } from './schrift';
import { type Farben, HELL, zeichneStrich } from './tinte';
import { BREITE, type Ding, HOEHE, KARO, type Kasten, RAND, type Seite } from './typen';

const SCHRIFTART = '"IBM Plex Sans", system-ui, sans-serif';
export const ABSCHNITTE = [['Skizze', 0], ['Gegeben', 9], ['Gesucht', 12], ['Rechnung', 14], ['Ergebnis', 24]] as const;
const TEXT_BREITE = BREITE - RAND - 2 * KARO;
/** Grundlinien liegen immer auf den Karolinien, damit alles geordnet aussieht. */
const TITEL_LINIE = 2 * KARO;
const TEXT_LINIE = 4 * KARO;

type Bild = HTMLImageElement | HTMLCanvasElement;
/** Bei Versuchen das Bild für helles und das für dunkles Papier; alte Einträge haben nur eins. */
const inhalt = new WeakMap<Kasten, Satz | [Bild, Bild | null]>();
const texte = new Map<string, { satz: Satz; y: number }>();
const worte = new Map<string, HandSatz>();
beiNeuerSchrift(() => {
  worte.clear();
  texte.clear();
});

/** Kurzer Text in Handschrift, gemerkt, weil er bei jedem Neuzeichnen gebraucht wird. */
export function handWort(roh: string, groesse: number, dicke?: number, eigen = false): HandSatz {
  const t = uebersetzt(roh);
  const key = `${groesse}|${eigen}|${t}`;
  let s = worte.get(key);
  if (!s) {
    const setz = (): HandSatz => handAbsatz(t, { groesse, zeile: KARO, breite: 1e5, dicke });
    s = eigen ? setz() : inVorlage(setz);
    if (worte.size > 300) worte.clear();
    worte.set(key, s);
  }
  return s;
}
/** Setzt Handschrift mit der Grundlinie auf y. */
export const aufLinie = (c: CanvasRenderingContext2D, s: HandSatz, x: number, y: number, farbe: string): void => s.male(c, x, y - s.grund - 1.5, farbe);

/** Formeln stehen in Handschrift im Heft. Nur was die nicht kann, wird gedruckt. */
export const formelSatz = async (tex: string): Promise<Satz> => handFormel(komma(tex), 28, 2.7) ?? setze(katexToHtml(`\\displaystyle ${komma(tex)}`), 21);

/** Aufgabentext: möglichst luftig in Handschrift, auf alten Seiten mit kleinem Kopf enger oder gedruckt. */
async function aufgabenSatz(text: string, platz = Infinity): Promise<{ satz: Satz; y: number }> {
  const t = komma(uebersetzt(text));
  if (!fehlende(t.replace(/\$[^$]*\$/g, '')).length)
    for (const [groesse, zeile] of [[25, 2 * KARO], [21, KARO]] as const) {
      const satz = inVorlage(() => handAbsatz(t, { groesse, zeile, breite: TEXT_BREITE, dicke: 2.4 }));
      const y = Math.max(TITEL_LINIE + KARO / 2, TEXT_LINIE - satz.grund - 1.5);
      if (y + satz.h <= platz) return { satz, y };
    }
  return { satz: await setze(reich(t), 17, TEXT_BREITE - 40), y: 3 * KARO };
}
const textKey = (s: Seite): string => `${s.kopf}|${s.aufgabe?.text}`;

async function ladeKasten(d: Kasten): Promise<void> {
  if (inhalt.has(d)) return;
  if (d.t === 'f') {
    const satz = await formelSatz(d.tex);
    // Alte Seiten kennen noch die Maße der gedruckten Fassung
    [d.w, d.h] = [Math.ceil(satz.w), Math.ceil(satz.h)];
    inhalt.set(d, satz);
    return;
  }
  // Ein kaputtes Bild darf nicht die ganze Seite verhindern
  const lade = async (q?: string): Promise<Bild | null> => {
    if (!q) return null;
    const img = new Image();
    img.src = q;
    return img.decode().then(() => img, () => null);
  };
  const [hell, dunkel] = await Promise.all([lade(d.bild), lade(d.t === 'v' ? d.bildDunkel : undefined)]);
  if (hell) inhalt.set(d, [hell, dunkel]);
  else if (d.t === 'v') {
    const { zeichneVersuch } = await import('./versuchsbild');
    await zeichneVersuch(d).then((q) => inhalt.set(d, q), () => undefined);
  }
}

/** Ein gerade eingefrorener Versuch muss nicht erst wieder aus der Datei gelesen werden. */
export const merkeBild = (d: Kasten, bilder: [HTMLCanvasElement, HTMLCanvasElement]): void => void inhalt.set(d, bilder);

/** Lädt Formeln und Bilder, bevor gezeichnet wird. */
export async function bereite(s: Seite): Promise<void> {
  await Promise.all([
    ...s.dinge.map((d) => (d.t === 's' ? null : ladeKasten(d))),
    s.aufgabe && !texte.has(textKey(s)) ? aufgabenSatz(s.aufgabe.text, s.kopf).then((t) => texte.set(textKey(s), t)) : null,
  ]);
}
/** Nach einer neuen Handschrift sind die gemerkten Formeln veraltet. */
export function vergissFormeln(s: Seite): void {
  for (const d of s.dinge) if (d.t === 'f') inhalt.delete(d);
}

/** So hoch muss der Kopf sein, damit Titel und Aufgabentext hineinpassen. */
export async function kopfHoehe(s: Seite): Promise<number> {
  if (!s.aufgabe) return 4 * KARO;
  const { satz, y } = await aufgabenSatz(s.aufgabe.text);
  return Math.ceil((y + satz.h + KARO / 4) / KARO) * KARO;
}

/** Für dunkles Papier: Weiß wird durchsichtig dunkel, Tinte hell, die Farbe bleibt dieselbe. */
function imDunkeln(hell: Bild): HTMLCanvasElement {
  const c = document.createElement('canvas');
  [c.width, c.height] = hell instanceof HTMLImageElement ? [hell.naturalWidth, hell.naturalHeight] : [hell.width, hell.height];
  const x = c.getContext('2d')!;
  x.drawImage(hell, 0, 0);
  const bild = x.getImageData(0, 0, c.width, c.height);
  const { data } = bild;
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    // Nur die Helligkeit wird umgekehrt, Tinte noch etwas heller, damit man sie gut lesen kann
    const um = 255 - Math.max(r, g, b) - Math.min(r, g, b) + 0.24 * (255 - Math.min(r, g, b));
    data[i] = r + um;
    data[i + 1] = g + um;
    data[i + 2] = b + um;
  }
  x.putImageData(bild, 0, 0);
  return c;
}

export function maleKasten(c: CanvasRenderingContext2D, d: Kasten, f: Farben, x = d.x, y = d.y, bis = 1): void {
  const was = inhalt.get(d);
  if (!was) return;
  if (Array.isArray(was)) {
    const [hell] = was;
    let [, dunkel] = was;
    const zettel = d.t === 'b' && d.zettel;
    if (zettel && f.dunkel && !dunkel) {
      dunkel = imDunkeln(hell);
      inhalt.set(d, [hell, dunkel]);
    }
    c.save();
    // Die Zeichnung liegt wie Tinte auf dem Papier, das Karo scheint durch
    if (f.dunkel && dunkel) c.globalCompositeOperation = 'lighten';
    else if (f.dunkel || (d.t === 'b' && !zettel)) {
      c.beginPath();
      c.roundRect(x, y, d.w, d.h, 6);
      c.clip();
    } else c.globalCompositeOperation = 'multiply';
    c.drawImage((f.dunkel && dunkel) || hell, x, y, d.w, d.h);
    c.restore();
  } else was.male(c, x, y, f.stift, bis);
}

export interface MalWunsch {
  farben?: Farben;
  /** Während man den Titel tippt, steht er im Eingabefeld und nicht auf dem Papier. */
  ohneTitel?: boolean;
  hinweis?: boolean;
  ohne?: ReadonlySet<Ding> | null;
  /** Auch das zeigen, was erst nach dem Aufdecken erscheint. */
  alles?: boolean;
  /** Der Versuch läuft gerade auf dem Blatt, seine Zeichnung würde doppelt erscheinen. */
  ohneVersuch?: boolean;
  /** Nur die Fragen bis zu dieser zeigen, damit man Schritt für Schritt geht. */
  bis?: number;
}

export function malePapier(c: CanvasRenderingContext2D, f: Farben, rand = true, breite = BREITE, hoehe = HOEHE, randAb = 0, punkte = false): void {
  c.fillStyle = f.papier;
  c.fillRect(0, 0, breite, hoehe);
  // Mathe steht auf Punkten, Physik auf Karo: So sieht man jeder Seite an, wohin sie gehört
  c.fillStyle = punkte ? f.punkt : f.karo;
  if (punkte) {
    c.beginPath();
    for (let y = KARO; y < hoehe; y += KARO) for (let x = KARO; x < breite; x += KARO) c.rect(x - 1.1, y - 1.1, 2.2, 2.2);
    c.fill();
  } else {
    for (let x = KARO; x < breite; x += KARO) c.fillRect(x - 0.5, 0, 1, hoehe);
    for (let y = KARO; y < hoehe; y += KARO) c.fillRect(0, y - 0.5, breite, 1);
  }
  if (!rand) return;
  c.fillStyle = f.rand;
  c.fillRect(RAND - 0.75, randAb, 1.5, hoehe - randAb);
}

function maleTitel(c: CanvasRenderingContext2D, titel: string, farbe: string, links = RAND + KARO, eigen = false): void {
  const platz = BREITE - links - KARO;
  if (fehlende(titel).length) {
    c.fillStyle = farbe;
    c.font = `600 32px ${SCHRIFTART}`;
    c.fillText(titel, links, TITEL_LINIE, platz);
    return;
  }
  let s = handWort(titel, 38, 3.6, eigen);
  if (s.w > platz) s = handWort(titel, Math.floor((38 * platz) / s.w), 3, eigen);
  aufLinie(c, s, links, TITEL_LINIE, farbe);
}

export function maleSeite(c: CanvasRenderingContext2D, s: Seite, { farben: f = HELL, ohneTitel, hinweis, ohne, alles, ohneVersuch, bis = Infinity }: MalWunsch = {}): void {
  malePapier(c, f, true, BREITE, HOEHE, s.plan?.randAb, s.fach === 'Mathe');
  c.textBaseline = 'alphabetic';
  if (!ohneTitel) {
    if (s.titel) maleTitel(c, s.titel, f.text, s.plan?.randAb ? KARO : undefined, !s.druck);
    else if (hinweis) maleTitel(c, 'Titel', f.rand);
  }
  const text = s.aufgabe && texte.get(textKey(s));
  if (text) text.satz.male(c, RAND + KARO, text.y, f.text);
  if (s.art === 'aufgabe') for (const [wort, zeile] of ABSCHNITTE) aufLinie(c, handWort(wort, 23), KARO, s.kopf + (zeile + 1) * KARO, f.bleistift);
  else if (hinweis && !s.dinge.length && !s.druck) {
    aufLinie(c, handWort('Hier deine Frage', 23), KARO, s.kopf + KARO, f.rand);
    aufLinie(c, handWort('Hier die Antwort dazu', 23), RAND + KARO, s.kopf + KARO, f.rand);
  }
  for (const q of s.rand ?? []) inVorlage(() => handAbsatz(q.text, { groesse: 21, zeile: KARO, breite: RAND - 2 * KARO, dicke: 2.1 })).male(c, KARO, q.y + 2, f.text);
  for (const d of s.druck ?? []) if ((alles || !d.spaeter) && !(ohneVersuch && d.versuch) && (d.frage ?? 0) <= bis) d.male(c, f);
  for (const d of s.dinge) if (d.t !== 's' && !ohne?.has(d)) maleKasten(c, d, f);
  for (const d of s.dinge) if (d.t === 's' && !ohne?.has(d)) zeichneStrich(c, d, f);
}

/** Kleines Bild der Seite, auf Wunsch nur der obere Teil. */
export function vorschau(canvas: HTMLCanvasElement, s: Seite, breite: number, hoehe: number, farben: Farben): void {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(breite * dpr);
  canvas.height = Math.round(hoehe * dpr);
  const c = canvas.getContext('2d')!;
  const k = (breite * dpr) / BREITE;
  c.setTransform(k, 0, 0, k, 0, 0);
  maleSeite(c, s, { farben });
}
