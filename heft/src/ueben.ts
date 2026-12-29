import { inVorlage } from './schrift';
import { ARTEN, type BlattArt, nameVon, THEMA, UEBUNG } from './blaetter';
import { Blatt } from './blatt';
import { Bogen, type UebenErgebnis } from './bogen';
import { hand, icon, kaestchen, knopf, mach, ueberschrift, name } from './dom';
import { fuehre } from './einfuehrung';
import { genannt, lies } from './erkennen';
import type { Fenster } from './fenster';
import { handAbsatz } from './formelschrift';
import { felder, verweis } from './heft';
import { type Ansicht, app, farben, gehe, lage, lege, merkeBereich, nacht, speicherFehler } from './lage';
import { fehlerzettel, uebeFehler } from './fehler';
import { adresse, fehlerTeil, kapitelVon, kapitelZuVersuch, TEIL, wegDurch } from './lernen';
import { naechstes, plane } from './planen';
import { geh, KURVE, ruhig } from './regung';
import { stiftKiste, zoombar } from './seite';
import { entferneHalb, sichereHalb, sichereStand } from './speicher';
import { BREITE, type Ding, HOEHE, KARO, RAND, type Stand, type Strich, type Versuch } from './typen';
import { spanne, tagIn, tagWort } from './wiederholen';
/* ---------- Ein Thema: oben läuft der Versuch, darunter liegen die Blätter ---------- */

export async function thema(id: string): Promise<Ansicht> {
  const t = THEMA.get(id);
  if (!t) {
    gehe('#/');
    return {};
  }
  merkeBereich(t.fach);
  const seite = mach('div', 'thema');
  const kopf = mach('header', 'thema-kopf');
  const k0 = kapitelZuVersuch(id);
  const her = lage.her ?? (k0 ? { ziel: `#/kapitel/${k0.id}`, name: k0.name } : { ziel: '#/lernen', name: 'Lernecke' });
  const zurueck = knopf('still nur-icon', '', 'caret-left', () => gehe(her.ziel));
  zurueck.setAttribute('aria-label', `Zurück zu ${her.name}`);
  zurueck.dataset.zurueck = '';
  kopf.append(zurueck, ueberschrift('h1', t.name, 36));
  seite.append(kopf);
  const koerper = mach('div', 'thema-koerper');
  seite.append(koerper);

  let fenster: Fenster | null = null;
  const d: Versuch = { t: 'v', x: 0, y: 0, w: 28 * KARO, h: 17.5 * KARO, id, params: {}, bild: '' };
  const buehne = mach('div', 'thema-bild');
  buehne.dataset.haupt = `#/thema/${id}`;
  let k = 1;
  const passe = (): void => {
    k = Math.min(1, (buehne.clientWidth || koerper.clientWidth) / d.w);
    buehne.style.height = `${d.h * k}px`;
    fenster?.stelle();
  };
  if (t.versuch) {
    const spalte = mach('div', 'thema-versuch');
    spalte.append(buehne);
    koerper.append(spalte);
    const { Fenster: F } = await import('./fenster');
    fenster = new F(d, { skala: () => k, dunkel: () => nacht.matches, neu: () => undefined, zu: () => undefined, weg: () => undefined, fest: true });
    buehne.append(fenster.el);
    spalte.append(fenster.karte);
    fenster.zusatz(
      knopf('', 'Ins Heft', 'plus', () => {
        const { neu } = fenster!.friereEin();
        void lege(t.fach, 'mitschrift', t.name, { dinge: [{ ...neu, x: 11 * KARO, y: 5 * KARO }] });
      })
    );
  }
  const liste = mach('div', 'thema-blaetter');
  // Umbrechen statt verkleinern, damit alle Zeilen gleich groß geschrieben sind
  const breit = window.innerWidth > 1000 && t.versuch ? (Math.min(1320, window.innerWidth) - 96) * 0.46 - 80 : Math.min(660, window.innerWidth - 130);
  for (const art of ['beschriften', 'erklaeren', 'herleiten', 'formeln'] as BlattArt[]) {
    const da = t.blaetter.filter((b) => b.art === art);
    if (!da.length) continue;
    const gruppe = mach('section');
    gruppe.append(ueberschrift('h2', ARTEN[art], 25));
    const zeilen = mach('div', 'treffer');
    for (const u of da) zeilen.append(verweis(`#/blatt/${encodeURIComponent(u.id)}`, nameVon(u), [u.id], breit));
    gruppe.append(zeilen);
    liste.append(gruppe);
  }
  if (t.versuch) {
    const aufgaben = (await import('./passend')).aufgabenZu(t.id, t.fach);
    if (aufgaben.length) {
      const gruppe = mach('section');
      const zeilen = mach('div', 'treffer');
      gruppe.append(ueberschrift('h2', 'Rechnen', 25), zeilen);
      for (const a of aufgaben) {
        const b = mach('button', 'blattzeile');
        b.append(icon('function'), name(a.titel, 19, breit));
        b.onclick = () => void lege(t.fach, 'aufgabe', a.titel, { aufgabe: { text: a.text, loesung: a.loesung } });
        zeilen.append(b);
      }
      liste.append(gruppe);
    }
  }
  koerper.append(liste);
  koerper.classList.toggle('ohne-versuch', !t.versuch);
  if (!t.versuch) liste.dataset.haupt = `#/thema/${id}`;
  app.replaceChildren(seite);
  document.title = t.name;
  passe();
  window.addEventListener('resize', passe);
  const verdeckt = (): void => fenster?.halte(document.hidden);
  document.addEventListener('visibilitychange', verdeckt);
  return {
    hinweise: ['thema', [{ an: '.thema-bild canvas', text: 'Fass direkt in den Versuch oder nimm die Regler. Er rechnet mit echten Werten.' }]],
    raeumeAuf: () => {
      window.removeEventListener('resize', passe);
      document.removeEventListener('visibilitychange', verdeckt);
      fenster?.halte(true);
    },
  };
}

/* ---------- Ein Lernzettel oder Übungsblatt ---------- */

/** Setzt ein Blatt schon, bevor es aufgeht. */
export const bereite = (id: string): void => {
  const [t, u] = [TEIL.get(id), UEBUNG.get(id)];
  if (t || u) void import('./blattbau').then((m) => (t ? m.baueTeil(t) : m.baue(u!, lage.staende.get(id)?.stufe ?? 0))).catch(() => undefined);
};

export async function blatt(id: string): Promise<Ansicht> {
  const u = UEBUNG.get(id);
  /** Auf dem Fehlerzettel stehen nur die Fragen, die noch nicht sitzen. */
  const ganz = fehlerTeil(id);
  const t = ganz ? fehlerzettel(ganz) : TEIL.get(id);
  const k = kapitelVon(id);
  if (!k || !(u || t)) {
    gehe(ganz && k ? `#/kapitel/${k.id}` : '#/lernen');
    return {};
  }
  merkeBereich(k.fach);
  const alt: Stand = lage.staende.get(id) ?? { id, stufe: 0, faellig: tagIn(0) };
  const warNeu = !lage.staende.has(id);
  const { baue, baueTeil, BUEHNE } = await import('./blattbau');
  const s = t ? await baueTeil(t) : await baue(u!, alt.stufe);
  const rahmenEl = mach('div', 'schreibtisch uebungsblatt');
  const leiste = mach('header', 'leiste');
  const mitte = mach('div', 'mitte');
  const flaeche = mach('div', 'flaeche');
  const papier = new Blatt(s, { farben, werkzeug: () => lage.werkzeug, geaendert: () => undefined, fehler: () => undefined, fertig: true });
  papier.el.dataset.haupt = adresse(id);

  const links = mach('div', 'leiste-links');
  const her = lage.her ?? { ziel: `#/kapitel/${k.id}`, name: k.name };
  const raus = knopf('still', her.name, 'caret-left', () => gehe(her.ziel));
  raus.setAttribute('aria-label', `Zurück zu ${her.name}`);
  raus.dataset.zurueck = '';
  links.append(raus);
  const kiste = stiftKiste(['stift', 'bleistift', 'marker', 'radierer']);
  const rechts = mach('div', 'leiste-rechts');
  const feld = mach('span', 'felder');
  const lesen = knopf('', '', null, () => (bogen ? legeWeg() : legeAuf()));
  const beschrifte = (): void => {
    lesen.replaceChildren(icon(bogen ? 'eye' : 'eye-slash'), mach('span', '', bogen ? 'Lesen' : 'Zudecken'));
    feld.replaceChildren(felder([id]));
  };
  rechts.append(feld, ...(t ? [lesen] : []));
  leiste.append(links, kiste.el, rechts);
  flaeche.append(papier.el);
  mitte.append(flaeche);
  rahmenEl.append(leiste, mitte);

  // Auf dem Lernzettel läuft der Versuch oben selbst, seine Regler liegen rechts daneben auf dem Papier
  let fenster: Fenster | null = null;
  let regler: HTMLElement | null = null;
  if (t) {
    const { Fenster: F } = await import('./fenster');
    const d: Versuch = { t: 'v', ...BUEHNE, id: t.versuche[0], params: t.regler, bild: '' };
    fenster = new F(d, { skala: () => papier.skala, dunkel: () => nacht.matches, neu: () => undefined, zu: () => undefined, weg: () => undefined, fest: true });
    regler = fenster.karte;
    regler.classList.add('lern-regler');
    papier.ohneVersuch = true;
    papier.el.append(fenster.el);
  }

  let bogen: Bogen | null = null;
  const passe = zoombar(flaeche, papier, () => rahmenEl.clientWidth - 24, () => {
    fenster?.stelle();
    bogen?.stelle();
    if (!regler) return;
    // Auf schmalen Bildschirmen ist neben dem Versuch kein Platz
    const q = papier.skala;
    const daneben = q > 0.6;
    if (daneben !== (regler.parentElement === papier.el)) daneben ? papier.el.append(regler) : flaeche.prepend(regler);
    const x = BUEHNE.x + BUEHNE.w + KARO;
    Object.assign(regler.style, daneben ? { left: `${x * q}px`, top: `${BUEHNE.y * q}px`, width: `${(BREITE - KARO - x) * q}px`, height: `${BUEHNE.h * q}px` } : { left: '', top: '', width: '', height: '' });
  });

  const fertig = (e: UebenErgebnis): void => {
    if (ganz) {
      void uebeFehler(ganz, e.antworten).then((stand) => {
        legeWeg();
        flaeche.scrollTo({ top: 0, behavior: ruhig() ? 'auto' : 'smooth' });
        const n = danach(id, false);
        const offen = e.antworten.filter((ja) => !ja).length;
        // Alles gewusst: Als Nächstes das ganze Thema noch einmal aus dem Kopf
        zeigeErgebnis(mitte, stand ?? { stufe: 3, faellig: tagIn(0) }, { ...(stand ? {} : { wort: 'Kein Fehler mehr' }), nochmal: offen ? () => gehe(adresse(id)) : undefined, weiter: n ? () => gehe(adresse(n)) : null });
      }, speicherFehler);
      return;
    }
    const neu = plane(alt, e.gewusst, e.von);
    lage.staende.set(id, neu);
    lage.halbe.delete(id);
    void sichereStand(neu).then(() => entferneHalb(id));
    legeWeg();
    // Zum Vergleichen liegt jetzt die ganze Lösung frei
    flaeche.scrollTo({ top: 0, behavior: ruhig() ? 'auto' : 'smooth' });
    const n = danach(id, warNeu);
    zeigeErgebnis(mitte, neu, {
      nochmal: () => gehe(adresse(id)),
      weiter: n ? () => gehe(adresse(n)) : null,
      behalten: e.striche.length ? () => void behalte(e) : null,
    });
  };
  const behalte = async (e: UebenErgebnis): Promise<void> => {
    if (t) {
      const { neu } = fenster!.friereEin();
      return lege(t.fach, 'mitschrift', t.titel, eigeneErklaerung(t.schritte.map((q) => q.frage), e.jeFrage, neu));
    }
    return lege(u!.fach, 'mitschrift', u!.titel || THEMA.get(u!.thema)!.name, { dinge: [...papier.seite.dinge, ...e.striche], ...(u!.frage ? { aufgabe: { text: u!.frage, loesung: [] }, kopf: s.kopf } : {}) });
  };
  const legeWeg = (): void => {
    bogen?.weg();
    bogen = null;
    papier.zeigeBis(Infinity);
    papier.zeigeAlles();
    beschrifte();
  };
  const legeAuf = (sofort = false): void => {
    mitte.querySelector('.ergebnis')?.remove();
    bogen = new Bogen(papier, () => lage.werkzeug, fertig, {
      sofort,
      ab: lage.halbe.get(id),
      zwischen: (h) => {
        if (ganz) return;
        const q = { id, ...h, zeit: Date.now() };
        lage.halbe.set(id, q);
        void sichereHalb(q).catch(speicherFehler);
      },
      pruefe: async (striche, worte) => {
        const text = await lies(striche, worte);
        return text ? genannt(text, worte) : null;
      },
    });
    beschrifte();
  };
  app.replaceChildren(rahmenEl);
  document.title = s.titel;
  await passe();
  legeAuf(true);
  const groesse = (): void => void passe();
  const verdeckt = (): void => fenster?.halte(document.hidden);
  window.addEventListener('resize', groesse);
  document.addEventListener('visibilitychange', verdeckt);
  return {
    hinweise: t
      ? ['lernen', [
          { an: '.lern-regler .regler', text: 'Probier zuerst aus, was passiert. Der Versuch läuft wirklich.' },
          { an: '.griff', text: 'Links steht die Frage. Erklär es erst selbst: Schreib auf den gelben Bogen, dann zieh ihn herunter.' },
          { an: '.griff-tipp', text: 'Steckst du fest? Hier gibt es Stichworte.' },
        ]]
      : ['blatt', [{ an: '.griff', text: 'Schreib deine Lösung auf den Bogen. Dann zieh ihn Zeile für Zeile herunter und vergleiche.' }]],
    raeumeAuf: () => {
      window.removeEventListener('resize', groesse);
      document.removeEventListener('visibilitychange', verdeckt);
      if (lage.staende.get(id) !== alt && lage.staende.has(id)) lage.frisch.add(id);
      fenster?.aus();
      kiste.aus();
    },
  };
}

/** Wer etwas Neues lernt, bleibt im Kapitel. Sonst kommt, was heute noch dran ist. */
export function danach(id: string, warNeu: boolean): string | null {
  const imKapitel = warNeu ? wegDurch(kapitelVon(id)!).find((q) => q !== id && !lage.staende.has(q)) : undefined;
  if (imKapitel) return imKapitel;
  const n = naechstes([], id);
  return n && 'id' in n ? n.id : null;
}

/**
 * Aus den eigenen Antworten wird eine Heftseite: links die Fragen, rechts die eigene Erklärung, oben der Versuch, so wie er
 * gerade stand. Wird es zu viel für ein Blatt, bleibt der Versuch weg, danach wird die Schrift kleiner.
 */
export function eigeneErklaerung(fragen: string[], jeFrage: Strich[][], versuch: Versuch): { dinge: Ding[]; rand: Array<{ y: number; text: string }> } {
  const hoch = fragen.map((f, i) => {
    const text = inVorlage(() => handAbsatz(f, { groesse: 21, zeile: KARO, breite: RAND - 2 * KARO })).h;
    const eigen = Math.max(0, ...(jeFrage[i] ?? []).map((q) => spanne(q)[3]));
    return [Math.ceil(text / KARO) * KARO, eigen] as const;
  });
  const summe = (k: number): number => hoch.reduce((n, [t, e]) => n + Math.max(t, Math.ceil((e * k) / KARO) * KARO) + KARO, 0);
  const mit = summe(1) <= HOEHE - 16 * KARO;
  const oben = (mit ? 15 : 4) * KARO;
  let k = 1;
  while (k > 0.4 && summe(k) > HOEHE - oben - KARO) k -= 0.05;
  const dinge: Ding[] = mit ? [{ ...versuch, x: RAND + KARO, y: 4 * KARO, w: 16 * KARO, h: 10 * KARO }] : [];
  const rand: Array<{ y: number; text: string }> = [];
  let y = oben;
  for (const [i, [t, e]] of hoch.entries()) {
    rand.push({ y, text: fragen[i] });
    for (const q of jeFrage[i] ?? []) dinge.push({ ...q, p: q.p.map((v, n) => (n % 3 === 0 ? v * k + RAND : n % 3 === 1 ? v * k + y : v)) });
    y += Math.max(t, Math.ceil((e * k) / KARO) * KARO) + KARO;
  }
  return { dinge, rand };
}

/** Streifen am unteren Rand: Das Kästchen wird ausgemalt, dann geht es weiter. */
export function zeigeErgebnis(ort: HTMLElement, st: Pick<Stand, 'stufe' | 'faellig'>, tu: { weiter: (() => void) | null; fehler?: number; wort?: string; nochmal?: () => void; behalten?: (() => void) | null }): void {
  ort.querySelector('.ergebnis')?.remove();
  const e = mach('div', 'ergebnis');
  e.setAttribute('role', 'status');
  const k = kaestchen(st.stufe);
  k.classList.add('malt');
  const knoepfe = mach('div', 'ergebnis-knoepfe');
  if (tu.behalten) knoepfe.append(knopf('', 'Ins Heft', 'plus', tu.behalten));
  if (tu.nochmal) {
    const b = knopf('nur-icon', '', 'arrow-counter-clockwise', tu.nochmal);
    b.setAttribute('aria-label', 'Blatt noch einmal');
    knoepfe.append(b);
  }
  if (tu.weiter) knoepfe.append(knopf('dunkel', tu.fehler ? 'Fehler üben' : 'Nächstes', 'arrow-right', tu.weiter));
  else {
    const b = knopf('nur-icon still', '', 'x', () => geh(e));
    b.setAttribute('aria-label', 'Schließen');
    knoepfe.append(b);
  }
  const wort = tu.wort ?? (tu.fehler ? (tu.fehler === 1 ? '1 Fehler' : `${tu.fehler} Fehler`) : tagWort(st.faellig).replace(/^./, (q) => q.toUpperCase()));
  e.append(k, hand(wort, 23), knoepfe);
  ort.append(e);
  if (tu.behalten) fuehre('ergebnis', [{ an: '.ergebnis', text: 'Dann kommt das Blatt von selbst wieder. „Ins Heft“ macht aus deiner Erklärung eine eigene Seite.' }]);
  if (!ruhig()) e.animate([{ opacity: 0, transform: 'translate(-50%, 16px)' }, { opacity: 1, transform: 'translate(-50%, 0)' }], { duration: 320, easing: KURVE });
}
