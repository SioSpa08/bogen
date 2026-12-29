import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';
import 'katex/dist/katex.min.css';
import './stil.css';
import { knopf, mach, ueberschrift } from './dom';
import { android, huelle } from './huelle';
import { einstellungen, ladeSachen } from './einstellungen';
import { fuehre, ohneHinweis } from './einfuehrung';
import { kapitel } from './kapitel';
import { TEIL, fehlerId } from './lernen';
import { type Ansicht, app, fachVon, gehe, heftFuer, lage, lege, letztesHeft, nacht } from './lage';
import { starteNetz } from './netz';
import { tiefe, wechsle } from './regung';
import { seite } from './seite';
import { uebersetzeDokument } from './sprache';
import { lernecke } from './lernecke';
import { heftAnsicht, ordnerAnsicht, papierkorb, start } from './regal';
import { bereite, blatt, thema } from './ueben';
import { leerePapierkorb, legeBeispieleWeg } from './speicher';
import { starteVerbund } from './verbund';

// Halten, Wegziehen und Aufziehen gehören der App. Nur in Feldern bleibt das Menü zum Einfügen
for (const w of ['contextmenu', 'dragstart', 'gesturestart'])
  document.addEventListener(w, (e) => {
    if (w === 'gesturestart' || !(e.target instanceof Element && e.target.closest('input, textarea'))) e.preventDefault();
  });

// Ohne diesen Lauscher zeigt das iPad beim Drücken keine Reaktion
document.addEventListener('touchstart', () => undefined, { passive: true });
// Das Blatt wird schon gesetzt, solange der Finger noch auf dem Glas liegt
document.addEventListener(
  'pointerdown',
  (e) => {
    const zu = /^#\/(?:lernen|blatt)\/(.+)$/.exec((e.target instanceof Element && e.target.closest('a')?.getAttribute('href')) || '');
    if (zu) bereite(decodeURIComponent(zu[1]));
  },
  { capture: true, passive: true }
);

uebersetzeDokument();
starteNetz();
// Im Browser darf man die ganze Ansicht vergrößern
if (!huelle && !android) document.querySelector('meta[name=viewport]')?.setAttribute('content', 'width=device-width, initial-scale=1, viewport-fit=cover');
// Escape klappt ein offenes Menü zu, und mit der Tastatur geht es an seinem Knopf weiter
document.addEventListener(
  'keydown',
  (e) => {
    const auf = e.key === 'Escape' && document.querySelector<HTMLElement>('.menue:not([hidden])');
    if (!auf) return;
    e.stopPropagation();
    auf.hidden = true;
    const k = auf.previousElementSibling as HTMLElement | null;
    if (k?.hasAttribute('aria-expanded')) k.setAttribute('aria-expanded', 'false');
    k?.focus();
  },
  true
);

let ansicht: Ansicht = {};
let hier = '';
let gang = Promise.resolve();
/** Wie weit jede Ansicht gerollt war. Hinein geht es immer oben los, zurück an die alte Stelle. */
const gerollt = new Map<string, number>();
history.scrollRestoration = 'manual';

/** Adresse ohne Zusatz: So heißt die große Fassung beim Hineinwachsen. */
const ort = (): string => (location.hash || '#/').replace(/\/ueben$/, (m) => (location.hash.startsWith('#/seite/') ? '' : m));

/** War beim letzten Mal eine Seite offen, geht es genau dort weiter. */
const OFFEN = 'bogen-offen';
const merkeOffen = (wo: string): void => {
  if (wo.startsWith('#/seite/')) localStorage.setItem(OFFEN, wo);
  else localStorage.removeItem(OFFEN);
};

async function baue(): Promise<Ansicht> {
  const [, wo, was, tun] = location.hash.split('/').map(decodeURIComponent);
  switch (wo) {
    case 'seite':
      return seite(was, tun === 'ueben');
    case 'heft':
      return heftAnsicht(was);
    case 'ordner':
      return ordnerAnsicht(was);
    case 'papierkorb':
      return papierkorb();
    case 'kapitel':
      return kapitel(was);
    case 'thema':
      return thema(was);
    case 'lernen':
      return was ? blatt(was) : lernecke();
    case 'blatt':
      return blatt(was);
    case 'fehler':
      return blatt(TEIL.has(was) ? fehlerId(TEIL.get(was)!) : was);
    case 'klausur':
      return (await import('./klausur')).klausur(was);
    case 'kopf':
      return (await import('./kopf')).ausDemKopf(was);
    case 'formeln':
      return (await import('./nachschlagen')).formeln();
    case 'versuche':
      return (await import('./nachschlagen')).versuche();
    case 'schrift':
      return (await import('./schriftprobe')).schriftprobe();
    case 'einstellungen':
      return einstellungen();
    default:
      return start();
  }
}

/** Geht beim Aufschlagen etwas schief, steht hier, wie es weitergeht. Geschriebenes ist davon nie betroffen. */
function panne(titel: string, text: string, knoepfe: HTMLElement[]): void {
  const el = mach('main', 'panne');
  el.setAttribute('role', 'alert');
  const reihe = mach('div', 'panne-knoepfe');
  reihe.append(...knoepfe);
  el.append(ueberschrift('h1', titel, 32), mach('p', '', text), reihe);
  app.replaceChildren(el);
  document.title = 'Bogen';
}

/** Immer eine Ansicht nach der anderen, auch wenn man schnell hintereinander tippt. */
function zeige(): Promise<void> {
  gang = gang.then(schlageAuf).catch((e: unknown) => {
    console.error(e);
    ansicht = {};
    panne('Das hat nicht geklappt.', 'Diese Ansicht ließ sich nicht öffnen. Was du geschrieben hast, ist gesichert.', [
      knopf('dunkel', 'Noch einmal', 'arrow-counter-clockwise', () => location.reload()),
      ...(ort() === '#/' ? [] : [knopf('', 'Zur Startseite', null, () => gehe('#/'))]),
    ]);
  });
  return gang;
}
async function schlageAuf(): Promise<void> {
    const [von, nach] = [hier, ort()];
    ohneHinweis();
    // Erst sichern, dann die nächste Ansicht lesen: Sonst fehlt der letzte Strich in der Vorschau
    await ansicht.raeumeAuf?.();
    ansicht = {};
    hier = nach;
    if (tiefe(nach) < 3) lage.her = undefined;
    else if (von === '#/formeln' || von === '#/versuche') lage.her = { ziel: von, name: von === '#/formeln' ? 'Formeln' : 'Versuche' };
    gerollt.set(von, window.scrollY);
    // Nur bis die neue Ansicht steht, die Bewegung selbst hält niemanden auf
    await new Promise<void>((ok, nein) => {
      void wechsle(von, nach, async () => {
        ansicht = await baue();
        hier = ort();
        if (hier !== von) window.scrollTo(0, tiefe(hier) < tiefe(von) ? (gerollt.get(hier) ?? 0) : 0);
        ok();
      }).catch(nein);
    });
    ansicht.danach?.();
    merkeOffen(nach);
    if (ansicht.hinweise) fuehre(...ansicht.hinweise);
}

/** Vom anderen Gerät kam etwas Neues. Wer gerade übt oder etwas eintippt, wird nicht gestört: Dann steht es beim nächsten Öffnen da. */
async function neues(): Promise<void> {
  await ladeSachen();
  // Wer gerade auswählt, bekommt das Neue danach
  const waehlt = document.querySelector<HTMLElement>('.auswahl');
  if (waehlt) return void (waehlt.dataset.neues = '');
  const ruhig = /^#\/(?:$|(?:heft|ordner|kapitel)\/|papierkorb|lernen$)/.test(ort()) || lage.offen?.ersetzt;
  if (ruhig && !document.querySelector('dialog[open]') && !document.activeElement?.matches('input, textarea')) await zeige();
}

/** Die Menüleiste und die Tastenkürzel der App. */
function menue(was: string): void {
  const flaeche = document.querySelector('.flaeche');
  const { x, y, width, height } = flaeche?.getBoundingClientRect() ?? new DOMRect();
  const zoome = (deltaY: number): void => void flaeche?.dispatchEvent(new WheelEvent('wheel', { ctrlKey: true, deltaY, clientX: x + width / 2, clientY: y + height / 3, cancelable: true }));
  const feld = document.activeElement?.matches('input, textarea');
  const taste = (vor: boolean): void => {
    if (feld) document.execCommand(vor ? 'redo' : 'undo');
    else document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', metaKey: true, shiftKey: vor, cancelable: true }));
  };
  if (document.querySelector('dialog[open]') && !feld) return;
  const tun: Record<string, () => unknown> = {
    neu: () => {
      const h = letztesHeft() ?? heftFuer('Frei');
      return lege(fachVon(h), 'mitschrift', '', { heft: h.id });
    },
    einstellungen: () => gehe('#/einstellungen'),
    start: () => gehe('#/'),
    lernen: () => gehe('#/lernen'),
    suchen: async () => {
      if (ort() !== '#/') {
        location.hash = '#/';
        // Die Suche steht auf der Startseite. Erst wenn die da ist, kommt der Cursor hinein
        await new Promise((ok) => setTimeout(ok, 0));
        await gang;
      }
      document.querySelector<HTMLInputElement>('.suche input')?.focus();
    },
    zurueck: () => taste(false),
    vor: () => taste(true),
    groesser: () => zoome(-18),
    kleiner: () => zoome(18),
  };
  void tun[was]?.();
}

/** Die Zurück-Taste von Android. Falsch heißt: Es geht nicht weiter zurück, die App darf in den Hintergrund. */
function zurueck(): boolean {
  const d = document.querySelector<HTMLDialogElement>('dialog[open]');
  if (d) {
    if (d.dispatchEvent(new Event('cancel', { cancelable: true }))) d.remove();
    return true;
  }
  const k = document.querySelector<HTMLElement>('.auswahl .ende') ?? document.querySelector<HTMLElement>('[data-zurueck]');
  k?.click();
  return Boolean(k);
}

async function los(): Promise<void> {
  try {
    await leerePapierkorb();
    await ladeSachen();
    // Im Heft steht nur, was man selbst hineinschreibt. Frühere Fassungen haben zwei Beispielseiten angelegt
    if (localStorage.getItem('bogen-start')) {
      await legeBeispieleWeg();
      localStorage.removeItem('bogen-start');
    }
    void navigator.storage?.persist?.();
    const offen = localStorage.getItem(OFFEN);
    if (offen && !location.hash) history.replaceState(null, '', offen);
    await zeige();
    window.addEventListener('hashchange', () => void zeige());
    nacht.addEventListener('change', () => void zeige());
    void starteVerbund(neues);
    Object.assign(window, { bogenMenue: menue, bogenZurueck: zurueck });
  } catch {
    panne(
      'Dein Heft geht gerade nicht auf.',
      huelle || android ? 'Starte Bogen noch einmal. Deine Seiten sind weiter da.' : 'Im privaten Modus darf der Browser nichts speichern. Öffne Bogen in einem normalen Tab.',
      [knopf('dunkel', 'Noch einmal', 'arrow-counter-clockwise', () => location.reload())]
    );
  }
}
void los();
