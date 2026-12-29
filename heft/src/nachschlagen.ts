import { VERSUCHE } from './abitur';
import { icon, mach, ueberschrift } from './dom';
import { type FormelEintrag, formelListe } from './formelliste';
import { formelSvg } from './formelschrift';
import { leer, unterseite } from './heft';
import { type Ansicht, app, zeigeBereich } from './lage';
import type { Teil } from './lernen';
import { zeigeMini } from './lernecke';
import { reich, t } from './sprache';

function suchfeld(tu: (wort: string) => void): HTMLElement {
  const suche = mach('label', 'suche');
  const ein = mach('input');
  ein.type = 'search';
  ein.placeholder = 'Suchen';
  ein.setAttribute('aria-label', 'Suchen');
  ein.oninput = () => tu(ein.value.toLowerCase().trim());
  suche.append(icon('magnifying-glass'), ein);
  return suche;
}

/** Zum Springen zwischen den Themen. Die Adresse bleibt dabei, wie sie ist. */
function sprungleiste(abschnitte: ReadonlyMap<string, HTMLElement>): HTMLElement {
  const nav = mach('nav', 'spruenge');
  nav.setAttribute('aria-label', 'Themen');
  for (const [name, el] of abschnitte) {
    const b = mach('button', '', name);
    b.onclick = () => {
      el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
      el.querySelector('h2')?.setAttribute('tabindex', '-1');
      el.querySelector('h2')?.focus({ preventScroll: true });
    };
    nav.append(b);
  }
  return nav;
}

/** Die Formelsammlung. Jede Zeile führt zum Lernzettel, in dem steht, woher die Formel kommt. */
export async function formeln(): Promise<Ansicht> {
  zeigeBereich('Physik');
  const zeilen: Array<[FormelEintrag, HTMLElement]> = [];
  const abschnitte = new Map<string, HTMLElement>();
  const nichts = leer('Nichts gefunden.');
  nichts.hidden = true;
  const { seite, haupt } = unterseite('Formeln', '#/', 'Start', [
    suchfeld((w) => {
      const worte = w.split(/\s+/);
      for (const [e, z] of zeilen) z.hidden = !worte.every((q) => e.worte.includes(q));
      for (const a of haupt.querySelectorAll<HTMLElement>('.formel-teil, .formel-thema')) a.hidden = !a.querySelector('.formel:not([hidden])');
      nichts.hidden = Boolean(haupt.querySelector('.formel:not([hidden])'));
    }),
  ]);
  haupt.classList.add('formeln');
  let gruppe: HTMLElement | undefined;
  let teil: Teil | undefined;
  for (const e of formelListe()) {
    let ab = abschnitte.get(e.thema);
    if (!ab) {
      ab = mach('section', 'formel-thema');
      ab.append(ueberschrift('h2', e.thema, 26));
      abschnitte.set(e.thema, ab);
    }
    if (teil !== e.teil || !gruppe) {
      teil = e.teil;
      gruppe = mach('div', 'formel-teil');
      const name = mach('a', '', teil.titel);
      name.href = `#/lernen/${teil.id}`;
      const h = mach('h3');
      h.append(name);
      gruppe.append(h);
      ab.append(gruppe);
    }
    const z = mach('div', 'formel');
    const bild = mach('div', 'formel-bild');
    const svg = formelSvg(e.tex, 23);
    if (svg) bild.append(svg);
    else bild.innerHTML = reich(`$${e.tex}$`);
    z.append(bild);
    if (e.dazu) {
      const p = mach('p', 'neben');
      p.innerHTML = reich(e.dazu);
      z.append(p);
    }
    gruppe.append(z);
    zeilen.push([e, z]);
  }
  haupt.append(sprungleiste(abschnitte), ...abschnitte.values(), nichts);
  app.replaceChildren(seite);
  document.title = 'Formeln';
  return {};
}

/** Alle Versuche als kleine Zeichnungen. */
export async function versuche(): Promise<Ansicht> {
  zeigeBereich('Physik');
  const karten: Array<[string, HTMLElement]> = [];
  const nichts = leer('Nichts gefunden.');
  nichts.hidden = true;
  const { seite, haupt } = unterseite('Versuche', '#/', 'Start', [
    suchfeld((w) => {
      for (const [name, a] of karten) a.hidden = !name.includes(w);
      for (const a of abschnitte.values()) a.hidden = !a.querySelector('.thema-karte:not([hidden])');
      nichts.hidden = karten.some(([, a]) => !a.hidden);
    }),
  ]);
  haupt.classList.add('versuchsliste');
  const blick = new IntersectionObserver((da) => {
    for (const q of da) {
      if (!q.isIntersecting) continue;
      blick.unobserve(q.target);
      zeigeMini(q.target as HTMLElement);
    }
  }, { rootMargin: '300px' });
  const abschnitte = new Map<string, HTMLElement>();
  for (const [fach, liste] of Object.entries(VERSUCHE)) {
    const ab = mach('section', 'fachteil');
    const weg = mach('div', 'themenweg');
    for (const e of liste) {
      const a = mach('a', 'thema-karte');
      a.href = `#/thema/${e.id}`;
      const bild = mach('div', 'thema-klein');
      bild.dataset.wachs = a.getAttribute('href')!;
      bild.dataset.id = e.id;
      blick.observe(bild);
      a.append(bild, mach('span', 'thema-name', e.name));
      weg.append(a);
      karten.push([`${t(fach)} ${t(e.name)}`.toLowerCase(), a]);
    }
    ab.append(ueberschrift('h2', fach, 26), weg);
    abschnitte.set(fach, ab);
  }
  haupt.append(sprungleiste(abschnitte), ...abschnitte.values(), nichts);
  app.replaceChildren(seite);
  document.title = 'Versuche';
  return { raeumeAuf: () => blick.disconnect() };
}
