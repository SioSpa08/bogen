import { EXPERIMENT_BY_ID, getDefaultParams } from '../physics/curriculum/catalog';
import type { ExperimentSpec } from '../physics/curriculum/catalogTypes';
import { getDidacticJourney } from '../physics/curriculum/teachCurriculum';
import { getTrianglesFor } from '../physics/curriculum/triangles';
import { loadExperimentRuntime } from '../physics/simulations/registry';
import type { ExperimentSnapshot, ParamDef, ParamValues, TelemetryReadout } from '../physics/simulations/types';
import { loadScene } from '../vis2d/scenes';
import { paintScene, SCENE_FONTS } from '../vis2d/sceneStage';
import { katexToHtml, renderRichMath } from './katexHelper';
import { renderExperimentThumbnailSvg } from './simThumbnails';
import { triangleFigureHtml, triangleFormula } from './triangleUI';

export interface WorksheetData {
  spec: ExperimentSpec;
  /** Bild des Versuchs einmal mit und einmal ohne Messwerte (PNG-Daten-URL); 3D-Versuche haben keins. */
  sketchOpen: string | null;
  sketchBlank: string | null;
  /** Messreihe mit einem Regler: Spalten und ausgerechnete Zeilen für die Lösung. */
  table: { slider: ParamDef; columns: TelemetryReadout[]; rows: Array<{ x: number; values: string[] }> } | null;
}

const cache = new Map<string, WorksheetData>();

/** Rechnet den Versuch kurz durch und zeichnet die Skizze für das Arbeitsblatt. */
export async function loadWorksheetData(id: string): Promise<WorksheetData> {
  const hit = cache.get(id);
  if (hit) return hit;
  const spec = EXPERIMENT_BY_ID[id];
  const rt = await loadExperimentRuntime(id);
  const defaults: ParamValues = { ...getDefaultParams(spec), __fidelity: 'ideal' };
  const run = (params: ParamValues): ExperimentSnapshot => {
    rt.reset(params);
    for (let i = 0; i < 40; i++) rt.step(0.02, params);
    return rt.snapshot(params);
  };
  // Werte, die sich laufend ändern, kann man nicht ablesen und kommen nicht in die Tabelle
  const first = run(defaults).readouts.map((r) => r.value);
  for (let i = 0; i < 9; i++) rt.step(0.02, defaults);
  const steady = rt.snapshot(defaults).readouts.flatMap((r, i) => (r.value === first[i] ? [i] : [])).slice(0, 3);
  const snap = run(defaults);
  let table: WorksheetData['table'] = null;
  // Der erste Regler, bei dem sich in der Tabelle auch wirklich etwas ändert
  for (const slider of steady.length > 0 ? visibleSliders(spec) : []) {
    const rows = tableValues(slider).map((x) => {
      const values = run({ ...defaults, [slider.key]: x }).readouts;
      return {
        x,
        values: steady.map((i) => {
          const r = values[i];
          if (!r) return '';
          return r.unit && r.unit !== snap.readouts[i].unit ? `${r.value} ${r.unit}` : String(r.value);
        }),
      };
    });
    if (rows.every((row) => row.values.join() === rows[0].values.join())) continue;
    table = { slider, columns: steady.map((i) => snap.readouts[i]), rows };
    break;
  }
  run(defaults);
  const scene = await loadScene(id);
  await Promise.all(SCENE_FONTS.map((f) => document.fonts?.load(f)));
  const draw = (hideValues: boolean): string | null => {
    if (!scene) return null;
    const canvas = document.createElement('canvas');
    paintScene(canvas, scene, snap, defaults, { width: 860, height: 500, dpr: 2, theme: 'daylight', clock: 2.2, hideValues, print: true });
    return canvas.toDataURL('image/png');
  };
  const data: WorksheetData = { spec, table, sketchOpen: draw(false), sketchBlank: draw(true) };
  cache.set(id, data);
  return data;
}

const lines = (n: number): string => `<div class="ws-lines">${'<i></i>'.repeat(n)}</div>`;

/** Alle Schieberegler, die mit den Startwerten sichtbar sind. */
function visibleSliders(spec: ExperimentSpec): ParamDef[] {
  const defaults = getDefaultParams(spec);
  return spec.params.filter(
    (p) => p.kind === 'range' && Object.entries(p.visibleWhen ?? {}).every(([k, v]) => (Array.isArray(v) ? v.includes(defaults[k] as never) : defaults[k] === v))
  );
}

/** Fünf glatte Werte über den Bereich des Reglers verteilt. */
export function tableValues(p: ParamDef): number[] {
  const min = p.min ?? 0;
  const max = p.max ?? 1;
  const step = p.step || (max - min) / 10;
  const start = min <= 0 && max > 0 ? step : min;
  const out = Array.from({ length: 5 }, (_, i) => {
    const raw = start + ((max - start) * i) / 4;
    return Number((min + Math.round((raw - min) / step) * step).toFixed(6));
  });
  return [...new Set(out)];
}

export function worksheetHtml(data: WorksheetData, solution: boolean): string {
  const { spec, table } = data;
  const j = getDidacticJourney(spec.id);
  const l = spec.teachLesson;
  const tri = getTrianglesFor(spec.id)[0];
  const img = solution ? data.sketchOpen : data.sketchBlank;
  const letters = 'ABCDEF';
  let no = 0;
  const task = (title: string, body: string): string => `<section class="ws-task"><h3><b>${++no}</b> ${title}</h3>${body}</section>`;
  const derivation = spec.derivation[spec.derivation.length - 1];
  return `<article class="ws-sheet ${solution ? 'is-solution' : ''}">
    <header class="ws-head">
      <span>Name: ____________________</span><span>Klasse: ________</span><span>Datum: ____________</span>
    </header>
    <h2 class="ws-title">${renderRichMath(spec.shortTitle)}${solution ? ' <em>Lösung</em>' : ''}</h2>
    <p class="ws-question">${renderRichMath(j.guidingQuestion)}</p>
    <figure class="ws-figure">${img ? `<img src="${img}" alt="Bild des Versuchs" />` : renderExperimentThumbnailSvg(spec.id)}</figure>
    ${task(
      'Was vermutest du?',
      `<p>${renderRichMath(l.quizQuestion)}</p>
      <ul class="ws-choices">${l.quizChoices.map((c, i) => `<li class="${solution && i === l.quizCorrectIndex ? 'right' : ''}"><i class="ws-box">${solution && i === l.quizCorrectIndex ? '✕' : ''}</i>${letters[i]}) ${renderRichMath(c)}</li>`).join('')}</ul>
      ${solution ? `<p class="ws-answer">${renderRichMath(l.quizExplanation)}</p>` : ''}`
    )}
    ${task(
      'Versuch',
      `<p><strong>${renderRichMath(l.missionTitle)}:</strong> ${renderRichMath(l.missionInstruction)}</p>
      ${solution ? `<p class="ws-answer">${renderRichMath(j.missionHint)}</p>` : `<p>Meine Einstellung: ______________________________________</p>`}
      ${
        table
          ? `<p>Verändere nur einen Regler und trage ein, was du abliest.</p>
        <table class="ws-table"><thead><tr><th>${renderRichMath(table.slider.label)}${table.slider.unit ? ` in ${table.slider.unit}` : ''}</th>${table.columns.map((r) => `<th>${renderRichMath(r.label)}${r.unit ? ` in ${r.unit}` : ''}</th>`).join('')}</tr></thead>
        <tbody>${table.rows
          .map((row) => `<tr><td>${String(row.x).replace('.', ',')}</td>${row.values.map((v) => `<td class="ws-answer">${solution ? renderRichMath(v) : ''}</td>`).join('')}</tr>`)
          .join('')}</tbody></table>`
          : ''
      }`
    )}
    ${task(
      'Erkläre Schritt für Schritt, warum das so ist',
      j.whySteps
        .map((w) => `<p><strong>${renderRichMath(w.title)}</strong></p>${solution ? `<p class="ws-answer">${renderRichMath(w.whyItHappens)}</p>` : lines(2)}`)
        .join('')
    )}
    ${task(
      'Die Formel',
      tri
        ? `<div class="ws-tri">${triangleFigureHtml(tri, solution ? null : 'top', false)}
          <div><p>${solution ? '' : 'Ergänze das Formeldreieck und stelle nach jeder Größe um.'}</p>
          ${(['top', 'left', 'right'] as const).map((part) => (solution ? `<p class="ws-answer">${katexToHtml(triangleFormula(tri, part))}</p>` : `<p>${katexToHtml(tri[part].tex)} = ______________</p>`)).join('')}</div></div>`
        : `<p>${renderRichMath(derivation?.explanation ?? 'Notiere die wichtigste Formel und erkläre jede Größe.')}</p>${solution && derivation ? `<p class="ws-answer">${katexToHtml(derivation.latex, true)}</p>` : lines(2)}`
    )}
    ${task(
      'Stimmt das?',
      `<p>„${renderRichMath(j.misconception)}“</p>${solution ? `<p class="ws-answer">Nein. ${renderRichMath(j.correction)}</p>` : lines(2)}`
    )}
    ${solution ? `<p class="ws-merke"><strong>Merksatz:</strong> ${renderRichMath(j.mnemonic)}</p>` : `<p class="ws-merke"><strong>Merksatz in eigenen Worten:</strong></p>${lines(1)}`}
  </article>`;
}
