import { EXPERIMENT_BY_ID } from '../../src/physics/curriculum/catalog';
import type { ExperimentSpec, FormulaEntry } from '../../src/physics/curriculum/catalogTypes';
import { setSafeHtml } from '../../src/ui/domSafe';
import { searchExperiments } from '../../src/ui/experimentSearch';
import { katexToHtml } from '../../src/ui/katexHelper';
import { reich } from './sprache';
import { ALLE_PHYSIK, type Eintrag, EINTRAG, VERSUCHE } from './abitur';
import { type Vorschlag, vorschlaege } from './aufgaben';
import { icon, knopf, mach, ueberschrift, name } from './dom';
import { formelSvg } from './formelschrift';
import { KAPITEL_NACH, kernfragen, TEIL } from './lernen';
import { formelSatz } from './malen';
import { MATHE_AUFGABEN, matheAufgabe } from './matheaufgaben';
import { staffle, waehle } from './regung';
import { komma } from './satz';
import { ausGetipptem } from './tippen';
import { KARO, type Kasten, type Seite } from './typen';
import { mini } from './versuchsbild';

export interface LaborWunsch {
  seite: Seite;
  dunkel: () => boolean;
  /** `bild` ist das angetippte Bild in der Leiste, von dort fliegt es aufs Papier. */
  insHeft: (d: Kasten) => Promise<void>;
  neueAufgabe: (a: Vorschlag) => void;
  zu: () => void;
}
type Reiter = 'Versuche' | 'Formeln' | 'Aufgaben';
export const labName = (fach: string): string => (fach === 'Mathe' ? 'Mathe Lab' : 'Physik Lab');

let reiter: Reiter = 'Versuche';
const specs = ALLE_PHYSIK.map((e) => EXPERIMENT_BY_ID[e.id]);
/** Breite 24 und Höhe 15 Kästchen: genau das Seitenverhältnis der Szenen. */
const [VERSUCH_B, VERSUCH_H] = [24 * KARO, 15 * KARO];

/** Passendes zuerst: was zum Titel der Seite gehört, danach der Rest des Fachs der Reihe nach. */
function passend(seite: Seite, suche: string): Eintrag[] {
  const w = suche.toLowerCase().trim();
  if (seite.fach === 'Mathe') return matheSzenen(seite, w);
  if (w) {
    const eigene = ALLE_PHYSIK.filter((e) => e.name.toLowerCase().includes(w));
    const rest = searchExperiments(suche, specs).flatMap((e: ExperimentSpec) => EINTRAG.get(e.id) ?? []);
    return [...new Set([...eigene, ...rest])];
  }
  const eigene = seite.fach !== 'Physik' && seite.fach !== 'Frei' ? VERSUCHE[seite.fach] : undefined;
  const fach = eigene?.length ? [...eigene, ...ALLE_PHYSIK.filter((e) => !eigene.includes(e))] : ALLE_PHYSIK;
  // Nur der Wortanfang zählt, damit „Wellen“ auch „Welle“ findet
  const worte = `${seite.titel} ${seite.text ?? ''}`.toLowerCase().split(/[^a-zäöüß]+/).filter((q) => q.length > 3).map((q) => q.slice(0, Math.max(4, q.length - 2)));
  const punkte = (e: Eintrag): number => {
    const spec = EXPERIMENT_BY_ID[e.id];
    const rest = `${spec.title} ${spec.understand.summary} ${spec.formulas.map((f) => f.name).join(' ')}`.toLowerCase();
    return worte.reduce((n, q) => n + (e.name.toLowerCase().includes(q) ? 3 : rest.includes(q) ? 1 : 0), 0);
  };
  return fach.map((e, i) => ({ e, i, p: punkte(e) })).sort((a, b) => b.p - a.p || a.i - b.i).map(({ e }) => e);
}

/** In Mathe zählt, zu welchem Lernzettel ein Bild gehört. So findet „Extremstellen“ auch die Kurvendiskussion. */
function matheSzenen(seite: Seite, w: string): Eintrag[] {
  const worte = (w || `${seite.titel} ${seite.text ?? ''}`.toLowerCase()).split(/[^a-zäöüß]+/).filter((q) => q.length > (w ? 1 : 3)).map((q) => (w ? q : q.slice(0, Math.max(4, q.length - 2))));
  const zu = (e: Eintrag): string => MATHE_TEILE.filter((t) => t.versuche.includes(e.id)).map((t) => `${t.titel} ${KAPITEL_NACH.get(t.kapitel)!.name} ${t.schritte.flatMap((s) => s.stichworte).join(' ')}`).join(' ').toLowerCase();
  const alle = VERSUCHE.Mathe.map((e, i) => {
    const [name, rest] = [e.name.toLowerCase(), zu(e)];
    return { e, i, p: worte.reduce((n, q) => n + (name.includes(q) ? 3 : rest.includes(q) ? 1 : 0), 0) };
  });
  return alle.filter((q) => !w || q.p > 0).sort((a, b) => b.p - a.p || a.i - b.i).map(({ e }) => e);
}
/** Vier Aufgaben: erst zum Thema der Seite, dann quer durch, jede mit neuen Zahlen. */
const matheVorschlaege = (seite: Seite): Vorschlag[] => {
  const mit = matheSzenen(seite, '').filter((e) => MATHE_AUFGABEN.includes(e.id));
  const vorn = seite.titel ? mit.slice(0, 2) : [];
  const rest = mit.filter((e) => !vorn.includes(e)).sort(() => Math.random() - 0.5);
  return [...vorn, ...rest].slice(0, 4).flatMap((e) => matheAufgabe(e.id));
};
const MATHE_TEILE = [...TEIL.values()].filter((t) => t.fach === 'Mathe');
/** Die Formeln aus den Mathe-Lernzetteln, jede unter der Frage, die sie beantwortet. */
const matheFormeln = (seite: Seite, w: string): Array<{ latex: string; name: string }> => {
  const vorn = new Map(matheSzenen(seite, '').map((e, i) => [e.id, i]));
  const teile = [...MATHE_TEILE].sort((a, b) => (vorn.get(a.versuche[0]) ?? 99) - (vorn.get(b.versuche[0]) ?? 99));
  return teile
    .flatMap((t) => kernfragen(t).flatMap((s) => s.teile.filter((q) => q.art === 'formel').map((q) => ({ latex: q.inhalt, name: t.titel, suche: `${t.titel} ${s.frage} ${s.stichworte.join(' ')}`.toLowerCase() }))))
    .filter((f) => !w || f.suche.includes(w));
};

/** Leiste rechts neben dem Papier: Versuche, Formeln und Aufgaben, passend zu Physik oder Mathe. */
export class Labor {
  readonly el = mach('aside', 'labor');
  private readonly koerper = mach('div', 'labor-koerper');
  private readonly inhalt = mach('div');
  private suche = '';
  /** Bilder werden erst gezeichnet, wenn sie ins Blickfeld rollen. */
  private readonly blick = new IntersectionObserver((da) => {
    for (const q of da) {
      if (!q.isIntersecting) continue;
      this.blick.unobserve(q.target);
      void this.zeigeBild(q.target as HTMLElement);
    }
  }, { rootMargin: '200px' });

  constructor(private readonly h: LaborWunsch) {
    const name = labName(h.seite.fach);
    this.el.setAttribute('aria-label', name);
    const kopf = mach('div', 'labor-kopf');
    const zu = knopf('nur-icon still', '', 'x', h.zu);
    zu.setAttribute('aria-label', `${name} schließen`);
    kopf.append(ueberschrift('h2', name, 27), zu);
    this.el.append(kopf, this.koerper);
    this.liste();
  }

  /** Auch nach einem Wechsel des Fachs aufrufen. */
  liste(): void {
    const wahl = mach('div', 'reiter');
    wahl.setAttribute('role', 'tablist');
    for (const r of ['Versuche', 'Formeln', 'Aufgaben'] as const) {
      const b = mach('button', '', r === 'Versuche' && this.h.seite.fach === 'Mathe' ? 'Bilder' : r);
      b.setAttribute('role', 'tab');
      b.dataset.wert = r;
      b.onclick = () => {
        reiter = r;
        waehle(wahl, r, 'aria-selected');
        this.zeigeReiter();
      };
      wahl.append(b);
    }
    waehle(wahl, reiter, 'aria-selected');
    this.koerper.replaceChildren(wahl, this.inhalt);
    this.zeigeReiter();
  }
  private zeigeReiter(): void {
    this.inhalt.replaceChildren();
    window.requestAnimationFrame(() => staffle(this.inhalt.querySelector('.versuche')?.children ?? this.inhalt.querySelector('.labor-liste')?.children ?? []));
    const inhalt = mach('div', 'labor-liste');
    if (reiter !== 'Aufgaben') {
      const feld = mach('label', 'suche');
      const ein = mach('input');
      ein.type = 'search';
      ein.placeholder = reiter === 'Versuche' ? (this.h.seite.fach === 'Mathe' ? 'Bild suchen' : 'Versuch suchen') : 'Suchen oder tippen: r = m*v/(e*B)';
      ein.autocapitalize = 'off';
      ein.setAttribute('autocorrect', 'off');
      ein.spellcheck = false;
      ein.setAttribute('aria-label', ein.placeholder);
      ein.value = this.suche;
      ein.oninput = () => {
        this.suche = ein.value;
        this.fuelle(inhalt);
      };
      feld.append(icon('magnifying-glass'), ein);
      this.inhalt.append(feld);
    }
    this.inhalt.append(inhalt);
    this.fuelle(inhalt);
  }

  private fuelle(ort: HTMLElement): void {
    ort.replaceChildren();
    if (reiter === 'Versuche') {
      const gitter = mach('div', 'versuche');
      for (const e of passend(this.h.seite, this.suche)) {
        const b = mach('button', 'mini');
        b.dataset.id = e.id;
        b.append(mach('span', 'mini-bild'), name(e.name, 17, 150));
        b.onclick = () => void this.h.insHeft({ t: 'v', x: 0, y: 0, w: VERSUCH_B, h: VERSUCH_H, id: e.id, params: {}, bild: '' });
        gitter.append(b);
        this.blick.observe(b);
      }
      ort.append(gitter.children.length ? gitter : mach('p', 'leer', `Zu „${this.suche}“ gibt es nichts.`));
      return;
    }
    if (reiter === 'Formeln') {
      const w = this.suche.toLowerCase().trim();
      const da = new Set<string>();
      const zeile = (tex: string, wer: string): void => {
        const b = mach('button', 'zeile formel');
        const t = mach('span', 'tex');
        const svg = formelSvg(komma(tex), 24);
        if (svg) t.append(svg);
        else setSafeHtml(t, katexToHtml(komma(tex)));
        const name = mach('span', 'neben');
        setSafeHtml(name, reich(wer));
        b.append(t, name);
        b.onclick = async () => {
          const s = await formelSatz(tex);
          await this.h.insHeft({ t: 'f', x: 0, y: 0, w: Math.ceil(s.w), h: Math.ceil(s.h), tex });
        };
        ort.append(b);
      };
      // Alles mit Rechenzeichen ist wohl eine eigene Formel
      const eigene = /[=\\^_/*+]/.test(w) ? ausGetipptem(this.suche) : null;
      if (eigene) zeile(eigene, 'Deine Formel');
      if (this.h.seite.fach === 'Mathe') {
        for (const f of matheFormeln(this.h.seite, w)) {
          if (da.size >= 40) break;
          if (da.has(f.latex)) continue;
          da.add(f.latex);
          zeile(f.latex, f.name);
        }
        if (!da.size && !eigene) ort.append(mach('p', 'leer', `Zu „${this.suche}“ gibt es keine Formel.`));
        return;
      }
      const alle: FormulaEntry[] = (w ? ALLE_PHYSIK : passend(this.h.seite, '')).flatMap((e) => EXPERIMENT_BY_ID[e.id].formulas);
      for (const f of alle) {
        if (da.size >= 40) break;
        if (da.has(f.latex) || (w && !f.name.toLowerCase().includes(w) && !f.variables.some((v) => v.label.toLowerCase().includes(w)))) continue;
        da.add(f.latex);
        zeile(f.latex, f.name);
      }
      if (!da.size && !eigene) ort.append(mach('p', 'leer', `Zu „${this.suche}“ gibt es keine Formel.`));
      return;
    }
    this.aufgaben(ort);
  }

  private aufgaben(ort: HTMLElement): void {
    const { aufgabe } = this.h.seite;
    if (aufgabe) {
      const k = mach('section', 'loesung');
      k.append(ueberschrift('h3', 'Lösung', 24));
      const auf = knopf('bernstein', 'Aufdecken', 'eye', () => {
        auf.remove();
        for (const l of aufgabe.loesung) {
          const p = mach('div', 'schritt');
          const t = mach('span', 'neben');
          setSafeHtml(t, reich(komma(l.label)));
          const m = mach('div', 'tex');
          const svg = formelSvg(komma(l.latex), 24);
          if (svg) m.append(svg);
          else setSafeHtml(m, katexToHtml(komma(l.latex)));
          p.append(t, m);
          k.append(p);
        }
      });
      k.append(auf);
      ort.append(k);
    }
    const neu = mach('div');
    const wuerfle = (): void => {
      neu.replaceChildren();
      for (const a of this.h.seite.fach === 'Mathe' ? matheVorschlaege(this.h.seite) : vorschlaege(this.h.seite.fach)) {
        const b = mach('button', 'zeile aufgabe');
        const t = mach('span', 'aufgabentext neben');
        setSafeHtml(t, reich(komma(a.text)));
        const kopf = mach('span', 'aufgabe-kopf');
        kopf.append(name(a.titel, 19, 330));
        b.append(kopf, t);
        b.onclick = () => this.h.neueAufgabe(a);
        neu.append(b);
      }
    };
    wuerfle();
    if (!neu.children.length) {
      ort.append(mach('p', 'leer', `Für ${this.h.seite.fach} gibt es noch keine Aufgaben.`));
      return;
    }
    ort.append(neu, knopf('', 'Andere Aufgaben', 'arrow-counter-clockwise', wuerfle));
  }

  private async zeigeBild(b: HTMLElement): Promise<void> {
    const c = await mini(b.dataset.id!, this.h.dunkel(), 160, 100).catch(() => null);
    if (!c) return;
    // Dasselbe Bild kann nach einer Suche noch einmal gebraucht werden, deshalb eine Kopie
    const kopie = mach('canvas');
    kopie.width = c.width;
    kopie.height = c.height;
    kopie.getContext('2d')?.drawImage(c, 0, 0);
    b.querySelector('.mini-bild')?.replaceChildren(kopie);
  }

  aus(): void {
    this.blick.disconnect();
    this.el.remove();
  }
}
