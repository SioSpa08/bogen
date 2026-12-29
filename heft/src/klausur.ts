import { setSafeHtml } from '../../src/ui/domSafe';
import { renderRichMath } from '../../src/ui/katexHelper';
import { icon, knopf, mach } from './dom';
import { type Erwartung, type Klausuraufgabe, klausurId, LEISTUNG, type Leistung, stelle } from './klausuren';
import { type Ansicht, gehe, heftFuer, lage } from './lage';
import { KAPITEL_NACH, rechenKapitel } from './lernen';
import { plane } from './planen';
import { schuettle, waehle } from './regung';
import { t } from './sprache';
import { komma } from './satz';
import { alleSeiten, neueSeite, sichere, sichereStand } from './speicher';
import type { Seite, Stand } from './typen';
import { tagIn } from './wiederholen';

/** Eine angefangene Aufgabe geht weiter, sonst liegt dieselbe Aufgabe mit neuen Zahlen da. */
export async function klausur(id: string): Promise<Ansicht> {
  const neu = await wuerfle(id);
  if (!neu) {
    gehe('#/lernen');
    return {};
  }
  const offen = (await alleSeiten()).filter((s) => s.klausur?.id === id && !s.klausur.fertig && !s.geloescht).sort((a, b) => a.erstellt - b.erstellt)[0];
  const k = blattZu(neu)!;
  const { fach, name } = KAPITEL_NACH.get(k.kapitel)!;
  const s = offen ?? Object.assign(neueSeite(fach, 'mitschrift', neu.blatt ? `${t('Rechnen')}: ${t(name)}` : k.titel), { heft: heftFuer(fach).id, klausur: neu });
  if (!offen) await sichere(s);
  history.replaceState(null, '', `#/seite/${s.id}`);
  return (await import('./seite')).seite(s.id, false);
}

type Klausurseite = NonNullable<Seite['klausur']>;
async function wuerfle(id: string): Promise<Klausurseite | null> {
  const saat = Math.floor(Math.random() * 1e9);
  const k = rechenKapitel(id);
  if (k) return { id, saat, blatt: (await import('./passend')).rechenblatt(k) };
  return stelle(id, saat) && { id, saat };
}
/** Das Aufgabenblatt zu einer Seite. Beim Rechenblatt gibt es für jede Aufgabe einen Punkt. */
export function blattZu(q: Klausurseite): Klausuraufgabe | null {
  const k = rechenKapitel(q.id);
  if (!k) return stelle(q.id, q.saat);
  if (!q.blatt?.length) return null;
  const tex = (s: string): string => `$${komma(s)}$`;
  const mitKomma = (s: string): string => t(s).split('$').map((z, i) => (i % 2 ? komma(z) : z)).join('$');
  return { id: q.id, kapitel: k.id, titel: t('Rechnen'), minuten: 5 * q.blatt.length, text: [], aufgaben: q.blatt.map((a) => ({ punkte: 1, text: mitKomma(a.text), erwartet: [{ punkte: 1, art: 'R' as const, text: a.loesung.map((z) => tex(z.latex)).join('\n') }] })) };
}

const EINHEIT = '(?:km|kg|cm|mT|MBq|eV|Hz|bar|kJ|[mshNVFCJTKW])(?:\\^2)?';
const HINTER = new RegExp(`\\\\,(\\\\frac\\{(?:1|${EINHEIT})\\}\\{${EINHEIT}\\}|${EINHEIT}(?:\\\\,${EINHEIT})*)(?![A-Za-z])`, 'g');
const ALLEIN = /^\\frac\{(m|N|s\^2)\}\{(s\^2|kg)\}$/;
/** Im Druck stehen Einheiten gerade und Formelzeichen schräg. */
export const gedruckt = (text: string): string =>
  text
    .split('$')
    .map((q, i) => (i % 2 ? q.replace(HINTER, '\\,\\mathrm{$1}').replace(ALLEIN, '\\mathrm{$&}') : q))
    .join('$');
const satz = <K extends keyof HTMLElementTagNameMap>(tag: K, text: string, klasse = ''): HTMLElementTagNameMap[K] => {
  const e = mach(tag, klasse);
  setSafeHtml(e, renderRichMath(gedruckt(text)));
  return e;
};
const punkteVon = (k: Klausuraufgabe): number => k.aufgaben.reduce((n, a) => n + a.punkte, 0);

/** Das Aufgabenblatt, wie es aus dem Drucker kommt. `unter` hängt etwas an jede Teilaufgabe. */
function druckblatt(k: Klausuraufgabe, unter?: (nr: number) => HTMLElement | undefined): HTMLElement {
  const b = mach('article', 'druckblatt');
  b.dataset.eigen = '';
  const kopf = mach('header');
  kopf.append(mach('span', '', t(KAPITEL_NACH.get(k.kapitel)!.name)), mach('span', '', t(`${k.minuten} Minuten, ${punkteVon(k)} Punkte`)));
  b.append(kopf, mach('h2', '', k.titel), ...k.text.map((q) => satz('p', q)));
  if (k.tabelle) {
    const tab = mach('table');
    tab.append(mach('caption', '', k.tabelle.titel));
    for (const z of k.tabelle.zeilen) {
      const r = mach('tr');
      const h = satz('th', z.kopf);
      h.scope = 'row';
      r.append(h, ...z.werte.map((w) => mach('td', '', w)));
      tab.append(r);
    }
    b.append(tab);
  }
  const liste = mach('ol');
  for (const [i, a] of k.aufgaben.entries()) {
    const z = mach('li');
    z.append(satz('p', a.text), mach('span', 'p', `${a.punkte} P.`));
    const dazu = unter?.(i);
    if (dazu) z.append(dazu);
    liste.append(z);
  }
  b.append(liste);
  return b;
}
export async function vorschauBlatt(id: string): Promise<HTMLElement> {
  const b = druckblatt(blattZu((await wuerfle(id))!)!);
  b.setAttribute('aria-hidden', 'true');
  return b;
}

/** Alle Zeilen des Erwartungsbogens hintereinander, jede mit ihrer Teilaufgabe. */
const zeilenVon = (k: Klausuraufgabe): Array<Erwartung & { nr: number }> => k.aufgaben.flatMap((a, nr) => a.erwartet.map((e) => ({ ...e, nr })));

export interface BlattWunsch {
  seite: Seite;
  /** Nach jedem Punkt, damit nichts verloren geht. */
  merke: () => void;
  /** Aufgabe oder Erwartungsbogen: Die Knöpfe oben richten sich danach. */
  gewechselt: () => void;
  fertig: (stand: Stand) => void;
  zu: () => void;
}
/** Liegt neben der eigenen Seite: erst die Aufgabe, danach der Erwartungsbogen zum Abhaken. */
export class Aufgabenblatt {
  readonly el = mach('aside', 'labor vergleich klausurblatt');
  wertetAus = false;
  private readonly k: Klausuraufgabe;
  private readonly koerper = mach('div', 'labor-koerper');
  private readonly fuss = mach('div', 'vergleich-fuss');
  private readonly ende: HTMLButtonElement;
  private readonly reihen: HTMLElement[] = [];
  private punkte: Array<number | null>;

  constructor(private readonly h: BlattWunsch) {
    const q = h.seite.klausur!;
    this.k = blattZu(q)!;
    const n = zeilenVon(this.k).length;
    this.punkte = Array.from({ length: n }, (_, i) => q.punkte?.[i] ?? null);
    this.wertetAus = Boolean(q.fertig) || this.punkte.some((p) => p !== null);
    this.el.setAttribute('aria-label', 'Aufgabe');
    const x = knopf('nur-icon still', '', 'x', h.zu);
    x.setAttribute('aria-label', 'Aufgabe schließen');
    this.ende = knopf('bernstein', '', null, () => this.schliesse());
    this.fuss.append(this.ende);
    this.el.append(x, this.koerper, this.fuss);
    this.zeige();
  }

  /** Von der Aufgabe zum Erwartungsbogen und zurück. Die Stelle, an der man gerade liest, bleibt stehen. */
  werteAus(an: boolean): void {
    this.wertetAus = an;
    this.zeige();
    this.koerper.scrollTop = 0;
    this.h.gewechselt();
  }

  private zeige(): void {
    this.reihen.length = 0;
    const alle = zeilenVon(this.k);
    const blatt = druckblatt(this.k, (nr) => {
      const a = this.k.aufgaben[nr];
      if (this.wertetAus) {
        const teil = mach('div', 'erwartung');
        for (const [i, e] of alle.entries()) if (e.nr === nr) teil.append(this.reihe(e, i));
        return teil;
      }
      if (!a.kontrolle) return undefined;
      const d = mach('details', 'kontrolle');
      d.append(mach('summary', '', t('Kontrollergebnis')), satz('p', a.kontrolle));
      return d;
    });
    if (this.h.seite.klausur!.fertig && !this.h.seite.klausur!.blatt) blatt.querySelector('h2')!.after(this.bilanz());
    this.koerper.replaceChildren(blatt);
    this.zaehle();
  }

  private reihe(e: Erwartung, i: number): HTMLElement {
    const r = mach('div', 'erwartet');
    const w = mach('div', 'wahl');
    w.setAttribute('role', 'radiogroup');
    w.setAttribute('aria-label', t('Punkte'));
    for (let p = 0; p <= e.punkte; p++) {
      const b = mach('button', '', String(p));
      b.dataset.wert = String(p);
      b.setAttribute('role', 'radio');
      b.onclick = () => {
        this.punkte[i] = p;
        waehle(w, String(p));
        this.h.seite.klausur!.punkte = [...this.punkte];
        this.h.merke();
        this.zaehle();
      };
      w.append(b);
    }
    waehle(w, String(this.punkte[i] ?? ''));
    const text = mach('div');
    text.append(...e.text.split('\n').map((z) => satz('p', z)));
    r.append(text, w);
    this.reihen[i] = r;
    return r;
  }

  /** Was schon sitzt und was nicht: Rechnen kann man oft, beim Erklären bleiben die Punkte liegen. */
  private bilanz(): HTMLElement {
    const b = mach('dl', 'bilanz');
    const alle = zeilenVon(this.k);
    for (const art of Object.keys(LEISTUNG) as Leistung[]) {
      const von = alle.reduce((n, e) => n + (e.art === art ? e.punkte : 0), 0);
      if (!von) continue;
      const n = alle.reduce((q, e, i) => q + (e.art === art ? (this.punkte[i] ?? 0) : 0), 0);
      const zeile = mach('div');
      const balken = mach('i');
      balken.style.setProperty('--n', String(n / von));
      zeile.append(mach('dt', '', t(LEISTUNG[art])), balken, mach('dd', '', `${n} / ${von}`));
      b.append(zeile);
    }
    return b;
  }

  private zaehle(): void {
    const offen = this.punkte.filter((p) => p === null).length;
    this.fuss.hidden = !this.wertetAus || Boolean(this.h.seite.klausur!.fertig);
    this.ende.replaceChildren(...(offen ? [] : [icon('check')]), mach('span', '', offen ? `Noch ${offen}` : 'Fertig'));
    this.ende.classList.toggle('bernstein', !offen);
  }

  private schliesse(): void {
    const offen = this.punkte.indexOf(null);
    if (offen >= 0) {
      this.reihen[offen].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      schuettle(this.reihen[offen].querySelector('.wahl')!);
      return;
    }
    void schliesseKlausurAb(this.h.seite, this.punkte as number[], punkteVon(this.k)).then((stand) => {
      this.zeige();
      this.koerper.scrollTo({ top: 0, behavior: 'smooth' });
      this.h.fertig(stand);
    });
  }
}

/** Unter dieser Kennung merkt sich der Lernweg, wie es lief. */
export const standId = (id: string): string => (rechenKapitel(id) ? id : klausurId(id));
/** Trägt die Punkte ein, auf allen Seiten dieser Lösung. */
async function schliesseKlausurAb(s: Seite, punkte: number[], von: number): Promise<Stand> {
  const q = s.klausur!;
  const n = punkte.reduce((a, b) => a + b, 0);
  const id = standId(q.id);
  // Fast alles richtig ist in einer Klausur sehr gut. Dann muss die Aufgabe nicht gleich morgen wiederkommen
  const stand: Stand = { ...plane(lage.staende.get(id) ?? { id, stufe: 0, faellig: tagIn(0) }, n >= 0.85 * von ? von : n, von), gewusst: [n, von] };
  lage.staende.set(id, stand);
  lage.frisch.add(id);
  s.klausur = { ...q, punkte, fertig: [n, von] };
  const andere = s.stapel ? (await alleSeiten()).filter((r) => r.stapel === s.stapel && r.id !== s.id) : [];
  await Promise.all([sichereStand(stand), sichere(s), ...andere.map((r) => sichere({ ...r, klausur: s.klausur }))]);
  return stand;
}
