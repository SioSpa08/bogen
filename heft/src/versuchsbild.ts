import { EXPERIMENT_BY_ID, getDefaultParams } from '../../src/physics/curriculum/catalog';
import { loadExperimentRuntime } from '../../src/physics/simulations/registry';
import type { ExperimentRuntime, ParamValues } from '../../src/physics/simulations/types';
import { paintScene } from '../../src/vis2d/sceneStage';
import type { Scene } from '../../src/vis2d/scenes';
import { DIAGRAMM, stillerLauf } from './diagramm';
import { stehtStill } from './mathe';
import { Skizze } from './skizze';
import { ladeSzene } from './szenen';
import type { Versuch } from './typen';

export interface Aufbau {
  rt: ExperimentRuntime;
  scene: Scene;
  params: ParamValues;
  zeit: number;
}
const SCHRITT = 1 / 60;

/** Baut den Versuch auf und spult ihn bis zum gewünschten Moment vor. */
export async function stelleAuf(id: string, params: ParamValues = {}, zeit = 0): Promise<Aufbau> {
  const [rt, scene] = await Promise.all([stehtStill(id) ? stillerLauf(id) : loadExperimentRuntime(id), ladeSzene(id)]);
  if (!scene) throw new Error(`Keine Szene für ${id}`);
  const alle: ParamValues = id === DIAGRAMM ? { ...params } : { ...getDefaultParams(EXPERIMENT_BY_ID[id]), __fidelity: 'ideal', ...params };
  rt.reset(alle);
  // Lange Läufe nicht ganz nachrechnen, sonst ruckelt das Öffnen
  const ende = performance.now() + 120;
  let t = 0;
  while (t < zeit - SCHRITT / 2 && performance.now() < ende) {
    rt.step(SCHRITT, alle);
    t += SCHRITT;
  }
  return { rt, scene, params: alle, zeit: t };
}

export function zeichne(a: Aufbau, dunkel: boolean, w: number, h: number, dpr = 2): HTMLCanvasElement {
  const c = document.createElement('canvas');
  paintScene(c, a.scene, a.rt.snapshot(a.params), a.params, { width: w, height: h, dpr, theme: dunkel ? 'obsidian' : 'daylight', clock: a.zeit, hideValues: false, print: true, stift: Skizze });
  return c;
}

/** Lässt eine Zeichnung in `c` Strich für Strich entstehen. Hört auf, sobald `an` nein sagt. */
export async function lassEntstehen(d: Versuch, dunkel: boolean, c: HTMLCanvasElement, an: () => boolean, dauer = 1100): Promise<void> {
  const a = await stelleAuf(d.id, d.params, d.zeit ?? 0);
  const x = c.getContext('2d')!;
  const male = (rest: number): number => {
    Skizze.feder = { rest, lang: 0 };
    try {
      const bild = zeichne(a, dunkel, d.w, d.h, c.width / d.w);
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.clearRect(0, 0, c.width, c.height);
      x.drawImage(bild, 0, 0, c.width, c.height);
      return Skizze.feder.lang;
    } finally {
      Skizze.feder = null;
    }
  };
  const lang = male(0);
  const seit = performance.now();
  await new Promise<void>((fertig) => {
    const weiter = (): void => {
      const t = (performance.now() - seit) / dauer;
      if (t >= 1 || !an()) {
        fertig();
        return;
      }
      male(lang * (1 - (1 - t) ** 1.6));
      requestAnimationFrame(weiter);
    };
    requestAnimationFrame(weiter);
  });
}

/** Friert den Moment ein: einmal für helles, einmal für dunkles Papier. */
export const beide = (a: Aufbau, d: Versuch): [HTMLCanvasElement, HTMLCanvasElement] => [zeichne(a, false, d.w, d.h), zeichne(a, true, d.w, d.h)];
export const zeichneVersuch = async (d: Versuch): Promise<[HTMLCanvasElement, HTMLCanvasElement]> => (d.stumm ? skizziere(d.id, d.w, d.h, true, 1.2, d.params) : beide(await stelleAuf(d.id, d.params, d.zeit ?? 0), d));

/** Zeichnung mit den Grundeinstellungen, auf Wunsch ohne jede Beschriftung. */
export async function skizziere(id: string, w: number, h: number, stumm: boolean, zeit = 1.2, params: ParamValues = {}): Promise<[HTMLCanvasElement, HTMLCanvasElement]> {
  const a = await stelleAuf(id, params, zeit);
  Skizze.ohneSchrift = stumm;
  try {
    return [zeichne(a, false, w, h), zeichne(a, true, w, h)];
  } finally {
    Skizze.ohneSchrift = false;
  }
}

const minis = new Map<string, Promise<HTMLCanvasElement>>();
/** Kleines Bild ohne Beschriftung für die Auswahl. */
export function mini(id: string, dunkel: boolean, w: number, h: number): Promise<HTMLCanvasElement> {
  const key = `${id}|${dunkel}`;
  let m = minis.get(key);
  if (!m) {
    m = stelleAuf(id, {}, 1.2).then((a) => {
      Skizze.ohneSchrift = true;
      try {
        return zeichne(a, dunkel, w, h);
      } finally {
        Skizze.ohneSchrift = false;
      }
    });
    minis.set(key, m);
  }
  return m;
}
