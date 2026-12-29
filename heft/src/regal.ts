import { nameVon, THEMEN_ALLE, UEBUNG } from './blaetter';
import { hand, icon, knopf, mach, melde, ueberschrift } from './dom';
import { gitter, leer, neueSeiteMenue, unterseite, verweis } from './heft';
import { type Ansicht, app, bereichVon, fachVon, farben, gehe, hefte, lage, lege, legeInsRegal, letztesHeft, merkeHeft, ordner, speicherFehler, zeigeBereich } from './lage';
import { adresse, KAPITEL, TEIL } from './lernen';
import { aufLinie, handWort, malePapier } from './malen';
import { appHinweis } from './netz';
import { haltKnopf, schuettle, waehle } from './regung';
import { machSchreibbar, passeAn } from './schreiben';
import { alleSeiten, neueId, sichereAlle } from './speicher';
import { t } from './sprache';
import { buendle } from './stapel';
import { zeichneStrich } from './tinte';
import { BREITE, type Gebiet, type Heft, KARO, type Ordner, RAND, type Seite, type Strich } from './typen';
import { tagName, titelVon } from './wiederholen';

/** Die Startseite ist ein Regal: Ordner und Hefte, sonst nichts. */
export async function start(): Promise<Ansicht> {
  const alle = (await alleSeiten()).filter((s) => !s.geloescht);
  zeigeBereich('Physik');
  const bilder: Array<() => void> = [];
  const seite = mach('div', 'start');
  const kopf = mach('header', 'start-kopf');
  const marke = mach('div', 'marke');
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
  app.replaceChildren(seite);
  document.title = 'Bogen';
  return {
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
  return {};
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
  const { seite, haupt } = unterseite(h.name, o && !o.geloescht ? `#/ordner/${o.id}` : '#/', o && !o.geloescht ? o.name : 'Start', [aendern(h), box]);
  const bilder: Array<() => void> = [];
  const papier = schreibblatt(h);
  papier.el.dataset.haupt = `#/heft/${id}`;
  haupt.append(papier.el);
  if (drin.length) haupt.append(gitter(buendle(drin), bilder, drin));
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
      papier.aus();
      document.removeEventListener('pointerdown', zu);
      window.removeEventListener('resize', breiter);
    },
  };
}

export async function papierkorb(): Promise<Ansicht> {
  const korb = (await alleSeiten()).filter((s) => s.geloescht);
  zeigeBereich('Physik');
  const { seite, haupt } = unterseite('Papierkorb', '#/', 'Start');
  const bilder: Array<() => void> = [];
  haupt.append(korb.length ? gitter(korb, bilder) : leer('Der Papierkorb ist leer.'));
  app.replaceChildren(seite);
  document.title = 'Papierkorb';
  for (const b of bilder) b();
  return {};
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
  const neuesHeft = (): Heft => ({ id: `heft-${neueId()}`, art: 'heft', name: '', fach: drin?.fach ?? '', farbe: hefte().length % 4, ...(drin ? { ordner: drin.id } : {}), erstellt: jetzt, geaendert: jetzt });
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
  if (!alt && !drin)
    form.append(
      wahl('Art', [['heft', 'Heft'], ['ordner', 'Ordner']] as const, 'heft', (w) => {
        const { fach } = h;
        h = w === 'heft' ? { ...neuesHeft(), fach } : { id: `ordner-${neueId()}`, art: 'ordner', name: '', fach, erstellt: jetzt, geaendert: jetzt };
        zeige();
      })
    );
  else form.append(ueberschrift('h2', alt ? (alt.art === 'heft' ? 'Heft ändern' : 'Ordner ändern') : 'Neues Heft', 24));
  form.append(ein, rest);
  zeige();
  const unten = mach('div', 'dialog-knoepfe');
  if (alt)
    unten.append(
      haltKnopf('Löschen', 'trash', () => {
        zu();
        void loesche(alt);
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
    gehe(alt ? location.hash || '#/' : h.art === 'heft' ? `#/heft/${h.id}` : `#/ordner/${h.id}`);
  };
  d.append(form);
  d.addEventListener('cancel', () => d.remove());
  d.addEventListener('pointerdown', (e) => e.target === d && zu());
  document.body.append(d);
  d.showModal();
  if (!alt) ein.focus();
}

/** Seiten eines gelöschten Hefts liegen 30 Tage im Papierkorb. Hefte eines gelöschten Ordners stehen wieder im Regal. */
async function loesche(h: Heft | Ordner): Promise<void> {
  const zeit = Date.now();
  let zurueck: () => Promise<unknown> = async () => undefined;
  if (h.art === 'heft') {
    const drin = (await alleSeiten()).filter((s) => s.heft === h.id && !s.geloescht);
    await sichereAlle(drin.map((s) => ({ ...s, geloescht: zeit }))).catch(speicherFehler);
    zurueck = () => sichereAlle(drin);
  } else {
    const drin = hefte().filter((q) => q.ordner === h.id);
    for (const q of drin) legeInsRegal({ ...q, ordner: undefined, geaendert: zeit });
    zurueck = async () => {
      for (const q of drin) legeInsRegal({ ...q, geaendert: Date.now() });
    };
  }
  legeInsRegal({ ...h, geloescht: zeit, geaendert: zeit });
  gehe('#/');
  melde(h.art === 'heft' ? 'Das Heft liegt 30 Tage im Papierkorb.' : 'Der Ordner ist weg, seine Hefte stehen im Regal.', {
    text: 'Zurückholen',
    tu: () => {
      legeInsRegal({ ...h, geloescht: undefined, geaendert: Date.now() });
      void zurueck().then(() => gehe('#/'));
    },
  });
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
  const seiten = da.filter((s) => passt(`${titelVon(s)} ${s.aufgabe?.text ?? ''} ${s.text ?? ''}`));
  if (seiten.length) aus.push(gitter(seiten, bilder));
  if (liste.childElementCount) aus.push(liste);
  return aus.length ? aus : [leer('Nichts gefunden.')];
}

/* ---------- Mitschreiben ---------- */

/** So lange darf der Stift ruhen, bevor das Blatt aufgeht. */
const RUHE = 420;

/** Ein echtes Stück Papier in echter Größe. Der erste Strich darauf ist schon der erste Strich der neuen Seite. */
function schreibblatt(h: Heft): { el: HTMLElement; stelle: () => void; aus: () => void } {
  const el = mach('div', 'schreibblatt');
  el.tabIndex = 0;
  el.setAttribute('role', 'button');
  el.setAttribute('aria-label', 'Mitschreiben');
  const grund = mach('canvas', 'grund');
  const frisch = mach('canvas', 'frisch');
  el.append(grund, frisch);
  const striche: Strich[] = [];
  let k = 1;
  let uhr = 0;
  let schonAuf = false;

  const male = (): void => {
    const f = farben();
    const c = grund.getContext('2d')!;
    malePapier(c, f, true, el.clientWidth / k, el.clientHeight / k, 0, h.fach === 'Mathe');
    aufLinie(c, handWort(tagName(Date.now()), 23), KARO, 2 * KARO, f.bleistift);
    if (!striche.length) aufLinie(c, handWort('Hier mitschreiben', 38, 3.4), RAND + KARO, 2 * KARO, f.rand);
    for (const s of striche) zeichneStrich(c, s, f);
  };
  const stelle = (): void => {
    if (!el.clientWidth) return;
    k = Math.min(1, (window.innerWidth - 24) / BREITE);
    for (const c of [grund, frisch]) passeAn(c, el.clientWidth / k, el.clientHeight / k, k);
    male();
  };
  const auf = (): void => {
    if (schonAuf) return;
    schonAuf = true;
    window.clearTimeout(uhr);
    // Das Blatt wächst in echter Größe, die Schrift bleibt dabei, wo sie ist
    void lege(fachVon(h), 'mitschrift', '', { dinge: striche, heft: h.id }, (id) => {
      el.dataset.wachs = `#/seite/${id}`;
      el.dataset.echt = '';
    }).finally(() => (schonAuf = false));
  };
  machSchreibbar(frisch, {
    skala: () => k,
    werkzeug: () => (lage.werkzeug === 'radierer' || lage.werkzeug === 'lasso' ? 'stift' : lage.werkzeug),
    farben,
    fertig: (s) => {
      striche.push(s);
      male();
      window.clearTimeout(uhr);
      uhr = window.setTimeout(auf, RUHE);
    },
    radiere: () => undefined,
    tipp: () => {
      if (striche.length) return false;
      auf();
      return true;
    },
  });
  // Wer noch schreibt, wird nicht unterbrochen
  el.addEventListener('pointerdown', () => window.clearTimeout(uhr));
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') auf();
  });
  return { el, stelle, aus: () => window.clearTimeout(uhr) };
}
