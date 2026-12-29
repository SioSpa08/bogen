import { icon, knopf, mach } from './dom';
import { spuere } from './huelle';

/** Alle Bewegungen der App. Immer kurz, immer nur `transform` und `opacity`, und bei „Bewegung reduzieren“ gar nicht. */
export const KURVE = 'cubic-bezier(.22, 1, .36, 1)';
/** Vier Längen für alles, dieselben wie `--kurz` bis `--lang` in `stil.css`. Hinaus geht es immer schneller als hinein. */
export const ZEIT = { schnell: 160, kurz: 220, mittel: 280, lang: 360 } as const;
export const ruhig = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

interface Uebergang {
  ready: Promise<void>;
  finished: Promise<void>;
  skipTransition: () => void;
}
/** Regal 0, Ordner und Lernecke 1, Heft und Kapitel 2, ein einzelnes Blatt 3. */
export const tiefe = (wo: string): number => (/^#\/(seite|lernen|blatt|kopf|fehler|thema|klausur)\/./.test(wo) ? 3 : /^#\/(heft|kapitel|schrift)\b/.test(wo) ? 2 : /^#\/\w/.test(wo) ? 1 : 0);
let laeuft: Uebergang | null = null;
let rueckwaerts = false;
/** Der nächste Wechsel blättert eine Seite zurück. */
export const blaettereZurueck = (): void => void (rueckwaerts = true);
/** Steht dieselbe Seite zweimal da, wächst die, die man angetippt hat. */
let getippt: Element | null = null;
if (typeof document !== 'undefined') document.addEventListener('pointerdown', (e) => (getippt = (e.target as Element | null)?.closest('a, article, [data-wachs]') ?? null), { capture: true, passive: true });

/**
 * Wechselt die Ansicht. Was man antippt, wächst dabei zum ganzen Bildschirm und schrumpft beim Zurückgehen wieder an
 * seinen Platz. `data-wachs` steht an der kleinen Fassung, `data-haupt` an der großen, beide tragen dieselbe Adresse.
 */
export async function wechsle(von: string, nach: string, baue: () => Promise<void>): Promise<void> {
  const rueck = rueckwaerts;
  rueckwaerts = false;
  const starte = (document as unknown as { startViewTransition?: (f: () => Promise<void>) => Uebergang }).startViewTransition?.bind(document);
  if (!starte || ruhig() || document.hidden) return baue();
  const such = (art: 'wachs' | 'haupt', wo: string): HTMLElement | null => {
    const alle = [...document.querySelectorAll<HTMLElement>(`[data-${art}="${CSS.escape(wo)}"]`)];
    return alle.find((q) => getippt?.contains(q) || q.contains(getippt)) ?? alle[0] ?? null;
  };
  laeuft?.skipTransition();
  const start = such('wachs', nach) ?? such('haupt', von);
  // Tiefer hinein, wieder heraus oder von Blatt zu Blatt: Danach richtet sich, wohin sich der Rest bewegt
  const [a, b] = [tiefe(von), tiefe(nach)];
  document.documentElement.dataset.weg = b > a ? 'rein' : b < a ? 'raus' : 'quer';
  if (start) start.style.viewTransitionName = 'blatt';
  // Papier in echter Größe wird nicht gestreckt, nur weiter ausgerollt
  document.documentElement.classList.toggle('rueck', rueck);
  document.documentElement.classList.toggle('echt', start?.dataset.echt !== undefined);
  let ziel: HTMLElement | null = null;
  let fehler: unknown;
  const u = starte(async () => {
    try {
      await baue();
    } catch (e) {
      fehler = e;
    }
    if (start) start.style.viewTransitionName = '';
    ziel = such('haupt', nach) ?? such('wachs', von);
    if (ziel && start) ziel.style.viewTransitionName = 'blatt';
    // Zwei ganze Blätter hintereinander werden umgeblättert, nicht überblendet
    document.documentElement.classList.toggle('blaettern', Boolean(ziel && start?.dataset.haupt && ziel.dataset.haupt && a === 3 && b === 3));
  });
  laeuft = u;
  // Tippt man schnell weiter, wird die Bewegung abgebrochen. Das ist kein Fehler
  u.ready.catch(() => undefined);
  await u.finished.catch(() => undefined);
  if (ziel) (ziel as HTMLElement).style.viewTransitionName = '';
  if (laeuft === u) {
    laeuft = null;
    document.documentElement.classList.remove('blaettern');
  }
  if (fehler) throw fehler;
}

export function schuettle(e: Element): void {
  spuere('fehler');
  if (!ruhig()) e.animate([0, -7, 6, -4, 2, 0].map((x) => ({ translate: `${x}px 0` })), { duration: 340, easing: 'ease-out' });
}
/** Ein Symbol springt kurz auf, wenn man es einschaltet. */
export function ploppe(e: Element | null): void {
  if (e && !ruhig()) e.animate([{ scale: 0.72 }, { scale: 1.14, offset: 0.55 }, { scale: 1 }], { duration: 260, easing: KURVE });
}

/** Listen kommen nicht auf einen Schlag, sondern kurz nacheinander, von oben nach unten. */
export function staffle(teile: Iterable<Element>, x = 0, y = 12): void {
  if (ruhig()) return;
  for (const [i, e] of [...teile].slice(0, 14).entries()) e.animate([{ opacity: 0, transform: `translate(${x}px, ${y}px)` }, { opacity: 1, transform: 'none' }], { duration: ZEIT.mittel, delay: Math.min(i * 22, 176), easing: KURVE, fill: 'backwards' });
}

/** Schaltet in einer Gruppe um. Das helle Feld gleitet dabei vom alten zum neuen Knopf, statt zu springen. */
export function waehle(gruppe: HTMLElement, wert: string, merkmal = 'aria-checked'): void {
  const alle = [...gruppe.children] as HTMLElement[];
  const alt = alle.find((b) => b.getAttribute(merkmal) === 'true');
  const neu = alle.find((b) => b.dataset.wert === wert);
  for (const b of alle) b.setAttribute(merkmal, String(b === neu));
  if (neu) gleite(alt, neu);
}
export function gleite(alt: HTMLElement | undefined, neu: HTMLElement): void {
  if (!alt || alt === neu || ruhig() || !alt.offsetWidth) return;
  const weit = alt.offsetLeft + alt.offsetWidth / 2 - neu.offsetLeft - neu.offsetWidth / 2;
  neu.animate([{ transform: `translateX(${weit}px) scaleX(${alt.offsetWidth / neu.offsetWidth})` }, { transform: 'none' }], { duration: ZEIT.mittel, easing: KURVE, pseudoElement: '::before' });
}

/** Tauscht Bild und Wort auf einem Knopf, ohne dass es springt. */
export function beschrifte(b: HTMLElement, bild: string, text: string): void {
  const wort = b.querySelector('span');
  if (wort?.textContent === text) return;
  b.replaceChildren(icon(bild), mach('span', '', text));
  if (wort && !ruhig()) for (const e of b.children) e.animate([{ opacity: 0, transform: 'translateY(5px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: KURVE });
}

const breitGenug = (): boolean => window.innerWidth > 1000;
/** Leisten neben dem Papier gleiten herein und wieder hinaus. Hochkant kommen sie von unten. */
export function gleiteEin(e: HTMLElement): void {
  if (!ruhig()) e.animate([{ transform: breitGenug() ? 'translateX(100%)' : 'translateY(100%)' }, { transform: 'none' }], { duration: ZEIT.mittel, easing: KURVE });
}
export async function gleiteAus(e: HTMLElement): Promise<void> {
  if (!ruhig() && e.isConnected) await e.animate([{ transform: 'none' }, { transform: breitGenug() ? 'translateX(100%)' : 'translateY(100%)' }], { duration: ZEIT.schnell, easing: 'cubic-bezier(.5, 0, .75, .4)' }).finished.catch(() => undefined);
  e.remove();
}

const HALTEN = 1000;
/** Für alles, was sich nicht zurückholen lässt: gedrückt halten, bis der Knopf voll schraffiert ist. */
export function haltKnopf(text: string, bild: string, tu: () => void): HTMLButtonElement {
  const b = knopf('halten', '', bild, () => undefined);
  const wort = mach('span', '', text);
  const fuell = mach('i');
  b.append(wort);
  b.prepend(fuell);
  b.title = 'Gedrückt halten';
  let uhr = 0;
  let lief = 0;
  const an = (): void => {
    if (uhr) return;
    lief = performance.now();
    b.classList.add('haelt');
    uhr = window.setTimeout(() => {
      uhr = 0;
      b.classList.remove('haelt');
      spuere('fertig');
      tu();
    }, HALTEN);
  };
  const aus = (): void => {
    if (!uhr) return;
    window.clearTimeout(uhr);
    uhr = 0;
    b.classList.remove('haelt');
    if (performance.now() - lief < 350) {
      wort.textContent = 'Gedrückt halten';
      schuettle(b);
      window.setTimeout(() => (wort.textContent = text), 1600);
    }
  };
  let mitFinger = false;
  b.addEventListener('pointerdown', (e) => {
    mitFinger = true;
    b.setPointerCapture(e.pointerId);
    an();
  });
  for (const e of ['pointerup', 'pointercancel', 'blur'] as const) b.addEventListener(e, aus);
  b.addEventListener('contextmenu', (e) => e.preventDefault());
  b.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    mitFinger = true;
    an();
  });
  b.addEventListener('keyup', aus);
  // VoiceOver löst nur einen Klick aus und kann nicht halten
  b.addEventListener('click', () => {
    if (!mitFinger && window.confirm(`${text}? Das lässt sich nicht rückgängig machen.`)) tu();
    mitFinger = false;
  });
  return b;
}

/** Kringel, der sich dreht und am Ende zum Haken wird. */
export function kringel(): { el: SVGElement; fertig: () => void } {
  const NS = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  s.classList.add('kringel');
  // Nicht ganz rund und nicht ganz geschlossen, wie von Hand
  for (const d of ['M12.4 3.2C7 3.1 3.1 7 3.2 12.2 3.3 17.1 7.2 20.9 12.2 20.8 17 20.7 20.9 16.9 20.8 11.9 20.7 7.2 17 3.4 11.6 3.3', 'M7.6 12.6 10.9 15.7 16.6 8.8']) {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', d);
    p.setAttribute('pathLength', '1');
    s.append(p);
  }
  return { el: s, fertig: () => s.classList.add('fertig') };
}

/** Zeigt unten, dass etwas läuft, und danach, ob es geklappt hat. */
export async function arbeite<T>(text: string, tu: () => Promise<T>, fertig: string, fehler: string): Promise<T | undefined> {
  document.querySelector('.meldung')?.remove();
  const m = mach('div', 'meldung');
  m.setAttribute('role', 'status');
  const k = kringel();
  const wort = mach('span', '', text);
  m.append(k.el, wort);
  // Was sofort fertig ist, soll nicht erst flackern
  const zeig = window.setTimeout(() => document.body.append(m), 120);
  try {
    const e = await tu();
    window.clearTimeout(zeig);
    if (!m.isConnected) document.body.append(m);
    k.fertig();
    spuere('fertig');
    wort.textContent = fertig;
    window.setTimeout(() => geh(m), 2200);
    return e;
  } catch {
    window.clearTimeout(zeig);
    if (!m.isConnected) document.body.append(m);
    k.el.replaceWith(icon('x'));
    wort.textContent = fehler;
    schuettle(wort);
    window.setTimeout(() => geh(m), 6000);
    return undefined;
  }
}
/** Blendet aus und entfernt dann. */
export function geh(e: Element): void {
  if (!e.isConnected) return;
  if (ruhig()) {
    e.remove();
    return;
  }
  // Was gerade verschwindet, fängt keine Berührung mehr ab
  (e as HTMLElement).style.pointerEvents = 'none';
  e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' }).onfinish = () => e.remove();
}

/** Ändert sich der Inhalt einer Karte, wächst sie weich mit, statt auf die neue Größe zu springen. */
export function wachse(e: HTMLElement, tu: () => void): void {
  const [b, h] = [e.offsetWidth, e.offsetHeight];
  tu();
  const [neuB, neuH] = [e.offsetWidth, e.offsetHeight];
  if (ruhig() || !h || (b === neuB && h === neuH)) return;
  e.animate([{ width: `${b}px`, height: `${h}px`, overflow: 'clip' }, { width: `${neuB}px`, height: `${neuH}px`, overflow: 'clip' }], { duration: ZEIT.kurz, easing: KURVE });
}
