import { beiNeuerSchrift, inVorlage } from './schrift';
import { type Uebung, THEMA } from './blaetter';
import { KOPF_BREITE, TEIL, type Teil } from './lernen';
import { handAbsatz, handFormel, type HandSatz } from './formelschrift';
import { aufLinie } from './malen';
import { funktionenIn } from './mathe';
import type { Farben } from './tinte';
import { BREITE, type Druck, KARO, type Plan, RAND, type Seite } from './typen';
import { tagIn } from './wiederholen';

const X = RAND + KARO;
const BREIT = BREITE - RAND - 2 * KARO;
const RAND_BREIT = RAND - 1.6 * KARO;
/** Auf ganze Kästchen aufrunden. */
const karo = (v: number): number => Math.ceil(v / KARO - 0.01) * KARO;

type Wer = 'text' | 'stift' | 'bleistift';
const schrift = (s: HandSatz, x: number, linie: number, wer: Wer, spaeter = false): Druck => ({ spaeter, male: (c, f) => aufLinie(c, s, x, linie, f[wer]) });

/** Die letzten Blätter bleiben fertig liegen. Das Schreiben dauert am längsten, so geschieht es nur einmal. */
const fertige = new Map<string, Promise<Seite>>();
beiNeuerSchrift(() => fertige.clear());
async function einmal(id: string, tu: () => Promise<Seite>): Promise<Seite> {
  const da = fertige.get(id) ?? tu();
  fertige.delete(id);
  fertige.set(id, da);
  if (fertige.size > 8) fertige.delete(fertige.keys().next().value!);
  try {
    return { ...(await da), dinge: [], faellig: tagIn(1) };
  } catch (e) {
    fertige.delete(id);
    throw e;
  }
}
export const baue = (u: Uebung, stufe = 0): Promise<Seite> => einmal(`${u.id} ${stufe}`, () => setze(u, stufe));
/** Ein Fehlerzettel trägt dieselbe Kennung, hat aber jedes Mal andere Fragen. Er wird immer neu gesetzt. */
export const baueTeil = (t: Teil): Promise<Seite> => (TEIL.get(t.id) === t ? einmal(t.id, () => setzeTeil(t)) : setzeTeil(t));

type Bilder = readonly [HTMLCanvasElement, HTMLCanvasElement];
/** Eine Zeichnung wie Tinte aufs Papier legen, das Karo scheint durch. */
const bild = (b: Bilder, x: number, y: number, w: number, h: number): Druck => ({
  male: (c, f: Farben) => {
    c.save();
    c.globalCompositeOperation = f.dunkel ? 'lighten' : 'multiply';
    c.drawImage(b[f.dunkel ? 1 : 0], x, y, w, h);
    c.restore();
  },
});

async function skizze(id: string, w: number, h: number, stumm: boolean, params?: Teil['regler']): Promise<Bilder | null> {
  const { skizziere } = await import('./versuchsbild');
  return skizziere(id, w, h, stumm, 1.2, params).catch(() => null);
}

/** Merkwort oder Name im Rand. Mehrere Zeilen wachsen nach oben, die letzte steht neben der Lösung. */
function randwort(t: string, linie: number, spaeter: boolean, oben: number): Druck {
  const s = inVorlage(() => handAbsatz(t, { groesse: 21, zeile: KARO, breite: RAND_BREIT, dicke: 2.1 }));
  return schrift(s, KARO, Math.max(oben + KARO, linie - (s.zeilen - 1) * KARO), 'bleistift', spaeter);
}

/** Immer neue Reihenfolge, sonst merkt man sich nur, was nach was kommt. */
function mische<T>(q: readonly T[], keim: number): T[] {
  if (!keim) return [...q];
  const aus = [...q];
  let z = keim * 7919;
  for (let i = aus.length - 1; i > 0; i--) {
    z = (z * 48271 + 11) % 2147483647;
    const j = z % (i + 1);
    [aus[i], aus[j]] = [aus[j], aus[i]];
  }
  return aus;
}

/**
 * Baut aus einem Eintrag der Bibliothek ein fertiges Heftblatt: oben Frage und Skizze, darunter in Handschrift die
 * Lösung, die unter dem Bogen liegt. Je höher die Stufe, desto weniger Merkwörter stehen im Rand.
 */
async function setze(u: Uebung, stufe: number): Promise<Seite> {
  const thema = THEMA.get(u.thema)!;
  const druck: Druck[] = [];
  const titel = u.titel || thema.name;
  let kopf = 4 * KARO;
  const [bw, bh] = [12.8 * KARO, 8 * KARO];
  if (u.frage) {
    // In Mathe zeigt das Bild genau die Funktion aus der Aufgabe. Ein allgemeines Bild wäre hier das falsche
    const eigene = u.fach === 'Mathe' && u.art === 'herleiten' ? funktionenIn(u.frage) : undefined;
    const mitBild = u.art !== 'beschriften' && eigene !== null;
    const s = inVorlage(() => handAbsatz(u.frage!, { groesse: 26, zeile: 2 * KARO, breite: mitBild ? BREIT - bw - 1.5 * KARO : BREIT, dicke: 2.5 }));
    druck.push(schrift(s, X, 4 * KARO, 'text'));
    kopf = karo(4 * KARO - s.grund + s.h + KARO / 2);
    if (mitBild) {
      const b = await (eigene ? skizze('m-bild', bw, bh, true, eigene) : skizze(u.thema, bw, bh, true));
      if (b) druck.push(bild(b, BREITE - KARO - bw, 3 * KARO, bw, bh));
      kopf = Math.max(kopf, 12 * KARO);
    }
  }
  const plan: Plan = { stops: [kopf], ende: kopf, raster: [] };
  let y = kopf;

  if (u.art === 'beschriften') {
    const [w, h] = [28 * KARO, 17.5 * KARO];
    const [mit, ohne] = await Promise.all([skizze(u.thema, w, h, false), skizze(u.thema, w, h, true)]);
    if (mit) druck.push(bild(mit, X, y + KARO / 2, w, h));
    if (ohne) plan.drauf = (c) => c.drawImage(ohne[0], KARO, 0, w, h);
    y = karo(y + h + KARO / 2);
  } else if (u.art === 'erklaeren') {
    y += KARO / 2;
    for (const z of u.zeilen) {
      const s = handAbsatz(z.inhalt, { groesse: 27, zeile: 2 * KARO, breite: BREIT - KARO, dicke: 2.6 });
      const linie = karo(y + s.grund);
      druck.push(schrift(handAbsatz('–', { groesse: 27, zeile: KARO, breite: 99, dicke: 2.6 }), X, linie, 'stift'), schrift(s, X + KARO, linie, 'stift'));
      y = karo(linie - s.grund + s.h);
      plan.raster.push(y);
    }
  } else {
    // Merkwörter: beim ersten Mal alle, dann nur noch das erste, danach keins
    const merk = stufe === 0 ? Infinity : stufe === 1 ? 1 : 0;
    const formeln = u.art === 'formeln';
    const zeilen = formeln ? mische(u.zeilen, stufe) : u.zeilen;
    if (formeln) plan.stops = [];
    zeilen.forEach((z, i) => {
      const s = handFormel(z.inhalt, 28, 2.7)!;
      const oben = y;
      const linie = karo(y + KARO / 3 + s.grund);
      druck.push(schrift(s, X, linie, 'stift'), randwort(z.rand, linie, !formeln && i >= merk, oben));
      let unten = linie - s.grund + s.h;
      if (z.bemerkung) {
        const platz = BREIT - s.w - 1.5 * KARO;
        const neben = handAbsatz(z.bemerkung, { groesse: 21, zeile: KARO, breite: platz, dicke: 2.1 });
        if (neben.zeilen === 1 && neben.w <= platz) druck.push(schrift(neben, X + s.w + 1.5 * KARO, linie, 'bleistift'));
        else {
          const q = handAbsatz(z.bemerkung, { groesse: 21, zeile: KARO, breite: BREIT, dicke: 2.1 });
          const drunter = karo(unten + q.grund);
          druck.push(schrift(q, X, drunter, 'bleistift'));
          unten = drunter + q.h - q.grund;
        }
      }
      if (formeln) plan.stops.push(oben);
      y = Math.max(karo(unten + KARO / 4), oben + 3 * KARO);
      if (!formeln) plan.raster.push(y);
    });
  }
  plan.ende = y;
  return { id: `blatt-${u.id}`, fach: u.fach, art: 'mitschrift', titel, erstellt: 0, geaendert: 0, dinge: [], kopf, stufe, faellig: tagIn(1), druck, plan };
}

/** Vorschau eines leeren Blatts für „Aus dem Kopf“: nur Titel und stumme Zeichnung. */
export async function baueKopf(t: Teil): Promise<Seite> {
  const [w, h] = [KOPF_BREITE * KARO, KOPF_BREITE * 0.625 * KARO];
  const b = await skizze(t.versuche[0], w, h, true, t.regler);
  return { id: `kopf-${t.id}`, fach: t.fach, art: 'mitschrift', titel: t.titel, erstellt: 0, geaendert: 0, dinge: [], kopf: 4 * KARO, stufe: 0, faellig: tagIn(1), druck: b ? [bild(b, BREITE - KARO - w, 3 * KARO, w, h)] : [] };
}

/** Platz des Versuchs auf dem Lernzettel, daneben liegen die Regler. */
export const BUEHNE = { x: KARO, y: 4 * KARO, w: 25 * KARO, h: 15.625 * KARO } as const;

/**
 * Lernzettel: oben läuft der Versuch, darunter kommt Frage für Frage. Links steht die Frage, rechts unter dem Bogen die
 * Erklärung dazu. So versucht man es immer erst selbst.
 */
async function setzeTeil(t: Teil): Promise<Seite> {
  const druck: Druck[] = [];
  const b = await skizze(t.versuche[0], BUEHNE.w, BUEHNE.h, false, t.regler);
  if (b) druck.push({ ...bild(b, BUEHNE.x, BUEHNE.y, BUEHNE.w, BUEHNE.h), versuch: true });
  const kopf = 20 * KARO;
  const plan: Plan = { stops: [], ende: kopf, raster: [], tipps: t.schritte.map((s) => s.stichworte), randAb: kopf };
  let y = kopf;
  for (const [nr, s] of t.schritte.entries()) {
    const oben = y;
    plan.stops.push(oben);
    const frage = inVorlage(() => handAbsatz(s.frage, { groesse: 21, zeile: KARO, breite: RAND_BREIT, dicke: 2.1 }));
    druck.push({ ...schrift(frage, KARO, oben + KARO, 'text'), frage: nr });
    for (const q of s.teile) {
      if (q.art === 'formel') {
        const f = handFormel(q.inhalt, 24, 2.4)!;
        const linie = karo(y + 5 + f.grund);
        druck.push(schrift(f, X + KARO, linie, 'stift'));
        let unten = linie - f.grund + f.h;
        if (q.bemerkung) {
          const platz = BREIT - f.w - 2.5 * KARO;
          const neben = handAbsatz(q.bemerkung, { groesse: 20, zeile: KARO, breite: Math.max(platz, 1), dicke: 2 });
          if (neben.zeilen === 1 && neben.w <= platz) druck.push(schrift(neben, X + f.w + 2.5 * KARO, linie, 'bleistift'));
          else {
            const drunter = handAbsatz(q.bemerkung, { groesse: 20, zeile: KARO, breite: BREIT - KARO, dicke: 2 });
            const l = karo(unten + drunter.grund);
            druck.push(schrift(drunter, X + KARO, l, 'bleistift'));
            unten = l - drunter.grund + drunter.h;
          }
        }
        y = karo(unten - 4);
        continue;
      }
      const a = handAbsatz(q.inhalt, { groesse: 21, zeile: KARO, breite: BREIT, dicke: 2.1 });
      const linie = karo(y + a.grund);
      if (q.art === 'merk') druck.push({ male: (c, f) => markiere(c, X, linie, a, f) });
      druck.push(schrift(a, X, linie, 'stift'));
      y = karo(linie - a.grund + a.h - 4);
    }
    // Zwischen zwei Fragen bleibt eine Zeile frei
    y = Math.max(y, oben + karo(frage.h - 4)) + KARO;
    plan.raster.push(y);
  }
  plan.ende = y;
  return { id: `teil-${t.id}`, fach: t.fach, art: 'mitschrift', titel: t.titel, erstellt: 0, geaendert: 0, dinge: [], kopf, stufe: 0, faellig: tagIn(1), druck, plan };
}

/** Merksatz mit dem Marker unterlegt, Zeile für Zeile. */
function markiere(c: CanvasRenderingContext2D, x: number, linie: number, a: ReturnType<typeof handAbsatz>, f: Farben): void {
  c.save();
  c.fillStyle = f.marker;
  c.globalAlpha = f.dunkel ? 0.35 : 0.55;
  for (let i = 0; i < a.zeilen; i++) {
    c.beginPath();
    c.roundRect(x - 6, linie + i * KARO - 18, (i === a.zeilen - 1 && a.zeilen > 1 ? 0.96 : 1) * a.w + 12, 23, 7);
    c.fill();
  }
  c.restore();
}
