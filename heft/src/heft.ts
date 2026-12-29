import { buendle, geordnet, ohneNummer } from './stapel';
import { hand, icon, kaestchen, knopf, mach, melde, ueberschrift } from './dom';
import { holeLernzettel } from './foto';
import { type Ansicht, app, farben, gehe, lage, lege, letztesFach, merkeFach, speicherFehler } from './lage';
import { bereite, vorschau } from './malen';
import { alleSeiten, neueId, neueSeite, sichereAlle } from './speicher';
import { BREITE, FAECHER, HOEHE, type Seite } from './typen';
import { istBeschrieben, tagIn, titelVon } from './wiederholen';

/** Ansicht unterhalb der Startseite: oben zurück und der Name, darunter der Inhalt. */
export function unterseite(name: string, ziel: string, zurueck: string, rechts: Node[] = []): { seite: HTMLElement; haupt: HTMLElement } {
  const seite = mach('div', 'thema');
  const kopf = mach('header', 'thema-kopf');
  const raus = knopf('still nur-icon', '', 'caret-left', () => gehe(ziel));
  raus.setAttribute('aria-label', `Zurück zu ${zurueck}`);
  kopf.append(raus, ueberschrift('h1', name, 36));
  if (rechts.length) {
    const r = mach('div', 'kopf-rechts');
    r.append(...rechts);
    kopf.append(r);
  }
  const haupt = mach('main', 'inhalt');
  seite.append(kopf, haupt);
  return { seite, haupt };
}

/** Zeichnet ein Vorschaubild, sobald es sichtbar wird. Bei vielen Seiten bleibt die Übersicht so schnell. */
function bildVon(s: Seite, bilder: Array<() => void>, anteil: number): HTMLCanvasElement {
  const c = mach('canvas');
  c.setAttribute('aria-hidden', 'true');
  let nah = false;
  const male = (): void => {
    if (nah && c.clientWidth) void bereite(s).then(() => c.clientWidth && vorschau(c, s, c.clientWidth, c.clientWidth * anteil, farben()));
  };
  new IntersectionObserver((e, o) => {
    if (!e.some((q) => q.isIntersecting)) return;
    nah = true;
    o.disconnect();
    male();
  }, { rootMargin: '400px' }).observe(c);
  bilder.push(male);
  return c;
}

/** Alle eigenen Seiten, auf Wunsch nur ein Fach oder der Papierkorb. */
export async function heft(filter: string): Promise<Ansicht> {
  const alle = await alleSeiten();
  const da = alle.filter((s) => !s.geloescht);
  const korb = alle.filter((s) => s.geloescht);
  const { box, zu } = neueSeiteMenue(FAECHER.find((f) => f === filter) ?? letztesFach());
  const { seite, haupt } = unterseite('Meine Seiten', '#/', 'Start', filter === 'Papierkorb' ? [] : [box]);
  const nav = mach('nav', 'filter');
  nav.setAttribute('aria-label', 'Fächer');
  // Seiten aus Fächern, die es nicht mehr gibt, bleiben erreichbar
  for (const f of ['Alle', ...new Set<string>([...FAECHER.filter((q) => da.some((s) => s.fach === q)), ...da.map((s) => s.fach)]), ...(korb.length ? ['Papierkorb'] : [])]) {
    const a = mach('a', '', f);
    a.href = f === 'Alle' ? '#/seiten' : `#/seiten/${encodeURIComponent(f)}`;
    if (f === filter) a.setAttribute('aria-current', 'page');
    nav.append(a);
  }
  const bilder: Array<() => void> = [];
  const zeigt = filter === 'Papierkorb' ? korb : filter === 'Alle' ? da : da.filter((s) => s.fach === filter);
  haupt.append(nav, zeigt.length ? filter === 'Papierkorb' ? gitter(zeigt, bilder) : gitter(buendle(zeigt), bilder, zeigt) : leer(filter === 'Papierkorb' ? 'Der Papierkorb ist leer.' : 'Noch ist alles weiß.'));
  const breiter = (): void => {
    for (const b of bilder) b();
  };
  document.addEventListener('pointerdown', zu);
  window.addEventListener('resize', breiter);
  app.replaceChildren(seite);
  document.title = 'Meine Seiten';
  breiter();
  return {
    raeumeAuf: () => {
      document.removeEventListener('pointerdown', zu);
      window.removeEventListener('resize', breiter);
    },
  };
}
/** Mit `alle` steht jede Mitschrift nur einmal da, egal wie viele Seiten sie hat. */
export function gitter(seiten: Seite[], bilder: Array<() => void>, alle?: Seite[]): HTMLElement {
  const g = mach('div', 'gitter');
  for (const s of seiten) g.append(karte(s, bilder, alle ? geordnet(s, alle) : [s]));
  return g;
}
export function leer(text: string): HTMLElement {
  const l = mach('div', 'leerseite');
  l.append(hand(text, 26));
  return l;
}

/** Zeile in Listen: ein Kästchen je Blatt, dann der Name. */
export function verweis(ziel: string, name: string, ids: string[], breite = 640, art = ''): HTMLElement {
  const a = mach('a', 'blattzeile');
  a.href = ziel;
  const f = felder(ids);
  // Beim Öffnen wird das kleine Kästchen zum ganzen Blatt
  (f.firstElementChild as SVGElement | null)?.setAttribute('data-wachs', ziel);
  a.append(f, hand(name, 21, breite));
  if (art) a.append(mach('span', 'art', art));
  return a;
}
export function felder(ids: string[]): HTMLElement {
  const heute = tagIn(0);
  const f = mach('span', 'felder');
  for (const id of ids) {
    const s = lage.staende.get(id);
    const k = kaestchen(s?.stufe ?? 0, Boolean(s && s.faellig <= heute));
    if (lage.frisch.delete(id)) k.classList.add('malt');
    f.append(k);
  }
  return f;
}

export function neueSeiteMenue(fach: (typeof FAECHER)[number]): { box: HTMLElement; zu: (e: Event) => void } {
  const box = mach('div', 'neu');
  const menue = mach('div', 'menue arten');
  menue.hidden = true;
  const neu = knopf('', 'Neue Seite', 'plus', () => {
    menue.hidden = !menue.hidden;
    neu.setAttribute('aria-expanded', String(!menue.hidden));
    if (menue.childElementCount) return;
    for (const [art, name] of [['mitschrift', 'Mitschrift'], ['aufgabe', 'Aufgabe'], ['lernzettel', 'Lernzettel'], ['import', 'Importieren']] as const) {
      const b = mach('button');
      const blatt = mach('span', 'blattbild');
      if (art === 'import') blatt.append(icon('download-simple'));
      else {
        const c = mach('canvas');
        const s = neueSeite(fach, art === 'aufgabe' ? art : 'mitschrift');
        // Ein paar Zeilen, damit man sieht, wofür die Seite gedacht ist
        vorschau(c, s, 96, 96 * (HOEHE / BREITE), farben());
        blatt.append(c);
        if (art === 'lernzettel') blatt.append(mach('i', 'stempelchen'));
      }
      b.append(blatt, hand(name, 19));
      b.onclick = () => {
        menue.hidden = true;
        if (art === 'import') void importiere(fach);
        else if (art === 'lernzettel') void lege(fach, 'mitschrift', '', { eigen: true });
        else void lege(fach, art);
      };
      menue.append(b);
    }
  });
  neu.setAttribute('aria-expanded', 'false');
  box.append(neu, menue);
  return {
    box,
    zu: (e) => {
      if (box.contains(e.target as Node)) return;
      menue.hidden = true;
      neu.setAttribute('aria-expanded', 'false');
    },
  };
}

/** Lernzettel von Papier oder als PDF. Jedes Blatt wird eine Seite, die auf das Prüfen wartet. */
async function importiere(fach: (typeof FAECHER)[number]): Promise<void> {
  // Erst nach der Auswahl läuft der Kringel, vorher ist das Fenster des Systems offen
  let wahl: Awaited<ReturnType<typeof holeLernzettel>> = null;
  try {
    wahl = await holeLernzettel();
  } catch {
    melde('Diese Datei lässt sich nicht öffnen.');
  }
  if (!wahl?.blaetter.length) return;
  const { titel, blaetter } = wahl;
  const stapel = blaetter.length > 1 ? { stapel: neueId() } : {};
  const seiten = blaetter.map((b, i): Seite => ({ ...neueSeite(fach, 'mitschrift', titel && blaetter.length > 1 ? `${titel} (${i + 1})` : titel), erstellt: Date.now() + i, dinge: [b], eigen: true, pruefen: true, ...stapel }));
  try {
    await sichereAlle(seiten);
    merkeFach(fach);
    gehe(`#/seite/${seiten[0].id}`);
    if (seiten.length > 1) melde(`${seiten.length} Seiten importiert. Wisch zur Seite, um zu blättern.`);
  } catch {
    speicherFehler();
  }
}

function karte(s: Seite, bilder: Array<() => void>, folge: Seite[]): HTMLElement {
  const voll = folge.filter(istBeschrieben);
  const faellig = voll.some((q) => q.faellig <= tagIn(0));
  const a = mach('a', 'karte');
  a.href = `#/seite/${s.id}`;
  const bild = mach('div', 'karte-bild');
  bild.dataset.wachs = a.href.slice(a.href.indexOf('#'));
  bild.append(bildVon(s, bilder, HOEHE / BREITE));
  const zeile = mach('span', 'karte-name');
  zeile.append(hand(folge.length > 1 ? ohneNummer(titelVon(s)) : titelVon(s), 20, 200, true));
  if (istBeschrieben(s)) zeile.append(kaestchen(s.stufe, faellig && !s.geloescht));
  if (folge.length > 1) {
    bild.classList.add('mehrere');
    bild.append(mach('span', 'seitenzahl', `${folge.length} Seiten`));
  }
  if (!s.geloescht && voll.some((q) => q.pruefen)) bild.append(mach('span', 'ungeprueft', 'Noch prüfen'));
  a.append(bild, zeile);
  return a;
}
