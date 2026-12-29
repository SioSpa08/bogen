import { beforeAll, describe, expect, it } from 'vitest';
import { reglerVon, VERSUCHE } from '../heft/src/abitur';
import { SCHRIFT } from '../heft/src/schrift';
import { Skizze } from '../heft/src/skizze';
import { ladeSzene } from '../heft/src/szenen';
import type { Fach } from '../heft/src/typen';
import { EXPERIMENT_BY_ID, getDefaultParams } from '../src/physics/curriculum/catalog';
import { loadExperimentRuntime } from '../src/physics/simulations/registry';
import type { ParamDef, ParamValues } from '../src/physics/simulations/types';
import { installFakeDocument, probeScene } from './sceneHarness';

/** Merkt sich jedes Zeichen, das in Handschrift erscheinen soll. */
const zeichen = new Set<string>();
beforeAll(() => {
  installFakeDocument();
  (globalThis as { Path2D?: unknown }).Path2D ??= class {
    moveTo(): void {}
    lineTo(): void {}
    quadraticCurveTo(): void {}
    addPath(): void {}
  };
  const echt = SCHRIFT.get.bind(SCHRIFT);
  SCHRIFT.get = (c) => {
    zeichen.add(c);
    return echt(c);
  };
});

const raender = (d: ParamDef): Array<string | number | boolean> =>
  d.kind === 'select' ? (d.options ?? []).map((o) => o.value) : d.kind === 'toggle' ? [true, false] : [d.min ?? 0, d.max ?? 1];

/** Zeichnet jeden Versuch dieser Fächer an allen Reglerenden, hell und dunkel. */
export const pruefeVersuche = (...faecher: Fach[]): void => pruefeTeil(faecher, 0, 1);
/** Viele Versuche auf mehrere Dateien verteilen, damit sie gleichzeitig laufen: Teil `nr` von `von`. */
export function pruefeTeil(faecher: Fach[], nr: number, von: number): void {
  describe(`Heft: gezeichnete Versuche, ${faecher.join(' und ')}${von > 1 ? `, Teil ${nr + 1}` : ''}`, () => {
  it.each(faecher.flatMap((f) => VERSUCHE[f]).filter((_, i) => i % von === nr).map((e) => [e.name, e] as const))('%s: Szene, Regler und Zahlen stimmen bis an die Ränder', async (_n, e) => {
    const scene = (await ladeSzene(e.id))!;
    expect(scene).toBeTruthy();
    const { params: defs } = EXPERIMENT_BY_ID[e.id];
    // Jeder Regler der Liste gehört wirklich zum Versuch
    const da = defs.map((d) => d.key);
    for (const r of e.regler) {
      const [, key, bei] = /^([^@!]+)(?:!\w+)?(?:@([^=!]+)[=!].+)?/.exec(r)!;
      expect(da, r).toContain(key);
      if (bei) expect(da, r).toContain(bei);
    }
    const basis = { ...getDefaultParams(EXPERIMENT_BY_ID[e.id]), __fidelity: 'ideal' } as ParamValues;
    const zeig = reglerVon(e.id, defs, basis);
    expect(zeig.length).toBeGreaterThan(0);
    expect(zeig.length).toBeLessThanOrEqual(5);
    const faelle: ParamValues[] = [basis, ...zeig.flatMap((d) => raender(d).map((v) => ({ ...basis, [d.key]: v })))];
    for (const p of faelle) {
      const rt = await loadExperimentRuntime(e.id);
      rt.reset(p);
      for (const t of [0, 0.4, 2]) {
        for (let i = 0; i < t * 60; i++) rt.step(1 / 60, p);
        for (const theme of ['daylight', 'obsidian'] as const) {
          const { bad } = probeScene(scene, p, rt.snapshot(p), { stift: Skizze, theme, print: t > 1, clock: t });
          expect(bad.slice(0, 3), `${e.id} ${JSON.stringify(p)} t=${t}`).toEqual([]);
        }
      }
    }
  }, 20_000);

  it('hat für jedes gebrauchte Zeichen eine Handschrift', () => {
    expect(zeichen.size).toBeGreaterThan(40);
    expect([...zeichen].filter((c) => c.trim() && !SCHRIFT.has(c) && c !== '\u0304')).toEqual([]);
  });
});
}
