import { hand, icon, kaestchen, knopf, mach, ueberschrift } from './dom';
import { ARTEN, nameVon, THEMEN_ALLE, UEBUNG } from './blaetter';
import { fehlerzettel } from './fehler';
import { felder, gitter, leer, neueSeiteMenue, verweis } from './heft';
import { type Ansicht, app, type Bereich, bereich, bereichVon, farben, gehe, lage, lege, letztesFach, merkeStufe, nacht, STUFEN, STUFENNAME, type Stufe, stufe, wechsleBereich, zeigeBereich } from './lage';
import { adresse, fehlerTeil, KAPITEL, type Kapitel, kapitelVon, kopfTeil, nameZu, TEIL, wegDurch } from './lernen';
import { aufLinie, bereite, handWort, malePapier, vorschau } from './malen';
import { klausurKapitel, klausurWort, naechstes, tageBis } from './planen';
import { KURVE, ploppe, ruhig, staffle, waehle, ZEIT } from './regung';
import { machSchreibbar, passeAn } from './schreiben';
import { alleSeiten, sichereKlausur } from './speicher';
import { buendle } from './stapel';
import { zeichneStrich } from './tinte';
import { BREITE, KARO, RAND, type Seite, type Strich } from './typen';
import { dran, dranVon, tagIn, tagName, titelVon } from './wiederholen';

/** Von hier geht alles los: links mitschreiben, rechts weiterlernen, darunter der ganze Weg und die eigenen Seiten. */
export async function start(): Promise<Ansicht> {
  const alle = (await alleSeiten()).filter((s) => !s.geloescht);
  const teil = bereich();
  const da = alle.filter((s) => bereichVon(s.fach) === teil);
  zeigeBereich(teil);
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
  kopf.append(marke, umschalter(teil), suche, rad);

  const inhalt = mach('main', 'start-inhalt');
  const treffer = mach('div', 'start-inhalt');
  treffer.hidden = true;
  seite.append(kopf, inhalt, treffer);

  const oben = mach('div', 'start-oben');
  const papier = schreibblatt();
  const karte = weiterKarte(da, bilder);
  oben.append(papier.el);
  if (karte) oben.append(karte);
  oben.classList.toggle('allein', !karte);
  const kapitel = KAPITEL.filter((k) => bereichVon(k.fach) === teil);
  const blaetter = kapitel.length ? arbeitsblaetter(teil) : null;
  const weg = blaetter ? lernweg(teil, blaetter.zeige) : null;
  inhalt.append(oben);

  const meine = mach('section', 'start-teil');
  const zeile = mach('header', 'start-zeile');
  const { box, zu } = neueSeiteMenue(letztesFach());
  const alleSehen = mach('a', 'knopf still', 'Alle');
  alleSehen.href = '#/seiten';
  alleSehen.setAttribute('aria-label', 'Alle Seiten');
  zeile.append(ueberschrift('h2', 'Meine Seiten', 28), alleSehen, box);
  meine.append(zeile, da.length ? gitter(buendle(da).slice(0, weg ? 4 : 12), bilder, da) : leer('Noch ist alles weiß.'));
  inhalt.append(meine);
  if (weg && blaetter) inhalt.append(weg.el, blaetter.el);

  ein.oninput = () => {
    const w = ein.value.toLowerCase().trim();
    inhalt.hidden = Boolean(w);
    treffer.hidden = !w;
    treffer.replaceChildren(...(w ? findeAlles(w, alle, bilder) : []));
    for (const b of bilder) b();
    if (!w) papier.stelle();
  };
  const breiter = (): void => {
    papier.stelle();
    for (const b of bilder) b();
  };
  document.addEventListener('pointerdown', zu);
  window.addEventListener('resize', breiter);
  app.replaceChildren(seite);
  document.title = 'Bogen';
  breiter();
  return {
    hinweise: ['start', [
      { an: '.schreibblatt', text: 'Im Unterricht: Schreib hier einfach los. Daraus wird sofort eine Seite.' },
      { an: '.weiter-karte', text: 'Zum Lernen: Hier liegt immer das Nächste. Was dran ist, merkt sich das Heft.' },
      { an: '.lernweg', text: 'Alle Kapitel deiner Stufe in der richtigen Reihenfolge. Oben wechselst du die Stufe.' },
      { an: '.klausur-knopf', text: 'Steht eine Klausur an? Trag den Tag und die Kapitel ein, dann übst du genau das.' },
    ]],
    raeumeAuf: () => {
      papier.aus();
      weg?.aus();
      document.removeEventListener('pointerdown', zu);
      window.removeEventListener('resize', breiter);
    },
  };
}

/** Sucht in eigenen Seiten, auch in erkannter Handschrift, und in allem, was es zu lernen gibt. */
function findeAlles(w: string, da: Seite[], bilder: Array<() => void>): Node[] {
  const passt = (t: string): boolean => t.toLowerCase().includes(w);
  const aus: Node[] = [];
  const liste = mach('div', 'treffer');
  for (const k of KAPITEL.filter((q) => passt(q.name))) liste.append(verweis(`#/kapitel/${k.id}`, k.name, k.teile.map((t) => t.id)));
  for (const t of [...TEIL.values()].filter((q) => passt(`${q.titel} ${q.schritte.map((s) => s.frage).join(' ')}`)).slice(0, 8)) liste.append(verweis(adresse(t.id), t.titel, [t.id]));
  for (const t of THEMEN_ALLE.filter((q) => q.versuch && passt(q.name)).slice(0, 8)) liste.append(verweis(`#/thema/${t.id}`, t.name, t.blaetter.map((b) => b.id)));
  for (const u of [...UEBUNG.values()].filter((q) => passt(nameVon(q))).slice(0, 12)) liste.append(verweis(adresse(u.id), nameVon(u), [u.id]));
  const seiten = da.filter((s) => passt(`${titelVon(s)} ${s.fach} ${s.aufgabe?.text ?? ''} ${s.text ?? ''}`));
  if (seiten.length) aus.push(gitter(seiten, bilder));
  if (liste.childElementCount) aus.push(liste);
  return aus.length ? aus : [leer('Nichts gefunden.')];
}

/** Physik oder Mathe. Beim Wechsel schiebt sich der andere Teil des Hefts herein. */
function umschalter(teil: Bereich): HTMLElement {
  const u = mach('div', 'umschalter');
  u.setAttribute('role', 'radiogroup');
  u.setAttribute('aria-label', 'Teil');
  for (const [i, b] of (['Physik', 'Mathe'] as const).entries()) {
    const k = mach('button');
    k.setAttribute('role', 'radio');
    k.setAttribute('aria-checked', String(b === teil));
    k.append(hand(b, 21));
    k.onclick = async () => {
      if (b === teil) return;
      wechsleBereich(b);
      const weit = i ? 1 : -1;
      if (!ruhig()) await document.querySelector('.start-inhalt')?.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateX(${-28 * weit}px)` }], { duration: 110, easing: 'ease-in', fill: 'forwards' }).finished;
      gehe('#/');
      if (ruhig()) return;
      // Erst wenn die neue Startseite steht
      const da = new MutationObserver(() => {
        da.disconnect();
        document.querySelector('.start-inhalt')?.animate([{ opacity: 0, transform: `translateX(${36 * weit}px)` }, { opacity: 1, transform: 'none' }], { duration: ZEIT.mittel, easing: KURVE });
      });
      da.observe(app, { childList: true });
    };
    u.append(k);
  }
  return u;
}

/* ---------- Mitschreiben ---------- */

/** So lange darf der Stift ruhen, bevor das Blatt aufgeht. */
const RUHE = 420;

/** Ein echtes Stück Papier in echter Größe. Der erste Strich darauf ist schon der erste Strich der neuen Seite. */
function schreibblatt(): { el: HTMLElement; stelle: () => void; aus: () => void } {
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
    malePapier(c, f, true, el.clientWidth / k, el.clientHeight / k, 0, bereich() === 'Mathe');
    aufLinie(c, handWort(tagName(Date.now()), 23), KARO, 2 * KARO, f.bleistift);
    if (!striche.length) {
      const [t, platz] = ['Hier mitschreiben', el.clientWidth / k - RAND - 2 * KARO];
      const s = handWort(t, 38, 3.4);
      aufLinie(c, s.w > platz ? handWort(t, Math.floor((38 * platz) / s.w), 3) : s, RAND + KARO, 2 * KARO, f.rand);
    }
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
    void lege(letztesFach(), 'mitschrift', '', { dinge: striche }, (id) => {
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

/* ---------- Weiterlernen ---------- */

/** Was als Nächstes kommt, mit einem kleinen Bogen darüber. Antippen oder herunterziehen, dann geht es los. */
function weiterKarte(da: Seite[], bilder: Array<() => void>): HTMLElement | null {
  const karte = mach('article', 'weiter-karte');
  const n = naechstes(da);
  if (n && 'id' in n && !stufe() && !lage.staende.size && !lage.halbe.size && !lage.klausur) return ersteFrage(karte);
  if (!n) {
    // Solange es hier noch nichts zu lernen gibt, gehört der ganze Platz dem Papier
    if (!KAPITEL.some((k) => bereichVon(k.fach) === bereich())) return null;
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
    zeigeBlatt(() => import('./blattbau').then((m) => (fehlerTeil(id) ? m.baueTeil(fehlerzettel(fehlerTeil(id)!) ?? fehlerTeil(id)!) : kopfTeil(id) ? m.baueKopf(kopfTeil(id)!) : TEIL.has(id) ? m.baueTeil(TEIL.get(id)!) : m.baue(UEBUNG.get(id)!, 3))));
    titel = nameZu(id);
    if (fehlerTeil(id)) wort = 'Fehler üben';
    else if (kopfTeil(id)) wort = 'Aus dem Kopf';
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

/** Beim allerersten Mal eine einzige Frage. Danach liegt hier gleich das passende erste Blatt. */
function ersteFrage(karte: HTMLElement): HTMLElement {
  karte.classList.add('erste-frage');
  const wahl = mach('div', 'stufenwahl');
  for (const s of STUFEN) {
    const b = mach('button');
    b.append(hand(STUFENNAME[s], 28));
    b.setAttribute('aria-label', STUFENNAME[s]);
    b.onclick = () => {
      merkeStufe(s);
      ploppe(b.firstElementChild);
      window.setTimeout(() => gehe('#/'), ruhig() ? 0 : 180);
    };
    wahl.append(b);
  }
  karte.append(ueberschrift('h2', 'Wo bist du gerade?', 30), wahl);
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

/* ---------- Lernweg ---------- */

/** Alle Kapitel der Reihe nach. Für eine Klausur tippt man hier an, was drankommt. */
function lernweg(teil: Bereich, blaetterFuer: (s: Stufe) => void): { el: HTMLElement; aus: () => void } {
  const el = mach('section', 'start-teil lernweg');
  const zeile = mach('header', 'start-zeile');
  const gruppen = mach('div', 'lernweg-gruppen');
  const rest = mach('div', 'klausur-zeile');
  const stufen = mach('div', 'wahl stufen');
  stufen.setAttribute('role', 'radiogroup');
  stufen.setAttribute('aria-label', 'Stufe');
  zeile.append(ueberschrift('h2', 'Lernweg', 28), stufen, rest);
  el.append(zeile, gruppen);
  const blick = new IntersectionObserver((da) => {
    for (const q of da) {
      if (!q.isIntersecting) continue;
      blick.unobserve(q.target);
      void zeigeMini(q.target as HTMLElement);
    }
  }, { rootMargin: '300px' });

  let gewaehlt: Set<string> | null = null;
  const n = naechstes();
  const hier = n && 'id' in n ? kapitelVon(n.id) : undefined;
  const karten = KAPITEL.filter((k) => bereichVon(k.fach) === teil).map((k) => {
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
  const reihen = new Map<Stufe, HTMLElement>();
  for (const st of STUFEN) {
    const g = mach('div', 'themen');
    g.append(
      ...karten.filter(([k]) => k.stufe === st).map(([k, a]) => {
        const spalte = mach('div', 'kapitel-spalte');
        spalte.append(a, themenVon(k));
        return spalte;
      })
    );
    if (!g.childElementCount) continue;
    reihen.set(st, g);
    gruppen.append(g);
  }
  // Immer nur eine Stufe, sonst steht man vor 18 Kapiteln
  const zeigeStufe = (st: Stufe, neu = false): void => {
    const da = reihen.has(st) ? st : [...reihen.keys()][0];
    const alt = [...reihen].findIndex(([, g]) => !g.hidden);
    for (const [q, g] of reihen) g.hidden = q !== da;
    waehle(stufen, da);
    blaetterFuer(da);
    const weit = [...reihen.keys()].indexOf(da) > alt ? 1 : -1;
    if (neu) staffle(reihen.get(da)!.children, 26 * weit, 0);
  };
  for (const st of reihen.keys()) {
    const b = mach('button');
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-label', STUFENNAME[st]);
    b.dataset.wert = st;
    b.append(hand(STUFENNAME[st], 20));
    b.onclick = () => {
      merkeStufe(st);
      zeigeStufe(st, true);
    };
    stufen.append(b);
  }
  zeigeStufe(stufe() ?? hier?.stufe ?? 'EF');

  const zeigeKlausur = (): void => {
    gewaehlt = null;
    el.classList.remove('waehlt');
    for (const [k, a] of karten) {
      a.removeAttribute('aria-pressed');
      a.classList.toggle('in-klausur', klausurKapitel().includes(k));
    }
    const k = lage.klausur && klausurKapitel().length ? lage.klausur : undefined;
    const b = knopf('klausur-knopf', k ? klausurWort(tageBis(k.tag)) : 'Klausur', 'exam', plane);
    rest.replaceChildren(b);
  };
  const plane = (): void => {
    const alt = klausurKapitel().length ? lage.klausur : undefined;
    gewaehlt = new Set(alt?.kapitel);
    el.classList.add('waehlt');
    for (const [k, a] of karten) a.setAttribute('aria-pressed', String(gewaehlt.has(k.id)));
    const tag = mach('input', 'tagwahl');
    tag.type = 'date';
    tag.min = tagIn(0);
    tag.value = alt?.tag ?? tagIn(7);
    tag.setAttribute('aria-label', 'Tag der Klausur');
    const sichern = (neu: typeof lage.klausur): void => {
      lage.klausur = neu;
      void sichereKlausur(neu).then(() => gehe('#/'));
    };
    const ab = knopf('still', alt ? 'Löschen' : 'Abbrechen', null, () => (alt ? sichern(undefined) : zeigeKlausur()));
    const ok = knopf('dunkel', 'Fertig', 'check', () => {
      if (gewaehlt?.size && tag.value >= tagIn(0)) sichern({ id: 'klausur', tag: tag.value, kapitel: KAPITEL.filter((k) => gewaehlt!.has(k.id)).map((k) => k.id) });
      else gruppen.animate([0, -7, 6, -4, 2, 0].map((x) => ({ translate: `${x}px 0` })), { duration: ruhig() ? 0 : 340 });
    });
    rest.replaceChildren(tag, ab, ok);
    if (!ruhig()) rest.animate([{ opacity: 0, transform: 'translateX(8px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: KURVE });
  };
  zeigeKlausur();
  return { el, aus: () => blick.disconnect() };
}

/** Die Themen eines Kapitels, jedes führt gleich zu seinem Lernzettel. */
function themenVon(k: Kapitel): HTMLElement {
  const l = mach('div', 'themen-liste');
  for (const t of k.teile) {
    const a = mach('a');
    a.href = adresse(t.id);
    if (t.titel.includes('$')) a.append(hand(t.titel, 18, 180));
    else a.textContent = t.titel;
    l.append(a);
  }
  return l;
}

/** Alle Arbeitsblätter einer Stufe, nach Kapiteln. Zuerst steht das Kapitel da, in dem man gerade ist. */
function arbeitsblaetter(teil: Bereich): { el: HTMLElement; zeige: (s: Stufe) => void } {
  const el = mach('section', 'start-teil');
  const n = naechstes();
  const hier = n && 'id' in n ? kapitelVon(n.id) : undefined;
  const wahl = mach('div', 'wahl kapitelwahl');
  wahl.setAttribute('role', 'radiogroup');
  wahl.setAttribute('aria-label', 'Kapitel');
  const liste = mach('div', 'treffer blatt-raster');
  const zeigeKapitel = (k: Kapitel, neu = false): void => {
    waehle(wahl, k.id);
    liste.replaceChildren(...wegDurch(k).filter((id) => UEBUNG.has(id)).map((id) => verweis(adresse(id), nameZu(id), [id], 320, ARTEN[UEBUNG.get(id)!.art])));
    if (neu) staffle(liste.children, 0, 8);
  };
  el.append(ueberschrift('h2', 'Arbeitsblätter', 28), wahl, liste);
  return {
    el,
    zeige: (s) => {
      const alle = KAPITEL.filter((k) => bereichVon(k.fach) === teil && k.stufe === s);
      wahl.replaceChildren(
        ...alle.map((k) => {
          const b = mach('button', '', k.name);
          b.dataset.wert = k.id;
          b.setAttribute('role', 'radio');
          b.onclick = () => zeigeKapitel(k, true);
          return b;
        })
      );
      zeigeKapitel(hier && alle.includes(hier) ? hier : alle[0]);
    },
  };
}

function kapitelKarte(k: Kapitel, blick: IntersectionObserver, hier: boolean): HTMLAnchorElement {
  const a = mach('a', 'thema-karte');
  a.href = `#/kapitel/${k.id}`;
  const bild = mach('div', `thema-klein${hier ? ' hier' : ''}`);
  bild.dataset.wachs = `#/kapitel/${k.id}`;
  bild.dataset.id = k.teile[0].versuche[0];
  blick.observe(bild);
  const haken = mach('i', 'haken');
  haken.append(icon('check'));
  a.append(bild, haken, hand(k.name, 20, 190), felder(k.teile.map((t) => t.id)));
  return a;
}
/** Kleine Zeichnung eines Versuchs, erst wenn sie zu sehen ist. */
export async function zeigeMini(ort: HTMLElement): Promise<void> {
  const { mini } = await import('./versuchsbild');
  const c = await mini(ort.dataset.id!, nacht.matches, 260, 162).catch(() => null);
  if (!c) return;
  const kopie = mach('canvas');
  kopie.width = c.width;
  kopie.height = c.height;
  kopie.getContext('2d')?.drawImage(c, 0, 0);
  ort.replaceChildren(kopie);
}
