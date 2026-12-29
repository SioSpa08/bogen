import { gibText, seitenText } from './ausgabe';
import { Blatt, frischeKopie, hatKopie } from './blatt';
import { Bogen } from './bogen';
import { icon, knopf, mach, melde } from './dom';
import { kannLesen, lies } from './erkennen';
import { fotoAus, holeFoto } from './foto';
import { Aufgabenblatt, blattZu, standId } from './klausur';
import { gibTipp, kopfTeilVon, schliesseAb, Vergleich } from './kopf';
import { fehlerVon } from './fehler';
import type { Labor } from './labor';
import { type Ansicht, app, bereichVon, farben, gehe, fachVon, imHeft, lage, lege, legeInsRegal, merkeHeft, nacht, speicherFehler, zeigeBereich } from './lage';
import { Luecken, luecken } from './luecken';
import { spuere } from './huelle';
import { malePapier } from './malen';
import { dateiName, gibAus, seitenAlsPdf } from './pdf';
import { baueSelbst, baueStempel, baueWahl, eindeutig, vorschlaege } from './pruefen';
import { arbeite, beschrifte, blaettereZurueck, gleite, gleiteAus, gleiteEin, haltKnopf, KURVE, ploppe, ruhig } from './regung';
import { adresse, fehlerId, kapitelVon, kopfId, TEIL, type Teil } from './lernen';
import { alleSeiten, entferne, holeSeite, neueId, sichere } from './speicher';
import { geordnet, ohneNummer } from './stapel';
import { dieStifte, radiererWahl, stiftWahl } from './stifte';
import { tinteVon } from './tinte';
import { BREITE, gebietVon, PAPIERE, papierVon, type Seite, type Werkzeug } from './typen';
import { verschiebe } from './regal';
import { danach, zeigeErgebnis } from './ueben';
import { dran, hatFragen, istBeschrieben, nachUeben, tagIn, titelVon } from './wiederholen';

const LABOR_BREITE = 372;
const VERGLEICH_BREITE = 420;
const NAMEN = { stift: ['pen-nib', 'Stift'], bleistift: ['pencil-simple', 'Bleistift'], marker: ['highlighter', 'Marker'], radierer: ['eraser', 'Radierer'], lasso: ['lasso', 'Lasso'] } as const;

/** Leiste mit den Stiften. Der Doppeltipp am Apple Pencil wechselt zum Radierer und zurück. */
export function stiftKiste(welche: readonly Werkzeug[], dazu: HTMLElement[] = []): { el: HTMLElement; nimm: (w: Werkzeug) => void; aus: () => void } {
  const el = mach('div', 'werkzeuge');
  el.setAttribute('role', 'toolbar');
  el.setAttribute('aria-label', 'Werkzeuge');
  if (!welche.includes(lage.werkzeug)) lage.werkzeug = 'stift';
  let vorher: Werkzeug = 'stift';
  let zuletztZu = -1e3;
  const knoepfe = welche.map((w) => {
    const [bild, name] = NAMEN[w];
    const b = mach('button', 'werkzeug');
    b.setAttribute('aria-label', name);
    b.title = name;
    b.append(icon(bild), icon(`${bild}-fill`));
    b.onclick = () => {
      // Noch einmal auf denselben Stift: Farbe, Dicke, Linie und Schreibhilfe einstellen
      const zu = (): void => void (zuletztZu = performance.now());
      if (w !== lage.werkzeug || w === 'lasso') nimm(w);
      else if (performance.now() - zuletztZu > 400) el.append(w === 'radierer' ? radiererWahl(zu) : stiftWahl(w, farben(), faerbe, zu));
    };
    return [w, b] as const;
  });
  /** Die Spitze zeigt, womit man gleich schreibt. */
  const faerbe = (): void => {
    const { farbe } = dieStifte();
    for (const [w, b] of knoepfe) if (w !== 'radierer' && w !== 'lasso') (b.lastElementChild as HTMLElement).style.color = farbe[w] ? tinteVon({ mit: w === 'marker' ? 'stift' : w, farbe: farbe[w] }, farben()) : '';
  };
  faerbe();
  const nimm = (w: Werkzeug): void => {
    if (w !== lage.werkzeug) vorher = lage.werkzeug;
    lage.werkzeug = w;
    zeige();
    ploppe(knoepfe.find(([q]) => q === w)![1].lastElementChild);
  };
  const zeige = (): void => {
    const alt = knoepfe.find(([, b]) => b.getAttribute('aria-pressed') === 'true')?.[1];
    for (const [w, b] of knoepfe) b.setAttribute('aria-pressed', String(w === lage.werkzeug));
    gleite(alt, knoepfe.find(([w]) => w === lage.werkzeug)![1]);
  };
  zeige();
  el.append(...knoepfe.map(([, b]) => b));
  if (dazu.length) el.append(mach('i', 'strich'), ...dazu);
  const stift = (): void => nimm(lage.werkzeug === 'radierer' ? vorher : 'radierer');
  window.addEventListener('bogen-stift', stift);
  return { el, nimm, aus: () => window.removeEventListener('bogen-stift', stift) };
}

/**
 * Papier an die Breite anpassen und mit zwei Fingern vergrößern. Während der Geste wird nur das fertige Bild gestreckt,
 * danach neu und scharf gezeichnet. Dieselbe Stelle bleibt unter den Fingern.
 */
export function zoombar(flaeche: HTMLElement, blatt: Blatt, platz: () => number, nach: () => void, blaettere?: (r: -1 | 1) => void): () => Promise<void> {
  let zoom = 1;
  blatt.flaeche = flaeche;
  let rollt = 0;
  flaeche.addEventListener('scroll', () => {
    if (!geste && !rollt) rollt = requestAnimationFrame(() => {
      rollt = 0;
      blatt.schau();
    });
  }, { passive: true });
  /** Kurz mit zwei Fingern tippen: rückgängig. Mit drei: wiederholen. */
  let tippt: { t: number; finger: number; x: number; y: number } | null = null;
  /** Mit einem Finger zur Seite wischen blättert um. Beim Schreiben liegt die Hand auf, deshalb zählt das kurz nach dem Stift nicht. */
  let wischt: { t: number; x: number; y: number } | null = null;
  let stiftZeit = -1e4;
  for (const w of ['pointerdown', 'pointermove'] as const)
    flaeche.addEventListener(w, (e) => {
      if (e.pointerType === 'pen') stiftZeit = e.timeStamp;
    }, { passive: true, capture: true });
  let geste: { d: number; x: number; y: number; r: number; dx: number; dy: number } | null = null;
  let bild = 0;
  const lage2 = (): [number, number] => [blatt.el.offsetLeft - flaeche.offsetLeft, blatt.el.offsetTop - flaeche.offsetTop];
  /** Die Stelle, die unter `fx, fy` lag, liegt danach um `dx, dy` verschoben. */
  const passe = async (fx = flaeche.clientWidth / 2, fy = 0, dx = 0, dy = 0): Promise<void> => {
    const alt = blatt.skala;
    const k = Math.min(1, platz() / BREITE) * zoom;
    const [ox, oy] = lage2();
    const [px, py] = [(flaeche.scrollLeft + fx - ox) / alt, (flaeche.scrollTop + fy - oy) / alt];
    await blatt.stelle(k);
    blatt.el.style.transform = '';
    blatt.el.style.willChange = '';
    nach();
    const [nx, ny] = lage2();
    flaeche.scrollLeft = px * k + nx - fx - dx;
    flaeche.scrollTop = py * k + ny - fy - dy;
    blatt.schau();
  };
  const beginne = (d: number, x: number, y: number): void => {
    blatt.maleBasis();
    const r = flaeche.getBoundingClientRect();
    geste = { d, x: x - r.left, y: y - r.top, r: 1, dx: 0, dy: 0 };
    blatt.el.style.willChange = 'transform';
    const [ox, oy] = lage2();
    blatt.el.style.transformOrigin = `${flaeche.scrollLeft + geste.x - ox}px ${flaeche.scrollTop + geste.y - oy}px`;
  };
  const strecke = (r: number, dx = 0, dy = 0): void => {
    Object.assign(geste!, { r: Math.max(0.8 / zoom, Math.min(4 / zoom, r)), dx, dy });
    if (!bild) bild = requestAnimationFrame(() => {
      bild = 0;
      if (geste) blatt.el.style.transform = `translate(${geste.dx}px, ${geste.dy}px) scale(${geste.r})`;
    });
  };
  const ende = (): void => {
    if (!geste) return;
    const { r, x, y, dx, dy } = geste;
    geste = null;
    zoom = Math.max(1, Math.min(4, zoom * r));
    // Fast wieder normal groß: dann genau einrasten
    if (zoom < 1.08) zoom = 1;
    void passe(x, y, dx, dy);
  };
  const abstand = (t: TouchList): [number, number, number] => [Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY), (t[0].clientX + t[1].clientX) / 2, (t[0].clientY + t[1].clientY) / 2];
  flaeche.addEventListener('touchstart', (e) => {
    const n = e.touches.length;
    if (n > 1) tippt = n > 3 ? null : { t: tippt?.t ?? e.timeStamp, finger: n, x: e.touches[0].clientX, y: e.touches[0].clientY };
    if (n === 2) beginne(...abstand(e.touches));
    const f = e.touches[0] as Touch & { touchType?: string };
    const papier = e.target === flaeche || (e.target as Element).classList.contains('frisch');
    wischt = n === 1 && zoom === 1 && papier && f.touchType !== 'stylus' && e.timeStamp - stiftZeit > 900 ? { t: e.timeStamp, x: f.clientX, y: f.clientY } : null;
  }, { passive: true });
  flaeche.addEventListener('touchmove', (e) => {
    if (tippt && Math.hypot(e.touches[0].clientX - tippt.x, e.touches[0].clientY - tippt.y) > 9) tippt = null;
    if (!geste || e.touches.length !== 2) return;
    e.preventDefault();
    const [d, x, y] = abstand(e.touches);
    const r = flaeche.getBoundingClientRect();
    strecke(d / geste.d, x - r.left - geste.x, y - r.top - geste.y);
  }, { passive: false });
  for (const w of ['touchend', 'touchcancel'] as const)
    flaeche.addEventListener(w, (e) => {
      ende();
      if (wischt && e.type === 'touchend' && !e.touches.length) {
        const [dx, dy] = [e.changedTouches[0].clientX - wischt.x, e.changedTouches[0].clientY - wischt.y];
        const schnell = e.timeStamp - wischt.t < 500 && e.timeStamp - stiftZeit > 900;
        wischt = null;
        if (schnell && Math.abs(dx) > 70 && Math.abs(dx) > 2.5 * Math.abs(dy)) blaettere?.(dx < 0 ? 1 : -1);
      }
      if (e.touches.length || !tippt) return;
      const { t, finger } = tippt;
      tippt = null;
      if (e.type !== 'touchend' || e.timeStamp - t > 280) return;
      if (finger === 3) blatt.vor();
      else blatt.zurueck();
    });
  // Trackpad am Magic Keyboard
  let uhr = 0;
  flaeche.addEventListener('wheel', (e) => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    if (!geste) beginne(1, e.clientX, e.clientY);
    strecke(geste!.r * Math.exp(-e.deltaY * 0.01));
    window.clearTimeout(uhr);
    uhr = window.setTimeout(ende, 140);
  }, { passive: false });
  return () => passe();
}

const BERUEHRT = ['pointerdown', 'pointerup', 'pointercancel', 'keydown'] as const;

export async function seite(id: string, gleichUeben: boolean): Promise<Ansicht> {
  const s = await holeSeite(id);
  if (!s) {
    gehe('#/');
    return {};
  }
  // Die eigene Seite ist die offene, nicht die Kopie aus dem Speicher
  /** In einem Heft zum Blättern gehören alle Seiten zusammen. */
  const durch = imHeft(s) && !s.geloescht;
  const folge = durch || s.stapel ? geordnet(s, await alleSeiten(), durch).map((q) => (q.id === s.id ? s : q)) : [s];
  const nr = folge.indexOf(s);
  const ganzerName = durch ? lage.hefte.get(s.heft!)!.name : folge.length > 1 ? ohneNummer(s.titel) : s.titel;
  const rahmen = mach('div', 'schreibtisch');
  const leiste = mach('header', 'leiste');
  const mitte = mach('div', 'mitte');
  const flaeche = mach('div', 'flaeche');
  let bogen: Bogen | null = null;
  let deckel: Luecken | null = null;
  let labor: Labor | null = null;
  let weg = false;
  /** Aus dem Kopf: Dann gibt es keine Hilfen, nur einen Tipp und am Ende den Vergleich. */
  let ausKopf = kopfTeilVon(s);
  /** Rechts neben dem Papier: der Lernzettel, die Auswahl oder die eigene Vorlage. */
  let daneben: HTMLElement | null = null;
  let stempel: HTMLElement | null = null;
  /** Neben der Seite liegt das Aufgabenblatt einer Klausuraufgabe. */
  let aufgabe: Aufgabenblatt | null = null;
  if (s.klausur && !blattZu(s.klausur)) s.klausur = undefined;
  const imTest = (): boolean => Boolean(s.klausur && !s.klausur.fertig && !s.geloescht);

  const blatt = new Blatt(s, {
    farben,
    werkzeug: () => lage.werkzeug,
    geaendert: () => frisch(),
    fehler: speicherFehler,
    // Vom anderen Gerät liegt schon eine neuere Fassung da
    veraltet: () => Boolean(offen.ersetzt),
  });
  let beruehrt = 0;
  let drauf = false;
  const offen: NonNullable<typeof lage.offen> = { id, ruht: () => !drauf && !bogen && !deckel && !labor && !aufgabe && !blatt.beschaeftigt && document.activeElement?.tagName !== 'INPUT' && performance.now() - beruehrt > 3000 };
  const beruehre = (e: Event): void => {
    drauf = e.type === 'pointerdown';
    beruehrt = performance.now();
  };
  blatt.el.dataset.haupt = `#/seite/${id}`;

  const links = mach('div', 'leiste-links');
  const heim = ausKopf && kapitelVon(ausKopf.id);
  const heft = lage.hefte.get(s.heft ?? '');
  const [heimName, heimZiel] = heim ? [heim.name, `#/kapitel/${heim.id}`] : s.geloescht || !heft ? ['Papierkorb', '#/papierkorb'] : [heft.name, `#/heft/${heft.id}`];
  if (heft && !heim && !s.geloescht) merkeHeft(heft.id, heft.durch && s.id);
  const zurueck = knopf('still', heimName, 'caret-left', () => gehe(heimZiel));
  zurueck.setAttribute('aria-label', `Zurück zu ${heimName}`);
  zurueck.dataset.zurueck = '';
  links.append(zurueck);

  const pfeil = (name: string, bild: string, tu: () => void): HTMLButtonElement => {
    const b = mach('button', 'werkzeug');
    b.setAttribute('aria-label', name);
    b.title = name;
    b.append(icon(bild));
    b.onclick = tu;
    return b;
  };
  const undo = pfeil('Rückgängig', 'arrow-u-up-left', () => blatt.zurueck());
  const redo = pfeil('Wiederholen', 'arrow-u-up-right', () => blatt.vor());
  const kiste = stiftKiste(['stift', 'bleistift', 'marker', 'radierer', 'lasso'], [undo, redo]);

  const rechts = mach('div', 'leiste-rechts');
  const labKnopf = knopf('', 'Physik Lab', 'atom', () => void (labor ? laborZu() : laborAuf()));
  labKnopf.setAttribute('aria-label', 'Physik Lab');
  const decken = knopf('bernstein', '', null, () => {
    if (aufgabe && imTest()) aufgabe.werteAus(!aufgabe.wertetAus);
    else if (daneben) void danebenZu();
    else if (s.klausur && !s.geloescht) void zeigeAufgabe();
    else if (ausKopf) void vergleiche(ausKopf);
    else if (s.pruefen) void pruefe();
    else if (bogen || deckel) beende();
    else ueben();
  });
  /** Der eine wichtige Knopf: Er heißt immer nach dem, was als Nächstes dran ist. */
  const zeigeDecken = (): void => {
    if (aufgabe && imTest() && !aufgabe.wertetAus) beschrifte(decken, 'check', 'Auswerten');
    else if (daneben) beschrifte(decken, 'pencil-line', 'Weiterschreiben');
    else if (s.klausur && !s.geloescht) beschrifte(decken, 'exam', 'Aufgabe');
    else if (ausKopf) beschrifte(decken, 'cards', 'Vergleichen');
    else if (s.pruefen) beschrifte(decken, 'exam', 'Prüfen');
    else if (bogen || deckel) beschrifte(decken, 'eye', 'Aufhören');
    else beschrifte(decken, 'eye-slash', 'Zudecken');
    decken.classList.toggle('bernstein', !daneben || Boolean(aufgabe && imTest() && !aufgabe.wertetAus));
    decken.hidden = !istBeschrieben(s) && !(s.klausur && !aufgabe);
  };
  const tipp = knopf('', 'Tipp', 'lightbulb-filament', () => {
    tipp.disabled = true;
    void gibTipp(ausKopf!, s).then((neu) => {
      tipp.disabled = false;
      if (!neu || weg) return;
      blatt.merke();
      blatt.male();
      const y = s.rand!.at(-1)!.y * blatt.skala;
      if (y < flaeche.scrollTop || y > flaeche.scrollTop + flaeche.clientHeight - 120) flaeche.scrollTo({ top: y - flaeche.clientHeight / 2, behavior: ruhig() ? 'auto' : 'smooth' });
    });
  });
  tipp.hidden = !ausKopf;
  const mehrBox = mach('div', 'neu');
  const menue = mach('div', 'menue');
  menue.hidden = true;
  const mehr = knopf('nur-icon still', '', 'dots-three', () => {
    menue.hidden = !menue.hidden;
    if (einfuegen) einfuegen.hidden = !hatKopie();
  });
  mehr.setAttribute('aria-label', 'Mehr');
  let einfuegen: HTMLElement | null = null;
  const eintrag = (text: string, bild: string, tu: () => void): HTMLElement => {
    const b = mach('button');
    b.append(icon(bild), mach('span', '', text));
    b.onclick = () => {
      menue.hidden = true;
      tu();
    };
    menue.append(b);
    return b;
  };
  if (!s.geloescht) {
    // Das Papier steht ganz oben und zeigt sich selbst. Neue Seiten in diesem Heft nehmen dasselbe
    const reihe = mach('div', 'papiere');
    reihe.setAttribute('role', 'radiogroup');
    reihe.setAttribute('aria-label', 'Papier');
    // So klein wären die Linien sonst kaum zu sehen
    const f = { ...farben(), karo: farben().rand, punkt: farben().neben };
    for (const [i, p] of PAPIERE.entries()) {
      const b = mach('button');
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-label', ['Kariert', 'Gepunktet', 'Liniert', 'Blanko'][i]);
      b.setAttribute('aria-checked', String(p === papierVon(s)));
      const c = mach('canvas');
      c.width = c.height = 132;
      const x = c.getContext('2d')!;
      x.scale(132 / 130, 132 / 130);
      malePapier(x, { ...f, rand: f.neben }, false, 130, 130, 0, p);
      b.append(c);
      b.onclick = () => {
        for (const q of reihe.children) q.setAttribute('aria-checked', String(q === b));
        s.papier = p;
        blatt.male();
        blatt.merke();
        if (heft) legeInsRegal({ ...heft, papier: p, geaendert: Date.now() });
      };
      reihe.append(b);
    }
    menue.append(reihe);
  }
  eintrag('Als PDF sichern', 'file-pdf', () => {
    blatt.waehle([]);
    void arbeite('PDF', () => seitenAlsPdf(folge), 'PDF ist fertig', 'Das PDF hat nicht geklappt').then((p) => p && gibAus(p, `${dateiName(ganzerName)}.pdf`));
  });
  eintrag('Als Text sichern', 'upload-simple', () => {
    blatt.waehle([]);
    void arbeite('Text', async () => (await Promise.all(folge.map(seitenText))).filter(Boolean).join('\n'), 'Text ist fertig', 'Der Text hat nicht geklappt').then((t) => (t ? gibText(t, dateiName(ganzerName)) : melde('Auf dieser Seite steht noch nichts Lesbares.')));
  });
  if (s.geloescht) {
    eintrag('Zurückholen', 'arrow-counter-clockwise', () => {
      s.geloescht = undefined;
      // Lag das ganze Heft im Papierkorb, kommt es mit zurück
      if (heft?.geloescht) legeInsRegal({ ...heft, geloescht: undefined, geaendert: Date.now() });
      void blatt.sichere().then(() => gehe(heft ? `#/heft/${heft.id}` : '#/'));
    });
    menue.append(haltKnopf('Endgültig löschen', 'trash', () => void blatt.schliesse().then(() => entferne(s.id)).then(() => gehe('#/papierkorb'))));
  } else {
    eintrag('Schrift verfeinern', 'signature', () => {
      blatt.verfeinere();
      melde('Deine Schrift ist verfeinert.', { text: 'Rückgängig', tu: () => blatt.zurueck() });
    });
    eintrag('Text tippen', 'pencil-line', () => blatt.tippeText());
    einfuegen = eintrag('Einfügen', 'copy', () => void blatt.fuegeEin());
    eintrag('Foto einfügen', 'image', () => void holeFoto().then((f) => f && blatt.dazu(f), () => melde('Dieses Bild lässt sich nicht öffnen.')));
    if (!ausKopf && !s.klausur) {
      const pruefen = mach('button');
      const zeig = (): void => pruefen.replaceChildren(icon('exam'), mach('span', '', s.pruefen ? 'Nicht prüfen' : 'Aus dem Kopf prüfen'));
      zeig();
      pruefen.onclick = () => {
        menue.hidden = true;
        // Wer es sich anders überlegt, hat wieder eine ganz normale Seite
        if (s.pruefen) Object.assign(s, { eigen: undefined, pruefen: undefined, zu: undefined });
        else Object.assign(s, { eigen: true, pruefen: true, zu: undefined, urteile: undefined });
        if (daneben) void danebenZu();
        if (bogen || deckel) beende();
        blatt.merke();
        zeig();
        zeigeDecken();
        stemple(true);
      };
      menue.append(pruefen);
    }
    eintrag('Duplizieren', 'copy', () => {
      blatt.waehle([]);
      const jetzt = Date.now();
      const neu = { ...structuredClone(s), id: neueId(), titel: s.titel && `${s.titel} (Kopie)`.slice(0, 60), erstellt: jetzt, geaendert: jetzt, stufe: 0, faellig: tagIn(1), geuebt: undefined, gewusst: undefined, stapel: undefined };
      void einmal(() => sichere(neu).then(() => gehe(`#/seite/${neu.id}`), speicherFehler));
    });
    if (!ausKopf)
      eintrag('In anderes Heft', 'notebook', () =>
        verschiebe(s, (h) => {
          s.heft = h.id;
          // Innerhalb der Physik bleibt das genaue Thema stehen
          if (gebietVon(s.fach) !== h.fach) s.fach = fachVon(h);
          blatt.merke();
          void blatt.sichere().then(() => {
            gehe(location.hash);
            melde(`Liegt jetzt in „${h.name}“.`);
          });
        })
      );
    eintrag('Seite löschen', 'trash', () => {
      s.geloescht = Date.now();
      void blatt.sichere().then(() => {
        gehe(heft ? `#/heft/${heft.id}` : '#/');
        melde('Liegt 30 Tage im Papierkorb.', {
          text: 'Zurückholen',
          tu: () => {
            s.geloescht = undefined;
            void sichere(s).then(() => gehe(heft ? `#/heft/${heft.id}` : '#/'));
          },
        });
      });
    });
  }
  mehrBox.append(mehr, menue);
  rechts.append(labKnopf, tipp, decken, mehrBox);
  leiste.append(links, kiste.el, rechts);

  /** Zweimal schnell getippt ist trotzdem nur eine neue Seite. */
  let legtAn = false;
  const einmal = async (tu: () => Promise<unknown>): Promise<void> => {
    if (legtAn) return;
    legtAn = true;
    await tu().finally(() => window.setTimeout(() => (legtAn = false), 800));
  };
  const naechste = (): Promise<void> => einmal(() => lege(fachVon(heft!), 'mitschrift', '', { heft: s.heft, papier: s.papier }));
  const blaettere = (r: -1 | 1): void => {
    const ziel = folge[nr + r];
    if (ziel) {
      if (r < 0) blaettereZurueck();
      gehe(`#/seite/${ziel.id}`);
      return;
    }
    // Hinter der letzten beschriebenen Seite liegt im Heft immer noch eine
    if (durch && r > 0 && istBeschrieben(s)) return void naechste();
    // Am Anfang und am Ende gibt das Papier nur kurz nach
    if (folge.length > 1 && !ruhig()) blatt.el.animate([{ translate: '0' }, { translate: `${-18 * r}px 0` }, { translate: '0' }], { duration: 260, easing: KURVE });
  };
  const unten = mach('nav', 'folge');
  unten.setAttribute('aria-label', 'Seiten');
  const umblaettern = (name: string, bild: string, r: -1 | 1): HTMLButtonElement => {
    const b = knopf('nur-icon still', '', bild, () => blaettere(r));
    b.setAttribute('aria-label', name);
    return b;
  };
  if (nr > 0) unten.append(umblaettern('Vorige Seite', 'caret-left', -1));
  if (folge.length > 1) unten.append(mach('span', '', `${nr + 1} von ${folge.length}`));
  if (nr < folge.length - 1) unten.append(umblaettern('Nächste Seite', 'caret-right', 1));
  else {
    const weiter = knopf('still', 'Neue Seite', 'plus', () => {
      if (durch) return void naechste();
      const m = /^(.*?)(?: \((\d+)\))?$/.exec(s.titel)!;
      const titel = m[1] ? `${m[1]} (${Number(m[2] ?? 1) + 1})` : '';
      if (ausKopf || s.geloescht) return void einmal(() => lege(s.fach, s.art, titel, { heft: s.heft }));
      s.stapel ??= neueId();
      void einmal(() => blatt.sichere().then(() => lege(s.fach, s.art, titel, { stapel: s.stapel, eigen: s.pruefen, heft: s.heft, papier: s.papier, klausur: s.klausur })));
    });
    weiter.setAttribute('aria-label', 'Weiter auf neuer Seite');
    unten.append(weiter);
  }
  flaeche.append(blatt.el, unten);
  mitte.append(flaeche);
  rahmen.append(leiste, mitte);

  const passe = zoombar(flaeche, blatt, () => rahmen.clientWidth - (rahmen.clientWidth > 1000 ? (daneben ? VERGLEICH_BREITE : labor ? LABOR_BREITE : 0) : 0) - 24, () => {
    bogen?.stelle();
    deckel?.stelle();
  }, (r) => {
    if (!bogen && !deckel && !daneben) blaettere(r);
  });
  const frisch = (): void => {
    undo.disabled = !blatt.kannZurueck;
    redo.disabled = !blatt.kannVor;
    decken.hidden = !istBeschrieben(s) && !(s.klausur && !aufgabe);
  };
  const zeigeTeil = (): void => {
    zeigeBereich(bereichVon(s.fach));
    // Ein Heft ohne Fach ist zum Schreiben da
    labKnopf.hidden = Boolean(ausKopf) || imTest() || s.fach === 'Frei';
    const name = s.fach === 'Mathe' ? 'Mathe Lab' : 'Physik Lab';
    labKnopf.querySelector('span')!.textContent = name;
    labKnopf.setAttribute('aria-label', name);
    // Beim Wechsel zwischen Physik und Mathe passt der Inhalt der Leiste nicht mehr
    if (labor && labor.el.getAttribute('aria-label') !== name) void laborZu().then(laborAuf);
  };

  const laborAuf = async (): Promise<void> => {
    const { Labor: L } = await import('./labor');
    if (weg) return;
    if (daneben) await danebenZu();
    labor?.aus();
    labor = new L({
      seite: s,
      dunkel: () => nacht.matches,
      insHeft: async (q) => {
        // Ein Versuch braucht Platz, Formeln nimmt man oft mehrere hintereinander
        if (q.t === 'v') await laborZu();
        await blatt.dazu(q);
      },
      neueAufgabe: (a) => void lege(s.fach, 'aufgabe', a.titel, { aufgabe: { text: a.text, loesung: a.loesung }, heft: s.heft }),
      zu: () => void laborZu(),
    });
    labKnopf.setAttribute('aria-pressed', 'true');
    mitte.append(labor.el);
    gleiteEin(labor.el);
    blatt.waehle([]);
    await passe();
  };
  const laborZu = async (): Promise<void> => {
    const alt = labor;
    labor = null;
    labKnopf.setAttribute('aria-pressed', 'false');
    if (alt) await gleiteAus(alt.el);
    alt?.aus();
    return passe();
  };

  /** Stempel oben rechts auf dem eigenen Lernzettel. `neu` drückt ihn sichtbar auf. */
  const stemple = (neu = false): void => {
    stempel?.remove();
    stempel = baueStempel(s, () => {
      if (s.pruefen) return void (daneben ? undefined : pruefe());
      const t = s.zu ? TEIL.get(s.zu) : undefined;
      if (t && fehlerVon(t).length) gehe(adresse(fehlerId(t)));
    });
    if (!stempel) return;
    blatt.el.append(stempel);
    if (!neu) return;
    spuere('tick');
    if (!ruhig()) stempel.animate([{ opacity: 0, scale: 1.7 }, { opacity: 1, scale: 0.94, offset: 0.6 }, { opacity: 1, scale: 1 }], { duration: 340, easing: 'cubic-bezier(.3, 0, .2, 1)' });
  };
  /** Legt etwas neben das Papier. Liegt dort schon etwas, wechselt nur der Inhalt. */
  const danebenAuf = async (el: HTMLElement): Promise<void> => {
    if (labor) await laborZu();
    blatt.waehle([]);
    blatt.korrektur = !ausKopf;
    if (daneben) {
      daneben.replaceWith(el);
      if (!ruhig()) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
    } else {
      mitte.append(el);
      gleiteEin(el);
    }
    daneben = el;
    zeigeDecken();
    await passe();
  };
  const danebenZu = async (): Promise<void> => {
    const alt = daneben;
    daneben = null;
    aufgabe = null;
    blatt.korrektur = false;
    zeigeDecken();
    if (alt) await gleiteAus(alt);
    return passe();
  };
  /** Das passende Blatt findet das Heft meist selbst. Nur wenn es unklar ist, fragt es nach. */
  const neuesAufgabenblatt = (): Aufgabenblatt => {
    const a = new Aufgabenblatt({
      seite: s,
      merke: () => blatt.merke(),
      gewechselt: () => {
        // Was man beim Auswerten dazuschreibt, steht wie bei einer Korrektur in Rot
        blatt.korrektur = a.wertetAus;
        zeigeDecken();
      },
      zu: () => void danebenZu(),
      fertig: (stand) => {
        blatt.merke();
        blatt.korrektur = false;
        zeigeTeil();
        zeigeDecken();
        stemple(true);
        const [n, von] = s.klausur!.fertig!;
        const weiter = danach(standId(s.klausur!.id), true);
        if (!weg) zeigeErgebnis(mitte, stand, { wort: `${n} von ${von} Punkten`, nochmal: () => gehe(`#/klausur/${s.klausur!.id}`), weiter: weiter ? () => gehe(adresse(weiter)) : null });
      },
    });
    return a;
  };
  const zeigeAufgabe = async (): Promise<void> => {
    aufgabe = neuesAufgabenblatt();
    await danebenAuf(aufgabe.el);
    blatt.korrektur = imTest() && Boolean(aufgabe?.wertetAus);
  };
  const pruefe = async (): Promise<void> => {
    const t = (s.zu && TEIL.get(s.zu)) || eindeutig(await vorschlaege(s, false));
    if (!weg) await (t ? vergleiche(t) : waehleVorlage());
  };
  const waehleVorlage = (): Promise<void> => danebenAuf(baueWahl({ seite: s, zu: () => void danebenZu(), teil: (t) => void vergleiche(t), selbst: (q) => void pruefeSelbst(q) }));
  const vergleiche = async (t: Teil): Promise<void> => {
    if (!ausKopf && s.zu !== t.id) {
      s.zu = t.id;
      blatt.merke();
    }
    // Von einem Import mit mehreren Blättern zählt, was auf den anderen schon stimmte
    const stapel = s.stapel ? (await alleSeiten()).filter((q) => q.stapel === s.stapel && q.id !== s.id && q.zu === t.id && q.urteile) : [];
    const vorher = stapel.length ? stapel[0].urteile!.map((_, i) => (stapel.some((q) => q.urteile![i] === 'stimmt') ? ('stimmt' as const) : undefined)) : undefined;
    const neuGelernt = !lage.staende.has(kopfId(t));
    await danebenAuf(new Vergleich({
      teil: t,
      seite: s,
      vorher,
      zu: () => void danebenZu(),
      ...(ausKopf ? {} : { wechsel: () => void waehleVorlage() }),
      fertig: (urteile) => void schliesseAb(t, s, urteile).then(async ({ stand, fehler }) => {
        ausKopf = undefined;
        await geprueft();
        const n = fehler ? fehlerId(t) : danach(kopfId(t), neuGelernt);
        if (!weg) zeigeErgebnis(mitte, stand, { fehler, weiter: n ? () => gehe(adresse(n)) : null });
      }, speicherFehler),
    }).el);
  };
  const pruefeSelbst = async (vorlage?: Seite): Promise<void> => {
    await danebenAuf(baueSelbst(vorlage, () => {
      Object.assign(s, { pruefen: undefined, zu: undefined, geuebt: Date.now(), stufe: 0, faellig: tagIn(1) });
      void geprueft().then(() => {
        if (!weg) zeigeErgebnis(mitte, s, { fehler: luecken(s).length, weiter: null });
      });
    }, () => void danebenZu()));
    kiste.nimm('marker');
  };
  /** Danach ist es eine ganz normale Heftseite mit dem Stempel „Geprüft“. */
  const geprueft = async (): Promise<void> => {
    blatt.merke();
    await danebenZu();
    if (weg) return;
    blatt.male();
    tipp.hidden = true;
    zeigeTeil();
    beende();
    stemple(true);
  };

  const ueben = (): void => {
    if (labor) void laborZu();
    blatt.waehle([]);
    mitte.querySelector('.ergebnis')?.remove();
    rahmen.classList.add('uebt');
    const fertig = (e: { gewusst: number; von: number }): void => {
      Object.assign(s, nachUeben(s, e.gewusst, e.von));
      void blatt.sichere();
      beende();
      void alleSeiten().then((alle) => {
        const n = dran(alle).find((q) => q.id !== s.id);
        if (!weg) zeigeErgebnis(mitte, s, { weiter: n ? () => gehe(`#/seite/${n.id}/ueben`) : null });
      });
    };
    // Ohne Fragen im Rand fragt das Heft ab, was angestrichen ist
    if (!hatFragen(s) && luecken(s).length) deckel = new Luecken(blatt, () => frageNach(mitte, (ja) => fertig({ gewusst: Number(ja), von: 1 })));
    else bogen = new Bogen(blatt, () => lage.werkzeug, fertig);
    zeigeDecken();
  };
  const beende = (): void => {
    bogen?.weg();
    bogen = null;
    deckel?.weg();
    deckel = null;
    mitte.querySelector('.ergebnis')?.remove();
    rahmen.classList.remove('uebt');
    zeigeDecken();
  };

  const zu = (e: Event): void => {
    if (!mehrBox.contains(e.target as Node)) menue.hidden = true;
  };
  const taste = (e: KeyboardEvent): void => {
    if (e.target instanceof Element && e.target.closest('input, textarea, select')) return;
    const mitBefehl = e.metaKey || e.ctrlKey;
    if (mitBefehl && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) blatt.vor();
      else blatt.zurueck();
    } else if (mitBefehl && !e.shiftKey && !e.altKey && !s.geloescht && 'acxv'.includes(e.key.toLowerCase()) && !bogen && !deckel && !document.querySelector('dialog[open]')) {
      const k = e.key.toLowerCase();
      // Kopiertes aus anderen Apps kommt mit dem Ereignis „paste“ an
      if (k === 'v' && !frischeKopie()) return;
      e.preventDefault();
      if (k === 'a') blatt.waehleAlles();
      else if (k === 'v') void blatt.fuegeEin();
      else if (blatt.kopiere() && k === 'x') blatt.entferne();
    } else if ((e.key === 'Backspace' || e.key === 'Delete') && !s.geloescht) blatt.entferne();
    else if (e.key.length === 1 && e.key !== ' ' && !mitBefehl && !e.altKey && !s.geloescht && !bogen && !deckel && !blatt.beschaeftigt && !document.querySelector('dialog[open]')) {
      // Wer eine Tastatur hat, tippt einfach los
      e.preventDefault();
      blatt.tippeText(undefined, undefined, e.key);
    } else if (e.key === 'Escape') {
      if (bogen || deckel) beende();
      else blatt.waehle([]);
    }
  };
  /** Bild oder Text aus einer anderen App, eingefügt oder auf das Blatt gezogen. */
  const nimmFremdes = (d: DataTransfer | null): boolean => {
    if (!d || s.geloescht || bogen || deckel) return false;
    const bild = [...d.files].find((q) => q.type.startsWith('image/'));
    const text = d.getData('text/plain').trim();
    if (bild) void fotoAus(bild).then((f) => blatt.dazu(f), () => melde('Dieses Bild lässt sich nicht öffnen.'));
    else if (text) blatt.tippeText(undefined, undefined, text.slice(0, 4000));
    else if (hatKopie()) void blatt.fuegeEin();
    else return false;
    return true;
  };
  const fuegeEin = (e: ClipboardEvent): void => {
    if (e.target instanceof Element && e.target.closest('input, textarea')) return;
    if (nimmFremdes(e.clipboardData)) e.preventDefault();
  };
  const zieheDrueber = (e: DragEvent): void => e.preventDefault();
  const lassFallen = (e: DragEvent): void => {
    e.preventDefault();
    nimmFremdes(e.dataTransfer);
  };
  document.addEventListener('paste', fuegeEin);
  document.addEventListener('dragover', zieheDrueber);
  document.addEventListener('drop', lassFallen);
  const groesse = (): void => void passe();
  // Beim Wechsel in eine andere App hält der Versuch an und wird gesichert
  const verdeckt = (): void => {
    if (document.hidden) void blatt.schliesse();
  };
  document.addEventListener('visibilitychange', verdeckt);
  for (const w of BERUEHRT) document.addEventListener(w, beruehre, { capture: true, passive: true });
  lage.offen = offen;
  document.addEventListener('pointerdown', zu);
  document.addEventListener('keydown', taste);
  window.addEventListener('resize', groesse);

  frisch();
  zeigeTeil();
  zeigeDecken();
  document.title = titelVon(s);
  if (imTest()) {
    // Das Aufgabenblatt liegt gleich da
    aufgabe = neuesAufgabenblatt();
    daneben = aufgabe.el;
    blatt.korrektur = aufgabe.wertetAus;
    mitte.append(daneben);
    zeigeDecken();
  }
  app.replaceChildren(rahmen);
  await passe();
  stemple();
  const hin = lage.hin?.id === s.id ? lage.hin.frage : undefined;
  lage.hin = undefined;
  flaeche.scrollTop = (hin ? hin.p[1] : stelleVon(s.id)) * blatt.skala - (hin ? flaeche.clientHeight * 0.35 : 0);
  return {
    danach: () => {
      if (weg) return;
      if (hin) blatt.zeigeFrage(hin, true);
      if (s.pruefen && !s.geuebt && Date.now() - s.erstellt < 5000) stemple(true);
      if (gleichUeben && istBeschrieben(s) && !ausKopf && !s.pruefen) {
        // Neu laden soll die Seite zeigen und nicht ungefragt wieder zudecken
        history.replaceState(null, '', `#/seite/${s.id}`);
        ueben();
      }
    },
    hinweise: ausKopf ? ['kopf', [
      { an: '.papier', text: 'Erklär das Thema, als würdest du es jemandem beibringen: Skizzen, Formeln, Herleitung. Alles aus dem Kopf.' },
      { an: "[aria-label='Tipp']", text: 'Steckst du fest? Ein Tipp ist nur eine Frage in den Rand.' },
      { an: '.papier', text: 'Fertig? Dann liegt mit „Vergleichen“ der Lernzettel daneben. Was fehlte, steht danach als Frage auf deiner Seite.' },
    ]] : s.pruefen ? ['eigen', [
      { an: '.stempel', text: 'Schreib alles aus dem Kopf auf. Mit „Prüfen“ liegt danach der passende Lernzettel daneben.' },
      { an: '.papier', text: 'Was falsch war oder fehlte, kommt auf deinen Fehlerzettel und fragt dich in den nächsten Tagen wieder ab.' },
    ]] : ['seite', [
      { an: '.titel', text: 'Links in den Rand kommen Fragen, rechts deine Notizen. Den Titel kannst du tippen oder schreiben.' },
      { an: "[aria-label='Physik Lab']", text: 'Hier holst du dir laufende Versuche, Formeln und Aufgaben auf die Seite.' },
      { an: "[aria-label='Marker']", text: 'Was du gelb anstreichst, fragt dich das Heft später ab.' },
      { an: '.leiste-rechts > .bernstein', text: 'Damit übst du deine eigene Seite. Morgen erinnert dich das Heft daran.' },
      { an: '.papier', text: 'Tipp mit dem Finger auf eine geschriebene Formel, Messreihe oder Skizze. Daraus wird eine saubere Formel oder ein Diagramm.' },
      { an: '.papier', text: 'Etwas nicht verstanden? Mal ein Kästchen links an die Randlinie. In der Lernecke findest du alle wieder.' },
    ]],
    raeumeAuf: () => {
      weg = true;
      merkeStelle(s.id, flaeche.scrollTop / blatt.skala);
      labor?.aus();
      kiste.aus();
      document.removeEventListener('pointerdown', zu);
      document.removeEventListener('keydown', taste);
      document.removeEventListener('paste', fuegeEin);
      document.removeEventListener('dragover', zieheDrueber);
      document.removeEventListener('drop', lassFallen);
      document.removeEventListener('visibilitychange', verdeckt);
      for (const w of BERUEHRT) document.removeEventListener(w, beruehre, { capture: true });
      if (lage.offen === offen) lage.offen = undefined;
      window.removeEventListener('resize', groesse);
      if (offen.ersetzt) return;
      // Nur angesehen und nichts geschrieben: Dann bleibt auch kein leeres Blatt im Heft
      if ((s.zu || (s.eigen && !s.titel)) && !istBeschrieben(s)) return blatt.schliesse().then(() => entferne(s.id));
      const gesichert = blatt.schliesse();
      if (kannLesen) void Promise.resolve(gesichert).then(() => liesSeite(s));
      return gesichert;
    },
  };
}

/** Liest die Handschrift, wenn die Seite zugeklappt ist. So findet die Suche auch, was man geschrieben hat. */
async function liesSeite(s: Seite): Promise<void> {
  if (s.geloescht || s.gelesen === s.geaendert) return;
  const text = await lies(s.dinge.filter((d) => d.t === 's'));
  // Vielleicht ist sie inzwischen wieder offen und schon weiter
  const jetzt = await holeSeite(s.id);
  if (jetzt?.geaendert === s.geaendert) await sichere({ ...jetzt, text, gelesen: s.geaendert }).catch(() => undefined);
}

/** Nach dem Aufdecken der angestrichenen Stellen: gewusst oder nicht? */
function frageNach(ort: HTMLElement, tu: (ja: boolean) => void): void {
  const e = mach('div', 'ergebnis');
  e.append(knopf('', 'Nochmal', null, () => tu(false)), knopf('dunkel', 'Wusste ich', 'check', () => tu(true)));
  ort.append(e);
  if (!ruhig()) e.animate([{ opacity: 0, transform: 'translate(-50%, 16px)' }, { opacity: 1, transform: 'translate(-50%, 0)' }], { duration: 320, easing: KURVE });
}

const merkeStelle = (id: string, y: number): void => {
  try {
    sessionStorage.setItem(`stelle-${id}`, String(Math.round(y)));
  } catch {
    /* nicht wichtig */
  }
};
const stelleVon = (id: string): number => {
  try {
    return Number(sessionStorage.getItem(`stelle-${id}`)) || 0;
  } catch {
    return 0;
  }
};
