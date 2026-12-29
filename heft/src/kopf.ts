import { hand, icon, knopf, mach, melde, ueberschrift } from './dom';
import { abschnitt } from './abschnitt';
import { derLeser } from './deuten';
import { genannt, liesAlles } from './erkennen';
import { merkeFehler } from './fehler';
import { formelSvg, handAbsatz } from './formelschrift';
import { kern, merkliste } from './formelleser';
import { schuettle, staffle, waehle } from './regung';
import { type Ansicht, gehe, heftFuer, lage } from './lage';
import { kernfragen, kopfId, KOPF_BREITE, type Schritt, TEIL, type Teil } from './lernen';
import { plane } from './planen';
import { komma } from './satz';
import { inVorlage } from './schrift';
import { alleSeiten, neueSeite, sichere, sichereStand } from './speicher';
import { BREITE, HOEHE, KARO, RAND, type Seite, type Stand, type Strich, type Urteil } from './typen';
import { getippt, inhaltsEnde, istBeschrieben, tagIn } from './wiederholen';

/**
 * Aus dem Kopf: Ein leeres Blatt mit dem Titel des Lernzettels und einer Zeichnung ohne Beschriftung. Man erklärt und
 * leitet alles selbst her, erst danach liegt der Lernzettel daneben. Was fehlte, steht dann als Frage im Rand.
 */
export async function ausDemKopf(id: string): Promise<Ansicht> {
  const t = TEIL.get(id);
  if (!t) {
    gehe('#/');
    return {};
  }
  // Ein angefangenes Blatt geht weiter, sonst liegt ein frisches da
  const offen = (await alleSeiten()).find((s) => s.zu === id && !s.eigen && !s.geloescht && !s.geuebt);
  const s = offen ?? Object.assign(neueSeite(t.fach, 'mitschrift', t.titel.replace(/\$/g, '')), { heft: heftFuer(t.fach).id });
  if (!offen) {
    s.zu = id;
    const [w, h] = [KOPF_BREITE * KARO, KOPF_BREITE * 0.625 * KARO];
    s.dinge = [{ t: 'v', stumm: true, x: BREITE - KARO - w, y: 3 * KARO, w, h, id: t.versuche[0], params: t.regler, bild: '' }];
    await sichere(s);
  }
  history.replaceState(null, '', `#/seite/${s.id}`);
  return (await import('./seite')).seite(s.id, false);
}

/** Läuft auf dieser Seite gerade ein Versuch aus dem Kopf? Danach ist sie eine ganz normale Heftseite. */
export const kopfTeilVon = (s: Seite): Teil | undefined => (s.zu && !s.eigen && !s.geuebt && !s.geloescht ? TEIL.get(s.zu) : undefined);

/* ---------- Was steht schon da? ---------- */

/** Alle Schreibweisen, die als diese Formel gelten: bei „a = b = c“ reicht auch „a = c“. */
export function fassungen(tex: string): string[] {
  return tex.split(/,\s*\\quad|\\Rightarrow|\\quad/).flatMap((q) => {
    const [erste, ...rest] = q.split(/(?<![\\<>])=/).map((z) => z.trim());
    return rest.length ? [...new Set([...rest.map((z) => `${erste} = ${z}`), q.trim()])] : [];
  });
}
const formelnVon = (s: Schritt): string[] => s.teile.flatMap((q) => (q.art === 'formel' ? fassungen(q.inhalt) : []));

/** Was vor dem Gleichheitszeichen steht, in Kurzform. */
const links = (tex: string): string => kern(tex.split(/(?<![\\<>])=/)[0]);
/** Welche der bekannten Formeln stehen auf der Seite? Dazu alles, was sonst noch nach einer Gleichung aussieht. */
export async function liesFormeln(s: Seite, bekannt: Iterable<string>): Promise<{ da: Set<string>; andere: string[] }> {
  const striche = s.dinge.filter((d): d is Strich => d.t === 's' && d.mit !== 'marker' && !d.korrektur && !d.frage);
  const gesetzt = s.dinge.flatMap((d) => (d.t === 'f' && !d.text ? [d.tex] : []));
  const da = new Set<string>(gesetzt.flatMap(fassungen).map(kern));
  const andere = [...gesetzt];
  const alle = merkliste(bekannt);
  let offen = striche;
  for (let i = 0; i < 40 && offen.length && alle.length; i++) {
    const teil = abschnitt(offen, offen[0].p[0], offen[0].p[1]);
    offen = offen.filter((q) => q !== offen[0] && !teil.includes(q));
    if (teil.length < 4 || teil.length > 45) continue;
    const g = derLeser().lies(teil.map((q) => q.p.filter((_, j) => j % 3 !== 2)));
    const f = g && derLeser().passende(g, alle, 0.17)[0];
    if (f) da.add(f.kern);
    else if (g && g.kosten < 0.12 && /[^=]=[^=]/.test(g.tex)) andere.push(g.tex);
    // Zwischendurch darf der Stift wieder ran
    await new Promise((ok) => setTimeout(ok));
  }
  return { da, andere };
}
export interface Fund {
  da: boolean;
  /** Steht auf der Seite an dieser Stelle etwas anderes, zeigt der Vergleich beides nebeneinander. */
  anders?: string;
}
/** Welche Fragen des Lernzettels sind auf der Seite schon beantwortet? Gelesen werden Formeln und, auf dem iPad, auch Worte. */
export async function gefunden(t: Teil, s: Seite): Promise<Fund[]> {
  const fragen = kernfragen(t);
  const [gelesen, { da, andere }] = await Promise.all([liesAlles(s, [...new Set(fragen.flatMap((q) => q.stichworte))]), liesFormeln(s, fragen.flatMap(formelnVon))]);
  const text = [gelesen, getippt(s)].filter(Boolean).join('\n');
  return fragen.map((q) => {
    const formeln = formelnVon(q);
    if (formeln.some((f) => da.has(kern(f)))) return { da: true };
    const anders = andere.find((a) => formeln.some((f) => links(f) === links(a)));
    // Mit einer falschen Formel ist die Frage nicht beantwortet, auch wenn die Worte stimmen
    if (anders) return { da: false, anders };
    return { da: Boolean(text) && genannt(text, q.stichworte).filter(Boolean).length * 2 > q.stichworte.length };
  });
}

/* ---------- Fragen in den Rand ---------- */

const hoehe = (frage: string): number => Math.ceil(inVorlage(() => handAbsatz(frage, { groesse: 21, zeile: KARO, breite: RAND - 2 * KARO, dicke: 2.1 })).h / KARO) * KARO;
/** Schreibt eine Frage unter alles, was schon auf der Seite steht. `false`, wenn kein Platz mehr ist. */
export function frageInDenRand(s: Seite, frage: string): boolean {
  if (s.rand?.some((q) => q.text === frage)) return true;
  const drueber = Math.max(istBeschrieben(s) ? inhaltsEnde({ ...s, dinge: s.dinge.filter((d) => d.t !== 'v' || !d.stumm) }) : s.kopf, ...(s.rand ?? []).map((q) => q.y + hoehe(q.text)));
  const y = drueber + KARO;
  if (y + Math.max(hoehe(frage), 3 * KARO) > HOEHE) return false;
  s.rand = [...(s.rand ?? []), { y, text: frage }];
  return true;
}
/** Ein Tipp ist nur eine Frage, nie ein Stück der Lösung. */
export async function gibTipp(t: Teil, s: Seite): Promise<boolean> {
  const da = await gefunden(t, s);
  const n = kernfragen(t).find((q, i) => !da[i].da && !s.rand?.some((r) => r.text === q.frage));
  if (!n) {
    melde('Mehr Tipps gibt es nicht. Vergleich ruhig schon.');
    return false;
  }
  if (frageInDenRand(s, n.frage)) return true;
  melde(n.frage.replace(/\$/g, ''), undefined, 9000);
  return false;
}

/* ---------- Vergleichen ---------- */

const URTEILE: ReadonlyArray<readonly [Urteil, string]> = [['stimmt', 'Stimmt'], ['falsch', 'Falsch'], ['fehlt', 'Fehlt']];
/** Leiste neben dem Papier mit Überschrift, Inhalt und einem Knopf unten. */
export function nebenan(titel: string, name: string, zu: () => void): { el: HTMLElement; koerper: HTMLElement; fuss: HTMLElement; breite: number } {
  const el = mach('aside', 'labor vergleich');
  el.setAttribute('aria-label', name);
  const kopf = mach('div', 'labor-kopf');
  const x = knopf('nur-icon still', '', 'x', zu);
  x.setAttribute('aria-label', `${name} schließen`);
  kopf.append(ueberschrift('h2', titel, 27, 330), x);
  const koerper = mach('div', 'labor-koerper');
  const fuss = mach('div', 'vergleich-fuss');
  el.append(kopf, koerper, fuss);
  // Hochkant liegt die Leiste unten und hat die ganze Breite
  return { el, koerper, fuss, breite: window.innerWidth > 1000 ? 370 : Math.min(720, window.innerWidth - 40) };
}

export interface VergleichWunsch {
  teil: Teil;
  seite: Seite;
  /** Was auf den anderen Seiten desselben Imports schon stimmt. */
  vorher?: ReadonlyArray<Urteil | undefined>;
  fertig: (urteile: Urteil[]) => void;
  zu: () => void;
  /** Doch ein anderer Lernzettel. */
  wechsel?: () => void;
}
/** Der Lernzettel neben der eigenen Seite. Zu jeder Frage entscheidet man: Stimmt es, ist es falsch oder fehlt es? */
export class Vergleich {
  readonly el: HTMLElement;
  private readonly urteile: Array<Urteil | undefined>;
  private readonly selbst = new Set<number>();
  private readonly schritte: HTMLElement[] = [];
  private readonly breite: number;
  private readonly ende: HTMLButtonElement;

  constructor(h: VergleichWunsch) {
    const fragen = kernfragen(h.teil);
    const { el, koerper, fuss, breite } = nebenan(h.teil.titel, 'Lernzettel', h.zu);
    this.el = el;
    this.breite = breite;
    this.urteile = fragen.map((_, i) => (h.vorher?.[i] === 'stimmt' ? 'stimmt' : undefined));
    this.schritte = fragen.map((s, i) => this.schritt(s, i));
    koerper.append(...this.schritte);
    staffle(this.schritte);
    this.ende = knopf('', '', null, () => {
      const offen = this.urteile.indexOf(undefined);
      if (offen < 0) h.fertig(this.urteile as Urteil[]);
      else {
        this.schritte[offen].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        schuettle(this.schritte[offen].querySelector('.wahl')!);
      }
    });
    if (h.wechsel) fuss.append(knopf('still', 'Anderer Lernzettel', null, h.wechsel));
    fuss.append(this.ende);
    this.zaehle();
    // Was die Seite schon verrät, ist angehakt. Das letzte Wort hat man selbst
    void gefunden(h.teil, h.seite).then((g) => {
      for (const [i, f] of g.entries()) {
        if (f.da && !this.selbst.has(i)) this.setze(i, 'stimmt');
        if (f.anders) this.zeigeAnders(i, f.anders);
      }
    });
  }

  private schritt(s: Schritt, i: number): HTMLElement {
    const e = mach('section', 'vergleich-schritt');
    e.append(hand(s.frage, 20, this.breite));
    for (const q of s.teile) {
      const z = mach('div', q.art === 'merk' ? 'merk' : q.art === 'formel' ? 'tex' : '');
      if (q.art === 'formel') z.append(formelSvg(komma(q.inhalt), 23) ?? '');
      else z.append(hand(q.inhalt, 19, this.breite, true));
      e.append(z);
      if (q.bemerkung) e.append(hand(q.bemerkung, 17, this.breite, true));
    }
    const w = mach('div', 'wahl urteil');
    w.setAttribute('role', 'radiogroup');
    w.setAttribute('aria-label', s.frage.replace(/\$/g, ''));
    for (const [u, name] of URTEILE) {
      const b = mach('button');
      b.dataset.wert = u;
      b.setAttribute('role', 'radio');
      b.append(malzeichen(u), mach('span', '', name));
      b.onclick = () => {
        this.selbst.add(i);
        this.setze(i, u);
        // Gleich weiter zur nächsten offenen Frage
        const n = this.urteile.indexOf(undefined);
        if (n > i) this.schritte[n].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      };
      w.append(b);
    }
    waehle(w, this.urteile[i] ?? '');
    e.append(w);
    return e;
  }

  private zeigeAnders(i: number, tex: string): void {
    const svg = formelSvg(komma(tex), 22);
    if (!svg) return;
    const z = mach('div', 'bei-dir');
    z.append(mach('span', 'neben', 'Bei dir'), svg);
    this.schritte[i].querySelector('.wahl')!.before(z);
  }

  private setze(i: number, u: Urteil): void {
    this.urteile[i] = u;
    waehle(this.schritte[i].querySelector<HTMLElement>('.wahl')!, u);
    this.zaehle();
  }
  private zaehle(): void {
    const offen = this.urteile.filter((u) => !u).length;
    this.ende.replaceChildren(...(offen ? [] : [icon('check')]), mach('span', '', offen ? `Noch ${offen}` : 'Fertig'));
    this.ende.classList.toggle('bernstein', !offen);
  }
}

/** Haken, Kreuz und Lücke werden beim Antippen gemalt. */
export function malzeichen(u: Urteil): SVGSVGElement {
  const NS = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  s.classList.add('malzeichen');
  for (const d of { stimmt: ['M5 12.8 9.8 17.4 19.2 6.6'], falsch: ['M6.4 6.2 17.6 17.9', 'M17.8 6.4 6.2 17.6'], fehlt: ['M5.2 15.2C5 17.8 5.6 18.4 7.6 18.3L16.8 18.2C18.6 18.3 19 17.6 18.8 15.2'] }[u]) {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', d);
    p.setAttribute('pathLength', '1');
    s.append(p);
  }
  return s;
}

/**
 * Trägt ein, wie es lief: Was nicht stimmt, kommt auf den Fehlerzettel und als Frage in den Rand. Von Blättern aus dem Lernweg
 * bleibt nur die neueste Fassung, eigene Lernzettel wirft hier niemand weg.
 */
export async function schliesseAb(t: Teil, s: Seite, urteile: Urteil[]): Promise<{ stand: Stand; fehler: number }> {
  const id = kopfId(t);
  const n = urteile.filter((u) => u === 'stimmt').length;
  for (const [i, q] of kernfragen(t).entries()) if (urteile[i] !== 'stimmt') frageInDenRand(s, q.frage);
  // Aus dem Kopf ist schwer: Eine Lücke darf sein, wenn es viele Fragen sind
  const reicht = urteile.length > 4 && n === urteile.length - 1 ? urteile.length : n;
  const stand = { ...plane(lage.staende.get(id) ?? { id, stufe: 0, faellig: tagIn(0) }, reicht, urteile.length), gewusst: [n, urteile.length] as [number, number] };
  lage.staende.set(id, stand);
  lage.frisch.add(id);
  Object.assign(s, { zu: t.id, pruefen: undefined, urteile, geuebt: Date.now(), gewusst: stand.gewusst });
  await Promise.all([sichereStand(stand), merkeFehler(t, urteile), sichere(s)]);
  if (!s.eigen) for (const alt of await alleSeiten()) if (alt.zu === s.zu && alt.id !== s.id && !alt.eigen && alt.geuebt && !alt.geloescht) await sichere({ ...alt, geloescht: Date.now() });
  return { stand, fehler: urteile.length - n };
}
