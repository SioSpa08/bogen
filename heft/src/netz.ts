/** Bogen im Browser: ab wann es ohne Internet läuft und wie es auf den Home-Bildschirm kommt. In der App braucht es das alles nicht. */
import { icon, knopf, mach, melde, ueberschrift } from './dom';
import { android, huelle } from './huelle';

interface Anfrage extends Event {
  prompt: () => Promise<unknown>;
  userChoice: Promise<{ outcome: string }>;
}
let anfrage: Anfrage | null = null;
let bereit = false;
const hoerer = new Set<() => void>();
const sag = (): void => {
  for (const h of hoerer) h();
};
export function beiNetz(tu: () => void): () => void {
  hoerer.add(tu);
  return () => void hoerer.delete(tu);
}
export const offlineBereit = (): boolean => bereit;
/** Läuft Bogen schon wie eine App, ohne Browser drumherum? */
export const alsApp = (): boolean => Boolean(huelle || android) || matchMedia('(display-mode: standalone)').matches || Boolean((navigator as { standalone?: boolean }).standalone);

/** Auf der Vorstellungsseite läuft ein einzelner Versuch in einem Rahmen. */
export const vorschau = typeof location !== 'undefined' && new URLSearchParams(location.search).has('vorschau');

const GESAGT = 'bogen-offline';
export function starteNetz(): void {
  if (huelle || android || vorschau) return;
  if (import.meta.env.PROD) navigator.serviceWorker?.register('./sw.js').catch(() => undefined);
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    anfrage = e as Anfrage;
    sag();
  });
  window.addEventListener('appinstalled', sag);
  // Im Hintergrund kam eine neue Fassung: Ihre Teile heißen anders. Gesichert ist alles, also neu laden
  window.addEventListener('vite:preloadError', () => location.reload());
  // „ready“ heißt: Alle Dateien liegen auf dem Gerät
  void navigator.serviceWorker?.ready.then(() => {
    bereit = true;
    sag();
    if (localStorage.getItem(GESAGT)) return;
    localStorage.setItem(GESAGT, '1');
    melde('Bogen läuft hier jetzt auch ohne Internet.');
  });
}

/** Je nach Gerät steht das an einer anderen Stelle. Zeichen in geschweiften Klammern werden zum Icon. */
function schritte(): string[] {
  const u = navigator.userAgent;
  const apple = /Mac|iPad|iPhone/.test(u);
  const finger = navigator.maxTouchPoints > 1;
  if (apple && finger) return ['Tippe oben im Browser auf {upload-simple} „Teilen“.', 'Wähle „Zum Home-Bildschirm“.', 'Öffne Bogen ab jetzt von dort.'];
  if (apple && !/Chrome|Firefox/.test(u)) return ['Klick in der Menüleiste auf „Ablage“.', 'Wähle „Zum Dock hinzufügen“.', 'Öffne Bogen ab jetzt von dort.'];
  if (/Android/.test(u)) return ['Tippe oben rechts im Browser auf das Menü.', 'Wähle „Zum Startbildschirm hinzufügen“ oder „App installieren“.', 'Öffne Bogen ab jetzt von dort.'];
  return ['Öffne das Menü deines Browsers.', 'Wähle „Bogen installieren“.', 'Öffne Bogen ab jetzt von dort.'];
}

export async function installiere(): Promise<void> {
  if (anfrage) {
    const a = anfrage;
    anfrage = null;
    await a.prompt();
    await a.userChoice;
    sag();
    return;
  }
  const d = mach('dialog', 'dialog');
  const zu = (): void => {
    d.close();
    d.remove();
  };
  const liste = mach('ol', 'schritte');
  for (const s of schritte()) {
    const li = mach('li');
    const [vor, bild, nach] = s.split(/\{([\w-]+)\}/);
    li.append(mach('span', '', vor.trim()));
    if (bild) li.append(icon(bild), mach('span', '', nach.trim()));
    liste.append(li);
  }
  const unten = mach('div', 'dialog-knoepfe');
  unten.append(mach('i'), knopf('bernstein', 'Verstanden', 'check', zu));
  d.append(ueberschrift('h2', 'Bogen als App', 24), liste, unten);
  d.addEventListener('cancel', () => d.remove());
  d.addEventListener('pointerdown', (e) => e.target === d && zu());
  document.body.append(d);
  d.showModal();
}

const WEG = 'bogen-als-app';
/** Steht im Browser einmal unter den Heften. Danach gibt es das nur noch in den Einstellungen. */
export function appHinweis(): HTMLElement | null {
  if (alsApp() || localStorage.getItem(WEG)) return null;
  const e = mach('aside', 'app-hinweis');
  const weg = knopf('still nur-icon', '', 'x', () => {
    localStorage.setItem(WEG, '1');
    e.remove();
  });
  weg.setAttribute('aria-label', 'Ausblenden');
  e.append(mach('p', '', 'Leg Bogen auf den Home-Bildschirm, bevor du losschreibst. Dort bleiben deine Seiten sicher liegen. Im Browser können sie verschwinden, wenn du länger nicht hier bist.'), knopf('', 'So geht es', null, () => void installiere()), weg);
  return e;
}
