import { mach } from './dom';
import { geh, gleite } from './regung';
import { type Farben, LEUCHTER, TINTEN, tinteVon, zeichneStrich } from './tinte';
import type { Linie, Strich } from './typen';

/** Wie die Stifte schreiben und wie sehr das Heft die Linien beruhigt. */
type Stift = Strich['mit'];
type Hilfe = 0 | 1 | 2;
interface Stifte {
  dicke: Record<Stift, number>;
  /** Fehlt etwas, ist es die normale Tinte und eine durchgezogene Linie. */
  farbe: Partial<Record<Stift, string>>;
  linie: Partial<Record<Stift, Linie>>;
  /** Die zuletzt selbst gemischte Farbe. */
  eigene: Partial<Record<Stift, string>>;
  hilfe: Hilfe;
  /** Nur die Stelle unter dem Radierer oder gleich den ganzen Strich, dazu sein Radius auf dem Papier. */
  radierer: { genau: boolean; r: number };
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
  return { dicke: { stift: 1, bleistift: 1, marker: 1, ...da.dicke }, farbe: { ...da.farbe }, linie: { ...da.linie }, eigene: { ...da.eigene }, hilfe: da.hilfe ?? 1, radierer: { genau: false, r: 7, ...da.radierer }, formeln: da.formeln ?? true };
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

const FARBNAMEN: Record<string, string> = { schwarz: 'Schwarz', rot: 'Rot', gruen: 'Grün', violett: 'Violett', rosa: 'Rosa', blau: 'Blau' };
const NORMAL: Record<Stift, string> = { stift: 'Blau', bleistift: 'Graphit', marker: 'Gelb' };

/** Eine Reihe Tintenkleckse. Der letzte mischt sich selbst. */
export function farbReihe(w: Stift, f: Farben, jetzt: string | undefined, nimm: (farbe: string | undefined) => void): HTMLElement {
  const s = dieStifte();
  const r = mach('div', 'tinten');
  r.setAttribute('role', 'radiogroup');
  r.setAttribute('aria-label', 'Farbe');
  const waehle = (b: Element): void => {
    for (const q of r.querySelectorAll('[role=radio]')) q.setAttribute('aria-checked', String(q === b));
  };
  for (const v of [undefined, ...Object.keys(w === 'marker' ? LEUCHTER : TINTEN)]) {
    const b = mach('button', 'klecks');
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-label', v ? FARBNAMEN[v] : NORMAL[w]);
    b.setAttribute('aria-checked', String(v === jetzt));
    b.style.setProperty('--f', tinteVon({ mit: w, farbe: v }, f));
    b.onclick = () => {
      waehle(b);
      nimm(v);
    };
    r.append(b);
  }
  const selbst = mach('label', 'klecks eigene');
  const ein = mach('input');
  ein.type = 'color';
  const da = jetzt?.startsWith('#') ? jetzt : s.eigene[w];
  ein.value = da ?? '#0E7C86';
  ein.setAttribute('role', 'radio');
  ein.setAttribute('aria-label', 'Eigene Farbe');
  ein.setAttribute('aria-checked', String(Boolean(jetzt?.startsWith('#'))));
  const zeig = (): void => {
    selbst.classList.toggle('leer', !s.eigene[w] && !jetzt?.startsWith('#'));
    selbst.style.setProperty('--f', tinteVon({ mit: w, farbe: ein.value }, f));
  };
  const setz = (): void => {
    s.eigene[w] = ein.value;
    zeig();
    waehle(ein);
    nimm(ein.value);
  };
  // Schon das Antippen nimmt die eigene Farbe, ändern kann man sie dann noch
  if (da) ein.onclick = setz;
  ein.oninput = setz;
  zeig();
  selbst.append(ein);
  r.append(selbst);
  return r;
}

/** Eine kleine Welle, wie man sie beim Ausprobieren auf den Rand malt. */
const PROBE = Array.from({ length: 61 }, (_, i) => [10 + i * 4.1, 26 - 9 * Math.sin(i / 6.2) * Math.min(1, i / 8, (60 - i) / 8), 0.5 + 0.25 * Math.sin(i / 9)]).flat();

function reihe<T extends number | string>(name: string, werte: ReadonlyArray<readonly [T, string]>, da: T, setz: (v: T) => void, bilder = false): HTMLElement {
  const r = mach('div', 'wahl');
  r.setAttribute('role', 'radiogroup');
  r.setAttribute('aria-label', name);
  for (const [v, wort] of werte) {
    const b = mach('button', '', bilder ? '' : wort);
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(v === da));
    b.setAttribute('aria-label', wort);
    if (bilder) b.append(mach('i', `linie ${v}`));
    b.onclick = () => {
      setz(v);
      const alt = [...r.children].find((q) => q.getAttribute('aria-checked') === 'true') as HTMLElement | undefined;
      for (const q of r.children) q.setAttribute('aria-checked', String(q === b));
      gleite(alt, b);
    };
    r.append(b);
  }
  return r;
}
/** Ein Keil statt einer Skala: links fein, rechts dick. */
function keilRegler(name: string, [von, bis, schritt]: readonly [number, number, number], da: number, sag: () => string, setz: (v: number) => void): HTMLElement {
  const keil = mach('div', 'keil');
  const r = mach('input', 'dickenregler');
  Object.assign(r, { type: 'range', min: String(von), max: String(bis), step: String(schritt) });
  r.setAttribute('aria-label', name);
  r.value = String(da);
  r.setAttribute('aria-valuetext', sag());
  r.oninput = () => {
    setz(Number(r.value));
    r.setAttribute('aria-valuetext', sag());
  };
  keil.append(r);
  return keil;
}
function tafel(zu: () => void): HTMLElement {
  const box = mach('div', 'stiftwahl');
  box.setAttribute('role', 'group');
  const schluss = (): void => {
    document.removeEventListener('pointerdown', draussen, true);
    document.removeEventListener('keydown', taste, true);
    geh(box);
    zu();
  };
  const draussen = (e: Event): void => {
    if (!box.contains(e.target as Node)) schluss();
  };
  const taste = (e: KeyboardEvent): void => {
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    // Mit der Tastatur geht es dort weiter, wo man herkam
    box.parentElement?.querySelector<HTMLElement>("[aria-pressed='true']")?.focus();
    schluss();
  };
  document.addEventListener('pointerdown', draussen, true);
  document.addEventListener('keydown', taste, true);
  return box;
}

export function radiererWahl(zu: () => void): HTMLElement {
  const { radierer } = dieStifte();
  const box = tafel(zu);
  box.setAttribute('aria-label', 'Radierer einstellen');
  box.append(
    reihe<0 | 1>('Radieren', [[0, 'Ganze Striche'], [1, 'Nur die Stelle']], radierer.genau ? 1 : 0, (v) => {
      radierer.genau = v === 1;
      merke();
    }),
    keilRegler('Größe', [4, 26, 1], radierer.r, () => `${Math.round((radierer.r * 2 * 5) / 26)} mm`, (v) => {
      radierer.r = v;
      merke();
    })
  );
  return box;
}

/** Kleine Auswahl unter der Werkzeugleiste: Farbe, Dicke, Linie und Schreibhilfe. Gilt nur für diesen Stift. */
export function stiftWahl(w: Stift, f: Farben, neu: () => void, zu: () => void): HTMLElement {
  const s = dieStifte();
  const box = tafel(zu);
  box.setAttribute('aria-label', 'Stift einstellen');
  // Ganz oben schreibt der Stift genau so, wie er gleich auf dem Papier schreibt
  const bild = mach('canvas', 'stiftprobe');
  const schaerfe = Math.min(3, window.devicePixelRatio || 1);
  [bild.width, bild.height] = [266 * schaerfe, 52 * schaerfe];
  const zeig = (): void => {
    const c = bild.getContext('2d')!;
    c.setTransform(schaerfe, 0, 0, schaerfe, 0, 0);
    c.fillStyle = f.papier;
    c.fillRect(0, 0, 266, 52);
    zeichneStrich(c, { t: 's', mit: w, p: PROBE, glatt: true, dicke: s.dicke[w], farbe: s.farbe[w], linie: s.linie[w] }, f, false);
  };
  const geaendert = (): void => {
    merke();
    zeig();
    neu();
  };
  zeig();
  const farbe = farbReihe(w, f, s.farbe[w], (v) => {
    if (v) s.farbe[w] = v;
    else delete s.farbe[w];
    geaendert();
  });
  // Ein Schritt mehr ist immer gleich viel dicker, egal ob fein oder kräftig
  const dicke = keilRegler('Dicke', [-1, 1, 0.1], Math.round((Math.log(s.dicke[w]) / Math.log(3)) * 10) / 10, () => `${Math.round(100 * s.dicke[w])} %`, (v) => {
    s.dicke[w] = Math.round(3 ** v * 100) / 100;
    geaendert();
  });
  box.append(bild, farbe, dicke);
  if (w !== 'marker') {
    const linie = reihe<Linie | 'voll'>('Linie', [['voll', 'Durchgezogen'], ['strich', 'Gestrichelt'], ['punkt', 'Gepunktet']], s.linie[w] ?? 'voll', (v) => {
      if (v === 'voll') delete s.linie[w];
      else s.linie[w] = v;
      geaendert();
    }, true);
    const z = mach('div', 'stiftwahl-zeile');
    const hilfe = reihe<Hilfe>('Schreibhilfe', [[0, 'Aus'], [1, 'Leicht'], [2, 'Stark']], s.hilfe, (v) => {
      s.hilfe = v;
      geaendert();
    });
    z.append(mach('span', '', 'Schreibhilfe'), hilfe);
    const q = mach('div', 'stiftwahl-zeile');
    const formeln = reihe<0 | 1>('Formeln ergänzen', [[0, 'Aus'], [1, 'An']], s.formeln ? 1 : 0, (v) => {
      s.formeln = v === 1;
      geaendert();
    });
    q.append(mach('span', '', 'Formeln ergänzen'), formeln);
    box.append(linie, z, q);
  }
  return box;
}
