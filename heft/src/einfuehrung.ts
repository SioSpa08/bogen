import { knopf, mach } from './dom';
import { vorschau } from './netz';
import { KURVE, ruhig } from './regung';

/** Ein Zettel, der beim ersten Mal zeigt, wofür etwas da ist. */
export interface Hinweis {
  an: string;
  text: string;
}
const KEY = 'bogen-einfuehrung';
const gesehen = (): Set<string> => {
  try {
    return new Set(JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[]);
  } catch {
    return new Set();
  }
};
const merke = (s: Set<string>): void => {
  try {
    localStorage.setItem(KEY, JSON.stringify([...s]));
  } catch {
    /* dann kommt der Hinweis eben noch einmal */
  }
};
/** In den Einstellungen: alles noch einmal zeigen. */
export const vonVorn = (): void => localStorage.removeItem(KEY);

let laufend: () => void = () => undefined;
/** Räumt den offenen Zettel weg, zum Beispiel beim Wechsel der Ansicht. */
export const ohneHinweis = (): void => laufend();

/**
 * Zeigt die Hinweise einer Ansicht nacheinander, jeden nur einmal. Nichts wird gesperrt: Wer einfach macht, was auf dem
 * Zettel steht, ist damit auch weiter. Es ist immer nur ein Zettel da, ein neuer löst den alten ab.
 */
export function fuehre(ansicht: string, hinweise: readonly Hinweis[]): void {
  laufend();
  if (vorschau) return;
  const schon = gesehen();
  if (schon.has('alle')) return;
  const offen = hinweise.map((h, i) => ({ ...h, id: `${ansicht}.${i}` })).filter((h) => !schon.has(h.id));
  let zettel: HTMLElement | null = null;
  let ziel: Element | null = null;
  let id = '';
  let uhr = 0;

  const stelle = (): void => {
    if (!zettel || !ziel) return;
    const z = ziel.getBoundingClientRect();
    const [b, h] = [zettel.offsetWidth, zettel.offsetHeight];
    const abstand = 46;
    const unten = z.bottom + abstand + h < innerHeight - 12;
    const oben = !unten && z.top - abstand - h > 12;
    // Ist darüber und darunter kein Platz, liegt der Zettel mitten auf der Sache
    const ort = unten ? z.bottom + abstand : oben ? z.top - abstand - h : z.top + z.height / 2 - h / 2;
    // Auch während die Seite noch rollt, bleibt der Zettel im Bild
    const y = Math.max(12, Math.min(innerHeight - h - 12, ort));
    const mitte = z.left + Math.min(z.width / 2, 260);
    const x = Math.max(12, Math.min(innerWidth - b - 12, mitte - b * 0.35));
    zettel.style.transform = `translate(${x}px, ${y}px)`;
    zettel.classList.toggle('oben', oben);
    zettel.classList.toggle('mitten', !unten && !oben);
    zettel.style.setProperty('--pfeil', `${Math.max(16, Math.min(b - 52, mitte - x - 18))}px`);
  };
  const weg = (): void => {
    window.clearTimeout(uhr);
    zettel?.remove();
    zettel = null;
    ziel = null;
  };
  const weiter = (): void => {
    if (id) {
      const s = gesehen();
      s.add(id);
      merke(s);
      id = '';
    }
    weg();
    naechster();
  };
  const naechster = (): void => {
    const h = offen.shift();
    if (!h) {
      aus();
      return;
    }
    ziel = document.querySelector(h.an);
    // Was gerade nicht zu sehen ist, wird beim nächsten Mal erklärt
    if (!ziel?.getClientRects().length) {
      naechster();
      return;
    }
    id = h.id;
    zettel = mach('div', 'hinweis');
    zettel.setAttribute('role', 'status');
    const pfeil = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    pfeil.setAttribute('viewBox', '0 0 36 40');
    pfeil.setAttribute('aria-hidden', 'true');
    for (const d of ['M27 39C28 27 25 14 13 3', 'M22 4.5 12 2.4 13.4 12.6']) {
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      p.setAttribute('d', d);
      p.setAttribute('pathLength', '1');
      pfeil.append(p);
    }
    const fuss = mach('div', 'hinweis-fuss');
    fuss.append(knopf('dunkel', offen.length ? 'Weiter' : 'Alles klar', null, weiter));
    zettel.append(pfeil, mach('p', '', h.text), fuss);
    document.body.append(zettel);
    stelle();
    if (!ruhig()) zettel.animate([{ opacity: 0, scale: 0.94 }, { opacity: 1, scale: 1 }], { duration: 260, easing: KURVE });
  };
  const beruehrt = (e: Event): void => {
    if (ziel?.contains(e.target as Node)) window.setTimeout(weiter, 500);
  };
  const aus = (): void => {
    weg();
    laufend = () => undefined;
    offen.length = 0;
    document.removeEventListener('pointerdown', beruehrt, true);
    window.removeEventListener('resize', stelle);
    document.removeEventListener('scroll', stelle, true);
  };
  document.addEventListener('pointerdown', beruehrt, true);
  window.addEventListener('resize', stelle);
  document.addEventListener('scroll', stelle, true);
  // Erst wenn die Ansicht steht
  uhr = window.setTimeout(naechster, 700);
  laufend = () => {
    if (id) {
      const s = gesehen();
      s.add(id);
      merke(s);
    }
    aus();
  };
}
