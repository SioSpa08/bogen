import { beforeAll, describe, expect, it } from 'vitest';
import { EXPERIMENTS, getDefaultParams } from '../src/physics/curriculum/catalog';
import { loadExperimentRuntime } from '../src/physics/simulations/registry';
import type { ParamValues } from '../src/physics/simulations/types';
import { IN_3D, loadScene, SCENE_IDS } from '../src/vis2d/scenes';
import { TEXTS_3D } from '../src/vis2d/scenes/raum';
import { installFakeDocument, probeScene } from './sceneHarness';

beforeAll(installFakeDocument);

describe('Bilder der Versuche', () => {
  it('jeder Versuch hat genau eine Ansicht: 2D-Szene oder 3D', () => {
    const drawn = new Set(SCENE_IDS);
    for (const e of EXPERIMENTS) expect(Number(drawn.has(e.id)) + Number(e.id in IN_3D), e.id).toBe(1);
    expect(Object.keys(TEXTS_3D).sort()).toEqual(Object.keys(IN_3D).sort());
  });

  it.each(EXPERIMENTS.map((e) => e.id))('%s zeichnet mit Startwerten und allen Beispielen nur gültige Zahlen', async (id) => {
    const spec = EXPERIMENTS.find((e) => e.id === id)!;
    const scene = await loadScene(id);
    const rt = await loadExperimentRuntime(id);
    for (const preset of [{}, ...(spec.presets ?? []).map((q) => q.params)]) {
      const params = { ...getDefaultParams(spec), ...preset } as ParamValues;
      rt.reset(params);
      for (const steps of [0, 60, 300]) {
        for (let i = 0; i < steps; i++) rt.step(1 / 60, params);
        const snap = rt.snapshot(params);
        let out = TEXTS_3D[id]?.(params, snap);
        if (scene) {
          const r = probeScene(scene, params, snap, { clock: steps / 60 });
          expect(r.bad.slice(0, 3), id).toEqual([]);
          for (const h of r.pen.handles) expect(Number.isFinite(h.x + h.y + h.r), id).toBe(true);
          out = r.out;
        }
        expect(out?.look.length ?? 0, id).toBeGreaterThan(20);
        expect(`${out?.look} ${out?.calc ?? ''}`, id).not.toMatch(/NaN|undefined|Infinity/);
      }
    }
  }, 30_000);
});
