import { icon, knopf, mach, melde, ueberschrift } from './dom';
import { spuere } from './huelle';
import { farben, lage, speicherFehler } from './lage';
import { bereite, maleSeite } from './malen';
import { type Offen, offene, stelleFrage } from './offen';
import { KURVE, ruhig, ZEIT } from './regung';
import { holeSeite, sichere } from './speicher';
import { KARO, RAND, type Seite, type Strich } from './typen';
import { spanne, titelVon } from './wiederholen';

/** So viele stehen da, bevor man nach allen fragt. */
const ZUERST = 4;
const HOCH = 3.6 * KARO;

/** Sichert den Haken auf der Fassung, die gerade wirklich im Heft liegt. */
async function hake({ seite, frage }: Offen, wert: Strich['frage']): Promise<void> {
  const s = (await holeSeite(seite.id)) ?? seite;
  await sichere({ ...s, dinge: stelleFrage(s.dinge, frage, wert), geaendert: Date.now() });
}

/** Der Streifen Papier neben dem Kästchen. Steht rechts nichts, zeigt er, was links im Rand steht. */
function maleStreifen(c: HTMLCanvasElement, s: Seite, f: Strich): void {
  const [b, h] = [c.clientWidth, c.clientHeight];
  if (!b) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const k = h / HOCH;
  const [, y1, , y2] = spanne(f);
  const mitte = (y1 + y2) / 2;
  const rechts = s.dinge.some((d) => {
    const [x, o, , u] = d.t === 's' ? (d.frage ? [0, 0, 0, 0] : spanne(d)) : [d.x + 1, d.y, 0, d.y + d.h];
    return x > RAND - KARO / 2 && u > mitte - HOCH / 2 && o < mitte + HOCH / 2;
  });
  [c.width, c.height] = [Math.round(b * dpr), Math.round(h * dpr)];
  const q = c.getContext('2d')!;
  q.setTransform(k * dpr, 0, 0, k * dpr, -(rechts ? RAND + 2 : KARO / 2) * k * dpr, -(mitte - HOCH / 2) * k * dpr);
  // Gezeichnet wird nur, was auf den Streifen fällt
  const nah = s.dinge.filter((d) => {
    const [, o, , u] = d.t === 's' ? spanne(d) : [0, d.y, 0, d.y + d.h];
    return u > mitte - HOCH && o < mitte + HOCH;
  });
  maleSeite(q, { ...s, dinge: nah }, { farben: farben() });
}

/** Was man beim Schreiben nicht verstanden hat, gesammelt an einem Ort. Ohne offene Fragen gibt es den Abschnitt nicht. */
export function offeneFragen(seiten: readonly Seite[], bilder: Array<() => void>): HTMLElement | null {
  const alle = offene(seiten);
  if (!alle.length) return null;
  let ganz = false;
  const el = mach('section', 'offen');
  const liste = mach('div', 'offen-liste');
  const mehr = knopf('still', '', null, () => {
    ganz = true;
    zeige();
  });
  const teile = new Map<Offen, HTMLElement>();

  const zeige = (): void => {
    // Was bleibt, rückt weich an seinen neuen Platz
    const vorher = new Map([...teile.values()].map((e) => [e, e.isConnected ? e.getBoundingClientRect() : null]));
    const da = ganz ? alle : alle.slice(0, ZUERST);
    liste.replaceChildren(...da.map((o) => teile.get(o) ?? bau(o)));
    mehr.hidden = da.length === alle.length;
    mehr.replaceChildren(mach('span', '', `Alle ${alle.length} zeigen`));
    el.hidden = !alle.length;
    for (const male of bilder) male();
    if (ruhig()) return;
    for (const e of teile.values()) {
      if (!e.isConnected) continue;
      const [a, n] = [vorher.get(e), e.getBoundingClientRect()];
      if (a && (a.left !== n.left || a.top !== n.top)) e.animate([{ transform: `translate(${a.left - n.left}px, ${a.top - n.top}px)` }, { transform: 'none' }], { duration: ZEIT.lang, easing: KURVE });
      else if (a === undefined || !a) e.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: ZEIT.mittel, easing: KURVE });
    }
  };

  const bau = (o: Offen): HTMLElement => {
    const { seite, frage } = o;
    const name = titelVon(seite);
    const e = mach('article', 'offen-frage');
    const haken = mach('button', 'offen-haken');
    haken.setAttribute('role', 'checkbox');
    haken.setAttribute('aria-checked', 'false');
    haken.setAttribute('aria-label', `Geklärt: ${name}`);
    haken.append(mach('i'), icon('check'));
    const a = mach('a', 'offen-stelle');
    a.href = `#/seite/${seite.id}`;
    a.dataset.wachs = a.getAttribute('href')!;
    const c = mach('canvas');
    c.setAttribute('aria-hidden', 'true');
    a.append(c, mach('span', 'neben', name));
    a.addEventListener('click', () => void (lage.hin = { id: seite.id, frage }));
    let bereit = false;
    bilder.push(() => bereit && e.isConnected && maleStreifen(c, seite, frage));
    void bereite(seite).then(() => {
      bereit = true;
      if (e.isConnected) maleStreifen(c, seite, frage);
    });
    haken.addEventListener('click', () => {
      if (haken.getAttribute('aria-checked') === 'true') return;
      haken.setAttribute('aria-checked', 'true');
      spuere('fertig');
      hake(o, 'klar').then(() => {
        window.setTimeout(() => {
          const nr = alle.indexOf(o);
          if (nr < 0) return;
          const mitFokus = e.contains(document.activeElement);
          alle.splice(nr, 1);
          e.remove();
          zeige();
          // Mit der Tastatur geht es gleich bei der nächsten weiter
          if (mitFokus) (teile.get(alle[Math.min(nr, alle.length - 1)])?.querySelector('button') as HTMLElement | null | undefined)?.focus();
          melde('Geklärt.', { text: 'Rückgängig', tu: () => void hake(o, 'offen').then(() => {
            haken.setAttribute('aria-checked', 'false');
            alle.splice(nr, 0, o);
            zeige();
          }, speicherFehler) });
        }, ruhig() ? 0 : 520);
      }, () => {
        haken.setAttribute('aria-checked', 'false');
        speicherFehler();
      });
    });
    e.append(haken, a);
    teile.set(o, e);
    return e;
  };
  el.append(ueberschrift('h2', 'Offene Fragen', 26), liste, mehr);
  zeige();
  return el;
}
