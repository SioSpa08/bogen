import { EINTRAG } from './abitur';
import { gibText, wissenText } from './ausgabe';
import { ARTEN, nameVon, UEBUNG } from './blaetter';
import { icon, knopf, mach, ueberschrift } from './dom';
import { felder, unterseite, verweis } from './heft';
import { type Ansicht, app, gehe, lage, merkeBereich } from './lage';
import { fehlerVon } from './fehler';
import { klausurenIn, klausurZu } from './klausuren';
import { adresse, blaetterZu, brauchtVorher, fehlerId, KAPITEL, KAPITEL_NACH, kopfId, rechenId, type Teil } from './lernen';
import { naechstesIn } from './planen';
import { staffle } from './regung';
import { zeigeMini } from './lernecke';

/** Ein Kapitel von oben nach unten: erst der Lernzettel, dann seine Übungen, dann der nächste Teil. */
export async function kapitel(id: string): Promise<Ansicht> {
  const k = KAPITEL_NACH.get(id);
  if (!k) {
    gehe('#/lernen');
    return {};
  }
  merkeBereich(k.fach);
  const raus = knopf('nur-icon still', '', 'upload-simple', () => void gibText(wissenText(k), k.name));
  raus.setAttribute('aria-label', 'Kapitel als Text ausgeben');
  const { seite, haupt } = unterseite(k.name, '#/lernen', 'Lernecke', [raus]);
  haupt.classList.add('kapitel');
  const vorher = brauchtVorher(k);
  if (vorher.length) {
    const z = mach('nav', 'vorher');
    z.setAttribute('aria-label', 'Dafür brauchst du');
    z.append(mach('span', '', 'Dafür brauchst du'));
    for (const q of vorher) {
      const a = mach('a', '', q.name);
      a.href = `#/kapitel/${q.id}`;
      z.append(a);
    }
    haupt.append(z);
  }
  const dran = naechstesIn(k);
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
    // Vier Schritte, mehr nicht: verstehen, üben, wie in der Klausur, aus dem Kopf
    const liste = mach('div', 'gruppe weg');
    const zeile = (q: string, wie: string, art = ''): HTMLElement => {
      const z = verweis(adresse(q), wie, [q], breit - 120, art);
      if (q === dran) z.classList.add('jetzt');
      return z;
    };
    const stapel = mach('details', 'blattstapel');
    const deckblatt = mach('summary', 'blattzeile');
    deckblatt.append(felder(blaetter), mach('span', 'name', 'Arbeitsblätter'), icon('caret-right'));
    stapel.append(
      deckblatt,
      ...blaetter.map((b) => zeile(b, nameVon(UEBUNG.get(b)!), ARTEN[UEBUNG.get(b)!.art])),
    );
    // Liegt das Nächste in diesem Stapel, ist er schon offen
    stapel.open = Boolean(dran && blaetter.includes(dran));
    const fehler = fehlerVon(t).length;
    liste.append(zeile(t.id, 'Lernzettel'), ...(blaetter.length ? [stapel] : []), zeile(kopfId(t), 'Aus dem Kopf'), ...(fehler ? [zeile(fehlerId(t), 'Meine Fehler', `${fehler} offen`)] : []));
    rechts.append(kopf, liste);
    teil.append(links, rechts);
    haupt.append(teil);
  }
  const ende = mach('div', 'kapitel-ende');
  const schluss = [...(k.formeln ? [[k.formeln, 'Formeln aus dem Kopf', ''] as const] : []), [rechenId(k), 'Rechnen', 'Arbeitsblatt'] as const, ...klausurenIn(k.id).map((q) => [q, klausurZu(q)!.titel, 'Klausuraufgabe'] as const)];
  const liste = mach('div', 'gruppe');
  for (const [q, wie, art] of schluss) {
    const z = verweis(adresse(q), wie, [q], breit, art);
    if (q === dran) z.classList.add('jetzt');
    liste.append(z);
  }
  ende.append(liste);
  const n = KAPITEL[KAPITEL.indexOf(k) + 1];
  if (n) {
    const w = mach('a', 'kapitel-weiter');
    w.href = `#/kapitel/${n.id}`;
    w.append(mach('span', '', n.name), icon('arrow-right'));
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
