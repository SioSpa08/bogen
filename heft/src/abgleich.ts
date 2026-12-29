/**
 * Hält zwei Geräte auf demselben Stand. Hier steht nur, was verglichen und was behalten wird.
 * Die Leitung dazwischen kommt von der App, dieselbe Rechnung läuft auf beiden Seiten.
 *
 * Eine Runde: Beide schicken eine Liste mit einer Prüfzahl je Ding. Dazu gehört die Prüfzahl vom letzten
 * gemeinsamen Stand. Daran sieht man, wer etwas geändert hat. Nur das geht über die Leitung.
 * Ein leerer Text heißt: Das gibt es hier nicht (mehr).
 */
import type { Ding, Seite } from './typen';

export const FASSUNG = 1;

export interface Lager {
  /** Prüfzahl zu allem, was da ist. */
  liste(): Promise<Map<string, string>>;
  hole(schluessel: string): Promise<string>;
  /** Ohne Text wird es entfernt. */
  leg(schluessel: string, text: string): Promise<unknown>;
  /** Falsch heißt: Daran wird gerade geschrieben. Dann ist es in einer späteren Runde dran. */
  frei(schluessel: string): boolean;
}
export type Basis = Record<string, string>;
type Post =
  | { art: 'liste'; v: number; liste: Record<string, [hier: string, gemeinsam: string]> }
  | { art: 'ding'; s: string; text: string }
  | { art: 'hab'; s: string; p: string }
  | { art: 'fertig' };

/** Prüfzahl eines Texts, 53 Bit (cyrb53). Für „gleich oder nicht“ genug, geheim muss sie nicht sein. */
export function pruefzahl(text: string): string {
  let [a, b] = [0xdeadbeef, 0x41c6ce57];
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

type Irgendwas = { geaendert?: number; geloescht?: number; geuebt?: number; zeit?: number; proben?: Record<string, unknown>; gelernt?: Record<string, unknown> };
const wann = (q: Irgendwas): number => Math.max(q.geaendert ?? 0, q.geloescht ?? 0, q.zeit ?? 0) || (q.geuebt ?? 0);

/** Steht auf der alten Fassung etwas, das auf der neuen fehlt? */
function fehltEtwas(alt: Seite, neu: Seite): boolean {
  // Dieselbe Fassung, nur auf einem Gerät schon von doppelten Messpunkten befreit
  if (alt.geaendert === neu.geaendert && Boolean(alt.heil) !== Boolean(neu.heil)) return false;
  // Ob ein Kästchen abgehakt ist, steht in `hakeAb`. Verloren geht dabei nichts
  const wort = (d: Ding): string => JSON.stringify(d.t === 's' && d.frage ? { ...d, frage: 'offen' } : d);
  const da = new Set(neu.dinge.map(wort));
  return alt.dinge.some((d) => !da.has(wort(d))) || (Boolean(alt.titel) && alt.titel !== neu.titel);
}

/** Auf einem der beiden Geräte geklärt heißt geklärt. */
function hakeAb(alt: Seite, neu: Seite): Seite {
  const klar = new Set(alt.dinge.flatMap((d) => (d.t === 's' && d.frage === 'klar' ? [String(d.p)] : [])));
  if (!neu.dinge.some((d) => d.t === 's' && d.frage === 'offen' && klar.has(String(d.p)))) return neu;
  return { ...neu, dinge: neu.dinge.map((d) => (d.t === 's' && d.frage === 'offen' && klar.has(String(d.p)) ? { ...d, frage: 'klar' } : d)) };
}

/**
 * Auf beiden Geräten geändert. Es kommt immer dasselbe heraus, egal auf welchem Gerät gerechnet wird.
 * Die neuere Fassung bleibt. Stand auf der anderen Seite etwas, das sonst weg wäre, liegt sie als zweite Seite daneben, bei Gelöschtem im Papierkorb.
 */
export function mische(schluessel: string, a: string, b: string): { text: string; kopie?: [schluessel: string, text: string] } {
  if (!a || !b || a === b) return { text: a || b };
  const [x, y] = [JSON.parse(a), JSON.parse(b)] as [Irgendwas, Irgendwas];
  const erste = wann(x) === wann(y) ? a > b : wann(x) > wann(y);
  const [neu, alt] = erste ? [x, y] : [y, x];
  const text = erste ? a : b;
  // Von der eigenen Schrift bleiben alle Buchstaben, egal wo sie geschrieben wurden
  if (schluessel === 'sachen/schrift') return { text: JSON.stringify({ ...neu, proben: { ...alt.proben, ...neu.proben }, ...(alt.gelernt || neu.gelernt ? { gelernt: { ...alt.gelernt, ...neu.gelernt } } : {}) }) };
  if (!schluessel.startsWith('seiten/')) return { text };
  const [n, l] = [neu, alt] as [Seite, Seite];
  // Geübt und geschrieben sind zweierlei. Beides zählt
  const geuebt = (l.geuebt ?? 0) > (n.geuebt ?? 0) ? l : n;
  const g = hakeAb(l, n);
  const seite = geuebt === n && g === n ? text : JSON.stringify(geuebt === n ? g : { ...g, stufe: l.stufe, faellig: l.faellig, gewusst: l.gewusst, geuebt: l.geuebt });
  if (!fehltEtwas(l, n)) return { text: seite };
  const id = `${l.id.slice(0, 26)}-${pruefzahl(erste ? b : a)}`;
  return { text: seite, kopie: [`seiten/${id}`, JSON.stringify({ ...l, id, titel: `${l.titel} (2)`.trim() })] };
}

/** Auf dem anderen Gerät endgültig gelöscht. Beschriebenes liegt hier erst noch im Papierkorb. */
function loesche(schluessel: string, meins: string, jetzt: number): string {
  if (!schluessel.startsWith('seiten/')) return '';
  const s = JSON.parse(meins) as Seite;
  return s.geloescht || !s.dinge.length ? '' : JSON.stringify({ ...s, geloescht: jetzt });
}

export class Abgleich {
  private gang: Promise<void> = Promise.resolve();
  private meine: Map<string, string> | null = null;
  private offen = new Set<string>();
  private gesendet = false;
  private bekommen = false;
  private nochmal = false;
  private neu = 0;

  constructor(
    private lager: Lager,
    private basis: Basis,
    private sende: (text: string) => Promise<unknown>,
    /** Nach jeder Runde: wie viel hier neu ist und ob etwas liegen geblieben ist. */
    private rundeFertig: (basis: Basis, neu: number, rest: boolean) => unknown,
    private falscheFassung: () => void = () => undefined
  ) {}

  /** Beginnt eine Runde. Läuft schon eine, kommt gleich danach noch eine. */
  los(): Promise<void> {
    return this.nacheinander(async () => {
      if (this.meine) this.nochmal = true;
      else await this.schickeListe();
    });
  }
  empfange(text: string): Promise<void> {
    return this.nacheinander(() => this.verarbeite(JSON.parse(text) as Post));
  }

  private nacheinander(tu: () => Promise<void>): Promise<void> {
    const lauf = this.gang.then(tu);
    this.gang = lauf.catch(() => undefined);
    return lauf;
  }
  private post = (p: Post): Promise<unknown> => this.sende(JSON.stringify(p));

  private async schickeListe(): Promise<void> {
    this.meine = await this.lager.liste();
    this.offen.clear();
    this.gesendet = this.bekommen = this.nochmal = false;
    this.neu = 0;
    const liste: Record<string, [string, string]> = {};
    for (const s of new Set([...this.meine.keys(), ...Object.keys(this.basis)])) liste[s] = [this.meine.get(s) ?? '', this.basis[s] ?? ''];
    await this.post({ art: 'liste', v: FASSUNG, liste });
  }

  private async verarbeite(p: Post): Promise<void> {
    switch (p.art) {
      case 'liste': {
        if (p.v !== FASSUNG) return this.falscheFassung();
        if (!this.meine) await this.schickeListe();
        // Der Reihe nach: Hefte liegen unter „sachen“ und kommen so vor ihren Seiten an
        for (const s of [...new Set([...this.meine!.keys(), ...Object.keys(this.basis), ...Object.keys(p.liste)])].sort()) {
          const hier = this.meine!.get(s) ?? '';
          const [dort, seine] = p.liste[s] ?? ['', ''];
          if (hier === dort) {
            if (hier) this.basis[s] = hier;
            else delete this.basis[s];
            continue;
          }
          // Nur ein Stand, den beide kennen, sagt etwas aus
          const gemeinsam = seine === (this.basis[s] ?? '') ? seine : '';
          if (gemeinsam && hier === gemeinsam) continue;
          if (!gemeinsam && !hier) continue;
          if (!this.lager.frei(s)) {
            this.nochmal = true;
            continue;
          }
          this.offen.add(s);
          await this.post({ art: 'ding', s, text: await this.lager.hole(s) });
        }
        await this.post({ art: 'fertig' });
        this.gesendet = true;
        break;
      }
      case 'ding':
        await this.nimm(p.s, p.text);
        break;
      case 'hab': {
        this.offen.delete(p.s);
        const hier = pruefzahl(await this.lager.hole(p.s));
        if (hier !== p.p) this.nochmal = true;
        else if (hier === LEER) delete this.basis[p.s];
        else this.basis[p.s] = hier;
        break;
      }
      case 'fertig':
        this.bekommen = true;
    }
    if (!this.meine || !this.gesendet || !this.bekommen || this.offen.size) return;
    this.meine = null;
    const rest = this.nochmal;
    this.nochmal = false;
    await this.rundeFertig(this.basis, this.neu, rest);
  }

  private async nimm(s: string, seins: string): Promise<void> {
    const meins = await this.lager.hole(s);
    const hier = meins ? pruefzahl(meins) : '';
    const unveraendert = hier !== '' && hier === this.basis[s] && hier === this.meine?.get(s) && !this.offen.has(s);
    const { text, kopie } = unveraendert ? { text: seins || loesche(s, meins, Date.now()), kopie: undefined } : mische(s, meins, seins);
    if (!this.lager.frei(s)) this.nochmal = true;
    else {
      // Erst die zweite Fassung ablegen, dann ersetzen: So ist zu jedem Zeitpunkt alles da
      if (kopie && !(await this.lager.hole(kopie[0]))) {
        await this.lager.leg(...kopie);
        this.neu++;
        this.nochmal = true;
      }
      if (text !== meins) {
        await this.lager.leg(s, text);
        this.neu++;
      }
    }
    const jetzt = await this.lager.hole(s);
    const p = pruefzahl(jetzt);
    if (jetzt !== seins) this.nochmal ||= !this.offen.has(s);
    if (jetzt === text) {
      if (jetzt) this.basis[s] = p;
      else delete this.basis[s];
    }
    await this.post({ art: 'hab', s, p });
  }
}
const LEER = pruefzahl('');
