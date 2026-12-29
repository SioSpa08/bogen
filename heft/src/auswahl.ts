/** Mehreres auf einmal: eine Sache gedrückt halten, weitere antippen, dann löschen. */
import { icon, knopf, mach, melde } from './dom';
import { spuere } from './huelle';
import { gehe, hefte, lage, legeInsRegal, speicherFehler } from './lage';
import { geh, haltKnopf } from './regung';
import { alleSeiten, entferne, sichereAlle } from './speicher';
import type { Heft, Ordner, Seite } from './typen';

/** Was hinter einer Karte oder einem Umschlag steckt. Hinter einer Karte können mehrere Seiten liegen. */
type Sache = { seiten: string[] } | { regal: Heft | Ordner };
const SACHEN = new WeakMap<Element, Sache>();
export const merkeSache = (e: HTMLElement, was: Sache): void => void SACHEN.set(e, was);

const HALTEN = 420;
const NEBEN = '.start-kopf, .thema-kopf, .tisch, .schreibblatt, .neu-heft, .korb-zeile, .app-hinweis';

export interface Auswahl {
  an: (erste?: HTMLElement) => void;
  aus: () => void;
}
export function auswahl(seite: HTMLElement, knoepfe: (hole: () => Sache[]) => HTMLButtonElement[] = loeschKnopf): Auswahl {
  let leiste: HTMLElement | null = null;
  let zahl: HTMLElement;
  let unten: HTMLButtonElement[] = [];
  let zuletzt: HTMLElement | null = null;
  let uhr = 0;
  let start = [0, 0];
  /** Nach dem Halten kommt noch ein Klick. Der gehört zum Halten und schlägt nichts auf. */
  let gehalten = false;

  const alle = (): HTMLElement[] => [...seite.querySelectorAll<HTMLElement>('.karte, .umschlag')].filter((e) => SACHEN.has(e) && e.offsetParent);
  const gewaehlt = (): HTMLElement[] => alle().filter((e) => e.getAttribute('aria-checked') === 'true');
  const sacheBei = (e: Event): HTMLElement | null => {
    const k = (e.target as Element).closest<HTMLElement>('.karte, .umschlag');
    return k && SACHEN.has(k) ? k : null;
  };
  const zaehle = (): void => {
    const n = gewaehlt().length;
    zahl.textContent = `${n} ausgewählt`;
    for (const b of unten) b.disabled = !n;
  };
  const schalte = (e: HTMLElement, ja = e.getAttribute('aria-checked') !== 'true'): void => {
    e.setAttribute('aria-checked', String(ja));
    zuletzt = e;
  };

  const an = (erste?: HTMLElement): void => {
    if (leiste) return;
    leiste = mach('div', 'auswahl');
    leiste.setAttribute('role', 'toolbar');
    leiste.setAttribute('aria-label', 'Auswahl');
    const ende = knopf('still nur-icon ende', '', 'x', aus);
    ende.setAttribute('aria-label', 'Auswahl beenden');
    zahl = mach('span', 'auswahl-zahl');
    zahl.setAttribute('role', 'status');
    unten = knoepfe(() => gewaehlt().map((e) => SACHEN.get(e)!));
    leiste.append(
      ende,
      zahl,
      knopf('still', 'Alle', null, () => {
        const ja = gewaehlt().length < alle().length;
        for (const e of alle()) schalte(e, ja);
        zaehle();
      }),
      ...unten
    );
    seite.classList.add('waehlt');
    for (const e of seite.querySelectorAll<HTMLElement>(NEBEN)) e.inert = true;
    for (const e of alle()) {
      e.setAttribute('role', 'checkbox');
      e.setAttribute('aria-checked', String(e === erste));
      const h = mach('i', 'gewaehlt');
      h.append(icon('check'));
      e.append(h);
    }
    document.body.append(leiste);
    document.addEventListener('keydown', taste, true);
    zuletzt = erste ?? alle()[0] ?? null;
    if (!erste) zuletzt?.focus({ preventScroll: true });
    zaehle();
  };
  function aus(): void {
    window.clearTimeout(uhr);
    if (!leiste) return;
    const alt = leiste;
    leiste = null;
    document.removeEventListener('keydown', taste, true);
    seite.classList.remove('waehlt');
    for (const e of seite.querySelectorAll<HTMLElement>(NEBEN)) e.inert = false;
    for (const e of alle()) {
      e.removeAttribute('role');
      e.removeAttribute('aria-checked');
      e.querySelector('.gewaehlt')?.remove();
    }
    geh(alt);
    if (seite.isConnected) zuletzt?.focus({ preventScroll: true });
    // Inzwischen kam vom anderen Gerät etwas Neues
    if (alt.dataset.neues !== undefined) gehe(location.hash || '#/');
  }
  function taste(e: KeyboardEvent): void {
    gehalten = false;
    if (e.key === 'Escape') {
      e.stopPropagation();
      aus();
    } else if (e.key === ' ' && sacheBei(e)) {
      e.preventDefault();
      schalte(sacheBei(e)!);
      zaehle();
    }
  }

  seite.addEventListener('pointerdown', (e) => {
    gehalten = false;
    window.clearTimeout(uhr);
    const k = sacheBei(e);
    if (!k || leiste || !e.isPrimary || e.button) return;
    start = [e.clientX, e.clientY];
    uhr = window.setTimeout(() => {
      gehalten = true;
      spuere();
      an(k);
    }, HALTEN);
  });
  seite.addEventListener('pointermove', (e) => {
    if (Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 10) window.clearTimeout(uhr);
  });
  for (const w of ['pointerup', 'pointercancel', 'pointerleave'] as const) seite.addEventListener(w, () => window.clearTimeout(uhr));
  // Mit der Maus geht es auch über die rechte Taste
  seite.addEventListener('contextmenu', (e) => {
    const k = sacheBei(e);
    if (!k) return;
    e.preventDefault();
    window.clearTimeout(uhr);
    an(k);
  });
  seite.addEventListener(
    'click',
    (e) => {
      const k = sacheBei(e);
      if (!k || (!leiste && !gehalten)) return;
      e.preventDefault();
      e.stopPropagation();
      if (gehalten) gehalten = false;
      else {
        schalte(k);
        zaehle();
      }
    },
    true
  );
  return { an, aus };
}

function loeschKnopf(hole: () => Sache[]): HTMLButtonElement[] {
  return [knopf('dunkel', 'Löschen', 'trash', () => void loesche(hole()))];
}

/** Alles kommt für 30 Tage in den Papierkorb. Hefte eines gelöschten Ordners stehen wieder im Regal. */
export async function loesche(was: Sache[], ziel = location.hash || '#/'): Promise<void> {
  const zeit = Date.now();
  const regal = was.flatMap((w) => ('regal' in w ? [w.regal] : []));
  const ids = new Set(was.flatMap((w) => ('seiten' in w ? w.seiten : [])));
  const weg = new Set(regal.map((r) => r.id));
  const seiten = new Set((await alleSeiten()).filter((s) => !s.geloescht && (ids.has(s.id) || weg.has(s.heft ?? ''))).map((s) => s.id));
  const frei = hefte().filter((h) => h.ordner && weg.has(h.ordner) && !weg.has(h.id));
  const setze = async (geloescht: number | undefined): Promise<void> => {
    const geaendert = Date.now();
    for (const r of regal) legeInsRegal({ ...((r.art === 'heft' ? lage.hefte : lage.ordner).get(r.id) ?? r), geloescht, geaendert } as Heft | Ordner);
    for (const h of frei) legeInsRegal({ ...(lage.hefte.get(h.id) ?? h), ordner: geloescht ? undefined : h.ordner, geaendert });
    // Jedes Mal frisch gelesen: Vielleicht wurde inzwischen weitergeschrieben, hier oder auf dem anderen Gerät
    await sichereAlle((await alleSeiten()).filter((s) => seiten.has(s.id)).map((s) => ({ ...s, geloescht }))).catch(speicherFehler);
  };
  await setze(zeit);
  gehe(ziel);
  const [r] = regal;
  melde(
    was.length > 1 || !r ? 'Liegt 30 Tage im Papierkorb.' : r.art === 'heft' ? 'Das Heft liegt 30 Tage im Papierkorb.' : 'Der Ordner ist weg, seine Hefte stehen im Regal.',
    { text: 'Zurückholen', tu: () => void setze(undefined).then(() => gehe(location.hash || '#/')) }
  );
}

/** Im Papierkorb: zurückholen oder, nur durch Halten, für immer weg. */
export function korbKnoepfe(hole: () => Sache[]): HTMLButtonElement[] {
  const ids = (): Set<string> => new Set(hole().flatMap((w) => ('seiten' in w ? w.seiten : [])));
  return [
    knopf('', 'Zurückholen', 'arrow-counter-clockwise', async () => {
      const da = ids();
      const seiten: Seite[] = (await alleSeiten()).filter((s) => da.has(s.id));
      // Lag das ganze Heft im Papierkorb, kommt es mit zurück
      for (const id of new Set(seiten.map((s) => s.heft))) {
        const h = lage.hefte.get(id ?? '');
        if (h?.geloescht) legeInsRegal({ ...h, geloescht: undefined, geaendert: Date.now() });
      }
      await sichereAlle(seiten.map((s) => ({ ...s, geloescht: undefined }))).catch(speicherFehler);
      gehe(location.hash);
    }),
    haltKnopf('Endgültig löschen', 'trash', async () => {
      for (const id of ids()) await entferne(id);
      gehe(location.hash);
    }),
  ];
}
