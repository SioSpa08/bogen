import { fehlende, handSvg } from './formelschrift';
import { geh } from './regung';
import { inVorlage } from './schrift';
import { t } from './sprache';

const BILDER = import.meta.glob<string>('../icons/*.svg', { query: '?raw', import: 'default', eager: true });

export function mach<K extends keyof HTMLElementTagNameMap>(tag: K, klasse = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  if (text) e.textContent = text;
  if (tag === 'button') (e as HTMLButtonElement).type = 'button';
  return e;
}

export function icon(name: string): SVGElement {
  const t = document.createElement('template');
  t.innerHTML = BILDER[`../icons/${name}.svg`] ?? '';
  const s = t.content.firstElementChild as SVGElement;
  s.classList.add('icon');
  s.setAttribute('aria-hidden', 'true');
  return s;
}

export function knopf(klasse: string, text: string, bild: string | null, tu: () => void): HTMLButtonElement {
  const b = mach('button', `knopf ${klasse}`);
  if (bild) b.append(icon(bild));
  if (text) b.append(mach('span', '', text));
  b.addEventListener('click', tu);
  return b;
}

/** Kurze Meldung unten. Mit Aktion bleibt sie länger stehen. */
export function melde(text: string, aktion?: { text: string; tu: () => void }, dauer = aktion ? 8000 : 3000): void {
  document.querySelector('.meldung')?.remove();
  const m = mach('div', 'meldung', text);
  m.setAttribute('role', 'status');
  if (aktion) {
    m.append(
      knopf('', aktion.text, null, () => {
        geh(m);
        aktion.tu();
      })
    );
  }
  document.body.append(m);
  if (dauer) window.setTimeout(() => geh(m), dauer);
}

/** Text in der Handschrift des Hefts, mit `eigen` in der eigenen. Was die Schrift nicht kann, zum Beispiel ein Emoji im Titel, bleibt gedruckt. */
export function hand(roh: string, groesse: number, breite = 1e5, eigen = false): HTMLElement {
  const text = t(roh);
  const e = mach('span', 'handwort');
  if (fehlende(text.replace(/\$[^$]*\$/g, '')).length) e.textContent = text;
  else e.append(eigen ? handSvg(text, { groesse, breite }) : inVorlage(() => handSvg(text, { groesse, breite })));
  return e;
}
/** Ein Name in Listen: normale Schrift, nur Formeln darin sind gezeichnet. */
export const name = (text: string, groesse = 19, breite?: number): HTMLElement => (text.includes('$') ? hand(text, groesse, breite) : mach('span', 'name', text));
export function ueberschrift(stufe: 'h1' | 'h2' | 'h3', text: string, groesse: number, breite?: number): HTMLElement {
  // Bedienung steht in der normalen Schrift. Nur Formeln im Namen brauchen die gezeichnete
  if (!text.includes('$')) return mach(stufe, '', text);
  const h = mach(stufe);
  h.append(hand(text, groesse, breite));
  return h;
}

const STUFEN = ['neu', 'angefangen', 'fast sicher', 'sitzt'] as const;
/**
 * Ein Kästchen pro Blatt, wie auf Karopapier ausgemalt: leer, schraffiert, kreuz und quer, voll. Bernstein heißt: heute dran.
 */
export function kaestchen(stufe: number, dran = false): SVGSVGElement {
  const NS = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 18 18');
  s.setAttribute('role', 'img');
  s.setAttribute('aria-label', dran ? 'heute dran' : STUFEN[stufe]);
  s.classList.add('kaestchen', `s${stufe}`);
  if (dran) s.classList.add('dran');
  const p = (d: string, klasse: string): void => {
    const e = document.createElementNS(NS, 'path');
    e.setAttribute('d', d);
    e.setAttribute('class', klasse);
    e.setAttribute('pathLength', '1');
    s.append(e);
  };
  p('M2.2 2.4 15.9 2.1 15.7 15.8 2.1 15.9Z', 'rahmen');
  if (stufe > 0) p('M2.6 7.2 7 2.6 2.7 11.4 11.6 2.5 3 15.2 15.4 3.2 6.6 15.4 15.4 7.4 11 15.5 15.4 11.6', 'eins');
  if (stufe > 1) p('M11.2 2.6 15.4 7 7 2.5 15.5 11.4 3 3 15.2 15.2 2.7 7 11.2 15.5 2.6 11.2 6.8 15.5', 'zwei');
  if (stufe > 2) p('M2.6 4.4 15.4 4.2 2.6 6.9 15.4 6.7 2.7 9.4 15.4 9.2 2.6 11.8 15.5 11.7 2.7 14.1 15.4 14', 'drei');
  return s;
}
