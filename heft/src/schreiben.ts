import { saubereForm } from './formen';
import { spuere } from './huelle';
import { abWannNeu, type Mess } from './messpunkte';
import { beruhige, dieStifte } from './stifte';
import { type Farben, zeichneStrich } from './tinte';
import type { Strich, Werkzeug } from './typen';

export interface Schreiber {
  skala: () => number;
  /** Linke obere Ecke der Zeichenfläche auf dem Papier, wenn sie nur einen Ausschnitt zeigt. */
  ursprung?: () => readonly [number, number];
  werkzeug: () => Werkzeug;
  farben: () => Farben;
  fertig: (s: Strich) => void;
  radiere: (x: number, y: number) => void;
  radiert?: () => void;
  /** Kurzer Tipp. true heißt: Hier war etwas zum Antippen, also kein Punkt. `stift` heißt: Es könnte auch ein i-Punkt sein. */
  tipp?: (x: number, y: number, stift: boolean) => boolean;
  /** Eingekreister Bereich als x, y, x, y … */
  lasso?: (p: number[]) => void;
}

/** Länge des Fadens in Papierpunkten, etwa ein Drittel Millimeter. */
const FADEN = 1.8;
let stiftZuletzt = -Infinity;
let stiftUnten = false;
/** Vergrößertes Papier wird etwas weniger scharf gerechnet, sonst geht dem iPad der Speicher aus. */
const PUNKTE = 13e6;
const schaerfe = (flaeche: number): number => Math.min(2, window.devicePixelRatio || 1, Math.sqrt(PUNKTE / flaeche));

/** So viele Papierpunkte passen bei dieser Größe in voller Schärfe auf eine Zeichenfläche. */
export const platz = (skala: number): number => PUNKTE / (skala * Math.min(2, window.devicePixelRatio || 1)) ** 2;
/** Passt das ganze Blatt bei dieser Größe in voller Schärfe auf eine Zeichenfläche? */
export const passtScharf = (breite: number, hoehe: number, skala: number): boolean => schaerfe(breite * hoehe * skala * skala) >= Math.min(2, window.devicePixelRatio || 1);
/** Bei `x, y` beginnt der Ausschnitt des Papiers. Ein Bildpunkt der Fläche ist genau einer auf dem Bildschirm, sonst wird die Tinte weich. */
export function passeAn(canvas: HTMLCanvasElement, breite: number, hoehe: number, skala: number, x = 0, y = 0, hoechstens = 2): CanvasRenderingContext2D {
  const s = Math.min(hoechstens, schaerfe(breite * hoehe * skala * skala));
  const k = skala * s;
  canvas.width = Math.round(breite * k);
  canvas.height = Math.round(hoehe * k);
  canvas.style.width = `${canvas.width / s}px`;
  canvas.style.height = `${canvas.height / s}px`;
  const [px, py] = [Math.round(x * k), Math.round(y * k)];
  canvas.style.left = `${px / s}px`;
  canvas.style.top = `${py / s}px`;
  const c = canvas.getContext('2d')!;
  c.setTransform(k, 0, 0, k, -px, -py);
  return c;
}

/** Stift und Maus schreiben, Finger scrollen. Der laufende Strich liegt auf einer eigenen Ebene. */
export function machSchreibbar(canvas: HTMLCanvasElement, h: Schreiber): void {
  let s: Strich | null = null;
  let radiert: [number, number] | null = null;
  let kreis: number[] | null = null;
  let finger: { id: number; x: number; y: number; t: number } | null = null;
  let start = [0, 0];
  let weit = 0;
  let kasten: [number, number, number, number] | null = null;
  let id = -1;
  let bild = 0;
  /** Wohin der Stift gleich kommt. Wird nur gezeigt, nie gespeichert, damit die Linie an der Spitze bleibt. */
  let gleich: number[] = [];
  /** Die letzten Meldungen des Stifts, um Wiederholtes zu erkennen. */
  let roh: Mess[] = [];

  const ort = (e: PointerEvent, r = canvas.getBoundingClientRect()): [number, number] => {
    const [x0, y0] = h.ursprung?.() ?? [0, 0];
    return [x0 + (e.clientX - r.left) / h.skala(), y0 + (e.clientY - r.top) / h.skala()];
  };
  /** Aus der Skizze ist eine saubere Form geworden, danach ändert der Stift nichts mehr. */
  let form = false;
  /** Bei starker Hilfe zieht der Stift die Linie an einem kurzen Faden hinter sich her. Das hält sie ruhig. */
  let faden: [number, number] | null = null;
  let halten = 0;
  let ruhigSeit: [number, number] = [0, 0];
  const forme = (): void => {
    const f = s && s.mit !== 'marker' ? saubereForm(s.p) : null;
    if (!s || !f) return;
    form = true;
    s.p = f;
    gleich = [];
    for (let i = 0; i < f.length; i += 3) weite(f[i], f[i + 1]);
    spuere('tick');
    bild ||= requestAnimationFrame(male);
  };
  const warte = (x: number, y: number): void => {
    if (Math.hypot(x - ruhigSeit[0], y - ruhigSeit[1]) < 3 && halten) return;
    ruhigSeit = [x, y];
    window.clearTimeout(halten);
    halten = window.setTimeout(forme, 480);
  };
  const ctx = (): CanvasRenderingContext2D => canvas.getContext('2d')!;
  const wisch = (): void => {
    if (kasten) ctx().clearRect(kasten[0] - 20, kasten[1] - 20, kasten[2] - kasten[0] + 40, kasten[3] - kasten[1] + 40);
  };
  const weite = (x: number, y: number): void => {
    kasten = kasten ? [Math.min(kasten[0], x), Math.min(kasten[1], y), Math.max(kasten[2], x), Math.max(kasten[3], y)] : [x, y, x, y];
  };
  /** Einmal je Bild zeichnen, egal wie viele Messpunkte der Stift inzwischen geschickt hat. */
  const male = (): void => {
    bild = 0;
    if (!s) return;
    wisch();
    for (let i = 0; i < gleich.length; i += 3) weite(gleich[i], gleich[i + 1]);
    // Schon beim Schreiben ruhig: Der Sensor zittert ein wenig, das soll man nie sehen
    const p = s.glatt && !form ? beruhige(s.p, Math.max(1, dieStifte().hilfe) as 1 | 2) : s.p;
    zeichneStrich(ctx(), { ...s, p: gleich.length ? [...p, ...gleich] : p }, h.farben(), false);
  };
  const dazu = (e: PointerEvent): void => {
    if (!s || form) return;
    const r = canvas.getBoundingClientRect();
    const alle = e.getCoalescedEvents?.() ?? [];
    const stark = s.mit !== 'marker' && dieStifte().hilfe === 2;
    const alles = alle.length ? alle : [e];
    const paket = alles.map((q): Mess => ({ x: q.clientX, y: q.clientY, t: q.timeStamp }));
    const ab = abWannNeu(roh, paket);
    roh = [...roh, ...paket.slice(ab)].slice(-40);
    for (const q of alles.slice(ab)) {
      let [x, y] = ort(q, r);
      if (stark) {
        const [fx, fy] = faden ?? [x, y];
        const d = Math.hypot(x - fx, y - fy);
        const mit = d > FADEN ? (d - FADEN) / d : 0;
        [x, y] = faden = [fx + (x - fx) * mit, fy + (y - fy) * mit];
      }
      const n = s.p.length;
      if (n && Math.hypot(s.p[n - 3] - x, s.p[n - 2] - y) < 0.3) continue;
      s.p.push(Math.round(x * 100) / 100, Math.round(y * 100) / 100, Math.round((q.pressure || 0.5) * 100) / 100);
      weit = Math.max(weit, Math.hypot(x - start[0], y - start[1]));
      weite(x, y);
    }
    if (s.mit !== 'marker') warte(...ort(e, r));
    gleich = e.pointerType === 'pen' ? (e.getPredictedEvents?.() ?? []).slice(0, 2).flatMap((q) => [...ort(q, r), q.pressure || 0.5]) : [];
  };
  const leere = (): void => {
    const c = ctx();
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.restore();
  };
  const maleKreis = (p: number[]): void => {
    leere();
    const c = ctx();
    c.save();
    c.beginPath();
    for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
    c.setLineDash([7, 6]);
    c.lineWidth = 1.8;
    c.lineJoin = 'round';
    c.strokeStyle = h.farben().text;
    c.stroke();
    c.restore();
  };
  const radiereBis = (x: number, y: number): void => {
    const [ax, ay] = radiert ?? [x, y];
    const n = Math.max(1, Math.ceil(Math.hypot(x - ax, y - ay) / 6));
    for (let i = 1; i <= n; i++) h.radiere(ax + ((x - ax) * i) / n, ay + ((y - ay) * i) / n);
    radiert = [x, y];
    // Man sieht, wie groß der Radierer ist
    const c = ctx();
    const { r } = dieStifte().radierer;
    c.clearRect(ax - r - 3, ay - r - 3, 2 * r + 6, 2 * r + 6);
    c.save();
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.lineWidth = 1.2;
    c.strokeStyle = h.farben().neben;
    c.stroke();
    c.restore();
  };

  canvas.addEventListener('pointerdown', (e) => {
    const [x, y] = ort(e);
    if (e.pointerType === 'touch') {
      finger = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp };
      return;
    }
    if (s || radiert || kreis || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    if (e.pointerType === 'pen') stiftUnten = true;
    id = e.pointerId;
    try {
      canvas.setPointerCapture(id);
    } catch {
      /* Zeiger schon wieder weg */
    }
    start = [x, y];
    weit = 0;
    form = false;
    faden = null;
    roh = [];
    kasten = null;
    const mit = h.werkzeug();
    if (mit === 'radierer') radiereBis(x, y);
    else if (mit === 'lasso') kreis = [x, y];
    else {
      s = { t: 's', mit, p: [] };
      const { dicke, farbe, linie } = dieStifte();
      if (dicke[mit] !== 1) s.dicke = dicke[mit];
      if (farbe[mit]) s.farbe = farbe[mit];
      if (linie[mit]) s.linie = linie[mit];
      if (mit !== 'marker') s.glatt = true;
      if (e.pointerType !== 'pen') s.ohneDruck = true;
      canvas.style.mixBlendMode = mit === 'marker' ? (h.farben().dunkel ? 'lighten' : 'multiply') : '';
      dazu(e);
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    if (radiert) radiereBis(...ort(e));
    else if (kreis) {
      const [x, y] = ort(e);
      kreis.push(x, y);
      weit = Math.max(weit, Math.hypot(x - start[0], y - start[1]));
      maleKreis(kreis);
    } else if (s) {
      dazu(e);
      bild ||= requestAnimationFrame(male);
    }
  });
  const ende = (e: PointerEvent): void => {
    if (finger?.id === e.pointerId) {
      const nah = Math.hypot(e.clientX - finger.x, e.clientY - finger.y) < 10 && e.timeStamp - finger.t < 450;
      finger = null;
      if (nah && e.type === 'pointerup') h.tipp?.(...ort(e), false);
      return;
    }
    if (e.pointerId !== id) return;
    id = -1;
    if (e.pointerType === 'pen') {
      stiftUnten = false;
      stiftZuletzt = performance.now();
    }
    if (radiert) {
      radiert = null;
      leere();
      h.radiert?.();
    }
    if (kreis) {
      const p = kreis;
      kreis = null;
      leere();
      if (weit < 6) h.tipp?.(start[0], start[1], false);
      else h.lasso?.(p);
    }
    if (s) {
      const fertig = s;
      s = null;
      cancelAnimationFrame(bild);
      window.clearTimeout(halten);
      bild = halten = 0;
      gleich = [];
      wisch();
      if (fertig.glatt && !form) fertig.p = beruhige(fertig.p, dieStifte().hilfe);
      canvas.style.mixBlendMode = '';
      if (weit < 3 && h.tipp?.(start[0], start[1], true)) return;
      if (fertig.p.length) h.fertig(fertig);
    }
  };
  canvas.addEventListener('pointerup', ende);
  canvas.addEventListener('pointercancel', ende);
  // Safari würde sonst auch mit dem Stift scrollen. Der Handballen zählt kurz nach dem Schreiben auch nicht.
  const halt = (e: TouchEvent): void => {
    const stift = Array.from(e.changedTouches).some((t) => (t as Touch & { touchType?: string }).touchType === 'stylus');
    if (stift || stiftUnten || performance.now() - stiftZuletzt < 350) e.preventDefault();
  };
  canvas.addEventListener('touchstart', halt, { passive: false });
  canvas.addEventListener('touchmove', halt, { passive: false });
}
