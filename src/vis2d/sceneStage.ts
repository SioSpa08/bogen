import type { ThemeId } from '../design/tokens';
import { EXPERIMENT_BY_ID } from '../physics/curriculum/catalog';
import type { ExperimentSnapshot, ParamValues } from '../physics/simulations/types';
import { type Handle, Pen } from './pen';
import { loadScene, type Scene, type SceneOut } from './scenes';

export interface SceneView {
  theme: ThemeId;
  hideValues: boolean;
  print?: boolean;
  /** Platz für eine Abspielleiste unten im Bild; ohne Angabe 44. */
  foot?: number;
}

/** Hält gezogene Werte in den Grenzen und Schritten der Regler. */
export function fitParams(expId: string, patch: ParamValues): ParamValues {
  const defs = EXPERIMENT_BY_ID[expId]?.params ?? [];
  const out: ParamValues = {};
  for (const [key, raw] of Object.entries(patch)) {
    const def = defs.find((d) => d.key === key);
    if (!def) continue;
    if (def.kind !== 'range' || typeof raw !== 'number') {
      out[key] = raw;
      continue;
    }
    if (!Number.isFinite(raw)) continue;
    const { min = -Infinity, max = Infinity, step } = def;
    const from = Number.isFinite(min) ? min : 0;
    const v = step ? from + Math.round((raw - from) / step) * step : raw;
    out[key] = Number(Math.max(min, Math.min(max, v)).toFixed(6));
  }
  return out;
}

const HINT_KEY = 'physik-lab-drag-seen';
export const SCENE_FONTS = ['italic 20px KaTeX_Math', '20px KaTeX_Main', '400 20px "IBM Plex Sans"', '600 20px "IBM Plex Sans"'];

/** Bühne für 2D-Versuche: lädt die Szene, zeichnet sie scharf und macht Gegenstände greifbar. */
export class SceneStage {
  out: SceneOut | null = null;
  private scene: Scene | null = null;
  private sceneId = '';
  private pen: Pen | null = null;
  private clock = 0;
  private hover: Handle | null = null;
  private drag: { index: number; dx: number; dy: number } | null = null;
  private hintSeen = false;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly redraw: () => void,
    private readonly onPatch: (patch: ParamValues) => void,
    /** Womit gezeichnet wird und woher die Szene kommt; das Heft nimmt hier seinen Handschrift-Stift. */
    private readonly art: { stift?: typeof Pen; lade?: (id: string) => Promise<Scene | null> } = {}
  ) {
    try {
      this.hintSeen = localStorage.getItem(HINT_KEY) === '1';
    } catch {
      /* Speicher gesperrt: Hinweis erscheint eben wieder */
    }
    // Formelschrift wird sonst erst geladen, wenn irgendwo auf der Seite eine Formel steht
    void Promise.all(SCENE_FONTS.map((f) => document.fonts.load(f))).then(() => this.redraw());
    canvas.addEventListener('pointerdown', (e) => {
      const i = this.hit(e);
      if (i < 0 || !this.pen) return;
      const [x, y] = this.world(e);
      const h = this.pen.handles[i];
      if (h.move === 'tap') {
        this.onPatch(fitParams(this.sceneId, h.set(x, y)));
        return;
      }
      this.drag = { index: i, dx: h.x - x, dy: h.y - y };
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = 'grabbing';
    });
    canvas.addEventListener('pointermove', (e) => {
      if (this.drag && this.pen) {
        const h = this.pen.handles[this.drag.index];
        if (!h) return;
        const [x, y] = this.world(e);
        const patch = fitParams(this.sceneId, h.set(x + this.drag.dx, y + this.drag.dy));
        if (Object.keys(patch).length) this.onPatch(patch);
        return;
      }
      const i = this.hit(e);
      const next = i >= 0 ? (this.pen?.handles[i] ?? null) : null;
      if ((next === null) !== (this.hover === null)) {
        this.hover = next;
        canvas.style.cursor = next ? (next.move === 'tap' ? 'pointer' : 'grab') : '';
        this.redraw();
      }
    });
    const end = () => {
      if (!this.drag) return;
      this.drag = null;
      canvas.style.cursor = this.hover ? 'grab' : '';
      if (!this.hintSeen) {
        this.hintSeen = true;
        try {
          localStorage.setItem(HINT_KEY, '1');
        } catch {
          /* siehe oben */
        }
      }
      this.redraw();
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('pointerleave', () => {
      if (this.drag || !this.hover) return;
      this.hover = null;
      this.redraw();
    });
    // Beim Ziehen eines Gegenstands soll die Seite auf dem Handy nicht mitscrollen
    canvas.addEventListener('touchstart', (e) => {
      const t = e.touches[0];
      if (t && this.hit(t) >= 0) e.preventDefault();
    }, { passive: false });
  }

  private world(e: { clientX: number; clientY: number }): readonly [number, number] {
    const r = this.canvas.getBoundingClientRect();
    // Im Heft wird die Bühne verkleinert gezeigt, dann zählt die Größe vor dem Verkleinern
    const f = this.canvas.clientWidth / (r.width || 1);
    return this.pen!.toWorld((e.clientX - r.left) * f, (e.clientY - r.top) * f);
  }

  /** Liegt hier etwas zum Greifen? */
  hits(e: { clientX: number; clientY: number }): boolean {
    return this.hit(e) >= 0;
  }

  private hit(e: { clientX: number; clientY: number }): number {
    if (!this.pen) return -1;
    const [x, y] = this.world(e);
    let best = -1;
    let dist = Number.POSITIVE_INFINITY;
    this.pen.handles.forEach((h, i) => {
      const d = Math.hypot(h.x - x, h.y - y) - Math.max(h.r, 20 / this.pen!.k);
      if (d <= 0 && d < dist) {
        best = i;
        dist = d;
      }
    });
    return best;
  }

  /** Lässt Strömungen und Elektronen weiterlaufen. */
  advance(dt: number): void {
    this.clock += dt;
  }

  render(snap: ExperimentSnapshot, params: ParamValues, view: SceneView): void {
    if (this.sceneId !== snap.experimentId) {
      this.sceneId = snap.experimentId;
      this.scene = null;
      this.out = null;
      this.hover = null;
      this.drag = null;
      const id = this.sceneId;
      void (this.art.lade ?? loadScene)(id).then((scene) => {
        if (this.sceneId !== id) return;
        this.scene = scene;
        this.redraw();
      });
    }
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    if (!this.scene || width < 10 || height < 10) return;
    this.pen = paintScene(this.canvas, this.scene, snap, params, { width, height, clock: this.clock, foot: 44, stift: this.art.stift, ...view }, (out) => {
      this.out = out;
    });
    this.drawHandles();
  }

  private drawHandles(): void {
    const g = this.pen;
    if (!g) return;
    const active = this.drag ? g.handles[this.drag.index] : this.hover;
    // Viele Schalter nebeneinander sind schon als Auswahl gezeichnet und brauchen keinen Ring
    const menu = g.handles.filter((h) => h.move === 'tap').length > 2;
    const seen = g.written.length;
    const first = g.handles.findIndex((h) => !menu || h.move !== 'tap');
    g.handles.forEach((h, i) => {
      const on = active !== null && Math.hypot(h.x - active.x, h.y - active.y) < 0.6;
      if (menu && h.move === 'tap') return;
      const r = h.r + 0.8;
      g.circle(h.x, h.y, r, { c: 'paper', w: on ? 1.1 : 0.8, a: 0.55 });
      g.circle(h.x, h.y, r, { c: 'electric', w: on ? 0.55 : 0.35, a: on ? 1 : 0.6, dash: on ? undefined : [1.1, 1.1] });
      const c = on ? 'electric' : 'soft';
      // Kleine Pfeilspitzen zeigen, wohin man ziehen kann
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        if (h.move === 'tap' || (dx && h.move === 'y') || (dy && h.move === 'x')) continue;
        const x = h.x + dx * (r + 1);
        const y = h.y + dy * (r + 1);
        g.path([[x + dx * 1.5, y + dy * 1.5], [x - dy * 1.1, y - dx * 1.1], [x + dy * 1.1, y + dx * 1.1]], { fill: c, c: 'paper', w: 0.2, close: true });
      }
      if (i === first && !this.hintSeen && !this.drag) {
        const hint = h.move === 'tap' ? 'Tipp mich an' : 'Zieh mich';
        const w = g.textWidth(hint, 3.4, true) + 5;
        // Freier Platz rund um den Griff: nichts verdecken, auch nicht unter der Abspielleiste landen
        const bar = { x: g.L + 190 / g.k, y: g.B + 62 / g.k };
        const spots: Array<readonly [number, number]> = [[h.x, h.y - r - 7], [h.x, h.y + r + 7], [h.x + r + w / 2 + 4, h.y], [h.x - r - w / 2 - 4, h.y], [h.x, h.y + r + 14], [h.x + r + w / 2 + 4, h.y + 8], [h.x - r - w / 2 - 4, h.y + 8]];
        const cost = ([px, py]: readonly [number, number]): number => {
          const [a, b, c, d] = [px - w / 2, py - 3, px + w / 2, py + 3];
          const out = a < g.L + 1 || c > g.R - 1 || b < g.B + 1 || d > g.T - 1 || (a < bar.x && b < bar.y);
          return (out ? 1000 : 0) + g.written.slice(0, seen).reduce((sum, q) => sum + Math.max(0, Math.min(c, q[2]) - Math.max(a, q[0])) * Math.max(0, Math.min(d, q[3]) - Math.max(b, q[1])), 0);
        };
        const [x, y] = spots.reduce((best, q) => (cost(q) < cost(best) - 0.5 ? q : best));
        g.hint(x, y, w, hint);
      }
    });
  }
}

/** Zeichnet eine Szene in passender Auflösung; auch für Arbeitsblatt und Vorschaubilder. */
export function paintScene(
  canvas: HTMLCanvasElement,
  scene: Scene,
  snap: ExperimentSnapshot,
  params: ParamValues,
  o: SceneView & { width: number; height: number; clock: number; dpr?: number; stift?: typeof Pen },
  onOut?: (out: SceneOut) => void
): Pen | null {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const dpr = o.dpr ?? Math.min(2, window.devicePixelRatio || 1);
  const w = Math.round(o.width * dpr);
  const h = Math.round(o.height * dpr);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const pen = new (o.stift ?? Pen)(ctx, { width: o.width, height: o.height, dpr, theme: o.theme, clock: o.clock, hideValues: o.hideValues, print: o.print, foot: o.foot });
  const out = scene(pen, params, snap);
  onOut?.(out);
  return pen;
}
