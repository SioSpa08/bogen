import type { ExperimentSnapshot, ParamValues } from '../src/physics/simulations/types';
import { Pen } from '../src/vis2d/pen';
import type { Scene, SceneOut } from '../src/vis2d/scenes';

/** Zeichenfläche ohne Browser: merkt sich ungültige Zahlen und wo Text steht. */
export interface Label {
  t: string;
  x1: number;
  x2: number;
  y: number;
  h: number;
}
interface Probe {
  bad: string[];
  labels: Label[];
}

const fakeCtx = (probe: Probe | null): CanvasRenderingContext2D => {
  // Verschiebung und Skalierung mitführen, damit die Lage von Text stimmt; Drehungen zählen nicht mit
  let [tx, ty, sx, turned] = [0, 0, 1, false];
  const stack: Array<[number, number, number, boolean]> = [];
  const state: Record<string, unknown> = { globalAlpha: 1, font: '12px x', canvas: { width: 1, height: 1 } };
  const px = () => Number(/([\d.]+)px/.exec(String(state.font))?.[1] ?? 12);
  const special: Record<string, (...a: never[]) => unknown> = {
    measureText: ((t: string) => ({ width: t.length * px() * 0.53 })) as never,
    createLinearGradient: (() => ({ addColorStop: (_o: number, c: string) => check('Farbe', [c]) })) as never,
    createRadialGradient: ((...a: number[]) => {
      check('createRadialGradient', a);
      return { addColorStop: (_o: number, c: string) => check('Farbe', [c]) };
    }) as never,
    createPattern: (() => ({})) as never,
    createImageData: ((w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(Math.max(4, w * h * 4)) })) as never,
    getImageData: ((_x: number, _y: number, w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) })) as never,
    save: (() => stack.push([tx, ty, sx, turned])) as never,
    restore: (() => {
      const q = stack.pop();
      if (q) [tx, ty, sx, turned] = q;
    }) as never,
    translate: ((x: number, y: number) => {
      check('translate', [x, y]);
      tx += x * sx;
      ty += y;
    }) as never,
    scale: ((x: number, y: number) => {
      check('scale', [x, y]);
      sx *= x;
    }) as never,
    rotate: ((a: number) => {
      check('rotate', [a]);
      if (Math.abs(a) > 0.02) turned = true;
    }) as never,
    fillText: ((t: string, x: number, y: number) => {
      check('fillText', [x, y, t]);
      if (probe && !turned && sx > 0) probe.labels.push({ t, x1: tx + x, x2: tx + x + t.length * px() * 0.53, y: ty + y, h: px() });
    }) as never,
  };
  function check(name: string, args: readonly unknown[]): void {
    if (!probe) return;
    for (const a of args) if ((typeof a === 'number' && !Number.isFinite(a)) || (typeof a === 'string' && /NaN|undefined|Infinity/.test(a))) probe.bad.push(`${name}(${args.map(String).join(', ')})`);
  }
  return new Proxy(state, {
    get: (_t, key: string) => special[key] ?? (key in state ? state[key] : (...a: unknown[]) => check(key, a)),
    set: (_t, key: string, v) => {
      if (key === 'fillStyle' || key === 'strokeStyle' || key === 'lineWidth') check(key, [v]);
      state[key] = v;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
};

/** Stellt so viel von `document` bereit, wie die Szenen brauchen. */
export function installFakeDocument(): void {
  (globalThis as { document?: unknown }).document ??= {
    createElement: () => {
      const c: Record<string, unknown> = { width: 1, height: 1 };
      const ctx = fakeCtx(null);
      c.getContext = () => ctx;
      return c;
    },
  };
}

export function probeScene(scene: Scene, params: ParamValues, snap: ExperimentSnapshot, o: { clock?: number; hideValues?: boolean; print?: boolean; stift?: typeof Pen; theme?: 'obsidian' | 'daylight' } = {}): Probe & { out: SceneOut; pen: Pen } {
  const probe: Probe = { bad: [], labels: [] };
  const pen = new (o.stift ?? Pen)(fakeCtx(probe), { width: 1280, height: 800, dpr: 1, theme: o.theme ?? 'obsidian', clock: o.clock ?? 1.3, hideValues: Boolean(o.hideValues), print: o.print });
  const out = scene(pen, params, snap);
  return { ...probe, out, pen };
}
