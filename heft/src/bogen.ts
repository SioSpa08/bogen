import type { Blatt } from './blatt';
import { hand, icon, knopf, mach } from './dom';
import { fuehre } from './einfuehrung';
import { spuere } from './huelle';
import { KURVE, ruhig, ZEIT } from './regung';
import { machSchreibbar, passeAn } from './schreiben';
import { dieStifte } from './stifte';
import { HELL, schneide, trifft, zeichneStrich } from './tinte';
import { BREITE, type Halb, HOEHE, KARO, RAND, type Strich, type Werkzeug } from './typen';
import { fragen, inhaltsEnde } from './wiederholen';

/** Auf dem Bogen schreibt man immer mit dunkler Tinte, auch wenn das Heft dunkel ist. */
const TINTE = { ...HELL, stift: '#1D3F94', bleistift: '#3A3222', marker: '#FFE3A3' };

export interface UebenErgebnis {
  gewusst: number;
  von: number;
  /** Frage für Frage: gewusst oder nicht. */
  antworten: boolean[];
  /** Alles, was auf dem Bogen stand, an der passenden Stelle der Seite. */
  striche: Strich[];
  /** Dasselbe Frage für Frage, gemessen ab der Oberkante der Frage. */
  jeFrage: Strich[][];
}

export interface BogenWunsch {
  /** Hier ging es beim letzten Mal nicht weiter. */
  ab?: Pick<Halb, 'nr' | 'gewusst' | 'jeFrage'>;
  /** Nach jedem Strich und jeder Antwort, damit nichts verloren geht. */
  zwischen?: (h: Pick<Halb, 'nr' | 'gewusst' | 'jeFrage'>) => void;
  /** Liegt schon da, statt hereinzugleiten. */
  sofort?: boolean;
  /** Welche Stichworte stehen schon auf dem Bogen? Geht nur mit Schrifterkennung. */
  pruefe?: (striche: Strich[], stichworte: string[]) => Promise<boolean[] | null>;
}

/** Der Bogen über den Notizen: Antwort darauf schreiben, herunterziehen, vergleichen. */
export class Bogen {
  private readonly el = mach('div', 'bogen');
  private readonly flaeche = mach('canvas');
  private readonly griff = mach('div', 'griff');
  private readonly punkt = mach('span', 'fragepunkt');
  private striche: Strich[] = [];
  private readonly stops: number[];
  private readonly ende: number;
  private nr = 0;
  private offen = false;
  private y = 0;
  private gewusst = 0;
  private readonly jeFrage: Strich[][] = [];
  private readonly antworten: boolean[] = [];
  private rast = 0;
  private readonly tipps = mach('div', 'tipps');

  constructor(private readonly blatt: Blatt, werkzeug: () => Werkzeug, private readonly fertig: (e: UebenErgebnis) => void, private readonly mehr: BogenWunsch = {}) {
    const s = blatt.seite;
    this.stops = fragen(s);
    this.ende = Math.min(HOEHE - KARO, Math.max(inhaltsEnde(s), this.stops[this.stops.length - 1] + 2 * KARO));
    this.el.setAttribute('role', 'region');
    this.el.setAttribute('aria-label', 'Abdeckbogen');
    this.tipps.hidden = true;
    this.el.append(this.griff, this.flaeche, this.tipps);
    machSchreibbar(this.flaeche, {
      skala: () => this.blatt.skala,
      // Ein Lasso gibt es auf dem Bogen nicht
      werkzeug: () => (werkzeug() === 'lasso' ? 'stift' : werkzeug()),
      farben: () => TINTE,
      fertig: (q) => {
        this.striche.push(q);
        zeichneStrich(this.oben(), q, TINTE);
        this.merke();
      },
      radiere: (x, y) => {
        const { genau, r } = dieStifte().radierer;
        this.striche = this.striche.flatMap((q) => (genau ? (schneide(q, x, y, r) ?? [q]) : trifft(q, x, y, r) ? [] : [q]));
        this.male();
        this.merke();
      },
    });
    const { ab } = mehr;
    if (ab && ab.nr < this.stops.length) {
      this.nr = ab.nr;
      this.gewusst = ab.gewusst;
      this.jeFrage.push(...ab.jeFrage.slice(0, ab.nr));
      this.striche = [...(ab.jeFrage[ab.nr] ?? [])];
    }
    this.zieheAmGriff();
    this.stelle();
    if (blatt.seite.plan?.tipps) blatt.zeigeBis(this.nr);
    this.lege(this.stops[this.nr], false);
    this.rast = this.y;
    this.zeigeGriff();
    blatt.el.append(this.punkt, this.el);
    // Auf fertigen Blättern liegt er von Anfang an, sonst sähe man kurz die Lösung
    if (!mehr.sofort) this.el.animate(
      ruhig() ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: `translate(110%, ${this.y * blatt.skala}px)` }, { transform: `translate(0, ${this.y * blatt.skala}px)` }],
      { duration: ZEIT.lang, easing: KURVE }
    );
    this.zeigeFrage();
  }

  private oben(): CanvasRenderingContext2D {
    return this.unten.getContext('2d')!;
  }
  /** Fertige Schrift liegt auf einer eigenen Ebene unter dem laufenden Strich. */
  private readonly unten = mach('canvas', 'fest');

  stelle(): void {
    const k = this.blatt.skala;
    const [w, h] = [BREITE - RAND, HOEHE - this.stops[0]];
    this.el.style.left = `${RAND * k}px`;
    this.el.style.width = `${w * k}px`;
    this.el.style.height = `${(HOEHE + 40) * k}px`;
    passeAn(this.unten, w, h, k);
    passeAn(this.flaeche, w, h, k);
    if (!this.unten.isConnected) this.flaeche.before(this.unten);
    this.male();
    this.lege(this.y, false);
  }

  private male(): void {
    const c = this.oben();
    c.clearRect(0, 0, BREITE, HOEHE);
    this.blatt.seite.plan?.drauf?.(c);
    for (const q of this.striche) zeichneStrich(c, q, TINTE);
  }

  private lege(y: number, weich: boolean): void {
    this.y = y;
    this.el.classList.toggle('weich', weich);
    this.el.style.transform = `translate(0, ${y * this.blatt.skala}px)`;
    this.punkt.style.transform = `translate(${5 * this.blatt.skala}px, ${(this.stops[this.nr] + KARO / 2) * this.blatt.skala - 4}px)`;
  }

  private get ziel(): number {
    return this.stops[this.nr + 1] ?? this.ende;
  }
  /** Die nächste Stelle zum Einrasten: unter einer Zeile der Lösung, sonst jedes Kästchen. */
  private raste(y: number): number {
    const r = this.blatt.seite.plan?.raster;
    if (!r?.length) return Math.round(y / KARO) * KARO;
    return [this.stops[this.nr], ...r].reduce((a, b) => (Math.abs(b - y) < Math.abs(a - y) ? b : a));
  }

  private zeigeFrage(): void {
    // Die Frage soll im oberen Drittel stehen, damit auf dem Bogen Platz zum Schreiben ist
    const f = this.blatt.el.parentElement;
    if (!f) return;
    const oben = this.blatt.el.offsetTop + this.stops[this.nr] * this.blatt.skala;
    // Oben läuft der Versuch, bei der ersten Frage soll man ihn sehen
    if (this.nr === 0 && this.blatt.seite.plan?.randAb) return;
    if (oben < f.scrollTop + 60 || oben > f.scrollTop + f.clientHeight * 0.55) f.scrollTo({ top: Math.max(0, oben - f.clientHeight * 0.25), behavior: 'smooth' });
  }

  private zeigeGriff(): void {
    const n = this.stops.length;
    const wo = mach('span', 'griff-wo', n > 1 ? `Frage ${this.nr + 1} von ${n}` : '');
    this.griff.replaceChildren(wo);
    const worte = this.stichworte;
    if (worte.length && !this.offen) {
      const t = mach('button', 'griff-tipp');
      t.append(icon('lightbulb-filament'), mach('span', '', 'Tipp'));
      // Der Griff darf den Tipp nicht für einen Zug halten
      t.addEventListener('pointerdown', (e) => e.stopPropagation());
      t.addEventListener('keydown', (e) => e.stopPropagation());
      t.addEventListener('click', () => {
        this.zeigeTipps(null);
        t.hidden = true;
      });
      wo.append(t);
    }
    this.griff.classList.toggle('offen', this.offen);
    if (this.offen) {
      this.griff.removeAttribute('role');
      this.griff.removeAttribute('tabindex');
      const nochmal = knopf('', 'Nochmal', null, () => this.werte(false));
      const ja = knopf('dunkel', 'Wusste ich', 'check', () => this.werte(true));
      const w = mach('div', 'griff-wahl');
      w.append(nochmal, ja);
      this.griff.append(w);
      ja.focus({ preventScroll: true });
    } else {
      this.griff.setAttribute('role', 'button');
      this.griff.setAttribute('aria-label', 'Antwort aufdecken');
      this.griff.tabIndex = 0;
      const m = mach('span', 'griff-mitte');
      m.append(mach('i'), mach('span', '', 'Nach unten ziehen'));
      this.griff.append(m);
    }
  }

  private get stichworte(): string[] {
    return this.blatt.seite.plan?.tipps?.[this.nr] ?? [];
  }
  /** Stichworte auf dem Bogen. Was man selbst schon geschrieben hat, bekommt einen Haken. */
  private zeigeTipps(da: boolean[] | null): void {
    this.tipps.replaceChildren(
      ...this.stichworte.map((w, i) => {
        const e = mach('span', da?.[i] ? 'genannt' : '');
        if (da?.[i]) e.append(icon('check'));
        e.append(hand(w, 20));
        return e;
      })
    );
    this.tipps.hidden = false;
    if (!ruhig()) this.tipps.animate([{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: KURVE });
  }

  private deckeAuf(): void {
    this.offen = true;
    spuere('fertig');
    this.blatt.zeigeAlles();
    this.lege(this.ziel, true);
    this.zeigeGriff();
    fuehre('aufdecken', [{ an: '.griff-wahl', text: 'Vergleich ehrlich: Stand das Wichtige auf deinem Bogen? Danach richtet sich, wann es wiederkommt.' }]);
    const { nr } = this;
    if (this.mehr.pruefe && this.stichworte.length && this.striche.length)
      void this.mehr.pruefe(this.striche, this.stichworte).then((da) => {
        if (da && this.nr === nr && this.offen) this.zeigeTipps(da);
      });
  }

  private merke(): void {
    this.mehr.zwischen?.({ nr: this.nr, gewusst: this.gewusst, jeFrage: [...this.jeFrage, this.striche] });
  }

  private werte(ja: boolean): void {
    if (ja) this.gewusst++;
    this.antworten.push(ja);
    this.jeFrage.push(this.striche);
    if (this.nr === this.stops.length - 1) {
      const striche = this.jeFrage.flatMap((f, n) => f.map((q) => ({ ...q, p: q.p.map((v, i) => (i % 3 === 0 ? v + RAND : i % 3 === 1 ? v + this.stops[n] : v)) })));
      this.fertig({ gewusst: this.gewusst, von: this.stops.length, antworten: this.antworten, striche, jeFrage: this.jeFrage });
      return;
    }
    this.nr++;
    this.offen = false;
    this.striche = [];
    this.merke();
    this.tipps.hidden = true;
    this.blatt.zeigeBis(this.nr);
    this.male();
    this.lege(this.stops[this.nr], true);
    this.zeigeGriff();
    this.zeigeFrage();
    this.griff.focus({ preventScroll: true });
  }

  private zieheAmGriff(): void {
    let zug: { y: number; von: number; weit: boolean } | null = null;
    const min = (): number => this.stops[this.nr];
    this.griff.addEventListener('pointerdown', (e) => {
      if (this.offen) return;
      e.preventDefault();
      this.griff.setPointerCapture(e.pointerId);
      zug = { y: e.clientY, von: this.y, weit: false };
    });
    this.griff.addEventListener('pointermove', (e) => {
      if (!zug) return;
      const d = (e.clientY - zug.y) / this.blatt.skala;
      if (Math.abs(d) > 6) zug.weit = true;
      this.lege(Math.max(min(), Math.min(this.ziel, zug.von + d)), false);
      const r = this.raste(this.y);
      if (r !== this.rast) spuere('tick');
      this.rast = r;
    });
    const los = (): void => {
      if (!zug) return;
      const { weit } = zug;
      zug = null;
      // Ein Tipp deckt ganz auf, gezogen wird Kästchen für Kästchen
      if (!weit || this.y > this.ziel - KARO) this.deckeAuf();
      else this.lege(this.raste(this.y), true);
    };
    this.griff.addEventListener('pointerup', los);
    this.griff.addEventListener('pointercancel', () => {
      zug = null;
    });
    this.griff.addEventListener('keydown', (e) => {
      if (this.offen || (e.target as Element) !== this.griff) return;
      if (e.key === 'Enter' || e.key === ' ') this.deckeAuf();
      else if (e.key === 'ArrowDown') {
        const y = this.blatt.seite.plan?.raster.find((q) => q > this.y) ?? this.y + KARO;
        if (y >= this.ziel) this.deckeAuf();
        else this.lege(y, true);
      } else if (e.key === 'ArrowUp') this.lege(Math.max(min(), this.y - KARO), true);
      else return;
      e.preventDefault();
    });
  }

  weg(): void {
    this.punkt.remove();
    const k = this.blatt.skala;
    const a = this.el.animate(
      ruhig() ? [{ opacity: 1 }, { opacity: 0 }] : [{ transform: `translate(0, ${this.y * k}px)` }, { transform: `translate(110%, ${this.y * k}px)` }],
      { duration: ZEIT.mittel, easing: KURVE, fill: 'forwards' }
    );
    a.onfinish = () => this.el.remove();
  }
}
