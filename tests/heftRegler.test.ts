import { expect, it } from 'vitest';
import { reglerVon, VERSUCHE } from '../heft/src/abitur';
import { stillerLauf } from '../heft/src/diagramm';
import { stehtStill } from '../heft/src/mathe';
import { ladeSzene } from '../heft/src/szenen';
import { EXPERIMENT_BY_ID, getDefaultParams } from '../src/physics/curriculum/catalog';
import { loadExperimentRuntime } from '../src/physics/simulations/registry';
import type { ParamDef, ParamValues } from '../src/physics/simulations/types';
import { Pen } from '../src/vis2d/pen';
import type { Scene } from '../src/vis2d/scenes';
import { installFakeDocument } from './sceneHarness';

installFakeDocument();

let log: string[] = [];
/** Zeichnet drei Momente und merkt sich dabei jeden Strich, geschriebene Zahlen nur mit `text`. */
async function striche(id: string, scene: Scene, p: ParamValues, text = false): Promise<string> {
  log = [];
  const rt = stehtStill(id) ? stillerLauf(id) : await loadExperimentRuntime(id);
  rt.reset(p);
  const lage: Record<string, unknown> = { font: '12px x', globalAlpha: 1, canvas: { width: 1, height: 1 } };
  const besonders: Record<string, unknown> = {
    measureText: (t: string) => ({ width: t.length * 6 }),
    createLinearGradient: () => ({ addColorStop: () => undefined }),
    createRadialGradient: () => ({ addColorStop: () => undefined }),
    createPattern: () => ({}),
    createImageData: (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
    getImageData: (_x: number, _y: number, w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
    putImageData: (b: ImageData) => {
      let q = 0;
      for (let i = 0; i < b.data.length; i += 41) q = (q * 31 + b.data[i]) >>> 0;
      log.push(`bild${q}`);
    },
    fillText: (t: string) => void (text && log.push(t)),
    strokeText: () => undefined,
  };
  const ctx = new Proxy(lage, {
    get: (t, k: string) => t[k] ?? besonders[k] ?? ((...a: unknown[]) => void log.push(k + a.map((q) => (typeof q === 'number' ? q.toFixed(1) : '')).join())),
    set: (t, k: string, v) => {
      t[k] = v;
      if (/Style|Alpha|lineWidth/.test(k)) log.push(String(v));
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  const echt = document.createElement;
  document.createElement = (() => ({ width: 1, height: 1, getContext: () => ctx })) as never;
  for (const bis of [0, 40, 80]) {
    for (let i = 0; i < bis; i++) rt.step(1 / 60, p);
    scene(new Pen(ctx, { width: 960, height: 600, dpr: 1, theme: 'daylight', clock: 1.3 + bis / 60, hideValues: false, print: true }), p, rt.snapshot(p));
  }
  document.createElement = echt;
  return log.join(';');
}
/** Hier darf sich nichts tun, das ist gerade die Physik daran: geschlitzter Ring, Strom aus, Licht mit zu wenig Energie. */
const ZU_RECHT = ['em-thomson-ring coilCurrent ringKind=slotted', 'em-thomson-ring coilCurrent coilPower=off', 'q-photo counterVoltage cathode=Zn', 'q-photo counterVoltage cathode=Cu'];
const werte = (d: ParamDef): Array<string | number | boolean> =>
  d.kind === 'select' ? (d.options ?? []).map((o) => o.value) : d.kind === 'toggle' ? [true, false] : [d.min ?? 0, d.max ?? 1, ((d.min ?? 0) + (d.max ?? 1)) / 2];

it.each(Object.keys(VERSUCHE) as Array<keyof typeof VERSUCHE>)('%s: jeder Regler, der zu sehen ist, verändert auch die Zeichnung', async (fach) => {
  const tot: string[] = [];
  for (const e of VERSUCHE[fach]) {
    const spec = EXPERIMENT_BY_ID[e.id];
    const scene = (await ladeSzene(e.id))!;
    const basis: ParamValues = { ...getDefaultParams(spec), __fidelity: 'ideal' };
    const lagen: Array<[string, ParamValues]> = [['', basis]];
    for (const d of reglerVon(e.id, spec.params, basis)) if (d.kind === 'select') for (const o of d.options ?? []) if (o.value !== basis[d.key]) lagen.push([` ${d.key}=${o.value}`, { ...basis, [d.key]: o.value }]);
    for (const [name, p] of lagen) {
      const [vorher, mitText] = [await striche(e.id, scene, p), await striche(e.id, scene, p, true)];
      for (const d of reglerVon(e.id, spec.params, p)) {
        let lebt = false;
        for (const v of werte(d)) if (!lebt && v !== p[d.key]) lebt = (await striche(e.id, scene, { ...p, [d.key]: v }, d.kind === 'select')) !== (d.kind === 'select' ? mitText : vorher);
        if (!lebt) tot.push(`${e.id} ${d.key}${name}`);
      }
    }
  }
  expect(tot.filter((t) => !ZU_RECHT.includes(t))).toEqual([]);
}, 30000);
