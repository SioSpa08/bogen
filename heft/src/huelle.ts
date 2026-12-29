/**
 * Verbindung zur iPad-App. Im Browser gibt es sie nicht, dann nimmt das Heft die Mittel des Browsers.
 * Was die App kann: Dateien ablegen, Teilen-Menü, fühlbares Einrasten und der Doppeltipp am Apple Pencil.
 */
interface Draht {
  postMessage: (m: unknown) => Promise<unknown>;
}
export const huelle: Draht | undefined = typeof window === 'undefined' ? undefined : (window as unknown as { webkit?: { messageHandlers?: { bogen?: Draht } } }).webkit?.messageHandlers?.bogen;

export const rufe = <T>(tun: string, daten: Record<string, unknown> = {}): Promise<T> => (huelle ? (huelle.postMessage({ tun, ...daten }) as Promise<T>) : Promise.reject(new Error('Nur in der App')));

/** Die Android-App. Sie zeigt dasselbe Heft wie der Browser und hilft nur bei Dateien, Vibration und der Zurück-Taste. */
interface Android {
  gibAus: (name: string, art: string, daten: string) => void;
  spuere: (was: string) => void;
}
export const android = typeof window === 'undefined' ? undefined : (window as unknown as { bogenAndroid?: Android }).bogenAndroid;

/** Kleiner fühlbarer Tick, zum Beispiel wenn der Bogen einrastet. */
export function spuere(was: 'tick' | 'fertig' | 'fehler' = 'tick'): void {
  if (huelle) void rufe('spuere', { was }).catch(() => undefined);
  else android?.spuere(was);
}
