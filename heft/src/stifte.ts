import { mach } from './dom';
import { gleite } from './regung';
import type { Strich } from './typen';

/** Wie dick die Stifte schreiben und wie sehr das Heft die Linien beruhigt. */
type Stift = Strich['mit'];
type Hilfe = 0 | 1 | 2;
interface Stifte {
  dicke: Record<Stift, number>;
  hilfe: Hilfe;
  /** Beim Schreiben passende Formeln anbieten. */
  formeln: boolean;
}
const KEY = 'bogen-stifte';
const lade = (): Stifte => {
  let da: Partial<Stifte> = {};
  try {
    da = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Stifte>;
  } catch {
    /* dann eben normal */
  }
  return { dicke: { stift: 1, bleistift: 1, marker: 1, ...da.dicke }, hilfe: da.hilfe ?? 1, formeln: da.formeln ?? true };
};
let stifte: Stifte | null = null;
export const dieStifte = (): Stifte => (stifte ??= lade());
const merke = (): void => {
  try {
    localStorage.setItem(KEY, JSON.stringify(stifte));
  } catch {
    /* gilt dann nur bis zum Schließen */
  }
};

/** So weit wird geglättet, in Papierpunkten. Buchstaben sind rund 20 hoch und behalten ihre Form. */
const WEITE = [0.45, 1.2, 2.2] as const;
/** Beruhigt eine fertige Linie. Anfang, Ende und Ecken bleiben genau, wo sie sind. */
export function beruhige(p: readonly number[], hilfe: Hilfe): number[] {
  const n = p.length / 3;
  const weite = WEITE[hilfe];
  if (n < 5) return [...p];
  const weg = new Float64Array(n);
  for (let i = 1; i < n; i++) weg[i] = weg[i - 1] + Math.hypot(p[3 * i] - p[3 * i - 3], p[3 * i + 1] - p[3 * i - 2]);
  // Feste Stellen: Anfang, Ende und Spitzen, wo die Richtung auf kurzem Weg stark kippt
  const fest = [0];
  for (let i = 1; i < n - 1; i++) {
    let [a, b] = [i, i];
    while (a > 0 && weg[i] - weg[a] < 2.5) a--;
    while (b < n - 1 && weg[b] - weg[i] < 2.5) b++;
    const [ux, uy, vx, vy] = [p[3 * i] - p[3 * a], p[3 * i + 1] - p[3 * a + 1], p[3 * b] - p[3 * i], p[3 * b + 1] - p[3 * i + 1]];
    if (ux * vx + uy * vy < 0.35 * Math.hypot(ux, uy) * Math.hypot(vx, vy)) fest.push(i);
  }
  fest.push(n - 1);
  const aus = [...p];
  let f = 0;
  for (let i = 1; i < n - 1; i++) {
    while (f < fest.length - 2 && fest[f + 1] <= i) f++;
    const platz = Math.min(weg[i] - weg[fest[f]], weg[fest[f + 1]] - weg[i]);
    const w = Math.min(weite, platz / 2.5);
    if (w < 0.05) continue;
    const summe = [0, 0, 0, 0];
    const nimm = (j: number): boolean => {
      const d = (weg[j] - weg[i]) / w;
      if (Math.abs(d) > 2.5) return false;
      // Dicht liegende Messpunkte sollen nicht mehr zählen als weit auseinander liegende
      const g = Math.exp(-d * d * 0.5) * (weg[Math.min(n - 1, j + 1)] - weg[Math.max(0, j - 1)] + 1e-6);
      for (let k = 0; k < 3; k++) summe[k] += g * p[3 * j + k];
      summe[3] += g;
      return true;
    };
    nimm(i);
    for (let j = i - 1; j >= 0 && nimm(j); j--);
    for (let j = i + 1; j < n && nimm(j); j++);
    for (let k = 0; k < 3; k++) aus[3 * i + k] = Math.round((summe[k] / summe[3]) * 100) / 100;
  }
  // Der Druck springt stärker als die Hand: einmal vor, einmal zurück, damit die Linie überall gleichmäßig dicker und dünner wird
  for (const [von, bis, schritt] of [[1, n, 1], [n - 2, -1, -1]] as const) {
    let d = aus[3 * (von - schritt) + 2];
    for (let i = von; i !== bis; i += schritt) {
      d += (aus[3 * i + 2] - d) * Math.min(1, Math.abs(weg[i] - weg[i - schritt]) / 5);
      aus[3 * i + 2] = Math.round(d * 1000) / 1000;
    }
  }
  return aus;
}

/** Kleine Auswahl unter der Werkzeugleiste: Dicke und Schreibhilfe. */
export function stiftWahl(w: Stift, zu: () => void): HTMLElement {
  const box = mach('div', 'stiftwahl');
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', 'Stift einstellen');
  const reihe = <T extends number>(name: string, werte: ReadonlyArray<readonly [T, string]>, da: T, setz: (v: T) => void, bild: boolean): HTMLElement => {
    const r = mach('div', 'wahl');
    r.setAttribute('role', 'radiogroup');
    r.setAttribute('aria-label', name);
    for (const [v, wort] of werte) {
      const b = mach('button', '', bild ? '' : wort);
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(v === da));
      b.setAttribute('aria-label', wort);
      if (bild) {
        const i = mach('i', 'dicke');
        i.style.setProperty('--d', `${(w === 'marker' ? 9 : 3.4) * v}px`);
        b.append(i);
      }
      b.onclick = () => {
        setz(v);
        merke();
        const alt = [...r.children].find((q) => q.getAttribute('aria-checked') === 'true') as HTMLElement | undefined;
        for (const q of r.children) q.setAttribute('aria-checked', String(q === b));
        gleite(alt, b);
      };
      r.append(b);
    }
    return r;
  };
  const s = dieStifte();
  box.append(reihe('Dicke', [[0.7, 'Fein'], [1, 'Normal'], [1.5, 'Kräftig']], s.dicke[w], (v) => (s.dicke[w] = v), true));
  if (w !== 'marker') {
    const z = mach('div', 'stiftwahl-zeile');
    z.append(mach('span', '', 'Schreibhilfe'), reihe<Hilfe>('Schreibhilfe', [[0, 'Aus'], [1, 'Leicht'], [2, 'Stark']], s.hilfe, (v) => (s.hilfe = v), false));
    const f = mach('div', 'stiftwahl-zeile');
    f.append(mach('span', '', 'Formeln ergänzen'), reihe<0 | 1>('Formeln ergänzen', [[0, 'Aus'], [1, 'An']], s.formeln ? 1 : 0, (v) => (s.formeln = v === 1), false));
    box.append(z, f);
  }
  const draussen = (e: Event): void => {
    if (box.contains(e.target as Node)) return;
    document.removeEventListener('pointerdown', draussen, true);
    box.remove();
    zu();
  };
  document.addEventListener('pointerdown', draussen, true);
  return box;
}
