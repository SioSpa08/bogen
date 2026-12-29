import { CONST } from '../constants';
import { buildLabStand } from './apparatusParts';
import type { ExperimentRuntime, ExperimentSnapshot, ParamValues, SceneBody3D, Vec3, Vector3D } from './types';

/** Grundversuche der Mittelstufe: gleichförmige Bewegung und Hookesches Gesetz. */

const num = (p: ParamValues, key: string, fallback: number, lo: number, hi: number): number => {
  const v = p[key];
  return Math.max(lo, Math.min(hi, typeof v === 'number' && Number.isFinite(v) ? v : fallback));
};
const de = (v: number, d: number): string => v.toFixed(d).replace('.', ',');

const TRACK_M = 100;

export function createUniformMotionRuntime(): ExperimentRuntime {
  let t = 0;
  let hold = 0;

  const cfg = (p: ParamValues) => {
    const v1 = num(p, 'v1', 5, 0, 12);
    const v2 = num(p, 'v2', 3, 0, 12);
    const lead = num(p, 'lead', 30, 0, 60);
    // Zeitpunkt, an dem der erste Wagen die 100 m erreicht
    const tEnd = Math.min(v1 > 0 ? TRACK_M / v1 : Infinity, v2 > 0 ? (TRACK_M - lead) / v2 : Infinity, 60);
    const tMeetRaw = v1 > v2 ? lead / (v1 - v2) : -1;
    const tMeet = tMeetRaw >= 0 && v1 * tMeetRaw <= TRACK_M && lead > 0 ? tMeetRaw : -1;
    return { v1, v2, lead, tEnd, tMeet };
  };

  return {
    reset() {
      t = 0;
      hold = 0;
    },
    step(dt, params) {
      const { tEnd } = cfg(params);
      if (t < tEnd) {
        t = Math.min(tEnd, t + dt);
      } else {
        hold += dt;
        if (hold > 2.5) {
          t = 0;
          hold = 0;
        }
      }
    },
    snapshot(params): ExperimentSnapshot {
      const c = cfg(params);
      const tNow = Math.min(t, c.tEnd);
      const s1 = c.v1 * tNow;
      const s2 = c.lead + c.v2 * tNow;
      const X = (m: number) => -4 + (m / TRACK_M) * 8;

      const cart = (id: string, s: number, z: number, material: SceneBody3D['material']): SceneBody3D[] => [
        { id: `${id}-body`, kind: 'box', position: [X(s), 0.42, z], scale: [0.8, 0.2, 0.42], material, castShadow: true },
        { id: `${id}-cabin`, kind: 'box', position: [X(s) - 0.05, 0.6, z], scale: [0.4, 0.17, 0.36], material: 'labGlass' },
        ...[-0.25, 0.25].flatMap((dx) =>
          [-0.22, 0.22].map((dz): SceneBody3D => ({ id: `${id}-w${dx}${dz}`, kind: 'cylinder', position: [X(s) + dx, 0.27, z + dz], rotation: [Math.PI / 2, 0, 0], scale: [0.11, 0.06, 0.11], material: 'rubberFoot' }))
        ),
      ];
      const bodies: SceneBody3D[] = [
        { id: 'um-road', kind: 'box', position: [0, 0.08, 0], scale: [9.2, 0.14, 2.6], material: 'bakeliteDark' },
        { id: 'um-divider', kind: 'box', position: [0, 0.155, 0], scale: [9.0, 0.02, 0.03], material: 'ceramicWhite' },
        ...Array.from({ length: 11 }, (_, i): SceneBody3D => ({ id: `um-mark-${i}`, kind: 'box', position: [X(i * 10), 0.16, 0], scale: [0.025, 0.02, i % 5 === 0 ? 2.4 : 1.6], material: 'ceramicWhite', layer: 'measuring' })),
        ...[0, 5, 10].map((i): SceneBody3D => ({ id: `um-post-${i}`, kind: 'cylinder', position: [X(i * 10), 0.5, -1.18], scale: [0.04, 0.7, 0.04], material: 'enamelRed', layer: 'measuring' })),
        ...cart('um-a', s1, 0.6, 'accent:electric'),
        ...cart('um-b', s2, -0.6, 'accent:magnetic'),
      ];
      const vectors: Vector3D[] = [];
      const addV = (id: string, s: number, z: number, v: number, accent: 'electric' | 'magnetic') => {
        if (v > 0.05) vectors.push({ id, origin: [X(s) + 0.42, 0.5, z] as Vec3, dir: [1, 0, 0], length: 0.25 + v * 0.11, accent, label: '\\vec{v}', layer: 'kinematicVectors', formula: 'v = \\frac{\\Delta s}{\\Delta t}', magnitudeText: `${de(v, 1)} m/s`, description: 'Der Pfeil bleibt gleich lang: Das Tempo ändert sich nicht.' });
      };
      addV('um-va', s1, 0.6, c.v1, 'electric');
      addV('um-vb', s2, -0.6, c.v2, 'magnetic');

      const tMax = Math.max(4, Math.min(60, c.tEnd));
      return {
        experimentId: 'found-uniform-motion',
        time: tNow,
        bodies,
        vectors,
        trails: [],
        cameraPresets: [
          { id: 'overview', label: 'Gesamte Strecke', position: [0.4, 4.4, 7.4], target: [0, 0.4, 0] },
          { id: 'follow', label: 'Wagen A begleiten', position: [-2, 1.7, 4], target: [-2, 0.4, 0.4], followBodyId: 'um-a-body', followOffset: [1.6, 1.3, 3] },
        ],
        coordinateLegend: { xAxis: '+x: Strecke s [m]', yAxis: '+y: Höhe' },
        plot: {
          title: 's-t-Diagramm: Die Steigung ist das Tempo',
          xLabel: 't [s]',
          yLabel: 's [m]',
          xMin: 0,
          xMax: tMax,
          yMin: 0,
          yMax: TRACK_M,
          cursorX: tNow,
          series: [
            { id: 'a', label: 'Wagen A', accent: 'electric', points: [[0, 0], [tMax, Math.min(TRACK_M, c.v1 * tMax)]] },
            { id: 'b', label: 'Wagen B', accent: 'magnetic', points: [[0, c.lead], [tMax, Math.min(TRACK_M, c.lead + c.v2 * tMax)]] },
          ],
        },
        readouts: [
          { label: 'Zeit $t$', value: de(tNow, 1), unit: 's', accent: 'neutral' },
          { label: 'Wagen A $s$', value: de(s1, 1), unit: 'm', accent: 'electric' },
          { label: 'Wagen B $s$', value: de(s2, 1), unit: 'm', accent: 'magnetic' },
          { label: 'Treffpunkt nach', value: c.tMeet > 0 ? de(c.tMeet, 1) : '–', unit: c.tMeet > 0 ? 's' : '', accent: 'lorentz' },
        ],
        causalStepIndex: tNow < c.tEnd * 0.33 ? 0 : tNow < c.tEnd * 0.66 ? 1 : 2,
        statusText: c.tMeet > 0
          ? `Wagen A holt $${de(c.v1 - c.v2, 1)}\\,\\text{m}$ pro Sekunde auf und ist nach $${de(c.tMeet, 1)}\\,\\text{s}$ gleichauf.`
          : 'Wagen A holt Wagen B auf dieser Strecke nicht ein.',
        metrics: { s1, s2, v1: c.v1, v2: c.v2, tMeet: c.tMeet, sMeet: c.tMeet > 0 ? c.v1 * c.tMeet : 0 },
      };
    },
  };
}

/** Dehnung, ab der die Feder dauerhaft verformt wird. */
const ELASTIC_LIMIT_M = 0.25;

function springExtension(forceN: number, springD: number): number {
  const limitForce = springD * ELASTIC_LIMIT_M;
  if (forceN <= limitForce) return forceN / springD;
  // Jenseits der Grenze gibt das Material nach: gleiche Kraft, deutlich mehr Dehnung.
  return ELASTIC_LIMIT_M + (forceN - limitForce) / (springD * 0.4);
}

export function createHookeRuntime(): ExperimentRuntime {
  let t = 0;
  let s = 0;
  let v = 0;

  const cfg = (p: ParamValues) => {
    const springD = num(p, 'springD', 40, 10, 100);
    const massG = num(p, 'massG', 200, 0, 500);
    const F = (massG / 1000) * CONST.g;
    const sEq = springExtension(F, springD);
    return { springD, massG, F, sEq, elastic: F <= springD * ELASTIC_LIMIT_M + 1e-9 };
  };

  return {
    reset() {
      t = 0;
      s = 0;
      v = 0;
    },
    step(dt, params) {
      const { springD, massG, sEq } = cfg(params);
      // Gedämpftes Einschwingen auf die neue Ruhelage (exakte Lösung pro Teilschritt nicht nötig, kleine Schritte genügen)
      const omega = Math.sqrt(springD / (massG / 1000 + 0.06));
      const steps = Math.max(1, Math.ceil(dt / 0.004));
      const h = dt / steps;
      for (let i = 0; i < steps; i++) {
        v += (-omega * omega * (s - sEq) - 2 * 0.16 * omega * v) * h;
        s += v * h;
      }
      s = Math.max(-0.02, s);
      t += dt;
    },
    snapshot(params): ExperimentSnapshot {
      const c = cfg(params);
      const top = 4.1;
      const k = 5; // Weltlänge pro Meter Dehnung
      const len = Math.max(0.6, Math.min(3.1, 1 + s * k));
      const yHook = top - len;
      const discs = Math.ceil(c.massG / 100);
      const bodies: SceneBody3D[] = [
        ...buildLabStand('hk-stand', -1.1, 0, 4.3, 0.42),
        { id: 'hk-arm', kind: 'cylinder', position: [-0.5, top + 0.1, 0], rotation: [0, 0, Math.PI / 2], scale: [0.05, 1.3, 0.05], material: 'enamelSilver' },
        { id: 'hk-spring', kind: 'helix', position: [0, yHook + len / 2, 0], scale: [0.2, len, 0.2], material: 'enamelSilver', geo: { turns: 12, tubeRadius: 0.035 } },
        { id: 'hk-pointer', kind: 'box', position: [0.42, yHook, 0], scale: [0.7, 0.025, 0.04], material: 'enamelRed', layer: 'measuring' },
        { id: 'hk-hook', kind: 'cylinder', position: [0, yHook - 0.14, 0], scale: [0.025, 0.28, 0.025], material: 'darkSteel' },
        { id: 'hk-ruler', kind: 'box', position: [1, 2.35, -0.04], scale: [0.3, 3.6, 0.04], material: 'ceramicWhite', layer: 'measuring' },
        ...Array.from({ length: 13 }, (_, i): SceneBody3D => ({ id: `hk-tick-${i}`, kind: 'box', position: [0.92, top - 1 - i * 0.05 * k * 0.8, 0], scale: [i % 5 === 0 ? 0.2 : 0.12, 0.015, 0.02], material: 'bakeliteDark', layer: 'measuring' })),
        ...Array.from({ length: discs }, (_, i): SceneBody3D => {
          const part = Math.min(1, c.massG / 100 - i);
          return { id: `hk-disc-${i}`, kind: 'cylinder', position: [0, yHook - 0.36 - i * 0.16, 0], scale: [0.28, 0.13 * (0.4 + 0.6 * part), 0.28], material: 'brass', castShadow: true };
        }),
      ];
      const Fspring = c.elastic ? c.springD * s : c.F;
      const vectors: Vector3D[] = c.massG > 0 ? [
        { id: 'hk-fg', origin: [0, yHook - 0.36 - discs * 0.16, 0.05], dir: [0, -1, 0], length: 0.2 + c.F * 0.16, accent: 'neutral', label: '\\vec{F}_{\\text{G}}', layer: 'forceVectors', formula: 'F_{\\text{G}} = m \\cdot g', magnitudeText: `${de(c.F, 2)} N`, description: 'Die Erde zieht das Gewichtsstück nach unten.' },
        { id: 'hk-ff', origin: [0, yHook, 0.25], dir: [0, 1, 0], length: 0.2 + Math.max(0, Fspring) * 0.16, accent: 'forceEl', label: '\\vec{F}_{\\text{F}}', layer: 'forceVectors', formula: 'F = D \\cdot s', magnitudeText: `${de(Math.max(0, Fspring), 2)} N`, description: 'Die gedehnte Feder zieht zurück. In Ruhe sind beide Kräfte gleich groß.' },
      ] : [];

      const sMax = 0.5;
      const line: Array<[number, number]> = [];
      for (let i = 0; i <= 50; i++) {
        const F = (i / 50) * 5;
        const x = springExtension(F, c.springD);
        if (x <= sMax) line.push([x * 100, F]);
      }
      return {
        experimentId: 'found-hooke',
        time: t,
        bodies,
        vectors,
        trails: [],
        cameraPresets: [
          { id: 'overview', label: 'Gesamt', position: [1.2, 3.0, 6.6], target: [0, 2.3, 0] },
          { id: 'scale', label: 'Lineal ablesen', position: [0.9, 2.8, 3.2], target: [0.5, 2.5, 0] },
        ],
        coordinateLegend: { xAxis: '+x: Lineal', yAxis: '+y: Höhe' },
        plot: {
          title: 'F-s-Diagramm: Die Steigung ist D',
          xLabel: 's [cm]',
          yLabel: 'F [N]',
          xMin: 0,
          xMax: Math.min(sMax * 100, Math.max(12, (line[line.length - 1]?.[0] ?? 12))),
          yMin: 0,
          yMax: 5,
          cursorX: c.sEq * 100,
          series: [{ id: 'fs', label: `D = ${c.springD} N/m`, accent: 'forceEl', points: line }],
        },
        statusBadge: c.elastic ? undefined : { label: 'Elastizitätsgrenze überschritten', detail: 'Die Feder verformt sich dauerhaft, F = D · s gilt nicht mehr.', tone: 'warn' },
        readouts: [
          { label: 'Kraft $F$', value: de(c.F, 2), unit: 'N', accent: 'neutral' },
          { label: 'Dehnung $s$', value: de(c.sEq * 100, 1), unit: 'cm', accent: 'motion' },
          { label: 'Federkonstante $D$', value: de(c.springD, 0), unit: 'N/m', accent: 'forceEl' },
          { label: 'Gespeichert $E$', value: de(0.5 * c.springD * c.sEq * c.sEq, 3), unit: 'J', accent: 'electric' },
        ],
        causalStepIndex: !c.elastic ? 3 : Math.abs(s - c.sEq) > 0.01 ? 0 : 1,
        statusText: c.elastic
          ? `$s = \\frac{F}{D} = \\frac{${de(c.F, 2)}\\,\\text{N}}{${c.springD}\\,\\text{N/m}} = ${de(c.sEq * 100, 1)}\\,\\text{cm}$`
          : 'Überdehnt: Die Gerade im Diagramm knickt ab.',
        metrics: { F: c.F, sEq: c.sEq, sNow: s, springD: c.springD, massG: c.massG, elastic: c.elastic ? 1 : 0 },
      };
    },
  };
}
