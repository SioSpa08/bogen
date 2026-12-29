import { EXPERIMENT_BY_ID } from '../../src/physics/curriculum/catalog';
import type { ParamDef, ParamValues } from '../../src/physics/simulations/types';
import { setSafeHtml } from '../../src/ui/domSafe';
import { reich, t } from './sprache';
import { SceneStage } from '../../src/vis2d/sceneStage';
import { EINTRAG, reglerVon } from './abitur';
import { DIAGRAMM, diagrammRegler, stellen } from './diagramm';
import { icon, knopf, mach, melde } from './dom';
import { spuere } from './huelle';
import { merkeBild } from './malen';
import { Messreihe } from './messen';
import { stehtStill } from './mathe';
import { ploppe, ruhig, schuettle, waehle } from './regung';
import { Skizze } from './skizze';
import { ladeSzene } from './szenen';
import { BREITE, HOEHE, KARO, RAND, type Versuch } from './typen';
import { rechneVerlauf, type Verlauf, verlaeufe, vonVorn, zeitJetzt } from './verlauf';
import { type Aufbau, beide, lassEntstehen, stelleAuf, zeichne } from './versuchsbild';

export interface FensterWunsch {
  skala: () => number;
  dunkel: () => boolean;
  zu: () => void;
  weg: () => void;
  /** Etwas wurde verstellt oder verschoben. */
  neu: () => void;
  /** Aus einer Messreihe wird beim Schließen ein Diagramm auf der Seite. */
  misst?: boolean;
  /** Neu eingefügt: Der Versuch zeichnet sich erst hin. */
  schreibend?: boolean;
  /** Auf der Themenseite steht der Versuch fest und die Regler liegen daneben. */
  fest?: boolean;
}
const zahl = (v: number): string => String(v).replace('.', ',').replace('-', '−');
/** „Eisen (µ = 8)“ wird im kleinen Fenster zu „Eisen“, Formelzeichen werden zu normaler Schrift. */
const kurz = (t: string): string => t.replace(/\$[^$]*\$/g, (m) => m.replace(/[$\\{}_]|text/g, '')).replace(/\s*\(.*\)$/, '');

/** Name zum Vorlesen. Aus dem Dokument gelesen stünde jedes Formelzeichen doppelt da. */
const klartext = (l: string): string => t(l.replace(/\$([^$]*)\$/g, (_, f: string) => f.replace(/\\text\{([^}]*)\}/g, '$1').replace(/\\([a-zA-Z]+)/g, (_q, w: string) => GRIECHISCH[w] ?? w).replace(/[{}_]/g, '')));
const GRIECHISCH: Readonly<Record<string, string>> = { alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', lambda: 'λ', mu: 'μ', phi: 'φ', theta: 'θ', eta: 'η' };

const anteil = (d: ParamDef, v: number): number => Math.max(0, Math.min(1, (v - (d.min ?? 0)) / ((d.max ?? 1) - (d.min ?? 0) || 1)));

/** So lange dauert es, bis ein Versuch gezeichnet ist. */
const DAUER = 1100;

/** Ein Versuch, der direkt auf der Heftseite läuft. Beim Schließen bleibt der Moment als Zeichnung stehen. */
export class Fenster {
  readonly el = mach('div', 'rahmen fenster');
  private readonly canvas = mach('canvas');
  readonly karte = mach('div', 'fenster-karte');
  private readonly regler = mach('div', 'regler');
  private readonly knoepfe = mach('div', 'fenster-knoepfe');
  private readonly stage: SceneStage;
  private params: ParamValues;
  private a: Aufbau | null = null;
  private laeuft = true;
  private zuEnde = false;
  private raf = 0;
  /** Beginn und Länge der ersten Zeichnung, solange sie noch entsteht. */
  private entsteht: { seit: number; lang: number } | null = null;
  private vorher = 0;
  private kurvenBild = 0;
  /** Uhr des Versuchs im zuletzt gezeigten Bild. */
  private uhr = 0;
  private plan = '';
  private ort: [number, number];
  private angefasst = false;
  private mass: [number, number];
  private reihe: Messreihe | null = null;
  private zuletzt?: string;
  private readonly messbild = mach('div', 'messbild');
  private readonly messen: HTMLButtonElement;
  /** Die Kurve über der Zeit, die sich mit jedem Regler ändert, und ein zweiter Versuch, der sie vorausrechnet. */
  private kurve: { tex: string; rechner: Aufbau; werte: Record<string, string>; davor: string; griff: string; t0: number; punkte: HTMLElement[]; wahl: HTMLElement } | null = null;
  private readonly kurvenKnopf: HTMLButtonElement;

  constructor(private readonly d: Versuch, private readonly h: FensterWunsch) {
    this.params = { ...d.params };
    this.ort = [d.x, d.y];
    this.mass = [d.w, d.h];
    const name = EINTRAG.get(d.id)?.name ?? EXPERIMENT_BY_ID[d.id].shortTitle;
    this.el.setAttribute('role', 'group');
    this.el.setAttribute('aria-label', d.id === DIAGRAMM ? name : `Versuch ${name}`);
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', name);
    this.canvas.style.width = `${d.w}px`;
    this.canvas.style.height = `${d.h}px`;
    this.stage = new SceneStage(this.canvas, () => this.male(), (p) => this.aendere(p), { stift: Skizze, lade: ladeSzene });

    const pause = knopf('nur-icon', '', 'pause', () => {
      this.laeuft = !this.laeuft;
      pause.replaceChildren(icon(this.laeuft ? 'pause' : 'play'));
      pause.setAttribute('aria-label', this.laeuft ? 'Anhalten' : 'Weiter');
    });
    pause.setAttribute('aria-label', 'Anhalten');
    const neu = knopf('nur-icon', '', 'arrow-counter-clockwise', () => {
      if (!this.a) return;
      this.fangAn();
      this.male();
    });
    neu.setAttribute('aria-label', 'Von vorn');
    const weg = knopf('nur-icon', '', 'trash', h.weg);
    weg.setAttribute('aria-label', 'Entfernen');
    // Diagramme und Mathe stehen still, da gibt es nichts anzuhalten
    if (!stehtStill(d.id)) this.knoepfe.append(pause, neu);
    this.messen = knopf('messen', 'Messen', 'plus', () => this.miss());
    this.messen.hidden = !h.misst || !Messreihe.geht(d.id, this.params);
    this.messbild.hidden = true;
    this.kurvenKnopf = knopf('', 'Diagramm', 'wave-sine', () => void this.schalteKurve());
    this.kurvenKnopf.setAttribute('aria-pressed', 'false');
    this.kurvenKnopf.hidden = !verlaeufe(d.id, this.params).length;
    this.knoepfe.append(this.kurvenKnopf);
    if (!h.fest) this.knoepfe.append(this.messen, weg, knopf('dunkel', 'Fertig', 'check', h.zu));
    this.karte.append(this.knoepfe, this.regler, this.messbild);
    this.el.append(this.canvas);
    this.el.classList.toggle('fest', Boolean(h.fest));
    if (!h.fest) {
      this.el.append(this.karte);
      this.schiebbar();
      this.ziehbar();
    }
    this.stelle();
    this.baueRegler();
    void stelleAuf(d.id, d.params, d.zeit ?? 0).then((a) => {
      // Vielleicht wurde das Fenster schon wieder geschlossen
      if (this.zuEnde) return;
      this.a = a;
      this.params = a.params;
      this.stage.advance(a.zeit);
      this.baueRegler();
      if (h.schreibend && !ruhig()) this.entsteht = { seit: 0, lang: 0 };
      this.male();
      if (!stehtStill(d.id)) this.raf = requestAnimationFrame((t) => this.takt(t));
      else this.maleSpaeter();
    });
  }

  /** Nach Größenänderung oder Verschieben neu ausrichten. */
  stelle(): void {
    const k = this.h.skala();
    const [x, y] = this.ort;
    Object.assign(this.el.style, { left: `${x * k}px`, top: `${y * k}px`, width: `${this.mass[0] * k}px`, height: `${this.mass[1] * k}px` });
    this.canvas.style.transform = `scale(${k})`;
    // Unten auf der Seite ist kein Platz mehr, dann stehen die Regler darüber
    this.karte.classList.toggle('oben', y + this.mass[1] + 230 / k > HOEHE && y * k > 230);
  }

  /** Noch ein Knopf neben Anhalten und Von vorn. */
  zusatz(b: HTMLElement): void {
    this.knoepfe.append(b);
  }

  /** Im Hintergrund soll nichts rechnen. */
  halte(an: boolean): void {
    cancelAnimationFrame(this.raf);
    this.vorher = 0;
    if (!an && this.a && !stehtStill(this.d.id)) this.raf = requestAnimationFrame((t) => this.takt(t));
  }

  /** Rollt so, dass Zeichnung und Regler zusammen zu sehen sind. */
  zeig(sofort = false): void {
    (this.karte.classList.contains('oben') ? this.el : this.karte).scrollIntoView({ block: 'nearest', behavior: sofort || ruhig() ? 'auto' : 'smooth' });
  }

  /** Griffe gehören dem Versuch, überall sonst verschiebt man die Zeichnung. */
  private schiebbar(): void {
    let zug: [number, number, number, number] | null = null;
    const raste = (v: number, max: number): number => Math.max(0, Math.min(max, Math.round(v / (KARO / 2)) * (KARO / 2)));
    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.stage.hits(e)) return;
      this.canvas.setPointerCapture(e.pointerId);
      zug = [e.clientX, e.clientY, ...this.ort];
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (!zug) return;
      const k = this.h.skala();
      this.ort = [raste(zug[2] + (e.clientX - zug[0]) / k, BREITE - this.mass[0]), raste(zug[3] + (e.clientY - zug[1]) / k, HOEHE - this.mass[1])];
      this.stelle();
    });
    for (const ende of ['pointerup', 'pointercancel'] as const)
      this.canvas.addEventListener(ende, () => {
        zug = null;
        this.h.neu();
      });
  }

  /** An der Ecke ziehen macht den Versuch größer oder kleiner, das Seitenverhältnis bleibt. */
  private ziehbar(): void {
    const ecke = mach('span', 'ecke');
    ecke.setAttribute('aria-hidden', 'true');
    let von: [number, number] | null = null;
    ecke.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      ecke.setPointerCapture(e.pointerId);
      von = [e.clientX, this.mass[0]];
    });
    ecke.addEventListener('pointermove', (e) => {
      if (!von) return;
      const s = this.d.h / this.d.w;
      const max = Math.min(BREITE - this.ort[0], (HOEHE - this.ort[1]) / s);
      const w = Math.max(11 * KARO, Math.min(max, Math.round((von[1] + (e.clientX - von[0]) / this.h.skala()) / (KARO / 2)) * (KARO / 2)));
      if (w === this.mass[0]) return;
      this.mass = [w, Math.round(w * s)];
      Object.assign(this.canvas.style, { width: `${this.mass[0]}px`, height: `${this.mass[1]}px` });
      this.stelle();
      this.male();
    });
    for (const ende of ['pointerup', 'pointercancel'] as const)
      ecke.addEventListener(ende, () => {
        von = null;
        this.h.neu();
      });
    this.el.append(ecke);
  }

  /** Liest den Versuch ab. Unter den Reglern wächst Kreuz für Kreuz das Diagramm. */
  private miss(): void {
    if (!this.a) return;
    if (this.kurve) void this.schalteKurve();
    this.reihe ??= new Messreihe(this.d.id, EXPERIMENT_BY_ID[this.d.id].params);
    const s = this.a.rt.snapshot(this.params);
    const war = this.reihe.miss({ params: { ...this.params }, metrics: s.metrics, zeit: s.time }, this.zuletzt);
    if (war === 'gleich' || war === 'nichts') {
      schuettle(this.messen);
      melde(war === 'gleich' ? 'Diesen Punkt gibt es schon. Verstell erst etwas.' : 'Hier gibt es gerade nichts zu messen.');
      return;
    }
    if (war === 'neu') melde('Neue Messreihe. Verstell immer nur eine Größe, sonst weiß man nicht, woran es liegt.', undefined, 5000);
    spuere('tick');
    ploppe(this.messen.querySelector('.icon'));
    this.messen.querySelector('span')!.textContent = `Messen ${this.reihe.anzahl}`;
    this.h.neu();
    void this.zeigeMessbild();
  }
  private async zeigeMessbild(): Promise<void> {
    const werte = this.reihe?.diagramm();
    if (!werte) return;
    const a = await stelleAuf(DIAGRAMM, werte);
    if (this.zuEnde) return;
    const c = zeichne(a, this.h.dunkel(), 24 * KARO, 15 * KARO, 1.5);
    const alt = this.messbild.firstElementChild;
    if (!alt || ruhig()) this.messbild.replaceChildren(c);
    else {
      this.messbild.append(c);
      c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220 }).onfinish = () => alt.remove();
    }
    if (!this.messbild.hidden) return;
    this.messbild.hidden = false;
    this.stelle();
    this.zeig();
  }
  /** Der Versuch fängt von vorn an, bei Abläufen genau dort, wo auch die Kurve anfängt. */
  private fangAn(): void {
    if (!this.a) return;
    const t0 = vonVorn(this.d.id, this.a.rt, this.params);
    this.a.zeit = 0;
    if (this.kurve) this.kurve.t0 = t0;
  }
  /** Kurve über der Zeit an oder aus. */
  private async schalteKurve(): Promise<void> {
    if (this.kurve) {
      this.kurve = null;
      this.messbild.replaceChildren();
      this.messbild.hidden = true;
    } else {
      const [g] = verlaeufe(this.d.id, this.params);
      if (!this.a || !g) return;
      const rechner = await stelleAuf(this.d.id, this.params);
      if (this.zuEnde || this.kurve) return;
      this.reihe = null;
      this.messen.querySelector('span')!.textContent = 'Messen';
      this.kurve = { tex: g.tex, rechner, werte: {}, davor: '', griff: '', t0: 0, punkte: [], wahl: mach('div', 'wahl') };
      this.kurve.wahl.setAttribute('role', 'radiogroup');
      this.kurve.wahl.setAttribute('aria-label', 'Was das Diagramm zeigt');
      this.messbild.replaceChildren(this.kurve.wahl);
      this.messbild.hidden = false;
      this.h.neu();
      await this.zeichneKurve(!ruhig());
      this.fangAn();
      this.male();
      this.fuehrePunkt();
      this.zeig();
    }
    this.kurvenKnopf.setAttribute('aria-pressed', String(Boolean(this.kurve)));
    this.stelle();
  }
  /** Rechnet den Ablauf mit den jetzigen Einstellungen neu und zeichnet ihn. */
  private async zeichneKurve(neu = false): Promise<void> {
    const q = this.kurve;
    if (!q) return;
    const alle = verlaeufe(this.d.id, this.params);
    const g: Verlauf | undefined = alle.find((v) => v.tex === q.tex) ?? alle[0];
    this.kurvenKnopf.hidden = !g;
    if (!g) {
      void this.schalteKurve();
      return;
    }
    q.tex = g.tex;
    q.werte = rechneVerlauf(this.d.id, q.rechner.rt, this.params, g);
    q.wahl.hidden = alle.length < 2;
    if (q.wahl.dataset.plan !== alle.map((v) => v.tex + v.einheit).join()) {
      q.wahl.dataset.plan = alle.map((v) => v.tex + v.einheit).join();
      q.wahl.replaceChildren(
        ...alle.map((v) => {
          const b = mach('button');
          setSafeHtml(b, reich(`$${v.tex}$`));
          b.setAttribute('role', 'radio');
          b.dataset.wert = v.tex;
          b.onclick = () => {
            q.tex = v.tex;
            q.davor = '';
            void this.zeichneKurve(!ruhig());
          };
          return b;
        })
      );
    }
    waehle(q.wahl, g.tex);
    const params = { ...q.werte, lebt: true, ...(q.davor ? { davor: q.davor } : {}) };
    const bild = await stelleAuf(DIAGRAMM, params);
    if (this.zuEnde || this.kurve !== q) return;
    const c = zeichne(bild, this.h.dunkel(), 24 * KARO, 15 * KARO, 1.5);
    const alt = this.messbild.querySelector('canvas');
    if (alt) alt.replaceWith(c);
    else this.messbild.append(c);
    if (neu) void lassEntstehen({ t: 'v', x: 0, y: 0, w: 24 * KARO, h: 15 * KARO, id: DIAGRAMM, params, bild: '' }, this.h.dunkel(), c, () => c.isConnected, 700);
    for (const p of q.punkte) p.remove();
    q.punkte = stellen(params, 0).map(() => mach('i', 'laeufer'));
    this.messbild.append(...q.punkte);
    this.fuehrePunkt();
  }
  /** Der Punkt auf der Kurve läuft mit dem Versuch mit. */
  private fuehrePunkt(): void {
    const q = this.kurve;
    const c = this.messbild.querySelector('canvas');
    if (!q?.punkte.length || !this.a || !c) return;
    const t = zeitJetzt(this.d.id, this.params, this.uhr - q.t0);
    const wo = stellen({ ...q.werte, ...(q.davor ? { davor: q.davor } : {}) }, Math.max(0, t));
    q.punkte.forEach((p, i) => {
      p.hidden = !wo[i];
      if (wo[i]) p.style.transform = `translate(${wo[i][0] * c.clientWidth}px, ${c.offsetTop + wo[i][1] * c.clientHeight}px)`;
    });
  }
  /** Das fertige Diagramm für die Seite, gleich unter dem Versuch. Ab zwei Punkten lohnt es sich. */
  get diagramm(): Versuch | null {
    const params = this.kurve ? this.kurve.werte : this.reihe && this.reihe.anzahl > 1 ? this.reihe.diagramm() : null;
    return params && { t: 'v', x: Math.max(RAND + KARO, this.ort[0]), y: this.ort[1] + this.mass[1] + KARO, w: 20 * KARO, h: 12.5 * KARO, id: DIAGRAMM, params, bild: '' };
  }

  private takt(t: number): void {
    this.raf = requestAnimationFrame((q) => this.takt(q));
    const dt = this.vorher ? Math.min(0.05, (t - this.vorher) / 1000) : 0;
    this.vorher = t;
    if (!this.laeuft || !this.a || !dt || this.entsteht) return;
    this.a.rt.step(dt, this.params);
    this.a.zeit += dt;
    this.stage.advance(dt);
    this.male();
    this.fuehrePunkt();
  }

  /** Was stillsteht, wird nur einmal gezeichnet. Hängt das Fenster noch nicht im Dokument, muss das warten. */
  private maleSpaeter(): void {
    if (this.canvas.isConnected) this.male();
    else if (!this.zuEnde) this.raf = requestAnimationFrame(() => this.maleSpaeter());
  }
  private male(): void {
    if (!this.a || !this.canvas.isConnected) return;
    if (this.entsteht) this.zeichneHin();
    else this.zeige();
  }
  /** Der Versuch zeichnet sich Strich für Strich hin. Erst danach läuft er los. */
  private zeichneHin(): void {
    const e = this.entsteht!;
    const bild = (rest: number): number => {
      Skizze.feder = { rest, lang: 0 };
      try {
        this.zeige();
        return Skizze.feder.lang;
      } finally {
        Skizze.feder = null;
      }
    };
    if (!e.seit) {
      e.seit = performance.now();
      const weiter = (): void => {
        if (this.zuEnde || !this.entsteht) return;
        const t = (performance.now() - e.seit) / DAUER;
        if (t >= 1) {
          this.entsteht = null;
          this.vorher = 0;
          this.zeige();
          return;
        }
        // Zügig hinein, zum Schluss etwas ruhiger. Die Uhr läuft erst, wenn die Szene geladen ist
        if (e.lang) e.lang = bild(e.lang * (1 - (1 - t) ** 1.6));
        else {
          e.lang = bild(0);
          e.seit = performance.now();
        }
        requestAnimationFrame(weiter);
      };
      requestAnimationFrame(weiter);
    }
  }
  private zeige(): void {
    if (!this.a) return;
    const s = this.a.rt.snapshot(this.params);
    this.uhr = s.time;
    this.stage.render(s, this.params, { theme: this.h.dunkel() ? 'obsidian' : 'daylight', hideValues: false, print: true, foot: 0 });
  }

  get veraendert(): boolean {
    return this.angefasst || Boolean(this.reihe) || Boolean(this.kurve) || this.mass[0] !== this.d.w || this.ort[0] !== this.d.x || this.ort[1] !== this.d.y;
  }

  private aendere(p: ParamValues): void {
    this.angefasst = true;
    this.entsteht = null;
    this.zuletzt = Object.keys(p)[0];
    this.h.neu();
    this.params = { ...this.params, ...p };
    this.messen.hidden = !this.h.misst || !Messreihe.geht(this.d.id, this.params);
    if (this.a) this.a.params = this.params;
    if (this.kurve) this.neueKurve();
    else this.kurvenKnopf.hidden = !verlaeufe(this.d.id, this.params).length;
    this.baueRegler();
    if (!this.laeuft) this.a?.rt.step(0, this.params);
    this.male();
  }

  /** Mit jeder Einstellung ändert sich die Kurve. Die vorige bleibt blass stehen, daran sieht man, was der Regler bewirkt. */
  private neueKurve(): void {
    const q = this.kurve!;
    if (q.griff !== this.zuletzt) {
      q.griff = this.zuletzt ?? '';
      // Bei mehreren Kurven wäre das nur Gewirr
      q.davor = q.werte.verlauf.includes('|') ? '' : q.werte.verlauf;
    }
    this.fangAn();
    cancelAnimationFrame(this.kurvenBild);
    this.kurvenBild = requestAnimationFrame(() => void this.zeichneKurve());
  }

  private baueRegler(): void {
    const defs = this.d.id === DIAGRAMM ? diagrammRegler(this.params) : reglerVon(this.d.id, EXPERIMENT_BY_ID[this.d.id].params, this.params);
    // Beim Ziehen nur Werte nachführen, sonst verliert der Regler den Finger
    const plan = defs.map((d) => d.key).join();
    if (plan !== this.plan) {
      this.plan = plan;
      this.regler.replaceChildren(...defs.map((d) => this.zeile(d)));
    }
    for (const d of defs) {
      const f = this.regler.querySelector<HTMLInputElement | HTMLSelectElement>(`[data-k="${d.key}"]`)!;
      const v = this.params[d.key];
      if (f instanceof HTMLInputElement && f.type === 'checkbox') f.checked = Boolean(v);
      else if (f.classList.contains('wahl')) waehle(f, String(v));
      else if (v !== undefined && f.value !== String(v)) f.value = String(v);
      if (d.kind !== 'range' || v === undefined) continue;
      f.style.setProperty('--w', String(anteil(d, Number(v))));
      const o = f.closest('.range')?.querySelector('.zahl');
      if (o) o.textContent = zahl(v as number);
    }
  }

  private zeile(d: ParamDef): HTMLElement {
    const l = mach(d.kind === 'toggle' ? 'label' : 'div', d.kind);
    const name = mach('span', 'name');
    setSafeHtml(name, reich(d.label));
    if (d.kind === 'select') {
      const optionen = d.options ?? [];
      // Wenige kurze Möglichkeiten liegen offen da, dann reicht ein Tipp
      if (optionen.length < 4 && optionen.reduce((n, o) => n + kurz(o.label).length + 4, 0) < 38) {
        const w = mach('div', 'wahl');
        w.dataset.k = d.key;
        w.setAttribute('role', 'radiogroup');
        w.setAttribute('aria-label', klartext(d.label));
        for (const o of optionen) {
          const b = mach('button', '', kurz(o.label));
          b.setAttribute('role', 'radio');
          b.dataset.wert = o.value;
          b.onclick = () => this.aendere({ [d.key]: o.value });
          w.append(b);
        }
        l.append(name, w);
        return l;
      }
      const s = mach('select');
      s.setAttribute('aria-label', klartext(d.label));
      for (const o of d.options ?? []) s.append(new Option(kurz(o.label), o.value));
      s.dataset.k = d.key;
      s.onchange = () => this.aendere({ [d.key]: s.value });
      l.append(name, s);
      return l;
    }
    const i = mach('input');
    i.dataset.k = d.key;
    if (d.kind === 'toggle') {
      i.type = 'checkbox';
      i.onchange = () => this.aendere({ [d.key]: i.checked });
      l.append(name, i);
      return l;
    }
    i.type = 'range';
    i.min = String(d.min ?? 0);
    i.max = String(d.max ?? 1);
    i.step = String(d.step ?? 'any');
    i.setAttribute('aria-label', klartext(d.label));
    // Beim Startwert und bei null rastet der Regler leicht ein, so findet man zurück
    const start = Number(d.defaultValue);
    const rasten = [start, 0].filter((v) => Number.isFinite(v) && anteil(d, v) > 0.02 && anteil(d, v) < 0.98);
    if (rasten.includes(start)) i.style.setProperty('--s', String(anteil(d, start)));
    else i.classList.add('ohne-start');
    let vorher = Number.NaN;
    i.oninput = () => {
      const roh = Number(i.value);
      const nah = rasten.find((v) => Math.abs(anteil(d, v) - anteil(d, roh)) < 0.012);
      const v = nah ?? roh;
      const ende = v === Number(i.min) || v === Number(i.max);
      if (v !== vorher && (nah !== undefined || ende)) spuere('tick');
      vorher = v;
      this.aendere({ [d.key]: v });
    };
    // Auf die Zahl tippen und den Wert genau eingeben
    const o = mach('button', 'wert');
    o.setAttribute('aria-label', `${klartext(d.label)} eingeben`);
    o.onclick = () => {
      const ein = mach('input', 'wert-ein');
      ein.inputMode = 'decimal';
      ein.value = o.querySelector('.zahl')!.textContent!;
      ein.setAttribute('aria-label', klartext(d.label));
      let zu = false;
      const fertig = (nimm: boolean): void => {
        // Beim Ersetzen verliert das Feld den Fokus und meldet sich noch einmal
        if (zu) return;
        zu = true;
        const v = Number(ein.value.trim().replace(',', '.'));
        ein.replaceWith(o);
        if (nimm && ein.value.trim() && Number.isFinite(v)) this.aendere({ [d.key]: Math.max(Number(i.min), Math.min(Number(i.max), v)) });
      };
      ein.onkeydown = (e) => {
        if (e.key === 'Enter') fertig(true);
        else if (e.key === 'Escape') fertig(false);
      };
      ein.onblur = () => fertig(true);
      o.replaceWith(ein);
      ein.focus();
      ein.select();
    };
    const e = mach('span');
    setSafeHtml(e, d.unit ? reich(d.unit) : '');
    o.append(mach('span', 'zahl'), ' ', e);
    l.append(name, o, i);
    return l;
  }

  aus(): void {
    cancelAnimationFrame(this.raf);
    this.zuEnde = true;
    this.el.remove();
  }

  /** Liefert die fertige Zeichnung dieses Moments. `wichtig` heißt: Das soll man rückgängig machen können. */
  friereEin(): { neu: Versuch; wichtig: boolean } {
    const [x, y] = this.ort;
    const [w, h] = this.mass;
    const verschoben = x !== this.d.x || y !== this.d.y || w !== this.d.w;
    if (!this.a) return { neu: verschoben ? { ...this.d, x, y, w, h } : this.d, wichtig: verschoben };
    const neu: Versuch = { ...this.d, x, y, w, h, params: this.params, zeit: Math.round(this.a.zeit * 60) / 60 };
    const bilder = beide(this.a, neu);
    [neu.bild, neu.bildDunkel] = bilder.map((c) => c.toDataURL('image/png'));
    merkeBild(neu, bilder);
    return { neu, wichtig: verschoben || this.angefasst };
  }
}
