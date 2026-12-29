import { EINTRAG } from './abitur';
import { gibText, wissenText } from './ausgabe';
import { ARTEN, nameVon, UEBUNG } from './blaetter';
import { hand, icon, knopf, mach, ueberschrift } from './dom';
import { unterseite, verweis } from './heft';
import { type Ansicht, app, bereichVon, gehe, lage, lege, zeigeBereich } from './lage';
import { fehlerVon } from './fehler';
import { adresse, blaetterZu, fehlerId, KAPITEL, KAPITEL_NACH, kopfId, type Teil } from './lernen';
import { naechstesIn } from './planen';
import { staffle } from './regung';
import { zeigeMini } from './start';

/** Ein Kapitel von oben nach unten: erst der Lernzettel, dann seine Übungen, dann der nächste Teil. */
export async function kapitel(id: string): Promise<Ansicht> {
  const k = KAPITEL_NACH.get(id);
  if (!k) {
    gehe('#/');
    return {};
  }
  zeigeBereich(bereichVon(k.fach));
  const raus = knopf('nur-icon still', '', 'upload-simple', () => void gibText(wissenText(k), k.name));
  raus.setAttribute('aria-label', 'Kapitel als Text ausgeben');
  const { seite, haupt } = unterseite(k.name, '#/', 'Start', [raus]);
  haupt.classList.add('kapitel');
  const dran = naechstesIn(k);
  const { aufgabenZu } = await import('./passend');
  const breit = window.innerWidth > 1000 ? Math.min(1120, window.innerWidth) * 0.62 - 90 : (window.innerWidth - 48) * 0.6 - 46;
  for (const [i, t] of k.teile.entries()) {
    const teil = mach('section', 'teil');
    // Links die Versuche zum Anfassen, rechts der Weg: verstehen, üben, können
    const links = mach('div', 'teil-links');
    for (const [j, v] of (neueVersuche(t).length ? neueVersuche(t) : t.versuche.slice(0, 1)).entries()) {
      const a = mach('a', 'teil-versuch');
      a.href = `#/thema/${v}`;
      const bild = mach('div', 'thema-klein');
      bild.dataset.wachs = `#/thema/${v}`;
      // Auf dem Kapitelbild der Startseite ist der erste Versuch zu sehen, er wächst hier hinein
      if (!i && !j) bild.dataset.haupt = `#/kapitel/${id}`;
      bild.dataset.id = v;
      void zeigeMini(bild);
      a.append(bild, mach('span', '', EINTRAG.get(v)!.name));
      links.append(a);
    }

    const rechts = mach('div', 'teil-rechts');
    const kopf = mach('header', 'teil-kopf');
    kopf.append(ueberschrift('h2', t.titel, 28, breit - 90));
    const blaetter = blaetterZu(t);
    if (dran && [t.id, ...blaetter, kopfId(t), fehlerId(t)].includes(dran)) kopf.append(knopf('bernstein', lage.staende.size ? 'Weiter' : 'Lernen', 'arrow-right', () => gehe(adresse(dran))));
    const liste = mach('div', 'treffer weg');
    const stufe = (name: string, zeilen: HTMLElement[]): void => {
      if (!zeilen.length) return;
      const g = mach('div', 'weg-stufe');
      g.setAttribute('role', 'group');
      g.setAttribute('aria-label', name);
      const z = mach('div');
      z.append(...zeilen);
      g.append(mach('span', 'weg-name', name), z);
      liste.append(g);
    };
    const zeile = (q: string, name: string, art = ''): HTMLElement => {
      const z = verweis(adresse(q), name, [q], breit - 210, art);
      if (q === dran) z.classList.add('jetzt');
      return z;
    };
    stufe('Verstehen', [zeile(t.id, 'Lernzettel')]);
    stufe('Üben', [
      ...blaetter.map((b) => zeile(b, nameVon(UEBUNG.get(b)!), ARTEN[UEBUNG.get(b)!.art])),
      ...neueVersuche(t).flatMap((v) => aufgabenZu(v, k.fach)).map((a) => {
        const z = mach('button', 'blattzeile');
        z.append(icon('function'), hand(a.titel, 21, breit - 210), mach('span', 'art', 'Rechnen'));
        z.onclick = () => void lege(k.fach, 'aufgabe', a.titel, { aufgabe: { text: a.text, loesung: a.loesung } });
        return z;
      }),
    ]);
    const fehler = fehlerVon(t).length;
    stufe('Können', [zeile(kopfId(t), 'Aus dem Kopf'), ...(fehler ? [zeile(fehlerId(t), 'Meine Fehler', `${fehler} offen`)] : [])]);
    rechts.append(kopf, liste);
    teil.append(links, rechts);
    haupt.append(teil);
  }
  const ende = mach('div', 'kapitel-ende');
  if (k.formeln) {
    const liste = mach('div', 'treffer');
    const z = verweis(adresse(k.formeln), 'Formeln aus dem Kopf', [k.formeln], breit);
    if (k.formeln === dran) z.classList.add('jetzt');
    liste.append(z);
    ende.append(liste);
  }
  const n = KAPITEL[KAPITEL.indexOf(k) + 1];
  if (n) {
    const w = mach('a', 'kapitel-weiter');
    w.href = `#/kapitel/${n.id}`;
    w.append(hand(n.name, 23), icon('arrow-right'));
    ende.append(w);
  }
  haupt.append(ende);
  app.replaceChildren(seite);
  // Der erste Teil wächst schon aus dem Bild der Startseite, der Rest folgt ihm
  staffle([...haupt.querySelectorAll('.teil')].slice(1), 0, 18);
  document.title = k.name;
  return { hinweise: ['kapitel', [{ an: '.weg', text: 'Erst mit dem Lernzettel verstehen, dann üben. Wer es kann, schreibt alles aus dem Kopf auf und vergleicht.' }]] };
}

/** Teilen sich zwei Teile einen Versuch, steht er nur beim ersten. */
const neueVersuche = (t: Teil): string[] => t.versuche.filter((v) => KAPITEL_NACH.get(t.kapitel)!.teile.find((q) => q.versuche.includes(v)) === t);
