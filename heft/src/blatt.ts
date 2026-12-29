import { lies } from './erkennen';
import { abschnitt } from './abschnitt';
import { begradige, verfeinereSeite } from './begradigen';
import { icon, mach } from './dom';
import type { Fenster } from './fenster';
import { bereite, maleKasten, maleSeite, vergissFormeln } from './malen';
import { ruhig } from './regung';
import { istGekritzel } from './formen';
import { spuere } from './huelle';
import { machSchreibbar, passeAn, passtScharf, platz } from './schreiben';
import { sichere } from './speicher';
import { dieStifte } from './stifte';
import { type Farben, trifft, zeichneStrich } from './tinte';
import { BREITE, type Ding, type Foto, HOEHE, KARO, type Kasten, RAND, type Seite, type Strich, type Versuch, type Werkzeug } from './typen';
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
    this.titel.addEventListener('input', () => {
      seite.titel = this.titel.value.trim();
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
    this.el.append(this.basis, this.grund, this.frisch);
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
    maleSeite(this.grund.getContext('2d')!, this.seite, { farben: this.h.farben(), ohneTitel: document.activeElement === this.titel, hinweis: !this.h.fertig, alles: this.alles, ohneVersuch: this.ohneVersuch, bis: this.bis, ohne: laeuft ? null : new Set(this.entsteht ? [...this.wahl, this.entsteht] : this.wahl) });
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
    if (leer) this.male();
    else zeichneStrich(this.grund.getContext('2d')!, s, this.h.farben());
    window.clearTimeout(this.pause);
    if (!this.h.fertig && !s.korrektur && s.mit !== 'marker' && (dieStifte().formeln || dieStifte().hilfe === 2)) this.pause = window.setTimeout(() => void this.ergaenze(s), 750);
  }

  private radiere(x: number, y: number): void {
    const rest = this.seite.dinge.filter((d) => d.t !== 's' || !trifft(d, x, y, 7));
    if (rest.length === this.seite.dinge.length) return;
    this.vorRadieren ??= this.seite.dinge;
    const weg = umriss(this.seite.dinge.filter((d) => !rest.includes(d)));
    this.seite.dinge = rest;
    this.maleStueck(weg);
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

  private tippe(x: number, y: number, stift: boolean): boolean {
    const d = [...this.seite.dinge].reverse().find((q) => q.t !== 's' && x > q.x - 8 && x < q.x + q.w + 8 && y > q.y - 8 && y < q.y + q.h + 8);
    // Mit dem Finger auf etwas Geschriebenes: der ganze Abschnitt. Der Stift setzt dort eher einen Punkt
    const zuege = d || stift || this.h.fertig ? [] : abschnitt(this.seite.dinge, x, y);
    if (!d && !zuege.length && !this.wahl.length) return false;
    this.waehle(d ? [d] : zuege.some((s) => this.wahl.includes(s)) ? [] : zuege);
    return true;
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
    taste('Kopieren', 'copy', () => {
      const neu = ds.map((d) => versetzt(d, KARO, KARO));
      this.setze([...this.seite.dinge, ...neu]);
      void bereite(this.seite).then(() => this.waehle(neu));
    });
    const nurStriche = ds.filter((d): d is Strich => d.t === 's' && d.mit !== 'marker');
    if (nurStriche.length === ds.length && ds.length > 2)
      taste('Verfeinern', 'signature', () => {
        const neu = begradige(nurStriche);
        this.setze(this.seite.dinge.map((q) => (ds.includes(q) ? neu[ds.indexOf(q)] : q)));
        this.waehle(neu);
      });
    taste('Entfernen', 'trash', () => {
      this.wahl = [];
      this.rahmen?.remove();
      this.setze(this.seite.dinge.filter((q) => !ds.includes(q)));
      this.male();
    });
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
    if (ds.length === 1 && ds[0].t === 'b') this.zieheGroesse(r, bild, ds[0], tausche);
    this.rahmen = r;
    this.el.append(r);
    if (ds.length === 1 && ds[0] === this.entsteht) this.schreibeHin(ds[0], c);
    if (!this.h.fertig) void this.deute(ds, [x1, y1, x2, y2]);
  }

  /** Liest den Abschnitt und bietet an, was man daraus machen kann. Der Rahmen steht da schon. */
  private async deute(ds: Ding[], [x1, y1, , y2]: Kiste): Promise<void> {
    const striche = ds.filter((d): d is Strich => d.t === 's' && d.mit !== 'marker');
    const formel = ds.length === 1 && ds[0].t === 'f' ? ds[0] : null;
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

  private zieheGroesse(r: HTMLElement, bild: HTMLCanvasElement, d: Foto, tausche: (neu: Ding[]) => void): void {
    const ecke = mach('span', 'ecke');
    ecke.setAttribute('aria-hidden', 'true');
    let von = 0;
    let w = d.w;
    ecke.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      ecke.setPointerCapture(e.pointerId);
      von = e.clientX;
    });
    ecke.addEventListener('pointermove', (e) => {
      if (!von) return;
      const max = Math.min(BREITE - d.x, ((HOEHE - d.y) * d.w) / d.h);
      w = Math.max(4 * KARO, Math.min(max, d.w + (e.clientX - von) / this.skala));
      bild.style.width = `${(w + 16) * this.skala}px`;
      bild.style.height = `${((w * d.h) / d.w + 16) * this.skala}px`;
    });
    ecke.addEventListener('pointerup', () => {
      von = 0;
      if (w !== d.w) tausche([{ ...d, w: Math.round(w), h: Math.round((w * d.h) / d.w) }]);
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
  schliesse(): Promise<unknown> {
    this.waehle([]);
    return this.laeuft;
  }
}
