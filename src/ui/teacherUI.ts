import { DOMAINS, EXPERIMENT_BY_ID } from '../physics/curriculum/catalog';
import { TEACHING_SERIES } from '../physics/curriculum/series';
import { getChaptersOf } from '../physics/curriculum/structure';
import { getDidacticJourney } from '../physics/curriculum/teachCurriculum';
import { store } from '../state/store';
import { escapeAttr, setSafeHtml } from './domSafe';
import { renderRichMath } from './katexHelper';
import { printSheet } from './printSheet';
import { loadWorksheetData, worksheetHtml, type WorksheetData } from './worksheet';

type TeacherTab = 'reihen' | 'stunde' | 'tafel';
let tab: TeacherTab = 'reihen';
let expId = 'found-uniform-motion';
let showSolution = false;
let sheet: WorksheetData | null = null;
let openSeries: string | null = TEACHING_SERIES[0].id;

/** Öffnet das Stundenblatt eines Versuchs, z. B. aus der Werkzeugleiste heraus. */
export function openLessonPlan(id: string): void {
  expId = id;
  tab = 'stunde';
  store.update({ mode: 'unterricht' });
}

function seriesHtml(): string {
  return `<p class="muted">Vorschläge zum Übernehmen oder Umstellen. Jede Stunde baut auf einem Versuch auf und hat ein Ziel.</p>
    ${TEACHING_SERIES.map((s) => {
      const open = s.id === openSeries;
      return `<section class="series ${open ? 'open' : ''}">
        <button type="button" class="series-head" data-series="${s.id}" aria-expanded="${open}">
          <span class="level-tag">${s.level}</span><strong>${s.title}</strong><span class="muted">${s.lessons.length} Stunden</span><span class="series-q">${s.question}</span>
        </button>
        ${
          open
            ? `<ol class="series-lessons">${s.lessons
                .map(
                  (l) => `<li>
                    <div><strong>${l.title}</strong><p>${renderRichMath(l.goal)}</p><span class="muted">Versuch: ${renderRichMath(EXPERIMENT_BY_ID[l.experimentId].shortTitle)}</span></div>
                    <div class="button-row"><button type="button" class="icon-btn" data-plan="${l.experimentId}">Stundenblatt</button><button type="button" class="icon-btn" data-board="${l.experimentId}">An die Tafel</button></div>
                  </li>`
                )
                .join('')}</ol>`
            : ''
        }
      </section>`;
    }).join('')}`;
}

function planHtml(): string {
  const spec = EXPERIMENT_BY_ID[expId];
  const j = getDidacticJourney(expId);
  const l = spec.teachLesson;
  const phase = (min: string, title: string, body: string): string => `<li><span class="phase-min">${min}</span><div><strong>${title}</strong>${body}</div></li>`;
  return `
    <label class="exp-picker">Versuch
      <select id="teacher-exp">
        ${DOMAINS.map((d) =>
          getChaptersOf(d.id)
            .map(
              (c) => `<optgroup label="${escapeAttr(`${d.title}: ${c.title}`)}">${c.items
                .filter(([id]) => EXPERIMENT_BY_ID[id])
                .map(([id]) => `<option value="${id}" ${id === expId ? 'selected' : ''}>${escapeAttr(EXPERIMENT_BY_ID[id].shortTitle.replace(/\$/g, ''))}</option>`)
                .join('')}</optgroup>`
            )
            .join('')
        ).join('')}
      </select>
    </label>
    <div class="plan-grid">
      <section class="sheet">
        <h2>Stundenverlauf (45 min)</h2>
        <ol class="phases">
          ${phase('5', 'Einstieg', `<p>${renderRichMath(j.everydayExampleText)}</p><p><em>${renderRichMath(j.guidingQuestion)}</em></p>`)}
          ${phase('5', 'Vermuten', `<p>${renderRichMath(l.quizQuestion)}</p><p class="muted">Abstimmen lassen, noch nicht auflösen. ${l.quizChoices.map((c, i) => `${'ABCDEF'[i]}) ${renderRichMath(c)}`).join(' &nbsp; ')}</p>`)}
          ${phase('15', 'Versuch', `<p>${renderRichMath(l.missionInstruction)}</p><p class="muted">${renderRichMath(l.phenomenonPrompt)}</p>`)}
          ${phase('10', 'Erklären', `<ol class="plan-why">${j.whySteps.map((w) => `<li><strong>${renderRichMath(w.title)}.</strong> ${renderRichMath(w.whyItHappens)}</li>`).join('')}</ol>`)}
          ${phase('5', 'Sichern', `<p><strong>Merksatz:</strong> ${renderRichMath(j.mnemonic)}</p>`)}
          ${phase('5', 'Nachhaken', `<p>Häufiger Irrtum: „${renderRichMath(j.misconception)}“</p><p>${renderRichMath(j.correction)}</p>`)}
        </ol>
        <div class="button-row">
          <button type="button" class="icon-btn primary" data-board="${expId}">Skizze an die Tafel</button>
          <button type="button" class="icon-btn" data-learn="${expId}">Im Lernmodus öffnen</button>
        </div>
      </section>
      <section class="ws-preview" aria-label="Arbeitsblatt">
        <div class="ws-bar">
          <h2>Arbeitsblatt</h2>
          <div class="tool-segment" role="group" aria-label="Fassung">
            <button type="button" class="seg-btn ${showSolution ? '' : 'active'}" data-ws-sol="0">Aufgaben</button>
            <button type="button" class="seg-btn ${showSolution ? 'active' : ''}" data-ws-sol="1">Lösung</button>
          </div>
          <button type="button" class="icon-btn primary" data-ws-print ${sheet?.spec.id === expId ? '' : 'disabled'}>Drucken / PDF</button>
        </div>
        ${sheet?.spec.id === expId ? worksheetHtml(sheet, showSolution) : '<p class="muted">Arbeitsblatt wird vorbereitet …</p>'}
      </section>
    </div>`;
}

const boardHtml = (): string => `
  <div class="rule-grid">
    <section class="sheet"><h2>Tafelansicht</h2><p>In jedem Versuch oben rechts auf <strong>Tafel</strong>. Heller Hintergrund, große Schrift, nur Skizze und Regler. Mit Esc geht es zurück.</p></section>
    <section class="sheet"><h2>Messwerte verdecken</h2><p><strong>Werte verdecken</strong> versteckt alle Messwerte. Erst schätzen oder rechnen lassen, dann aufdecken.</p></section>
    <section class="sheet"><h2>Erst vermuten, dann zeigen</h2><p>Der Lernmodus fragt vor dem Versuch nach einer Vermutung und vergleicht sie am Ende mit dem Ergebnis.</p></section>
    <section class="sheet"><h2>Anhalten und Schritt für Schritt</h2><p>Leertaste hält an, <strong>Einzelbild</strong> rückt ein Stück weiter, R setzt zurück. Tasten 1, 2 und 3 wechseln zwischen Skizze, 2D und 3D.</p></section>
    <section class="sheet"><h2>An die Klasse geben</h2><p><strong>Teilen</strong> erzeugt Link und QR-Code mit genau deinen Einstellungen. Niemand muss sich anmelden, der Lernfortschritt bleibt auf dem eigenen Gerät.</p></section>
    <section class="sheet"><h2>Rätselmodus</h2><p>Bei manchen Versuchen gibt es unter dem Graphen den Knopf <strong>Rätsel</strong>. Dann ist eine Größe verborgen, und die Klasse bestimmt sie aus Messwerten.</p></section>
  </div>`;

/** Versuch als Tafelbild öffnen: hell, groß, ohne Seitenleisten. */
export function openBoard(id: string): void {
  store.selectExperiment(id, undefined, 'lab');
  store.update({ boardMode: true, inspectorOpen: false });
}

export function renderTeacherPage(root: HTMLElement): void {
  if (!EXPERIMENT_BY_ID[expId]) expId = 'found-uniform-motion';
  const tabs: ReadonlyArray<readonly [TeacherTab, string]> = [['reihen', 'Unterrichtsreihen'], ['stunde', 'Stunde & Arbeitsblatt'], ['tafel', 'Tipps für die Tafel']];
  setSafeHtml(
    root,
    `<div class="page-shell">
      <header class="page-head">
        <h1>Unterricht</h1>
        <p>Reihen, Stundenverläufe und Arbeitsblätter zu jedem Versuch.</p>
        <nav class="page-tabs" aria-label="Bereiche">${tabs.map(([id, label]) => `<button type="button" class="${id === tab ? 'active' : ''}" data-teacher-tab="${id}" ${id === tab ? 'aria-current="page"' : ''}>${label}</button>`).join('')}</nav>
      </header>
      ${tab === 'reihen' ? seriesHtml() : tab === 'stunde' ? planHtml() : boardHtml()}
    </div>`
  );
  if (tab === 'stunde' && sheet?.spec.id !== expId) {
    const want = expId;
    void loadWorksheetData(want).then((d) => {
      if (expId !== want) return;
      sheet = d;
      if (tab === 'stunde' && store.get().mode === 'unterricht') renderTeacherPage(root);
    });
  }
  const sel = root.querySelector<HTMLSelectElement>('#teacher-exp');
  if (sel) {
    sel.onchange = () => {
      expId = sel.value;
      renderTeacherPage(root);
    };
  }
  root.onclick = (e) => {
    const btn = (e.target as Element).closest<HTMLElement>('button');
    if (!btn) return;
    const d = btn.dataset;
    if (d.board) openBoard(d.board);
    else if (d.learn) store.selectExperiment(d.learn, undefined, 'teach');
    else if (d.wsPrint !== undefined && sheet) printSheet(worksheetHtml(sheet, showSolution));
    else {
      if (d.teacherTab) tab = d.teacherTab as TeacherTab;
      else if (d.series) openSeries = openSeries === d.series ? null : d.series;
      else if (d.wsSol) showSolution = d.wsSol === '1';
      else if (d.plan) {
        expId = d.plan;
        tab = 'stunde';
      } else return;
      renderTeacherPage(root);
      if (d.plan || d.teacherTab) root.scrollTop = 0;
    }
  };
}
