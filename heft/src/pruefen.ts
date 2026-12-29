import { EINTRAG } from './abitur';
import { hand, icon, knopf, mach, name as schrift } from './dom';
import { glatt, liesAlles } from './erkennen';
import { fehlerVon } from './fehler';
import { kern } from './formelleser';
import { fassungen, liesFormeln, nebenan } from './kopf';
import { bereichVon, farben } from './lage';
import { KAPITEL_NACH, kernfragen, TEIL, type Teil } from './lernen';
import { vorschau } from './malen';
import { staffle } from './regung';
import { alleSeiten } from './speicher';
import { BREITE, HOEHE, type Seite } from './typen';
import { getippt, istBeschrieben, titelVon } from './wiederholen';

/* ---------- Welcher Lernzettel gehört dazu? ---------- */

const wichtig = (t: string): string[] => glatt(t).filter((w) => w.length > 3);
/** Sucht Worte wieder, auch mit anderer Endung: „freier“ ist „freien“, aber „Kreisel“ nicht „Kreisbewegung“. */
function suche(text: string): (w: string) => boolean {
  const nach = new Map<string, string[]>();
  for (const w of new Set(wichtig(text))) nach.set(w.slice(0, 4), [...(nach.get(w.slice(0, 4)) ?? []), w]);
  return (w) =>
    (nach.get(w.slice(0, 4)) ?? []).some((q) => {
      let n = 0;
      while (n < q.length && q[n] === w[n]) n++;
      return n >= Math.min(q.length, w.length) - 2;
    });
}
const formelnVon = (t: Teil): string[] => kernfragen(t).flatMap((q) => q.teile.flatMap((z) => (z.art === 'formel' ? fassungen(z.inhalt) : [])));

/** Je mehr Titel, Stichworte und Formeln übereinstimmen, desto höher. Der Titel zählt am meisten. */
export function punkteFuer(t: Teil, titel: string, text = '', formeln: ReadonlySet<string> = new Set()): number {
  const [imTitel, imText] = [suche(titel), suche(text)];
  const anteil = (name: string): number => {
    const w = wichtig(name);
    return w.filter(imTitel).length / Math.max(1, w.length);
  };
  // „Freier Fall“ heißt der Versuch, der Lernzettel dazu „Gleichmäßig beschleunigt“
  const oben = Math.max(anteil(t.titel), ...t.versuche.map((v, i) => anteil(EINTRAG.get(v)!.name) * (i ? 0.85 : 0.95)));
  const kapitel = anteil(KAPITEL_NACH.get(t.kapitel)!.name) ? 1.5 : 0;
  const eigene = [...wichtig(t.titel), ...t.versuche.flatMap((v) => wichtig(EINTRAG.get(v)!.name))];
  const worte = [...new Set([...eigene, ...kernfragen(t).flatMap((q) => q.stichworte.flatMap(wichtig))])];
  const unten = worte.filter(imText).length / Math.max(1, worte.length);
  return 6 * oben + kapitel + 8 * unten + 2 * Math.min(4, new Set(formelnVon(t).map(kern).filter((k) => formeln.has(k))).size);
}
export interface Vorschlag {
  t: Teil;
  p: number;
}
/** Alle Lernzettel dieses Fachs, der passendste zuerst. `genau` liest vorher die ganze Seite. */
export async function vorschlaege(s: Seite, genau: boolean): Promise<Vorschlag[]> {
  const hier = [...TEIL.values()].filter((t) => bereichVon(t.fach) === bereichVon(s.fach));
  const text = [genau ? (await liesAlles(s)) || s.text : s.text, getippt(s)].filter(Boolean).join('\n');
  const formeln = genau ? (await liesFormeln(s, hier.flatMap(formelnVon))).da : undefined;
  return hier.map((t) => ({ t, p: punkteFuer(t, s.titel, text, formeln) })).sort((a, b) => b.p - a.p);
}
/** Ist einer deutlich vorn, braucht niemand zu fragen. */
export const eindeutig = ([a, b]: readonly Vorschlag[]): Teil | null => (a && a.p >= 4.5 && a.p >= 1.4 * (b?.p ?? 0) ? a.t : null);

/* ---------- Womit vergleichen? ---------- */

export interface WahlWunsch {
  seite: Seite;
  teil: (t: Teil) => void;
  /** Eine eigene Seite daneben, oder gar nichts. */
  selbst: (daneben?: Seite) => void;
  zu: () => void;
}
/** Vorn stehen die passenden Lernzettel, darunter die eigenen Seiten. Was es hier nicht gibt, prüft man selbst. */
export function baueWahl(h: WahlWunsch): HTMLElement {
  const { el, koerper, fuss, breite } = nebenan('Womit vergleichen?', 'Auswahl', h.zu);
  const feld = mach('label', 'suche');
  const ein = mach('input');
  Object.assign(ein, { type: 'search', placeholder: 'Suchen', spellcheck: false });
  ein.setAttribute('aria-label', 'Suchen');
  feld.append(icon('magnifying-glass'), ein);
  const liste = mach('div', 'labor-liste');
  koerper.append(feld, liste);
  fuss.append(knopf('', 'Ohne Vorlage', null, () => h.selbst()));
  let teile: Vorschlag[] = [];
  let seiten: Seite[] = [];
  const zeile = (name: string, neben: string, tu: () => void): HTMLElement => {
    const b = mach('button', 'zeile vorlage');
    b.append(schrift(name, 19, breite - 30), mach('span', 'neben', neben));
    b.onclick = tu;
    return b;
  };
  const fuelle = (): void => {
    const w = ein.value.trim();
    const passt = (t: string): boolean => glatt(w).every((q) => glatt(t).some((z) => z.startsWith(q)));
    const zettel = w ? teile.filter(({ t }) => passt(`${t.titel} ${KAPITEL_NACH.get(t.kapitel)!.name}`)) : teile.slice(0, 5);
    const eigene = seiten.filter((s) => !w || passt(titelVon(s))).slice(0, w ? 12 : 4);
    liste.replaceChildren(...zettel.map(({ t }) => zeile(t.titel, KAPITEL_NACH.get(t.kapitel)!.name, () => h.teil(t))), ...eigene.map((s) => zeile(titelVon(s), 'Meine Seite', () => h.selbst(s))));
    if (!liste.children.length) liste.append(mach('p', 'leer', `Zu „${w}“ gibt es nichts.`));
  };
  ein.oninput = fuelle;
  // Der Titel reicht für den Anfang, danach zählt auch, was auf der Seite steht
  void Promise.all([vorschlaege(h.seite, false), alleSeiten()]).then(([v, alle]) => {
    teile = v;
    seiten = alle.filter((s) => s.id !== h.seite.id && !s.geloescht && !s.pruefen && istBeschrieben(s) && bereichVon(s.fach) === bereichVon(h.seite.fach));
    fuelle();
    staffle(liste.children);
    void vorschlaege(h.seite, true).then((genau) => {
      teile = genau;
      if (!ein.value) fuelle();
    });
  });
  return el;
}

/** Prüfen ohne fertigen Lernzettel: Man streicht selbst an. Daneben liegt auf Wunsch eine eigene Seite. */
export function baueSelbst(daneben: Seite | undefined, fertig: () => void, zu: () => void): HTMLElement {
  const { el, koerper, fuss, breite } = nebenan(daneben ? titelVon(daneben) : 'Selbst prüfen', 'Prüfen', zu);
  koerper.append(mach('p', 'neben', 'Streich an, was falsch war oder fehlte. Genau das fragt dich das Heft morgen ab.'));
  if (daneben) {
    const c = mach('canvas', 'vorlage-bild');
    koerper.append(c);
    void import('./malen').then((m) => m.bereite(daneben)).then(() => vorschau(c, daneben, breite, (breite * HOEHE) / BREITE, farben()));
  }
  fuss.append(knopf('bernstein', 'Fertig', 'check', fertig));
  return el;
}

/* ---------- Stempel ---------- */

/** Oben rechts auf einem eigenen Lernzettel: erst „noch prüfen“, danach, was dabei herauskam. */
export function stempelText(s: Seite): [string, string] | null {
  // Wie unter einer Klausur: die Punkte in Rot
  if (s.klausur?.fertig && !s.geloescht) return [s.klausur.fertig.join(' / '), 'Punkte'];
  if (s.geloescht || !s.eigen) return null;
  if (s.pruefen) return ['Aus dem Kopf', 'noch prüfen'];
  if (!s.geuebt) return null;
  const t = s.zu ? TEIL.get(s.zu) : undefined;
  const n = t ? fehlerVon(t).length : 0;
  return ['Geprüft', !t ? '' : n ? (n === 1 ? '1 Fehler offen' : `${n} Fehler offen`) : 'alles sitzt'];
}
export function baueStempel(s: Seite, tu: () => void): HTMLElement | null {
  const text = stempelText(s);
  if (!text) return null;
  const b = mach('button', `stempel ${s.pruefen ? 'offen' : 'fertig'}${s.klausur ? ' punkte' : ''}`);
  b.setAttribute('aria-label', text.filter(Boolean).join(', '));
  b.append(...text.filter(Boolean).map((z, i) => hand(z, i ? 19 : 23)));
  b.onclick = tu;
  return b;
}
