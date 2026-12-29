import { icon, knopf, mach, ueberschrift } from './dom';
import { gitter, importiere } from './heft';
import { fachVon, farben, gehe, hefte, heftFuer, imHeft, lage, lege } from './lage';
import { themenreihe } from './lernecke';
import { aufLinie, handWort, malePapier } from './malen';
import { machSchreibbar, passeAn } from './schreiben';
import { buendle } from './stapel';
import { zeichneStrich } from './tinte';
import { BREITE, type Heft, KARO, type Papier, papierVon, RAND, type Seite, type Strich } from './typen';
import { tagName } from './wiederholen';

/** Wo etwas hinkommt, das noch zu keinem Fach gehört. */
const zettelheft = (): Heft => heftFuer('Frei');
const lose = (): Heft | undefined => hefte().find((h) => !h.fach && !h.durch);

/** Ein Blatt zum Losschreiben, daneben das, was man beim Schreiben oft braucht. */
export function schreibtisch(): { el: HTMLElement; stelle: () => void; aus: () => void } {
  const el = mach('section', 'tisch');
  const papier = schreibblatt(zettelheft, papierVon({ fach: '', papier: lose()?.papier }), lose()?.name ?? 'Notizen');
  const griffe = mach('div', 'griffe');
  griffe.append(
    knopf('', 'Formeln', 'function', () => gehe('#/formeln')),
    knopf('', 'Versuche', 'atom', () => gehe('#/versuche')),
    knopf('', 'Importieren', 'download-simple', () => void importiere(zettelheft()))
  );
  el.append(papier.el, griffe);
  return { el, stelle: papier.stelle, aus: papier.aus };
}

/** Die letzten Seiten, gleich wieder zur Hand. Ist noch nichts geschrieben, liegt hier der Anfang vom Lernen. */
export function zuletzt(alle: Seite[], bilder: Array<() => void>): HTMLElement {
  const el = mach('section', 'zuletzt');
  const seiten = buendle(alle, imHeft).slice(0, 4);
  const kopf = mach('div', 'reihen-kopf');
  kopf.append(ueberschrift('h2', seiten.length ? 'Zuletzt' : 'Lernen', 26));
  if (!seiten.length) {
    const mehr = mach('a', 'mehr', 'Alle Themen');
    mehr.href = '#/lernen';
    mehr.append(icon('caret-right'));
    kopf.append(mehr);
  }
  el.append(kopf, seiten.length ? gitter(seiten, bilder, alle, 0.62) : themenreihe());
  return el;
}

/* ---------- Mitschreiben ---------- */

/** So lange darf der Stift ruhen, bevor das Blatt aufgeht. */
const RUHE = 420;

/** Ein echtes Stück Papier in echter Größe. Der erste Strich darauf ist schon der erste Strich der neuen Seite. */
export function schreibblatt(heft: () => Heft, papier: Papier, wohin = ''): { el: HTMLElement; stelle: () => void; aus: () => void } {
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
    malePapier(c, f, true, el.clientWidth / k, el.clientHeight / k, 0, papier);
    aufLinie(c, handWort(tagName(Date.now()), 23), KARO, 2 * KARO, f.bleistift);
    if (wohin) aufLinie(c, handWort(wohin, 19), KARO, 4 * KARO, f.neben);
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
    const h = heft();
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
