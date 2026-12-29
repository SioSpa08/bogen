import { EXPERIMENT_BY_ID, EXPERIMENTS } from '../physics/curriculum/catalog';
import { getAnalogiesFor, getIdeasFor } from '../physics/curriculum/bigIdeas';
import { getChapter, getNeighbours } from '../physics/curriculum/structure';
import { getDidacticJourney, type DidacticJourney } from '../physics/curriculum/teachCurriculum';
import type { ExperimentSpec } from '../physics/curriculum/catalogTypes';
import { getTrianglesFor } from '../physics/curriculum/triangles';
import type { ExperimentSnapshot, ParamValues } from '../physics/simulations/types';
import { store, TEACH_MISSION_STAGE, TEACH_STAGES, type AppState } from '../state/store';
import { showAnalogy, showIdea } from './bigPictureUI';
import { setSafeHtml } from './domSafe';
import { katexToHtml, renderRichMath } from './katexHelper';
import { mountTriangles, triangleCardHtml } from './triangleUI';

const LETTERS = 'ABCDEF';
const LAST_STAGE = TEACH_STAGES.length - 1;

interface StageContext {
  s: AppState;
  spec: ExperimentSpec;
  journey: DidacticJourney;
  snap: ExperimentSnapshot;
}

const jump = (id: string, label: string, note = ''): string =>
  `<button type="button" class="learn-link" data-teach-jump="${id}"><strong>${renderRichMath(label)}</strong>${note ? `<span>${renderRichMath(note)}</span>` : ''}</button>`;

/** Zeigt eine Liste Stück für Stück; der Knopf holt den nächsten Eintrag dazu. */
function reveal(items: string[], shown: number, nextLabel: string): string {
  const n = Math.min(Math.max(1, shown), items.length);
  return `<ol class="learn-steps">${items.slice(0, n).join('')}</ol>
    ${n < items.length ? `<button type="button" class="icon-btn primary" id="btn-teach-reveal-sub">${nextLabel} (${n + 1} von ${items.length})</button>` : ''}`;
}

function introHtml({ journey }: StageContext): string {
  return `
    <h3>${renderRichMath(journey.everydayExampleTitle)}</h3>
    <p>${renderRichMath(journey.everydayExampleText)}</p>
    <p class="learn-question">${renderRichMath(journey.guidingQuestion)}</p>
    ${
      journey.bridges.length > 0
        ? `<details class="learn-more"><summary>Was du dafür schon kennen solltest</summary>
            ${journey.bridges
              .map(
                (b) => `<div class="learn-bridge">
                  <strong>${renderRichMath(b.knownTitle)}</strong>
                  <p>${renderRichMath(b.explanation)}</p>
                  <p><em>Neu hier:</em> ${renderRichMath(b.whatsNew)}</p>
                  ${b.knownTopicId ? `<button type="button" class="text-link-btn" data-teach-jump="${b.knownTopicId}">Kurz nachsehen</button>` : ''}
                </div>`
              )
              .join('')}
          </details>`
        : ''
    }`;
}

function predictionHtml({ s, spec }: StageContext): string {
  const l = spec.teachLesson;
  return `
    <h3>Was glaubst du?</h3>
    <p>${renderRichMath(l.quizQuestion)}</p>
    <div class="answer-list">
      ${l.quizChoices
        .map((c, i) => `<button type="button" class="quiz-option ${s.teachPrediction === i ? 'chosen' : ''}" data-predict="${i}" aria-pressed="${s.teachPrediction === i}">${LETTERS[i]}) ${renderRichMath(c)}</button>`)
        .join('')}
    </div>
    <p class="muted">${s.teachPrediction === null ? 'Raten ist erlaubt. Aufgelöst wird erst nach dem Versuch.' : 'Notiert. Jetzt schau im Versuch nach, ob es stimmt.'}</p>`;
}

function missionHtml({ s, spec, journey, snap }: StageContext): string {
  const l = spec.teachLesson;
  const solved = l.checkMission(snap.metrics);
  return `
    <p>${renderRichMath(l.phenomenonPrompt)}</p>
    <div class="mission-box ${solved ? 'solved' : ''}" id="teach-mission-box">
      <h3>${renderRichMath(l.missionTitle)}</h3>
      <p>${renderRichMath(l.missionInstruction)}</p>
      <div class="learn-live" id="teach-mission-status">${renderRichMath(l.missionProgressText(snap.metrics))}</div>
      <p class="mission-done">Geschafft! Weiter geht es mit der Frage, warum das so ist.</p>
      <button type="button" class="text-link-btn" id="btn-teach-hint">${s.teachShowHint ? 'Hinweis ausblenden' : 'Ich brauche einen Hinweis'}</button>
      ${s.teachShowHint ? `<p class="learn-hint">${renderRichMath(journey.missionHint)}</p>` : ''}
    </div>`;
}

function whyHtml({ s, spec, journey }: StageContext): string {
  const items = journey.whySteps.map(
    (w) => `<li>
      <strong>${renderRichMath(w.title)}</strong>
      <p>${renderRichMath(w.whatHappens)}</p>
      <p class="learn-because"><em>Warum?</em> ${renderRichMath(w.whyItHappens)}</p>
      ${w.cameraPresetId ? `<button type="button" class="text-link-btn" data-teach-focus="${w.cameraPresetId}">Im 3D-Aufbau zeigen</button>` : ''}
    </li>`
  );
  const done = s.teachSubStep >= items.length;
  return `<h3>Warum passiert das?</h3>
    ${reveal(items, s.teachSubStep, 'Und warum weiter?')}
    ${done ? `<p class="learn-core">${renderRichMath(spec.understand.keyInsight)}</p>` : ''}`;
}

function formulaHtml({ s, spec }: StageContext): string {
  const tris = getTrianglesFor(spec.id);
  const items = spec.derivation.map(
    (d) => `<li><strong>${renderRichMath(d.title)}</strong><p>${renderRichMath(d.explanation)}</p><div class="formula-box">${katexToHtml(d.latex, true)}</div></li>`
  );
  return `<h3>So kommt man auf die Formel</h3>
    ${items.length > 0 ? reveal(items, s.teachSubStep, 'Nächster Schritt') : ''}
    ${tris.length > 0 ? `<h3>${tris.length === 1 ? 'Das Formeldreieck dazu' : 'Die Formeldreiecke dazu'}</h3>${tris.map((t) => `<h4>${t.title}</h4>${triangleCardHtml(t)}`).join('')}` : ''}
    <button type="button" class="text-link-btn" id="btn-teach-open-formula">Alle Formeln zu diesem Versuch</button>`;
}

function checkHtml({ s, spec, journey }: StageContext): string {
  const l = spec.teachLesson;
  const choice = s.teachQuizChoice;
  const right = l.quizCorrectIndex;
  const guess = s.teachPrediction;
  let verdict = '';
  if (choice !== null) {
    const ok = choice === right;
    const before =
      guess === null ? '' : guess === right ? ' Deine Vermutung vom Anfang war schon richtig.' : ok ? ` Am Anfang hattest du ${LETTERS[guess]} vermutet. Jetzt weißt du es besser.` : '';
    verdict = `<p class="verdict ${ok ? 'good' : 'bad'}">${ok ? 'Richtig.' : 'Noch nicht.'}${before}</p><p>${renderRichMath(l.quizExplanation)}</p>`;
  }
  return `
    <h3>${renderRichMath(l.quizQuestion)}</h3>
    ${choice === null && guess !== null ? `<p class="muted">Deine Vermutung war ${LETTERS[guess]}. Bleibst du dabei?</p>` : ''}
    <div class="answer-list">
      ${l.quizChoices
        .map((c, i) => {
          const cls = choice === null ? '' : i === right ? 'correct' : i === choice ? 'wrong' : '';
          return `<button type="button" class="quiz-option ${cls}" data-quiz-choice="${i}">${LETTERS[i]}) ${renderRichMath(c)}</button>`;
        })
        .join('')}
    </div>
    ${verdict}
    ${
      choice !== null
        ? `<div class="learn-myth"><h4>Häufiger Irrtum</h4><p class="myth-false">${renderRichMath(journey.misconception)}</p><p>${renderRichMath(journey.correction)}</p></div>
           <p class="learn-core"><strong>Merke:</strong> ${renderRichMath(journey.mnemonic)}</p>`
        : ''
    }`;
}

function contextHtml({ spec, journey }: StageContext): string {
  const ideas = getIdeasFor(spec.id);
  const analogies = getAnalogiesFor(spec.id);
  const chapter = getChapter(spec.id);
  const { next } = getNeighbours(spec.id);
  return `
    <h3>Wo gehört das hin?</h3>
    ${chapter ? `<p><strong>${chapter.title}:</strong> ${renderRichMath(chapter.idea)}</p>` : ''}
    ${
      ideas.length > 0
        ? `<h4>Die Idee dahinter</h4>${ideas
            .map(({ idea, note }) => `<button type="button" class="learn-link" data-teach-idea="${idea.id}"><strong>${idea.title}</strong><span>${renderRichMath(note)}</span></button>`)
            .join('')}`
        : ''
    }
    ${
      analogies.length > 0
        ? `<h4>Funktioniert genauso</h4>${analogies
            .map((a) => `<button type="button" class="learn-link" data-teach-analogy="${a.id}"><strong>${a.title}</strong><span>${renderRichMath(a.punchline)}</span></button>`)
            .join('')}`
        : ''
    }
    ${journey.outlook && journey.outlook.length > 0 ? `<h4>Das kannst du jetzt auch verstehen</h4>${journey.outlook.map((o) => jump(o.targetId, o.title, o.relation)).join('')}` : ''}
    ${next && EXPERIMENT_BY_ID[next] ? `<h4>Als Nächstes in der Reihe</h4>${jump(next, EXPERIMENT_BY_ID[next].shortTitle)}` : ''}`;
}

const STAGE_RENDERERS: ReadonlyArray<(c: StageContext) => string> = [introHtml, predictionHtml, missionHtml, whyHtml, formulaHtml, checkHtml, contextHtml];

const goStage = (to: number) => store.update({ teachStage: Math.max(0, Math.min(LAST_STAGE, to)), teachSubStep: 1, teachShowHint: false });

/** Lernmodus: sieben kurze Schritte. Springt nie von selbst weiter. */
export function renderTeachRightPanel(
  tabBar: HTMLElement,
  nav: HTMLElement,
  body: HTMLElement,
  snap: ExperimentSnapshot,
  onFocusCamera?: (presetId?: string, params?: ParamValues) => void
): void {
  const s = store.get();
  const spec = EXPERIMENT_BY_ID[s.experimentId];
  const stage = Math.max(0, Math.min(LAST_STAGE, s.teachStage));

  setSafeHtml(
    tabBar,
    `<button type="button" class="tab-btn ${s.rightTab !== 'controls' ? 'active' : ''}" data-teach-rtab="understand">Lernen</button>
     <button type="button" class="tab-btn ${s.rightTab === 'controls' ? 'active' : ''}" data-teach-rtab="controls">Regler &amp; Graph</button>
     <span class="tab-note" title="Abgeschlossene Versuche">${s.completedTeachIds.length} von ${EXPERIMENTS.length} geschafft</span>`
  );
  tabBar.onclick = (e) => {
    const tab = (e.target as Element).closest<HTMLElement>('[data-teach-rtab]')?.dataset.teachRtab;
    if (tab && store.get().mode === 'teach') store.update({ rightTab: tab as 'understand' | 'controls' });
  };
  if (s.rightTab === 'controls') return;

  const ctx: StageContext = { s, spec, journey: getDidacticJourney(spec.id), snap };
  const { next } = getNeighbours(spec.id);
  const nextSpec = next ? EXPERIMENT_BY_ID[next] : undefined;

  setSafeHtml(
    nav,
    TEACH_STAGES.map(
      (label, i) =>
        `<button type="button" class="${i === stage ? 'active' : i < stage ? 'done' : ''}" data-teach-stage="${i}" ${i === stage ? 'aria-current="step"' : ''} title="${label}"><i>${i + 1}</i><span>${label}</span></button>`
    ).join('')
  );
  nav.onclick = (e) => {
    const to = (e.target as Element).closest<HTMLElement>('[data-teach-stage]')?.dataset.teachStage;
    if (to !== undefined) goStage(Number(to));
  };

  setSafeHtml(
    body,
    `<div class="learn">
      <div class="learn-body">${STAGE_RENDERERS[stage](ctx)}</div>
      <div class="learn-foot">
        <button type="button" class="icon-btn" id="btn-stage-prev" ${stage === 0 ? 'disabled' : ''}>Zurück</button>
        ${
          stage < LAST_STAGE
            ? `<button type="button" class="icon-btn primary" id="btn-stage-next">Weiter: ${TEACH_STAGES[stage + 1]}</button>`
            : nextSpec
              ? `<button type="button" class="icon-btn primary" data-teach-jump="${nextSpec.id}">Weiter: ${renderRichMath(nextSpec.shortTitle)}</button>`
              : ''
        }
      </div>
    </div>`
  );
  mountTriangles(body);

  body.onclick = (e) => {
    const btn = (e.target as Element).closest<HTMLElement>('button');
    const cur = store.get();
    if (!btn || cur.mode !== 'teach') return;
    const d = btn.dataset;
    if (d.teachStage !== undefined) goStage(Number(d.teachStage));
    else if (btn.id === 'btn-stage-prev') goStage(cur.teachStage - 1);
    else if (btn.id === 'btn-stage-next') goStage(cur.teachStage + 1);
    else if (btn.id === 'btn-teach-reveal-sub') store.update({ teachSubStep: cur.teachSubStep + 1 });
    else if (btn.id === 'btn-teach-hint') store.update({ teachShowHint: !cur.teachShowHint });
    else if (btn.id === 'btn-teach-open-formula') store.openTopicSubTab('formula');
    else if (d.predict !== undefined) store.update({ teachPrediction: Number(d.predict) });
    else if (d.teachFocus) onFocusCamera?.(d.teachFocus);
    else if (d.teachIdea) {
      showIdea(d.teachIdea);
      store.update({ mode: 'zusammenhang' });
    } else if (d.teachAnalogy) {
      showAnalogy(d.teachAnalogy);
      store.update({ mode: 'zusammenhang' });
    } else if (d.teachJump && EXPERIMENT_BY_ID[d.teachJump]) store.selectExperiment(d.teachJump, undefined, 'teach');
    else if (d.quizChoice !== undefined) {
      const idx = Number(d.quizChoice);
      store.update({ teachQuizChoice: idx });
      if (idx === EXPERIMENT_BY_ID[cur.experimentId].teachLesson.quizCorrectIndex) store.markTeachCompleted(cur.experimentId);
    }
  };
}

export function updateLiveTeachMission(body: HTMLElement, snap: ExperimentSnapshot): void {
  const s = store.get();
  if (s.mode !== 'teach' || s.teachStage !== TEACH_MISSION_STAGE) return;
  const spec = EXPERIMENT_BY_ID[s.experimentId];
  const box = body.querySelector('#teach-mission-box');
  const status = body.querySelector('#teach-mission-status');
  if (!box || !status) return;
  box.classList.toggle('solved', spec.teachLesson.checkMission(snap.metrics));
  setSafeHtml(status, renderRichMath(spec.teachLesson.missionProgressText(snap.metrics)));
}
