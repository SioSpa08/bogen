import { UEBUNG } from './blaetter';
import { icon, kaestchen, knopf, mach, ueberschrift } from './dom';
import { fehlerVon, fehlerzettel } from './fehler';
import { felder, leer, unterseite, verweis } from './heft';
import { type Ansicht, app, type Bereich, bereich, bereichVon, farben, gehe, lage, nacht, zeigeBereich } from './lage';
import { klausurZu } from './klausuren';
import { adresse, fehlerId, fehlerTeil, KAPITEL, type Kapitel, kapitelVon, kopfTeil, nameZu, rechenKapitel, TEIL, themaVon } from './lernen';
import { bereite, vorschau } from './malen';
import { offeneFragen } from './offeneFragen';
import { klausurKapitel, klausurWort, naechstes, tageBis } from './planen';
import { KURVE, ploppe, ruhig, schuettle } from './regung';
import { spaeter } from './schlange';
import { alleSeiten, sichereKlausur } from './speicher';
import type { Seite } from './typen';
import { dran, dranVon, tagIn, tagName, titelVon } from './wiederholen';

/** Die Lernecke: oben das Nächste, darunter die Karte aller Themen. Jede Reihe baut von links nach rechts aufeinander auf. */
export async function lernecke(): Promise<Ansicht> {
  const da = (await alleSeiten()).filter((s) => !s.geloescht);
  zeigeBereich('Physik');
  const bilder: Array<() => void> = [];
  const rest = mach('div', 'klausur-zeile');
  const { seite, haupt } = unterseite('Lernen', '#/', 'Start', [rest]);
  const karte = themenkarte(rest);
  haupt.classList.add('lernecke');
  haupt.append(weiterKarte(da, bilder));
  const fragen = offeneFragen(da, bilder);
  if (fragen) haupt.append(fragen);
  const schwach = wackelt();
  if (schwach) haupt.append(schwach);
  haupt.append(karte.el);
  const breiter = (): void => {
    for (const b of bilder) b();
  };
  window.addEventListener('resize', breiter);
  app.replaceChildren(seite);
  document.title = 'Lernen';
  breiter();
  return {
    hinweise: ['lernecke', [
      { an: '.weiter-karte', text: 'Hier liegt immer das Nächste. Was dran ist, merkt sich Bogen.' },
      { an: '.themenkarte', text: 'Jede Reihe baut aufeinander auf. Fang an, wo du gerade bist.' },
      { an: '.klausur-knopf', text: 'Steht eine Klausur an? Wähl den Tag und die Kapitel, dann übst du genau das.' },
      { an: '.offen-haken', text: 'Geklärt? Dann hak es ab. Ein Tipp auf die Zeile bringt dich zur Stelle im Heft.' },
    ]],
    raeumeAuf: () => {
      karte.aus();
      window.removeEventListener('resize', breiter);
    },
  };
}

/* ---------- Weiterlernen ---------- */

/** Was als Nächstes kommt, mit einem kleinen Bogen darüber. Antippen oder herunterziehen, dann geht es los. */
function weiterKarte(da: Seite[], bilder: Array<() => void>): HTMLElement {
  const karte = mach('article', 'weiter-karte');
  // Ist in einem Fach alles geschafft, geht es im anderen weiter
  const n = naechstes(da) ?? naechstes(da, undefined, bereich() === 'Mathe' ? 'Physik' : 'Mathe');
  if (!n) {
    karte.append(leer('Alles sitzt.'));
    return karte;
  }
  const bild = mach('div', 'heute-bild');
  const zeigeBlatt = (hole: () => Promise<Seite>): void => {
    const c = mach('canvas');
    c.setAttribute('aria-hidden', 'true');
    bild.append(c);
    let s: Promise<Seite> | null = null;
    bilder.push(() => {
      if (!c.clientWidth) return;
      s ??= hole();
      void s.then((q) => c.clientWidth && vorschau(c, q, c.clientWidth, c.clientHeight, farben()));
    });
  };
  let ziel: string;
  let titel: string;
  let wort = 'Lernen';
  if ('seite' in n) {
    ziel = `#/seite/${n.seite.id}${n.seite.pruefen ? '' : '/ueben'}`;
    bild.dataset.wachs = `#/seite/${n.seite.id}`;
    zeigeBlatt(() => bereite(n.seite).then(() => n.seite));
    titel = titelVon(n.seite);
    wort = n.seite.pruefen ? 'Prüfen' : 'Üben';
  } else {
    const { id } = n;
    ziel = adresse(id);
    bild.dataset.wachs = ziel;
    if (klausurZu(id) || rechenKapitel(id)) void import('./klausur').then((m) => m.vorschauBlatt(klausurZu(id)?.id ?? id)).then((b) => bild.prepend(b));
    else zeigeBlatt(() => import('./blattbau').then((m) => (fehlerTeil(id) ? m.baueTeil(fehlerzettel(fehlerTeil(id)!) ?? fehlerTeil(id)!) : kopfTeil(id) ? m.baueKopf(kopfTeil(id)!) : TEIL.has(id) ? m.baueTeil(TEIL.get(id)!) : m.baue(UEBUNG.get(id)!, 3))));
    titel = nameZu(id);
    if (fehlerTeil(id)) wort = 'Fehler üben';
    else if (kopfTeil(id)) wort = 'Aus dem Kopf';
    else if (klausurZu(id)) wort = 'Klausuraufgabe';
    else if (lage.halbe.has(id)) wort = 'Weiter';
    else if (lage.staende.has(id)) wort = 'Üben';
  }
  const los = (): void => gehe(ziel);
  bild.append(kleinerBogen(los));

  const text = mach('div', 'weiter-text');
  const worte = mach('div', 'weiter-worte');
  const k = lage.klausur;
  const kapitel = 'id' in n ? kapitelVon(n.id) : undefined;
  const drueber = k && klausurKapitel().length ? klausurWort(tageBis(k.tag)) : kapitel?.name;
  if (drueber && drueber !== titel) worte.append(mach('span', 'neben', drueber));
  worte.append(ueberschrift('h2', titel, 27, 300));
  const offen = dran(da).length + dranVon(lage.staende.values()).length;
  if (offen) {
    const reihe = mach('div', 'felder');
    reihe.setAttribute('role', 'img');
    reihe.setAttribute('aria-label', offen === 1 ? 'Ein Blatt ist dran' : `${offen} Blätter sind dran`);
    for (let i = 0; i < Math.min(offen, 12); i++) reihe.append(kaestchen(0, true));
    worte.append(reihe);
  }
  text.append(worte, knopf('bernstein', wort, 'arrow-right', los));
  karte.append(bild, text);
  return karte;
}

function kleinerBogen(los: () => void): HTMLElement {
  const decke = mach('div', 'heute-bogen');
  decke.append(mach('i'));
  let von = Number.NaN;
  let weit = 0;
  decke.addEventListener('pointerdown', (e) => {
    von = e.clientY;
    weit = 0;
    decke.setPointerCapture(e.pointerId);
    decke.classList.remove('weich');
  });
  decke.addEventListener('pointermove', (e) => {
    if (Number.isNaN(von)) return;
    weit = Math.max(0, e.clientY - von);
    decke.style.transform = `translateY(${weit}px)`;
  });
  decke.addEventListener('pointerup', () => {
    if (Number.isNaN(von)) return;
    von = Number.NaN;
    if (weit < 6 || weit > decke.clientHeight * 0.35) los();
    else {
      if (!ruhig()) decke.classList.add('weich');
      decke.style.transform = '';
    }
  });
  decke.addEventListener('pointercancel', () => {
    von = Number.NaN;
    decke.style.transform = '';
  });
  return decke;
}

/* ---------- Was noch wackelt ---------- */

/** Wo beim Prüfen und Üben am meisten offen blieb. Gezählt, nicht geschätzt. */
function wackelt(): HTMLElement | null {
  const teile = [...TEIL.values()].map((t) => ({ t, n: fehlerVon(t).length })).filter((q) => q.n);
  if (!teile.length) return null;
  const el = mach('section', 'wackelt');
  const liste = mach('div', 'gruppe');
  for (const { t, n } of teile.sort((a, b) => b.n - a.n).slice(0, 3)) liste.append(verweis(adresse(fehlerId(t)), t.titel, [fehlerId(t)], 640, `${n} offen`));
  el.append(ueberschrift('h2', 'Wackelt noch', 26), liste);
  return el;
}

/* ---------- Themenkarte ---------- */

/** Alle Kapitel nach Themen. Für eine Klausur tippt man hier an, was drankommt. */
function themenkarte(rest: HTMLElement): { el: HTMLElement; aus: () => void } {
  const el = mach('div', 'themenkarte');
  const blick = new IntersectionObserver((da) => {
    for (const q of da) {
      if (!q.isIntersecting) continue;
      blick.unobserve(q.target);
      zeigeMini(q.target as HTMLElement);
    }
  }, { rootMargin: '300px' });
  let gewaehlt: Set<string> | null = null;
  const n = naechstes();
  const hier = n && 'id' in n ? kapitelVon(n.id) : undefined;
  const karten = KAPITEL.map((k) => {
    const a = kapitelKarte(k, blick, k === hier);
    a.addEventListener('click', (e) => {
      if (!gewaehlt) return;
      e.preventDefault();
      if (!gewaehlt.delete(k.id)) gewaehlt.add(k.id);
      a.setAttribute('aria-pressed', String(gewaehlt.has(k.id)));
      ploppe(a.querySelector('.haken'));
    });
    return [k, a] as const;
  });
  // Womit man zuletzt gelernt hat, steht oben
  const beide: Bereich[] = bereich() === 'Mathe' ? ['Mathe', 'Physik'] : ['Physik', 'Mathe'];
  for (const b of beide) {
    const g = mach('section', 'fachteil');
    g.append(ueberschrift('h2', b, 26));
    const hierher = karten.filter(([k]) => bereichVon(k.fach) === b);
    for (const name of new Set(hierher.map(([k]) => themaVon(k)))) {
      const reihe = mach('div', 'themenreihe');
      reihe.setAttribute('role', 'group');
      reihe.setAttribute('aria-label', name);
      const weg = mach('div', 'themenweg');
      weg.append(...hierher.filter(([k]) => themaVon(k) === name).map(([, a]) => a));
      reihe.append(mach('h3', '', name), weg);
      g.append(reihe);
    }
    el.append(g);
  }

  const zeigeKlausur = (): void => {
    gewaehlt = null;
    el.classList.remove('waehlt');
    for (const [k, a] of karten) {
      a.removeAttribute('aria-pressed');
      a.classList.toggle('in-klausur', klausurKapitel().includes(k));
    }
    const k = lage.klausur && klausurKapitel().length ? lage.klausur : undefined;
    rest.replaceChildren(knopf('klausur-knopf', k ? klausurWort(tageBis(k.tag)) : 'Klausur', 'exam', plane));
  };
  const plane = (): void => {
    const alt = klausurKapitel().length ? lage.klausur : undefined;
    gewaehlt = new Set(alt?.kapitel);
    el.classList.add('waehlt');
    for (const [k, a] of karten) a.setAttribute('aria-pressed', String(gewaehlt.has(k.id)));
    const tag = tagWahl(alt ? Math.max(0, tageBis(alt.tag)) : 7);
    const sichern = (neu: typeof lage.klausur): void => {
      lage.klausur = neu;
      void sichereKlausur(neu).then(() => gehe('#/lernen'));
    };
    const ab = knopf('still', alt ? 'Löschen' : 'Abbrechen', null, () => (alt ? sichern(undefined) : zeigeKlausur()));
    const ok = knopf('dunkel', 'Fertig', 'check', () => {
      if (gewaehlt?.size) sichern({ id: 'klausur', tag: tagIn(tag.tage()), kapitel: KAPITEL.filter((k) => gewaehlt!.has(k.id)).map((k) => k.id) });
      else schuettle(el);
    });
    rest.replaceChildren(tag.el, ab, ok);
    if (!ruhig()) rest.animate([{ opacity: 0, transform: 'translateX(8px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: KURVE });
  };
  zeigeKlausur();
  return { el, aus: () => blick.disconnect() };
}

/** Der Tag der Klausur: antippen für einen Tag, halten für viele. */
function tagWahl(start: number): { el: HTMLElement; tage: () => number } {
  let n = start;
  const el = mach('div', 'tagwahl');
  const wort = mach('output');
  const zeige = (): void => wort.replaceChildren(mach('strong', '', tagName(Date.now() + n * 864e5)), mach('span', 'neben', n === 0 ? 'heute' : n === 1 ? 'morgen' : `in ${n} Tagen`));
  const taste = (name: string, bild: string, r: number): HTMLElement => {
    const b = knopf('still nur-icon', '', bild, () => undefined);
    b.setAttribute('aria-label', name);
    let uhr = 0;
    const tu = (): void => {
      n = Math.min(120, Math.max(0, n + r));
      zeige();
    };
    b.addEventListener('pointerdown', () => {
      tu();
      uhr = window.setTimeout(() => (uhr = window.setInterval(tu, 90)), 420);
    });
    for (const w of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(w, () => window.clearInterval(uhr));
    b.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && tu());
    return b;
  };
  zeige();
  el.append(taste('Einen Tag früher', 'minus', -1), wort, taste('Einen Tag später', 'plus', 1));
  return { el, tage: () => n };
}

/** Womit man anfangen kann: die Reihe, in der es weitergeht. */
export function themenreihe(): HTMLElement {
  const el = mach('div', 'themenweg');
  const blick = new IntersectionObserver((da) => {
    for (const q of da) if (q.isIntersecting) {
      blick.unobserve(q.target);
      zeigeMini(q.target as HTMLElement);
    }
  });
  const n = naechstes();
  const hier = (n && 'id' in n ? kapitelVon(n.id) : undefined) ?? KAPITEL[0];
  const ab = KAPITEL.filter((k) => bereichVon(k.fach) === bereichVon(hier.fach));
  const i = Math.max(0, Math.min(ab.indexOf(hier), ab.length - 6));
  el.append(...ab.slice(i, i + 6).map((k) => kapitelKarte(k, blick, k === hier)));
  return el;
}

function kapitelKarte(k: Kapitel, blick: IntersectionObserver, hier: boolean): HTMLAnchorElement {
  const a = mach('a', 'thema-karte');
  a.href = `#/kapitel/${k.id}`;
  const bild = mach('div', `thema-klein${hier ? ' hier' : ''}`);
  bild.dataset.wachs = `#/kapitel/${k.id}`;
  bild.dataset.id = k.teile[0].versuche[0];
  if (minis.has(`${bild.dataset.id}|${nacht.matches}`)) zeigeMini(bild);
  else blick.observe(bild);
  const haken = mach('i', 'haken');
  haken.append(icon('check'));
  const rahmen = mach('div', 'bildrahmen');
  rahmen.append(bild);
  a.append(rahmen, haken, mach('span', 'thema-name', k.name), felder(k.teile.map((t) => t.id)));
  return a;
}
/** Fertige kleine Zeichnungen, hell und dunkel getrennt. */
const minis = new Map<string, HTMLCanvasElement>();
async function holeMini(id: string): Promise<HTMLCanvasElement | undefined> {
  const key = `${id}|${nacht.matches}`;
  if (!minis.has(key)) {
    const { mini } = await import('./versuchsbild');
    const c = await mini(id, nacht.matches, 260, 162).catch(() => null);
    if (c) minis.set(key, c);
  }
  return minis.get(key);
}
function kopiere(ort: HTMLElement, c: HTMLCanvasElement | undefined): void {
  if (!c) return;
  const kopie = mach('canvas');
  [kopie.width, kopie.height] = [c.width, c.height];
  kopie.getContext('2d')?.drawImage(c, 0, 0);
  ort.replaceChildren(kopie);
}
/** Kleine Zeichnung eines Versuchs. Gibt es sie schon, steht sie sofort da. */
export function zeigeMini(ort: HTMLElement): void {
  const id = ort.dataset.id!;
  const da = minis.get(`${id}|${nacht.matches}`);
  if (da) kopiere(ort, da);
  else spaeter(ort, () => holeMini(id).then((c) => kopiere(ort, c)));
}
/** In den Pausen auf der Startseite entsteht, was die Lernecke gleich zeigt. */
export function bereiteLerneckeVor(solange: Element): void {
  for (const k of KAPITEL) spaeter(solange, () => holeMini(k.teile[0].versuche[0]), false);
}
