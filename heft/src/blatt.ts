import { lies } from './erkennen';
import { abschnitt } from './abschnitt';
import { begradige, verfeinereSeite } from './begradigen';
import { icon, knopf, mach, melde } from './dom';
import type { Fenster } from './fenster';
import { bereite, maleKasten, maleSeite, textSatz, vergissFormeln } from './malen';
import { alsFrage, frageBei, stelleFrage } from './offen';
import { KURVE, ruhig } from './regung';
import { istGekritzel } from './formen';
import { spuere } from './huelle';
import { machSchreibbar, passeAn, passtScharf, platz } from './schreiben';
import { sichere } from './speicher';
import { t } from './sprache';
import { dieStifte, farbReihe } from './stifte';
import { type Farben, schneide, tinteVon, trifft, zeichneStrich } from './tinte';
import { BREITE, type Ding, type Formel, type Foto, HOEHE, KARO, type Kasten, papierVon, RAND, type Seite, type Strich, type Versuch, type Werkzeug } from './typen';
import { inhaltsEnde, spanne } from './wiederholen';

export interface BlattWunsch {
  farben: () => Farben;
  werkzeug: () => Werkzeug;
  geaendert: () => void;
  fehler: () => void;
  /** Vorgefertigtes Übungsblatt: kein Titelfeld, nichts wird gesichert. */
  fertig?: boolean;
  /** Inzwischen gibt es eine neuere Fassung, diese hier wird nicht mehr gesichert. */
  veraltet?: () => boolean;
}
type Kiste = [number, number, number, number];

const versetzt = <T extends Ding>(d: T, dx: number, dy: number): T => (d.t === 's' ? { ...d, p: d.p.map((v, i) => (i % 3 === 2 ? v : Math.round((v + (i % 3 ? dy : dx)) * 10) / 10)) } : { ...d, x: d.x + dx, y: d.y + dy });
const umriss = (ds: readonly Ding[]): Kiste => {
  const k = ds.map((d): Kiste => (d.t === 's' ? spanne(d) : [d.x, d.y, d.x + d.w, d.y + d.h]));
  return [Math.min(...k.map((q) => q[0])), Math.min(...k.map((q) => q[1])), Math.max(...k.map((q) => q[2])), Math.max(...k.map((q) => q[3]))];
};
/** Liegt der Punkt im eingekreisten Bereich? */
function drin(p: readonly number[], x: number, y: number): boolean {
  let in_ = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const [ax, ay, bx, by] = [p[i], p[i + 1], p[j], p[j + 1]];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) in_ = !in_;
  }
  return in_;
}

/** Ein Blatt Papier: zeichnen, radieren, auswählen und verschieben, nach jedem Strich sichern. */
/** Kopiertes gilt auf allen Seiten, bis man etwas anderes kopiert oder die App schließt. */
let ablage: Ding[] = [];
/** War man seitdem in einer anderen App, hat das dort Kopierte Vorrang. */
let ablageAlt = false;
if (typeof window !== 'undefined') window.addEventListener('blur', () => (ablageAlt = true));
export const hatKopie = (): boolean => ablage.length > 0;
export const frischeKopie = (): boolean => ablage.length > 0 && !ablageAlt;

export class Blatt {
  readonly el = mach('div', 'papier');
  skala = 1;
  /** Beim Hineinzoomen liegt das ganze Blatt grob darunter, `grund` zeigt dann nur den Ausschnitt, den aber gestochen scharf. */
  private readonly basis = mach('canvas', 'basis');
  private readonly grund = mach('canvas', 'grund');
  /** Rollt das Blatt darin? Nötig, um zu wissen, was gerade zu sehen ist. */
  flaeche: HTMLElement | null = null;
  private ausschnitt: Kiste | null = null;
  private readonly frisch = mach('canvas', 'frisch');
  private readonly titel = mach('input', 'titel');
  private vorher: Ding[][] = [];
  private nachher: Ding[][] = [];
  private wahl: Ding[] = [];
  private rahmen: HTMLElement | null = null;
  private karte: HTMLElement | null = null;
  private fenster: Fenster | null = null;
  private vorRadieren: Ding[] | null = null;
  private pause = 0;
  private readonly verfeinert = new WeakSet<Strich>();
  private neu: Kiste | null = null;
  private laeuft: Promise<unknown> = Promise.resolve();
  private alles = false;
  /** Der Versuch läuft selbst auf dem Blatt, dann wird seine Zeichnung nicht gedruckt. */
  ohneVersuch = false;
  private bis = Infinity;
  /** Beim Prüfen schreibt der Stift in der Korrekturfarbe, so bleibt sichtbar, was nachgetragen ist. */
  korrektur = false;

  constructor(readonly seite: Seite, private readonly h: BlattWunsch) {
    this.titel.value = seite.titel;
    this.titel.maxLength = 60;
    this.titel.placeholder = 'Titel';
    this.titel.setAttribute('aria-label', 'Titel der Seite');
    // Für Vorleseprogramme: Auf dem Papier ist der Titel nur gemalt
    const vorlesen = mach('h1', 'nur-vorlesen');
    const benenne = (): void => void (vorlesen.textContent = seite.titel.replace(/\$/g, '') || t('Ohne Titel'));
    benenne();
    this.titel.addEventListener('input', () => {
      seite.titel = this.titel.value.trim();
      benenne();
      this.merke();
    });
    this.titel.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.titel.blur();
    });
    // Beim Tippen steht der Titel im Feld, danach in Handschrift auf dem Papier
    for (const e of ['focus', 'blur'] as const) this.titel.addEventListener(e, () => this.male());
    this.grund.setAttribute('role', 'img');
    this.grund.setAttribute('aria-label', h.fertig ? `Übungsblatt ${seite.titel}` : 'Deine Heftseite');
    this.basis.hidden = true;
    this.el.append(vorlesen, this.basis, this.grund, this.frisch);
    // Wer neben den getippten Text tippt, ist damit fertig. Der Stift soll dort keinen Punkt hinterlassen
    this.el.addEventListener(
      'pointerdown',
      (e) => {
        if (!this.textFertig || (e.target instanceof Element && e.target.closest('.textfeld'))) return;
        e.preventDefault();
        e.stopPropagation();
        void this.textFertig();
      },
      true
    );
    if (!h.fertig) this.el.append(this.titel);
    machSchreibbar(this.frisch, {
      skala: () => this.skala,
      ursprung: () => (this.ausschnitt ? [this.ausschnitt[0], this.ausschnitt[1]] : [0, 0]),
      werkzeug: h.werkzeug,
      farben: () => {
        const f = h.farben();
        return this.korrektur ? { ...f, stift: f.korrektur, bleistift: f.korrektur } : f;
      },
      fertig: (s) => this.strich(this.korrektur && s.mit !== 'marker' ? { ...s, korrektur: true } : s),
      radiere: (x, y) => this.radiere(x, y),
      radiert: () => {
        if (this.vorRadieren) {
          this.vorher.push(this.vorRadieren);
          this.nachher = [];
        }
        this.vorRadieren = null;
        this.merke();
      },
      tipp: (x, y, stift) => this.tippe(x, y, stift),
      lasso: (p) => this.kreise(p),
    });
    // Wer weiterschreibt, will keinen Vorschlag
    this.frisch.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch' && !this.wahl.length) this.ohneKarte();
    });
  }

  /** Ruht der Stift nach dem Anfang einer Formel, bietet das Heft an, wie sie weitergeht. */
  private async ergaenze(s: Strich): Promise<void> {
    let teil = abschnitt(this.seite.dinge, s.p[0], s.p[1]);
    // Mit starker Schreibhilfe wird auch gleich verfeinert, was man eben geschrieben hat
    if (dieStifte().hilfe === 2 && teil.length > 2 && teil.length < 60 && !teil.every((q) => this.verfeinert.has(q))) {
      const neu = begradige(teil);
      this.setze(this.seite.dinge.map((q) => (teil.includes(q as Strich) ? neu[teil.indexOf(q as Strich)] : q)));
      for (const q of neu) this.verfeinert.add(q);
      this.male();
      teil = neu;
    }
    if (!dieStifte().formeln || teil.length < 3 || teil.length > 40) return;
    const stand = this.seite.dinge;
    const { baueErgaenzung } = await import('./karte');
    if (this.seite.dinge !== stand || this.wahl.length) return;
    const karte = baueErgaenzung(this.seite, teil, { ersetze: (neu) => void this.ersetze(teil, neu, false), dazu: () => undefined, darunter: () => undefined });
    if (karte) this.haenge(karte, umriss(teil), false);
  }
  /** Fertig, sobald ein angetippter Versuch läuft. */
  private oeffnet: Promise<void> = Promise.resolve();
  private neuDa = false;
  /** Gerade eingefügt und noch nicht zu Ende geschrieben. */
  private entsteht: Kasten | null = null;
  private ohneKarte(): void {
    window.clearTimeout(this.pause);
    this.karte?.remove();
    this.karte = null;
  }

  async stelle(skala: number): Promise<void> {
    // Auf ganze Bildpunkte, damit nichts weichgezeichnet wird
    const dpr = window.devicePixelRatio || 1;
    skala = Math.round(BREITE * skala * dpr) / (BREITE * dpr);
    this.skala = skala;
    this.el.style.width = `${BREITE * skala}px`;
    this.el.style.height = `${HOEHE * skala}px`;
    this.el.style.setProperty('--k', String(skala));
    await bereite(this.seite);
    this.ausschnitt = null;
    this.basis.hidden = !this.flaeche || passtScharf(BREITE, HOEHE, skala);
    if (this.basis.hidden) {
      passeAn(this.frisch, BREITE, HOEHE, skala);
      passeAn(this.grund, BREITE, HOEHE, skala);
      this.male();
    } else {
      this.maleBasis();
      this.schau();
    }
    if (this.fenster) this.fenster.stelle();
    else if (this.wahl.length) this.waehle(this.wahl);
  }

  /** Das ganze Blatt in einfacher Schärfe, für alles außerhalb des Ausschnitts. */
  maleBasis(): void {
    if (this.basis.hidden) return;
    maleSeite(passeAn(this.basis, BREITE, HOEHE, this.skala, 0, 0, 0.75), this.seite, { farben: this.h.farben(), alles: this.alles, ohneVersuch: this.ohneVersuch, bis: this.bis, ohne: new Set(this.wahl) });
  }

  /** Rückt den scharfen Ausschnitt dorthin, wo man gerade hinsieht. */
  schau(): void {
    if (this.basis.hidden || !this.flaeche) return;
    const [f, p] = [this.flaeche.getBoundingClientRect(), this.el.getBoundingClientRect()];
    const k = this.skala;
    const auf = (v: number, max: number): number => Math.max(0, Math.min(max, v));
    const sicht: Kiste = [auf((f.left - p.left) / k, BREITE), auf((f.top - p.top) / k, HOEHE), auf((f.right - p.left) / k, BREITE), auf((f.bottom - p.top) / k, HOEHE)];
    const a = this.ausschnitt;
    if (a && sicht[0] >= a[0] && sicht[1] >= a[1] && sicht[2] <= a[2] && sicht[3] <= a[3]) return;
    const [sb, sh] = [sicht[2] - sicht[0], sicht[3] - sicht[1]];
    // Etwas Rand zum Rollen, aber nie auf Kosten der Schärfe
    let rand = 1;
    while (rand > 0.1 && sb * (1 + 0.5 * rand) * sh * (1 + 0.7 * rand) > 0.98 * platz(k)) rand -= 0.1;
    const [rx, ry] = [0.25 * rand * sb, 0.35 * rand * sh];
    // Auf ganze Bildpunkte, sonst sitzt die Tinte nach jedem Rollen minimal anders
    const punkt = k * 2;
    const rund = (v: number): number => Math.round(v * punkt) / punkt;
    const n: Kiste = [rund(auf(sicht[0] - rx, BREITE)), rund(auf(sicht[1] - ry, HOEHE)), rund(auf(sicht[2] + rx, BREITE)), rund(auf(sicht[3] + ry, HOEHE))];
    this.ausschnitt = n;
    for (const c of [this.frisch, this.grund]) passeAn(c, n[2] - n[0], n[3] - n[1], k, n[0], n[1]);
    this.male();
  }

  /** Nachdem sich die eigene Schrift geändert hat. */
  async neueSchrift(): Promise<void> {
    vergissFormeln(this.seite);
    await bereite(this.seite);
    this.male();
  }

  male(): void {
    const laeuft = this.wahl[0]?.t === 'v' && !this.wahl[0].stumm && this.wahl.length === 1 && !this.fenster;
    maleSeite(this.grund.getContext('2d')!, this.seite, { farben: this.h.farben(), ohneTitel: document.activeElement === this.titel, hinweis: !this.h.fertig && !this.textFertig, alles: this.alles, ohneVersuch: this.ohneVersuch, bis: this.bis, ohne: laeuft ? null : new Set(this.entsteht ? [...this.wahl, this.entsteht] : this.wahl) });
  }

  /** Nur den Ausschnitt neu, und höchstens einmal je Bild. So bleibt das Radieren auch auf vollen Seiten flüssig. */
  private maleStueck([a, b, c, d]: Kiste): void {
    const n = this.neu;
    this.neu = n ? [Math.min(n[0], a), Math.min(n[1], b), Math.max(n[2], c), Math.max(n[3], d)] : [a, b, c, d];
    if (n) return;
    requestAnimationFrame(() => {
      const [x1, y1, x2, y2] = this.neu!;
      this.neu = null;
      const c2 = this.grund.getContext('2d')!;
      c2.save();
      c2.beginPath();
      c2.rect(x1 - 24, y1 - 24, x2 - x1 + 48, y2 - y1 + 48);
      c2.clip();
      this.male();
      c2.restore();
    });
  }

  /** Zeigt auf Übungsblättern auch die Merkwörter, die vorher gefehlt haben. */
  zeigeAlles(): void {
    this.alles = true;
    this.male();
  }

  /** Fragen im Rand nur bis zu dieser zeigen. */
  zeigeBis(nr: number): void {
    if (nr === this.bis) return;
    this.bis = nr;
    this.male();
  }

  get kannZurueck(): boolean {
    return this.vorher.length > 0 || Boolean(this.fenster?.veraendert);
  }
  get kannVor(): boolean {
    return this.nachher.length > 0;
  }

  private springe(von: Ding[][], nach: Ding[][]): void {
    const d = von.pop();
    if (!d) return;
    nach.push(this.seite.dinge);
    this.seite.dinge = d;
    void bereite(this.seite).then(() => this.male());
    this.merke();
  }
  zurueck(): void {
    this.waehle([]);
    this.springe(this.vorher, this.nachher);
  }
  vor(): void {
    this.waehle([]);
    this.springe(this.nachher, this.vorher);
  }

  private setze(dinge: Ding[]): void {
    this.vorher.push(this.seite.dinge);
    if (this.vorher.length > 200) this.vorher.shift();
    this.nachher = [];
    this.seite.dinge = dinge;
    this.merke();
  }

  private strich(s: Strich): void {
    const leer = this.seite.dinge.length === 0;
    this.waehle([]);
    // Durchgekritzelt heißt weg, aber nur, was das Gekritzel wirklich bedeckt
    if (!this.h.fertig && s.mit !== 'marker' && istGekritzel(s)) {
      const [a, b, c, d] = spanne(s);
      const weg = this.seite.dinge.filter((q) => {
        if (q.t === 'v' || q.t === 'b') return false;
        const [e, f, g, i] = umriss([q]);
        const [gx, gy] = [Math.max(1, g - e), Math.max(1, i - f)];
        return (Math.min(c + 5, g) - Math.max(a - 5, e)) / gx > 0.7 && (Math.min(d + 5, i) - Math.max(b - 5, f)) / gy > 0.7;
      });
      if (weg.length) {
        spuere('tick');
        this.setze(this.seite.dinge.filter((q) => !weg.includes(q)));
        this.male();
        return;
      }
    }
    this.setze([...this.seite.dinge, s]);
    // Ein Kästchen an der Randlinie: Das ist noch unklar. Ein Schritt zurück lässt das Gemalte so, wie es war
    const kaestchen = this.h.fertig || this.korrektur ? null : alsFrage(this.seite);
    if (kaestchen) {
      this.setze([...this.seite.dinge.filter((q) => !kaestchen.statt.includes(q as Strich)), kaestchen.frage]);
      this.male();
      this.zeigeFrage(kaestchen.frage);
      spuere('tick');
      return;
    }
    if (leer) this.male();
    else zeichneStrich(this.grund.getContext('2d')!, s, this.h.farben());
    window.clearTimeout(this.pause);
    if (!this.h.fertig && !s.korrektur && s.mit !== 'marker' && (dieStifte().formeln || dieStifte().hilfe === 2)) this.pause = window.setTimeout(() => void this.ergaenze(s), 750);
  }

  private radiere(x: number, y: number): void {
    const { genau, r } = dieStifte().radierer;
    const weg: Strich[] = [];
    const rest = this.seite.dinge.flatMap((d): Ding[] => {
      if (d.t !== 's' || !trifft(d, x, y, r)) return [d];
      const stuecke = genau && !d.frage ? schneide(d, x, y, r) : [];
      if (!stuecke) return [d];
      weg.push(d);
      return stuecke;
    });
    if (!weg.length) return;
    this.vorRadieren ??= this.seite.dinge;
    this.seite.dinge = rest;
    this.maleStueck(umriss(weg));
  }

  /** Ist unten kein Platz mehr, kommt es in die erste freie Lücke, notfalls etwas kleiner. */
  private sucheLuecke(d: Kasten): void {
    const voll = this.seite.dinge.map((q) => umriss([q]));
    const frei = (x: number, y: number, w: number, h: number): boolean => voll.every(([a, b, c, e]) => c < x || a > x + w || e < y || b > y + h);
    for (const mal of d.t === 'f' ? [1] : [1, 0.8, 0.65]) {
      const [w, h] = [d.w * mal, d.h * mal];
      for (let y = this.seite.kopf; y + h <= HOEHE; y += KARO)
        for (let x = RAND + KARO; x + w <= BREITE; x += 2 * KARO)
          if (frei(x, y, w, h)) {
            [d.x, d.y, d.w, d.h] = [x, y, Math.round(w), Math.round(h)];
            return;
          }
    }
  }

  /** Setzt eine Formel, einen Versuch oder ein Foto unter das Letzte, was auf der Seite steht. */
  async dazu(d: Kasten, unter?: Kiste): Promise<void> {
    if (d.t === 'f' && !d.w) await bereite({ ...this.seite, dinge: [d], aufgabe: undefined });
    const unten = inhaltsEnde(this.seite) + (this.seite.dinge.length ? KARO : 0);
    d.x = RAND + KARO;
    d.y = Math.max(this.seite.kopf, Math.min(unten, Math.floor((HOEHE - d.h) / KARO) * KARO));
    if (unten + d.h > HOEHE) this.sucheLuecke(d);
    if (unter) {
      const [x, y] = [Math.min(unter[0], BREITE - d.w), unter[3] + 10];
      if (y + d.h < HOEHE && this.seite.dinge.every((q) => umriss([q])[0] > x + d.w || umriss([q])[2] < x || umriss([q])[1] > y + d.h || umriss([q])[3] < y)) [d.x, d.y] = [x, y];
    }
    this.waehle([]);
    this.setze([...this.seite.dinge, d]);
    await bereite(this.seite);
    this.neuDa = true;
    this.entsteht = d.t === 'f' && !ruhig() ? d : null;
    this.waehle([d]);
    await this.oeffnet;
    this.neuDa = false;
    this.rahmen?.scrollIntoView({ block: 'center', behavior: 'auto' });
  }

  /** Das Kästchen springt kurz auf. Kommt man aus der Lernecke, sieht man so, wo man gelandet ist. */
  zeigeFrage(f: Strich, weit = false): void {
    if (ruhig()) return;
    const [a, b, c, d] = spanne(f);
    const e = mach('i', `frage-blitz${f.frage === 'offen' ? '' : ' klar'}`);
    Object.assign(e.style, { left: `${a * this.skala}px`, top: `${b * this.skala}px`, width: `${(c - a) * this.skala}px`, height: `${(d - b) * this.skala}px` });
    this.el.append(e);
    e.animate(weit ? [{ scale: 1, opacity: 0.9 }, { scale: 3, opacity: 0 }] : [{ scale: 0.7, opacity: 1 }, { scale: 1.3, opacity: 0.9, offset: 0.5 }, { scale: 1, opacity: 0 }], { duration: weit ? 700 : 300, iterations: weit ? 2 : 1, easing: KURVE }).onfinish = () => e.remove();
  }

  private tippe(x: number, y: number, stift: boolean): boolean {
    const k = this.h.fertig ? undefined : frageBei(this.seite.dinge, x, y, stift ? 0 : 14);
    if (k) {
      const neu: Strich = { ...k, frage: k.frage === 'offen' ? 'klar' : 'offen' };
      this.waehle([]);
      this.setze(stelleFrage(this.seite.dinge, k, neu.frage));
      this.male();
      this.zeigeFrage(neu);
      spuere(neu.frage === 'klar' ? 'fertig' : 'tick');
      return true;
    }
    const d = [...this.seite.dinge].reverse().find((q) => q.t !== 's' && x > q.x - 8 && x < q.x + q.w + 8 && y > q.y - 8 && y < q.y + q.h + 8);
    // Mit dem Finger auf etwas Geschriebenes: der ganze Abschnitt. Der Stift setzt dort eher einen Punkt
    const zuege = d || stift || this.h.fertig ? [] : abschnitt(this.seite.dinge, x, y);
    if (!d && !zuege.length && !this.wahl.length) {
      if (this.h.werkzeug() !== 'lasso' || this.h.fertig) return false;
      this.zeigeLeer(x, y);
      return true;
    }
    this.waehle(d ? [d] : zuege.some((s) => this.wahl.includes(s)) ? [] : zuege);
    return true;
  }

  /** Mit dem Lasso ins Leere getippt: Hier kann etwas hin. */
  private zeigeLeer(x: number, y: number): void {
    if (this.karte) {
      this.ohneKarte();
      return;
    }
    const karte = mach('div', 'tipp-karte leer');
    karte.setAttribute('role', 'group');
    karte.setAttribute('aria-label', 'Hier einfügen');
    const zeile = mach('div', 'tipp-zeile');
    const tu = (was: () => void) => (): void => {
      this.ohneKarte();
      was();
    };
    if (hatKopie()) zeile.append(knopf('', 'Einfügen', 'copy', tu(() => void this.fuegeEin([x, y]))));
    zeile.append(knopf('', 'Text', 'pencil-line', tu(() => this.tippeText([x, y]))));
    karte.append(zeile);
    this.haenge(karte, [x, y, x, y], false);
  }

  /** Merkt sich die Auswahl. Fragekästchen gehören zu ihrer Zeile und bleiben dort. */
  kopiere(): boolean {
    const da = this.wahl.filter((d) => d.t !== 's' || !d.frage);
    if (!da.length) return false;
    ablage = structuredClone(da);
    ablageAlt = false;
    return true;
  }
  entferne(): void {
    const weg = this.wahl;
    if (!weg.length) return;
    this.waehle([]);
    this.setze(this.seite.dinge.filter((q) => !weg.includes(q)));
    this.male();
  }
  waehleAlles(): void {
    this.waehle(this.seite.dinge.filter((d) => d.t !== 's' || !d.frage));
  }
  /** Ohne Ort an derselben Stelle wie im Original. Liegt dort schon etwas, unter das Letzte auf der Seite. */
  async fuegeEin(ort?: [number, number]): Promise<void> {
    if (!ablage.length) return;
    const [x1, y1, x2, y2] = umriss(ablage);
    let [dx, dy] = ort ? [ort[0] - (x1 + x2) / 2, ort[1] - (y1 + y2) / 2] : [0, 0];
    const belegt = this.seite.dinge.some((d) => {
      const [a, b, c, f] = umriss([d]);
      return a < x2 && c > x1 && b < y2 && f > y1;
    });
    if (!ort && belegt) {
      const unten = Math.ceil((inhaltsEnde(this.seite) + KARO / 2 - y1) / KARO) * KARO;
      [dx, dy] = y2 + unten < HOEHE ? [0, unten] : [KARO, KARO];
    }
    dx = Math.max(-x1, Math.min(BREITE - x2, dx));
    dy = Math.max(-y1, Math.min(HOEHE - y2, dy));
    const neu = structuredClone(ablage).map((d) => versetzt(d, Math.round(dx), Math.round(dy)));
    this.waehle([]);
    this.setze([...this.seite.dinge, ...neu]);
    await bereite(this.seite);
    this.waehle(neu);
  }

  private textFertig: (() => Promise<void>) | null = null;
  /**
   * Getippt wird in einem gewöhnlichen Feld, danach steht der Text in Handschrift auf den Linien. Ohne Ort kommt er unter
   * das Letzte auf der Seite.
   */
  tippeText(ort?: [number, number], alt?: Formel, anfang = ''): void {
    if (this.h.fertig || this.textFertig) return;
    this.waehle([]);
    const zeile = alt?.text?.zeile ?? (papierVon(this.seite) === 'linien' ? 2 * KARO : KARO);
    const raste = (v: number, max: number): number => Math.max(0, Math.min(max, Math.floor(v / KARO) * KARO));
    const x = alt?.x ?? (ort ? Math.max(KARO / 2, raste(ort[0], BREITE - 8 * KARO)) : RAND + KARO);
    const unten = this.seite.dinge.length ? inhaltsEnde(this.seite) + KARO : this.seite.kopf;
    const y = alt?.y ?? raste(ort ? ort[1] - KARO / 2 : unten, HOEHE - 2 * KARO);
    // Im Rand bleibt er im Rand
    const breite = alt?.text?.breite ?? (x < RAND - 4 * KARO ? RAND - x - KARO / 2 : BREITE - x - KARO);
    const feld = mach('textarea', 'textfeld');
    feld.value = alt?.text?.inhalt ?? anfang;
    feld.setAttribute('aria-label', 'Text');
    feld.maxLength = 4000;
    for (const [name, v] of [['--x', x], ['--y', y], ['--b', breite], ['--z', zeile]] as const) feld.style.setProperty(name, String(v));
    const wachse = (): void => {
      feld.style.height = 'auto';
      feld.style.height = `${feld.scrollHeight}px`;
    };
    feld.oninput = wachse;
    feld.onkeydown = (e) => {
      if (e.key === 'Escape' || (e.key === 'Enter' && (e.metaKey || e.ctrlKey))) {
        e.preventDefault();
        e.stopPropagation();
        feld.blur();
      }
    };
    const fertig = async (): Promise<void> => {
      if (!this.textFertig) return;
      this.textFertig = null;
      const inhalt = feld.value.replace(/[ \t]+$/gm, '').replace(/^\n+|\n+$/g, '');
      feld.remove();
      if (this.entsteht === alt) this.entsteht = null;
      const rest = alt ? this.seite.dinge.filter((q) => q !== alt) : this.seite.dinge;
      if (inhalt === (alt?.text?.inhalt ?? '') || (!inhalt && !alt)) {
        this.male();
        return;
      }
      if (inhalt) {
        const text = { inhalt, breite, zeile };
        const farbe = alt ? alt.farbe : dieStifte().farbe.stift;
        const d: Formel = { t: 'f', x, y, w: 0, h: 0, tex: '', text, ...(farbe ? { farbe } : {}) };
        const { grund } = await textSatz(text);
        await bereite({ ...this.seite, dinge: [d], aufgabe: undefined });
        // Die Grundlinie liegt genau auf der Linie, in der man angefangen hat
        if (!alt) d.y = (Math.floor(y / zeile) + 1) * zeile - grund - 1.5;
        d.y = Math.max(0, Math.min(HOEHE - d.h, d.y));
        this.setze([...rest, d]);
      } else this.setze(rest);
      this.male();
    };
    this.textFertig = fertig;
    if (alt) this.entsteht = alt;
    this.male();
    feld.addEventListener('blur', () => void fertig());
    this.el.append(feld);
    wachse();
    feld.focus();
    feld.setSelectionRange(feld.value.length, feld.value.length);
  }

  /** Mit dem Lasso: Was überwiegend im Kreis liegt, ist ausgewählt. */
  private kreise(p: number[]): void {
    this.waehle(
      this.seite.dinge.filter((d) => {
        if (d.t !== 's') return drin(p, d.x + d.w / 2, d.y + d.h / 2);
        let n = 0;
        for (let i = 0; i < d.p.length; i += 3) if (drin(p, d.p[i], d.p[i + 1])) n++;
        return n > d.p.length / 6;
      })
    );
  }

  waehle(ds: Ding[]): void {
    if (!ds.length && !this.wahl.length) return;
    this.friereEin();
    this.rahmen?.remove();
    this.rahmen = null;
    this.karte?.remove();
    this.karte = null;
    this.wahl = ds;
    this.male();
    if (ds.length === 1 && ds[0].t === 'v' && !ds[0].stumm) this.oeffnet = this.oeffne(ds[0]);
    else if (ds.length) this.rahme(ds);
  }

  /** Gestrichelter Rahmen um die Auswahl: ziehen, kopieren, löschen, Fotos auch größer und kleiner. */
  private rahme(ds: Ding[]): void {
    const [x1, y1, x2, y2] = umriss(ds);
    const r = mach('div', 'rahmen');
    const bild = mach('canvas');
    const c = passeAn(bild, x2 - x1 + 16, y2 - y1 + 16, this.skala);
    c.translate(8 - x1, 8 - y1);
    for (const d of ds) if (d.t !== 's') maleKasten(c, d, this.h.farben());
    for (const d of ds) if (d.t === 's') zeichneStrich(c, d, this.h.farben());
    const leiste = mach('div', 'rahmen-leiste');
    const taste = (name: string, bildchen: string, tu: () => void): void => {
      const b = mach('button', 'knopf nur-icon');
      b.setAttribute('aria-label', name);
      b.append(icon(bildchen));
      b.onclick = tu;
      leiste.append(b);
    };
    const [nur] = ds;
    if (ds.length === 1 && nur.t === 'f' && nur.text) taste('Ändern', 'pencil-line', () => this.tippeText(undefined, nur));
    taste('Kopieren', 'copy', () => {
      if (this.kopiere()) melde('Kopiert.', { text: 'Hier einfügen', tu: () => void this.fuegeEin() });
    });
    const nurStriche = ds.filter((d): d is Strich => d.t === 's' && d.mit !== 'marker' && !d.frage);
    if (nurStriche.length > 2 && ds.every((d) => d.t === 's' && d.mit !== 'marker'))
      taste('Verfeinern', 'signature', () => {
        const fein = begradige(nurStriche);
        const neu = ds.map((q) => fein[nurStriche.indexOf(q as Strich)] ?? q);
        this.setze(this.seite.dinge.map((q) => (ds.includes(q) ? neu[ds.indexOf(q)] : q)));
        this.waehle(neu);
      });
    const farbig = ds.filter((d): d is Strich | Formel => (d.t === 's' && !d.frage && !d.korrektur) || d.t === 'f');
    const womit = (d: Strich | Formel): Strich['mit'] => (d.t === 's' ? d.mit : 'stift');
    if (farbig.length && farbig.length === ds.length && new Set(farbig.map((d) => womit(d) === 'marker')).size === 1) {
      const [mit, { farbe }] = [womit(farbig[0]), farbig[0]];
      const b = mach('button', 'knopf nur-icon');
      b.setAttribute('aria-label', 'Farbe');
      b.setAttribute('aria-expanded', 'false');
      const punkt = mach('i', 'klecks');
      punkt.style.setProperty('--f', tinteVon({ mit, farbe }, this.h.farben()));
      b.append(punkt);
      b.onclick = () => {
        const offen = leiste.querySelector('.tinten');
        b.setAttribute('aria-expanded', String(!offen));
        if (offen) offen.remove();
        else {
          const reihe = farbReihe(mit, this.h.farben(), farbig.every((d) => d.farbe === farbe) ? farbe : '?', (v) => tausche(farbig.map((d) => ({ ...d, farbe: v }))));
          // Am linken Blattrand klappt die Reihe nach rechts auf
          reihe.classList.toggle('links', x2 * this.skala < 300);
          leiste.append(reihe);
        }
      };
      leiste.append(b);
    }
    taste('Entfernen', 'trash', () => this.entferne());
    r.append(bild, leiste);
    const lege = (dx: number, dy: number): void => {
      r.style.transform = `translate(${(x1 + dx - 8) * this.skala}px, ${(y1 + dy - 8) * this.skala}px)`;
      leiste.classList.toggle('unten', y1 + dy < 60);
    };
    lege(0, 0);
    let zug: [number, number] | null = null;
    let getippt = 0;
    /** In halben Kästchen verschieben, damit alles auf den Linien bleibt. */
    const weit = (e: PointerEvent): [number, number] => {
      const raste = (v: number, min: number, max: number): number => Math.max(min, Math.min(max, Math.round(v / (KARO / 2)) * (KARO / 2)));
      return [raste((e.clientX - zug![0]) / this.skala, -x1, BREITE - x2), raste((e.clientY - zug![1]) / this.skala, -y1, HOEHE - y2)];
    };
    const tausche = (neu: Ding[]): void => {
      this.setze(this.seite.dinge.map((q) => (ds.includes(q) ? neu[ds.indexOf(q)] : q)));
      void bereite(this.seite).then(() => this.waehle(neu));
    };
    bild.addEventListener('pointerdown', (e) => {
      bild.setPointerCapture(e.pointerId);
      getippt = e.timeStamp;
      zug = [e.clientX, e.clientY];
    });
    bild.addEventListener('pointermove', (e) => zug && lege(...weit(e)));
    bild.addEventListener('pointerup', (e) => {
      if (!zug) return;
      const [dx, dy] = weit(e);
      zug = null;
      if (dx || dy) tausche(ds.map((d) => versetzt(d, dx, dy)));
      // Noch einmal kurz antippen: Auswahl wieder weg
      else if (e.timeStamp - getippt < 300) this.waehle([]);
    });
    bild.addEventListener('pointercancel', () => {
      zug = null;
      lege(0, 0);
    });
    if (ds.every((d) => d.t === 'b' || (d.t === 's' && !d.frage))) this.zieheGroesse(r, bild, ds as Array<Foto | Strich>, [x1, y1, x2, y2], tausche);
    this.rahmen = r;
    this.el.append(r);
    if (ds.length === 1 && ds[0] === this.entsteht) this.schreibeHin(ds[0], c);
    if (!this.h.fertig) void this.deute(ds, [x1, y1, x2, y2]);
  }

  /** Liest den Abschnitt und bietet an, was man daraus machen kann. Der Rahmen steht da schon. */
  private async deute(ds: Ding[], [x1, y1, , y2]: Kiste): Promise<void> {
    const striche = ds.filter((d): d is Strich => d.t === 's' && d.mit !== 'marker' && !d.frage);
    const formel = ds.length === 1 && ds[0].t === 'f' ? ds[0] : null;
    if (formel?.text) return;
    if (!formel && (striche.length < 2 || striche.length !== ds.length || striche.length > 240)) return;
    const { baueKarte } = await import('./karte');
    // Das iPad liest mit: Es kennt die Zeichen, das Heft weiß, was hoch und tief steht
    const text = formel ? '' : await lies(striche);
    await new Promise((f) => window.setTimeout(f, 30));
    if (this.wahl !== ds) return;
    const karte = baueKarte(this.seite, formel ?? striche, text, {
      ersetze: (neu) => void this.ersetze(ds, neu),
      dazu: (neu) => void this.dazu(neu),
      darunter: (neu) => void this.dazu(neu, umriss(ds)),
    });
    if (!karte) return;
    this.haenge(karte, [x1, y1, x1, y2]);
  }

  /** Hängt eine Karte unter eine Stelle auf dem Papier. */
  private haenge(karte: HTMLElement, [x1, y1, , y2]: Kiste, zeig = true): void {
    this.karte?.remove();
    this.karte = karte;
    this.el.append(karte);
    const k = this.skala;
    const platz = this.el.clientWidth;
    const breit = karte.offsetWidth;
    karte.style.left = `${Math.max(8, Math.min(platz - breit - 8, x1 * k - 8))}px`;
    // Darunter, und nur wenn dort das Blatt zu Ende ist, darüber
    const unten = y2 * k + (y1 < 60 ? 68 : 18);
    if (unten + 260 < HOEHE * k || y1 * k < 330) karte.style.top = `${unten}px`;
    else karte.style.bottom = `${HOEHE * k - y1 * k + 68}px`;
    if (zeig) karte.scrollIntoView({ block: 'nearest', behavior: 'smooth' });

  }

  /** Setzt etwas an die Stelle von Geschriebenem. Mit Rückgängig ist die Handschrift wieder da. */
  private async ersetze(alt: Ding[], d: Kasten, waehlen = true): Promise<void> {
    const [x1, y1, , y2] = umriss(alt);
    // War alles in einer Farbe geschrieben, bleibt auch die Formel darin
    const farben = new Set(alt.map((q) => (q.t === 's' || q.t === 'f' ? q.farbe : undefined)));
    if (d.t === 'f' && farben.size === 1) d.farbe = [...farben][0];
    // Formeln bekommen ihre Maße erst beim Setzen
    await bereite({ ...this.seite, dinge: [d], aufgabe: undefined });
    d.x = Math.round(Math.max(0, Math.min(BREITE - d.w, x1)));
    d.y = Math.round(Math.max(0, Math.min(HOEHE - d.h, d.t === 'f' ? (y1 + y2 - d.h) / 2 : y1)));
    this.waehle([]);
    this.setze([...this.seite.dinge.filter((q) => !alt.includes(q)), d]);
    this.entsteht = d.t === 'f' && !ruhig() ? d : null;
    this.male();
    if (waehlen) this.waehle([d]);
    else {
      this.ohneKarte();
      if (this.entsteht) this.schreibeHin(d);
    }
  }

  /** Eingefügtes taucht nicht einfach auf, es schreibt sich Strich für Strich hin. Wer weiterarbeitet, hat es sofort fertig. */
  private schreibeHin(d: Kasten, auf?: CanvasRenderingContext2D): void {
    let c = auf;
    if (!c) {
      const bild = mach('canvas', 'entsteht');
      c = passeAn(bild, d.w + 16, d.h + 16, this.skala);
      c.translate(8 - d.x, 8 - d.y);
      Object.assign(bild.style, { left: `${(d.x - 8) * this.skala}px`, top: `${(d.y - 8) * this.skala}px` });
      this.el.append(bild);
    }
    const { canvas } = c;
    const fertig = (): void => {
      if (!auf) canvas.remove();
      if (this.entsteht !== d) return;
      this.entsteht = null;
      this.male();
    };
    // Ungefähr so schnell, wie eine geübte Hand schreibt, aber nie so lang, dass man warten muss
    const dauer = Math.max(420, Math.min(1500, d.w * 3.4));
    const seit = performance.now();
    const weiter = (): void => {
      const bis = Math.min(1, (performance.now() - seit) / dauer);
      if (!canvas.isConnected || this.entsteht !== d) {
        fertig();
        return;
      }
      c.clearRect(d.x - 8, d.y - 8, d.w + 16, d.h + 16);
      maleKasten(c, d, this.h.farben(), d.x, d.y, bis);
      if (bis < 1) requestAnimationFrame(weiter);
      else fertig();
    };
    weiter();
  }
  /** Das Diagramm aus einer Messreihe entsteht vor den Augen. */
  private async zeichneHin(d: Versuch): Promise<void> {
    const { dunkel } = this.h.farben();
    const { lassEntstehen } = await import('./versuchsbild');
    const bild = mach('canvas', 'entsteht');
    const schaerfe = Math.min(2, window.devicePixelRatio || 1) * this.skala;
    [bild.width, bild.height] = [Math.round(d.w * schaerfe), Math.round(d.h * schaerfe)];
    Object.assign(bild.style, { left: `${d.x * this.skala}px`, top: `${d.y * this.skala}px`, width: `${d.w * this.skala}px`, height: `${d.h * this.skala}px`, mixBlendMode: dunkel ? 'lighten' : 'multiply' });
    this.el.append(bild);
    await lassEntstehen(d, dunkel, bild, () => bild.isConnected && this.entsteht === d);
    if (this.entsteht === d) {
      this.entsteht = null;
      this.male();
    }
    bild.remove();
  }

  /** An der Ecke ziehen macht Fotos und Geschriebenes größer oder kleiner, die Strichdicke geht mit. */
  private zieheGroesse(r: HTMLElement, bild: HTMLCanvasElement, ds: Array<Foto | Strich>, [x1, y1, x2, y2]: Kiste, tausche: (neu: Ding[]) => void): void {
    const ecke = mach('span', 'ecke');
    ecke.setAttribute('aria-hidden', 'true');
    const [b, h] = [Math.max(1, x2 - x1), Math.max(1, y2 - y1)];
    const kleinst = ds.some((d) => d.t === 'b') ? Math.min(1, (4 * KARO) / b) : 0.3;
    const groesst = Math.max(1, Math.min(4, (BREITE - x1) / b, (HOEHE - y1) / h));
    let von = 0;
    let mal = 1;
    ecke.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      ecke.setPointerCapture(e.pointerId);
      von = e.clientX;
    });
    ecke.addEventListener('pointermove', (e) => {
      if (!von) return;
      mal = Math.max(kleinst, Math.min(groesst, 1 + (e.clientX - von) / this.skala / b));
      bild.style.width = `${(b * mal + 16) * this.skala}px`;
      bild.style.height = `${(h * mal + 16) * this.skala}px`;
    });
    ecke.addEventListener('pointerup', () => {
      von = 0;
      if (Math.abs(mal - 1) < 0.005) return;
      const [X, Y] = [(x: number): number => x1 + (x - x1) * mal, (y: number): number => y1 + (y - y1) * mal];
      tausche(
        ds.map((d) => {
          if (d.t === 'b') return { ...d, x: Math.round(X(d.x)), y: Math.round(Y(d.y)), w: Math.round(d.w * mal), h: Math.round(d.h * mal) };
          const p = d.p.map((v, i) => (i % 3 === 2 ? v : Math.round((i % 3 ? Y(v) : X(v)) * 100) / 100));
          return { ...d, p, dicke: Math.round(Math.max(0.3, Math.min(3, (d.dicke ?? 1) * mal)) * 100) / 100 };
        })
      );
    });
    r.append(ecke);
  }

  /** Lässt einen Versuch auf der Seite laufen. */
  private async oeffne(d: Versuch): Promise<void> {
    const { Fenster: F } = await import('./fenster');
    // Inzwischen etwas anderes gewählt?
    if (this.wahl[0] !== d) return;
    this.fenster = new F(d, {
      skala: () => this.skala,
      dunkel: () => this.h.farben().dunkel,
      misst: true,
      schreibend: this.neuDa,
      neu: () => this.h.geaendert(),
      zu: () => this.waehle([]),
      weg: () => {
        this.fenster?.aus();
        this.fenster = null;
        this.wahl = [];
        this.setze(this.seite.dinge.filter((q) => q !== d));
        this.male();
      },
    });
    this.el.append(this.fenster.el);
    this.male();
    this.fenster.zeig(this.neuDa);
  }

  /** Ein Versuch läuft oder etwas ist ausgewählt. */
  get beschaeftigt(): boolean {
    return Boolean(this.fenster || this.wahl.length);
  }

  /** Der laufende Versuch wird wieder zur Zeichnung auf dem Papier. */
  private friereEin(): void {
    const { fenster, wahl } = this;
    if (!fenster) return;
    this.fenster = null;
    const { neu, wichtig } = fenster.friereEin();
    const { diagramm } = fenster;
    fenster.aus();
    const dinge = this.seite.dinge.map((q) => (q === wahl[0] ? neu : q));
    if (diagramm) {
      const [a, b, c, d] = umriss([diagramm]);
      const belegt = dinge.some((q) => {
        const [e, f, g, h] = umriss([q]);
        return e < c && g > a && f < d && h > b;
      });
      if (belegt || d > HOEHE || c > BREITE) this.sucheLuecke(diagramm);
      dinge.push(diagramm);
      this.entsteht = ruhig() ? null : diagramm;
      void bereite({ ...this.seite, dinge }).then(() => {
        this.male();
        if (this.entsteht === diagramm) void this.zeichneHin(diagramm);
      });
    }
    if (wichtig || diagramm) this.setze(dinge);
    else {
      this.seite.dinge = dinge;
      this.merke();
    }
  }

  merke(): void {
    this.seite.geaendert = Date.now();
    this.h.geaendert();
    void this.sichere();
  }

  /**
   * Schreibt sofort, ohne auf den vorigen Strich zu warten. Die Datenbank hält die Reihenfolge selbst ein,
   * und auch beim plötzlichen Schließen ist der letzte Strich schon unterwegs.
   */
  sichere(): Promise<unknown> {
    if (!this.h.fertig && !this.h.veraltet?.()) this.laeuft = Promise.all([this.laeuft, sichere(this.seite).catch(() => this.h.fehler())]).then(() => undefined);
    return this.laeuft;
  }

  /** Alles Geschriebene gerade, gleich groß und ruhig. Ein Schritt zurück holt das Original wieder. */
  verfeinere(): void {
    this.waehle([]);
    this.setze(verfeinereSeite(this.seite.dinge));
    this.male();
  }

  /** Vor dem Verlassen warten, bis alles auf dem Gerät liegt. */
  async schliesse(): Promise<unknown> {
    this.waehle([]);
    await this.textFertig?.();
    return this.laeuft;
  }
}
