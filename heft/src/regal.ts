import { auswahl, korbKnoepfe, loesche, merkeSache } from './auswahl';
import { nameVon, THEMEN_ALLE, UEBUNG } from './blaetter';
import { hand, icon, knopf, mach, ueberschrift } from './dom';
import { gitter, leer, neueSeiteMenue, unterseite, verweis } from './heft';
import { type Ansicht, app, bereichVon, gehe, hefte, lage, legeInsRegal, letztesHeft, merkeHeft, ordner, schlageHeftAuf, zeigeBereich } from './lage';
import { bereiteLerneckeVor } from './lernecke';
import { adresse, KAPITEL, TEIL } from './lernen';
import { appHinweis } from './netz';
import { haltKnopf, schuettle, waehle } from './regung';
import { schreibblatt, schreibtisch, zuletzt } from './schreibtisch';
import { alleSeiten, neueId } from './speicher';
import { t } from './sprache';
import { buendle, geordnet } from './stapel';
import { type Gebiet, type Heft, type Ordner, papierVon, type Seite } from './typen';
import { getippt, titelVon } from './wiederholen';

/** Die Startseite ist ein Schreibtisch: das Regal mit den Heften, ein Blatt zum Losschreiben und was zuletzt offen war. */
export async function start(): Promise<Ansicht> {
  const alle = (await alleSeiten()).filter((s) => !s.geloescht);
  zeigeBereich('Physik');
  const bilder: Array<() => void> = [];
  const seite = mach('div', 'start');
  const kopf = mach('header', 'start-kopf');
  const marke = mach('h1', 'marke');
  marke.append(mach('i'), hand('Bogen', 27));
  const suche = mach('label', 'suche');
  const ein = mach('input');
  ein.type = 'search';
  ein.placeholder = 'Suchen';
  ein.setAttribute('aria-label', 'Suchen');
  suche.append(icon('magnifying-glass'), ein);
  const rad = knopf('still nur-icon', '', 'gear-six', () => gehe('#/einstellungen'));
  rad.setAttribute('aria-label', 'Einstellungen');
  kopf.append(marke, suche, knopf('bernstein lern-knopf', 'Lernen', 'cards', () => gehe('#/lernen')), rad);

  const inhalt = mach('main', 'start-inhalt');
  const treffer = mach('div', 'start-inhalt');
  treffer.hidden = true;
  seite.append(kopf, inhalt, treffer);
  const da = new Set(ordner().map((o) => o.id));
  inhalt.append(regal([...ordner(), ...hefte().filter((h) => !h.ordner || !da.has(h.ordner))]));
  const tisch = schreibtisch();
  inhalt.append(tisch.el, zuletzt(alle, bilder));
  const hinweis = appHinweis();
  if (hinweis) inhalt.append(hinweis);
  if ((await alleSeiten()).some((s) => s.geloescht)) {
    const korb = mach('a', 'korb-zeile');
    korb.href = '#/papierkorb';
    korb.append(icon('trash'), mach('span', '', 'Papierkorb'));
    inhalt.append(korb);
  }

  ein.oninput = () => {
    const w = ein.value.toLowerCase().trim();
    inhalt.hidden = Boolean(w);
    treffer.hidden = !w;
    treffer.replaceChildren(...(w ? findeAlles(w, alle, bilder) : []));
    for (const b of bilder) b();
  };
  const breiter = (): void => {
    tisch.stelle();
    for (const b of bilder) b();
  };
  window.addEventListener('resize', breiter);
  app.replaceChildren(seite);
  document.title = 'Bogen';
  breiter();
  const waehler = auswahl(seite);
  const uhr = window.setTimeout(() => bereiteLerneckeVor(seite), 1200);
  return {
    raeumeAuf: () => {
      window.clearTimeout(uhr);
      waehler.aus();
      tisch.aus();
      window.removeEventListener('resize', breiter);
    },
    hinweise: ['start', [
      { an: '.umschlag', text: 'Schlag ein Heft auf und schreib los. Bogen merkt sich, wo du warst.' },
      { an: '.lern-knopf', text: 'Hier lernst du: Lernzettel, Versuche und Aufgaben zu jedem Thema.' },
    ]],
  };
}

export async function ordnerAnsicht(id: string): Promise<Ansicht> {
  const o = lage.ordner.get(id);
  if (!o || o.geloescht) {
    gehe('#/');
    return {};
  }
  zeigeBereich(bereichVon(o.fach));
  const { seite, haupt } = unterseite(o.name, '#/', 'Start', [aendern(o)]);
  haupt.append(regal(hefte().filter((h) => h.ordner === id), o));
  app.replaceChildren(seite);
  document.title = o.name;
  return { raeumeAuf: auswahl(seite).aus };
}

/** Ein aufgeschlagenes Heft: oben ein Stück Papier zum Losschreiben, darunter die Seiten. */
export async function heftAnsicht(id: string): Promise<Ansicht> {
  const h = lage.hefte.get(id);
  if (!h || h.geloescht) {
    gehe('#/');
    return {};
  }
  merkeHeft(id);
  zeigeBereich(bereichVon(h.fach));
  const o = h.ordner ? lage.ordner.get(h.ordner) : undefined;
  const drin = (await alleSeiten()).filter((s) => !s.geloescht && s.heft === id);
  const { box, zu } = neueSeiteMenue(h);
  const waehlen = knopf('still', 'Auswählen', null, () => waehler.an());
  const { seite, haupt } = unterseite(h.name, o && !o.geloescht ? `#/ordner/${o.id}` : '#/', o && !o.geloescht ? o.name : 'Start', [aendern(h), ...(drin.length ? [waehlen] : []), box]);
  const waehler = auswahl(seite);
  const bilder: Array<() => void> = [];
  const papier = schreibblatt(() => h, papierVon(h));
  papier.el.dataset.haupt = `#/heft/${id}`;
  // Ein Heft zum Blättern zeigt hier alle Seiten der Reihe nach, neue kommen hinten dran
  if (!h.durch || !drin.length) haupt.append(papier.el);
  if (drin.length) haupt.append(h.durch ? gitter(geordnet(drin[0], drin, true), bilder) : gitter(buendle(drin), bilder, drin));
  const breiter = (): void => {
    papier.stelle();
    for (const b of bilder) b();
  };
  document.addEventListener('pointerdown', zu);
  window.addEventListener('resize', breiter);
  app.replaceChildren(seite);
  document.title = h.name;
  breiter();
  return {
    hinweise: ['heft', [{ an: '.schreibblatt', text: 'Schreib hier einfach los. Daraus wird sofort eine Seite.' }]],
    raeumeAuf: () => {
      waehler.aus();
      papier.aus();
      document.removeEventListener('pointerdown', zu);
      window.removeEventListener('resize', breiter);
    },
  };
}

export async function papierkorb(): Promise<Ansicht> {
  const korb = (await alleSeiten()).filter((s) => s.geloescht);
  zeigeBereich('Physik');
  const waehlen = knopf('still', 'Auswählen', null, () => waehler.an());
  const { seite, haupt } = unterseite('Papierkorb', '#/', 'Start', korb.length ? [waehlen] : []);
  const waehler = auswahl(seite, korbKnoepfe);
  const bilder: Array<() => void> = [];
  haupt.append(korb.length ? gitter(korb, bilder) : leer('Der Papierkorb ist leer.'));
  app.replaceChildren(seite);
  document.title = 'Papierkorb';
  for (const b of bilder) b();
  return { raeumeAuf: waehler.aus };
}

/* ---------- Umschläge ---------- */

function regal(was: Array<Heft | Ordner>, o?: Ordner): HTMLElement {
  const g = mach('div', 'regal');
  for (const h of was) g.append(h.art === 'heft' ? umschlag(h) : mappe(h));
  const neu = mach('button', 'umschlag neu-heft');
  const d = mach('div', 'deckel');
  d.append(icon('plus'), mach('span', '', 'Neues Heft'));
  neu.append(d);
  neu.onclick = () => dialog(undefined, o);
  g.append(neu);
  return g;
}

/** Der Umschlag eines Hefts. Auf dem Schild steht der Name in der gewählten Handschrift. */
function umschlag(h: Heft): HTMLElement {
  const a = mach('a', 'umschlag');
  a.href = `#/heft/${h.id}`;
  a.setAttribute('aria-label', t(h.name));
  const d = mach('div', 'deckel');
  d.dataset.wachs = `#/heft/${h.id}`;
  d.dataset.farbe = String(h.farbe % 4);
  d.append(schild(h.name), ...zeichen(h.fach));
  if (letztesHeft()?.id === h.id) d.append(mach('i', 'lesezeichen'));
  a.append(d);
  if (h.durch) {
    d.classList.add('durch');
    let auf = false;
    a.onclick = (e) => {
      if (e.metaKey || e.ctrlKey) return;
      e.preventDefault();
      if (auf) return;
      auf = true;
      window.setTimeout(() => (auf = false), 800);
      void schlageHeftAuf(h, (id) => (d.dataset.wachs = `#/seite/${id}`));
    };
  }
  merkeSache(a, { regal: h });
  return a;
}
function mappe(o: Ordner): HTMLElement {
  const a = mach('a', 'umschlag mappe');
  a.href = `#/ordner/${o.id}`;
  a.setAttribute('aria-label', t(o.name));
  const d = mach('div', 'deckel');
  d.append(mach('i', 'ruecken'));
  for (const h of hefte().filter((q) => q.ordner === o.id).slice(0, 2)) {
    const i = mach('i', 'drin');
    i.dataset.farbe = String(h.farbe % 4);
    d.append(i);
  }
  const vorn = mach('div', 'vorn');
  vorn.append(schild(o.name));
  d.append(vorn);
  a.append(d);
  merkeSache(a, { regal: o });
  return a;
}
function schild(name: string): HTMLElement {
  const s = mach('div', 'schild');
  s.append(hand(name, 24, 118, true));
  return s;
}
/** Eine kleine Tintenzeichnung verrät das Fach. */
const ZEICHEN: Record<Gebiet, string> = { Physik: 'M3 20C8 4 14 4 19.5 20S31 36 36.500 20 48 4 53 20', Mathe: 'M6 5C12 46 32 46 38 5M2 33.500 47 33M22 39 21.500 3', '': '' };
function zeichen(fach: Gebiet): Node[] {
  if (!fach) return [];
  const b = mach('template');
  b.innerHTML = `<svg class="zeichen" viewBox="0 0 56 42" aria-hidden="true"><path d="${ZEICHEN[fach]}"/></svg>`;
  return [b.content.firstElementChild!];
}
function aendern(h: Heft | Ordner): HTMLElement {
  const b = knopf('still nur-icon', '', 'pencil-simple', () => dialog(h));
  b.setAttribute('aria-label', h.art === 'heft' ? 'Heft ändern' : 'Ordner ändern');
  return b;
}

/* ---------- Anlegen und ändern ---------- */

/** Aus dem Namen wird das Fach vorgeschlagen. Wer selbst wählt, behält recht. */
export function rateFach(name: string): Gebiet {
  if (/mathe|math|analysis|algebra|geometri|stochasti|statisti|calculus|vektor|funktion/i.test(name)) return 'Mathe';
  if (/physi|mechani|elektr|optik|optic|quant|thermo|wärme|atom|kinemat|dynami/i.test(name)) return 'Physik';
  return '';
}

function wahl<T extends string>(name: string, was: ReadonlyArray<readonly [T, string]>, jetzt: T, nimm: (w: T) => void): HTMLElement {
  const g = mach('div', 'wahl');
  g.setAttribute('role', 'radiogroup');
  g.setAttribute('aria-label', name);
  for (const [w, text] of was) {
    const b = mach('button', '', text);
    b.dataset.wert = w;
    b.setAttribute('role', 'radio');
    b.onclick = () => {
      waehle(g, w);
      nimm(w);
    };
    g.append(b);
  }
  waehle(g, jetzt);
  return g;
}
function zeile(name: string, was: Node): HTMLElement {
  const z = mach('div', 'dialog-zeile');
  z.append(mach('span', '', name), was);
  return z;
}

/** Ein Fenster für alles: Name, Fach, Umschlag und Ordner. */
function dialog(alt?: Heft | Ordner, drin?: Ordner): void {
  const d = mach('dialog', 'dialog');
  const jetzt = Date.now();
  const neuesHeft = (): Heft => ({ id: `heft-${neueId()}`, art: 'heft', durch: true, name: '', fach: drin?.fach ?? '', farbe: hefte().length % 4, ...(drin ? { ordner: drin.id } : {}), erstellt: jetzt, geaendert: jetzt });
  let h: Heft | Ordner = alt ? { ...alt } : neuesHeft();
  let selbst = Boolean(alt || drin?.fach);
  const zu = (): void => {
    d.close();
    d.remove();
  };
  const form = mach('form');
  form.method = 'dialog';
  const ein = mach('input', 'feld');
  ein.value = alt ? t(alt.name) : '';
  ein.maxLength = 40;
  ein.placeholder = 'Name';
  ein.autocomplete = 'off';
  ein.setAttribute('aria-label', 'Name');
  const rest = mach('div', 'dialog-rest');
  let faecher: HTMLElement;
  const zeige = (): void => {
    faecher = wahl('Fach', [['Physik', 'Physik'], ['Mathe', 'Mathe'], ['', 'Kein Fach']] as const, h.fach, (w) => {
      h.fach = w;
      selbst = true;
    });
    rest.replaceChildren(zeile('Fach', faecher));
    if (h.art !== 'heft') return;
    const heft = h;
    const farbe = mach('div', 'farbwahl');
    farbe.setAttribute('role', 'radiogroup');
    farbe.setAttribute('aria-label', 'Umschlag');
    for (const [i, name] of ['Weiß', 'Grau', 'Graphit', 'Tinte'].entries()) {
      const b = mach('button');
      b.dataset.farbe = String(i);
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-label', name);
      b.setAttribute('aria-checked', String(heft.farbe % 4 === i));
      b.onclick = () => {
        heft.farbe = i;
        for (const q of farbe.children) q.setAttribute('aria-checked', String(q === b));
      };
      farbe.append(b);
    }
    rest.append(zeile('Umschlag', farbe));
    if (ordner().length) rest.append(zeile('Ordner', wahl('Ordner', [['', 'Kein Ordner'], ...ordner().map((o) => [o.id, o.name] as const)], heft.ordner ?? '', (w) => (heft.ordner = w || undefined))));
  };
  ein.oninput = () => {
    if (selbst) return;
    h.fach = rateFach(ein.value);
    waehle(faecher, h.fach);
  };
  const arten = [['heft', 'Heft'], ['lose', 'Lose Blätter'], ['ordner', 'Ordner']] as const;
  if (alt || drin) form.append(ueberschrift('h2', alt ? (alt.art === 'heft' ? 'Heft ändern' : 'Ordner ändern') : 'Neues Heft', 24));
  if (h.art === 'heft')
    form.append(
      wahl('Art', arten.slice(0, alt || drin ? 2 : 3), h.durch ? 'heft' : 'lose', (w) => {
        if (w === 'ordner') h = { id: `ordner-${neueId()}`, art: 'ordner', name: '', fach: h.fach, erstellt: jetzt, geaendert: jetzt };
        else {
          if (h.art !== 'heft') h = { ...neuesHeft(), fach: h.fach };
          h.durch = w === 'heft' || undefined;
        }
        zeige();
      })
    );
  form.append(ein, rest);
  zeige();
  const unten = mach('div', 'dialog-knoepfe');
  if (alt)
    unten.append(
      haltKnopf('Löschen', 'trash', () => {
        zu();
        void loesche([{ regal: alt }], '#/');
      })
    );
  const fertig = mach('button', 'knopf dunkel', alt ? 'Fertig' : 'Anlegen');
  fertig.type = 'submit';
  unten.append(mach('i'), knopf('still', 'Abbrechen', null, zu), fertig);
  form.append(unten);
  form.onsubmit = (e) => {
    e.preventDefault();
    const name = ein.value.trim();
    if (!name) return schuettle(ein);
    // Wer den vorgegebenen Namen nicht anfasst, behält ihn auch in der anderen Sprache
    h.name = alt && name === t(alt.name) ? alt.name : name;
    h.geaendert = Date.now();
    legeInsRegal(h);
    zu();
    if (alt) gehe(location.hash || '#/');
    else if (h.art === 'ordner') gehe(`#/ordner/${h.id}`);
    else if (h.durch) void schlageHeftAuf(h);
    else gehe(`#/heft/${h.id}`);
  };
  d.append(form);
  d.addEventListener('cancel', () => d.remove());
  d.addEventListener('pointerdown', (e) => e.target === d && zu());
  document.body.append(d);
  d.showModal();
  if (!alt) ein.focus();
}

/** Eine Seite in ein anderes Heft legen. */
export function verschiebe(s: Seite, tu: (h: Heft) => void): void {
  const d = mach('dialog', 'dialog');
  const zu = (): void => {
    d.close();
    d.remove();
  };
  const liste = mach('div', 'gruppe');
  for (const h of hefte()) {
    const b = mach('button', 'eintrag');
    b.append(mach('span', '', h.name), ...(h.id === s.heft ? [icon('check')] : []));
    b.onclick = () => {
      zu();
      if (h.id !== s.heft) tu(h);
    };
    liste.append(b);
  }
  d.append(ueberschrift('h2', 'In welches Heft?', 24), liste);
  d.addEventListener('cancel', () => d.remove());
  d.addEventListener('pointerdown', (e) => e.target === d && zu());
  document.body.append(d);
  d.showModal();
}

/* ---------- Suchen ---------- */

/** Sucht in eigenen Seiten, auch in erkannter Handschrift, und in allem, was es zu lernen gibt. */
function findeAlles(w: string, da: Seite[], bilder: Array<() => void>): Node[] {
  const passt = (q: string): boolean => q.toLowerCase().includes(w);
  const aus: Node[] = [];
  const regalTreffer = [...ordner(), ...hefte()].filter((h) => passt(t(h.name)));
  if (regalTreffer.length) {
    const g = mach('div', 'regal');
    for (const h of regalTreffer) g.append(h.art === 'heft' ? umschlag(h) : mappe(h));
    aus.push(g);
  }
  const liste = mach('div', 'treffer');
  for (const k of KAPITEL.filter((q) => passt(q.name))) liste.append(verweis(`#/kapitel/${k.id}`, k.name, k.teile.map((q) => q.id)));
  for (const q of [...TEIL.values()].filter((z) => passt(`${z.titel} ${z.schritte.map((s) => s.frage).join(' ')}`)).slice(0, 8)) liste.append(verweis(adresse(q.id), q.titel, [q.id]));
  for (const q of THEMEN_ALLE.filter((z) => z.versuch && passt(z.name)).slice(0, 8)) liste.append(verweis(`#/thema/${q.id}`, q.name, q.blaetter.map((b) => b.id)));
  for (const u of [...UEBUNG.values()].filter((q) => passt(nameVon(q))).slice(0, 12)) liste.append(verweis(adresse(u.id), nameVon(u), [u.id]));
  const seiten = da.filter((s) => passt(`${titelVon(s)} ${s.aufgabe?.text ?? ''} ${s.text ?? ''} ${getippt(s)}`));
  if (seiten.length) aus.push(gitter(seiten, bilder));
  if (liste.childElementCount) aus.push(liste);
  return aus.length ? aus : [leer('Nichts gefunden.')];
}
