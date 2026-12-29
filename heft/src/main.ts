import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';
import 'katex/dist/katex.min.css';
import './stil.css';
import { mach } from './dom';
import { einstellungen, ladeSachen } from './einstellungen';
import { fuehre, ohneHinweis } from './einfuehrung';
import { heft } from './heft';
import { kapitel } from './kapitel';
import { TEIL, fehlerId } from './lernen';
import { type Ansicht, app, nacht } from './lage';
import { tiefe, wechsle } from './regung';
import { seite } from './seite';
import { uebersetzeDokument } from './sprache';
import { start } from './start';
import { bereite, blatt, thema } from './ueben';
import { leerePapierkorb, legeBeispieleWeg } from './speicher';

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

let ansicht: Ansicht = {};
let hier = '';
let gang = Promise.resolve();
/** Wie weit jede Ansicht gerollt war. Hinein geht es immer oben los, zurück an die alte Stelle. */
const gerollt = new Map<string, number>();
history.scrollRestoration = 'manual';

/** Adresse ohne Zusatz: So heißt die große Fassung beim Hineinwachsen. */
const ort = (): string => (location.hash || '#/').replace(/\/ueben$/, (m) => (location.hash.startsWith('#/seite/') ? '' : m));

async function baue(): Promise<Ansicht> {
  const [, wo, was, tun] = location.hash.split('/').map(decodeURIComponent);
  switch (wo) {
    case 'seite':
      return seite(was, tun === 'ueben');
    case 'seiten':
      return heft(was || 'Alle');
    case 'kapitel':
      return kapitel(was);
    case 'thema':
      return thema(was);
    case 'lernen':
    case 'blatt':
      return blatt(was);
    case 'fehler':
      return blatt(TEIL.has(was) ? fehlerId(TEIL.get(was)!) : was);
    case 'kopf':
      return (await import('./kopf')).ausDemKopf(was);
    case 'schrift':
      return (await import('./schriftprobe')).schriftprobe();
    case 'einstellungen':
      return einstellungen();
    default:
      return start();
  }
}

/** Immer eine Ansicht nach der anderen, auch wenn man schnell hintereinander tippt. */
function zeige(): Promise<void> {
  gang = gang.then(async () => {
    const [von, nach] = [hier, ort()];
    ohneHinweis();
    // Erst sichern, dann die nächste Ansicht lesen: Sonst fehlt der letzte Strich in der Vorschau
    await ansicht.raeumeAuf?.();
    ansicht = {};
    hier = nach;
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
    if (ansicht.hinweise) fuehre(...ansicht.hinweise);
  });
  return gang;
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
    await zeige();
    window.addEventListener('hashchange', () => void zeige());
    nacht.addEventListener('change', () => void zeige());
  } catch {
    app.replaceChildren(mach('p', 'startfehler', 'Dein Heft lässt sich hier nicht öffnen. Im privaten Modus darf der Browser nichts speichern. Öffne Bogen in einem normalen Tab.'));
  }
}
void los();
