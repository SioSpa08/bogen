import { DOMAINS, EXPERIMENT_BY_ID } from '../physics/curriculum/catalog';
import type { DomainId } from '../physics/curriculum/catalogTypes';
import { LESSON_TEXTS } from '../physics/curriculum/lessons/lessonFormat';
import { getChaptersOf, getLevel } from '../physics/curriculum/structure';
import { MEMORY_RULES, TRIANGLE_BY_ID, TRIANGLES, type FormulaTriangle, type TrianglePart } from '../physics/curriculum/triangles';
import { store } from '../state/store';
import { setSafeHtml } from './domSafe';
import { katexToHtml, renderRichMath } from './katexHelper';
import { mountTriangles, triangleCardHtml, triangleFigureHtml, triangleFormula } from './triangleUI';

type MemoryTab = 'dreiecke' | 'regeln' | 'saetze' | 'irrtum';
const TABS: ReadonlyArray<readonly [MemoryTab, string]> = [
  ['dreiecke', 'Formeldreiecke'],
  ['regeln', 'Eselsbrücken'],
  ['saetze', 'Merksätze'],
  ['irrtum', 'Stimmt das?'],
];

let tab: MemoryTab = 'dreiecke';
let triangleId = 'svt';
let sentenceDomain: DomainId = 'ef';

/** Kleine Übung: welche Umstellung ist richtig? */
interface Drill {
  triangle: FormulaTriangle;
  part: TrianglePart;
  options: string[];
  correct: number;
  chosen: number | null;
}
let drill: Drill | null = null;
let drillStreak = 0;

interface Claim {
  experimentId: string;
  text: string;
  isTrue: boolean;
  chosen: boolean | null;
}
let claim: Claim | null = null;
let claimScore = { right: 0, total: 0 };

const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

function nextDrill(): Drill {
  const triangle = pick(TRIANGLES.filter((t) => t.id !== drill?.triangle.id));
  const part = pick(['top', 'left', 'right'] as const);
  const { top, left, right } = triangle;
  const frac = (a: string, b: string) => `${triangle[part].tex} = \\frac{${a}}{${b}}`;
  const right1 = triangleFormula(triangle, part);
  const wrong =
    part === 'top'
      ? [frac(left.tex, right.tex), frac(right.tex, left.tex)]
      : (() => {
          const other = part === 'left' ? right.tex : left.tex;
          return [`${triangle[part].tex} = ${top.tex} \\cdot ${other}`, frac(other, top.tex)];
        })();
  const options = [right1, ...wrong].sort(() => Math.random() - 0.5);
  return { triangle, part, options, correct: options.indexOf(right1), chosen: null };
}

function nextClaim(): Claim {
  // Nur Schulstoff, keine Anwendungen und Spezialthemen
  const ids = Object.keys(LESSON_TEXTS).filter((id) => id !== claim?.experimentId && ['grund', 'kern'].includes(getLevel(id)));
  const experimentId = pick(ids);
  const isTrue = Math.random() < 0.4;
  const l = LESSON_TEXTS[experimentId];
  return { experimentId, isTrue, text: isTrue ? l.mnemonic : l.misconception, chosen: null };
}

function trianglesHtml(): string {
  const t = TRIANGLE_BY_ID[triangleId] ?? TRIANGLES[0];
  drill ??= nextDrill();
  const d = drill;
  const dq = d.triangle[d.part];
  return `
    <div class="split-pane">
      <nav class="pick-list" aria-label="Formeldreieck wählen">
        ${DOMAINS.map((dom) => {
          const list = TRIANGLES.filter((x) => x.domain === dom.id);
          if (list.length === 0) return '';
          return `<div class="pick-group"><h3>${dom.title}</h3>${list
            .map(
              (x) => `<button type="button" class="pick-item ${x.id === t.id ? 'active' : ''}" data-pick-tri="${x.id}">
                <span>${x.title}</span><span class="pick-tex">${katexToHtml(`${x.top.tex} = ${x.left.tex} \\cdot ${x.right.tex}`)}</span>
              </button>`
            )
            .join('')}</div>`;
        }).join('')}
      </nav>
      <div class="pane-main">
        <section class="sheet">
          <h2>${t.title}</h2>
          ${triangleCardHtml(t, 'full')}
        </section>
        <section class="sheet">
          <div class="sheet-head"><h2>Kurz üben</h2><span class="muted">${drillStreak > 0 ? `${drillStreak} richtig in Folge` : ''}</span></div>
          <div class="drill">
            ${triangleFigureHtml(d.triangle, d.part, false)}
            <div>
              <p><strong>${d.triangle.title}:</strong> Wie berechnest du ${dq.name} ${katexToHtml(dq.tex)}?</p>
              <div class="answer-list">
                ${d.options
                  .map((o, i) => {
                    const cls = d.chosen === null ? '' : i === d.correct ? 'correct' : i === d.chosen ? 'wrong' : '';
                    return `<button type="button" class="quiz-option ${cls}" data-drill="${i}" ${d.chosen === null ? '' : 'disabled'}>${katexToHtml(o)}</button>`;
                  })
                  .join('')}
              </div>
              ${
                d.chosen === null
                  ? ''
                  : `<p class="verdict">${d.chosen === d.correct ? 'Richtig.' : `Nicht ganz. Halte ${katexToHtml(dq.tex)} im Dreieck zu: Was übrig bleibt, ist die Rechnung.`} <button type="button" class="icon-btn primary" data-drill-next>Nächste</button></p>`
              }
            </div>
          </div>
        </section>
        <details class="sheet">
          <summary>Wann klappt ein Formeldreieck, und wann nicht?</summary>
          <p>Es funktioniert nur, wenn eine Größe das Produkt aus genau zwei anderen ist, also ${katexToHtml('A = B \\cdot C')}. Sobald eine Summe, ein Quadrat oder eine Wurzel dazukommt, brauchst du normales Umstellen.</p>
          <p>Beispiel Pendel: ${katexToHtml('T = 2\\pi\\sqrt{l/g}')} hat eine Wurzel. Quadrierst du beide Seiten, bleibt ${katexToHtml('T^2 = \\frac{4\\pi^2}{g} \\cdot l')}, und das ist wieder ein Dreieck.</p>
          <p>Das Dreieck ist eine Abkürzung und keine Begründung. In der Klausur schreibst du die Gleichung hin und stellst sie um.</p>
        </details>
      </div>
    </div>`;
}

function rulesHtml(): string {
  return `<div class="rule-grid">${MEMORY_RULES.map(
    (r) => `<section class="sheet">
      <h2>${r.title}</h2>
      <p class="rule-text">${renderRichMath(r.rule)}</p>
      <p><strong>Warum?</strong> ${renderRichMath(r.why)}</p>
      <button type="button" class="text-link-btn" data-goto-exp="${r.experimentId}">${renderRichMath(EXPERIMENT_BY_ID[r.experimentId].shortTitle)}</button>
    </section>`
  ).join('')}</div>`;
}

function sentencesHtml(): string {
  return `
    <div class="chip-row" role="group" aria-label="Fachbereich">
      ${DOMAINS.map((d) => `<button type="button" class="pill ${d.id === sentenceDomain ? 'active' : ''}" data-sentence-dom="${d.id}">${d.title}</button>`).join('')}
    </div>
    ${getChaptersOf(sentenceDomain)
      .map(
        (c) => `<section class="sheet">
          <h2>${c.title}</h2>
          <p class="muted">${renderRichMath(c.idea)}</p>
          <ul class="sentence-list">
            ${c.items
              .filter(([id]) => LESSON_TEXTS[id] && EXPERIMENT_BY_ID[id])
              .map(
                ([id]) => `<li><button type="button" class="text-link-btn" data-goto-exp="${id}">${renderRichMath(EXPERIMENT_BY_ID[id].shortTitle)}</button><span>${renderRichMath(LESSON_TEXTS[id].mnemonic)}</span></li>`
              )
              .join('')}
          </ul>
        </section>`
      )
      .join('')}`;
}

function claimHtml(): string {
  claim ??= nextClaim();
  const c = claim;
  const l = LESSON_TEXTS[c.experimentId];
  const done = c.chosen !== null;
  const ok = c.chosen === c.isTrue;
  return `<section class="sheet claim">
    <div class="sheet-head"><h2>Stimmt das?</h2><span class="muted">${claimScore.total > 0 ? `${claimScore.right} von ${claimScore.total} richtig` : ''}</span></div>
    <p class="muted">Zum Thema ${renderRichMath(EXPERIMENT_BY_ID[c.experimentId].shortTitle)}</p>
    <blockquote>${renderRichMath(c.text)}</blockquote>
    ${
      done
        ? `<p class="verdict ${ok ? 'good' : 'bad'}">${ok ? 'Richtig erkannt.' : 'Leider nein.'} Die Aussage ${c.isTrue ? 'stimmt' : 'stimmt nicht'}.</p>
           ${c.isTrue ? '' : `<p>${renderRichMath(l.correction)}</p><p><strong>Merke:</strong> ${renderRichMath(l.mnemonic)}</p>`}
           <div class="button-row"><button type="button" class="icon-btn primary" data-claim-next>Nächste Aussage</button><button type="button" class="icon-btn" data-goto-exp="${c.experimentId}">Im Versuch nachsehen</button></div>`
        : `<div class="button-row"><button type="button" class="icon-btn primary" data-claim="1">Stimmt</button><button type="button" class="icon-btn primary" data-claim="0">Stimmt nicht</button></div>`
    }
  </section>`;
}

export function renderMemoryPage(root: HTMLElement): void {
  const body = tab === 'dreiecke' ? trianglesHtml() : tab === 'regeln' ? rulesHtml() : tab === 'saetze' ? sentencesHtml() : claimHtml();
  setSafeHtml(
    root,
    `<div class="page-shell">
      <header class="page-head">
        <h1>Merkhilfen</h1>
        <p>Formeln umstellen, Regeln behalten und typische Irrtümer loswerden.</p>
        <nav class="page-tabs" aria-label="Bereiche">
          ${TABS.map(([id, label]) => `<button type="button" class="${id === tab ? 'active' : ''}" data-mem-tab="${id}" ${id === tab ? 'aria-current="page"' : ''}>${label}</button>`).join('')}
        </nav>
      </header>
      ${body}
    </div>`
  );
  mountTriangles(root);
  root.onclick = (e) => {
    const btn = (e.target as Element).closest<HTMLElement>('button');
    if (!btn) return;
    const d = btn.dataset;
    if (d.gotoExp) {
      store.selectExperiment(d.gotoExp, undefined, 'lab');
      return;
    }
    if (d.memTab) tab = d.memTab as MemoryTab;
    else if (d.pickTri) triangleId = d.pickTri;
    else if (d.sentenceDom) sentenceDomain = d.sentenceDom as DomainId;
    else if (d.drill !== undefined && drill && drill.chosen === null) {
      drill.chosen = Number(d.drill);
      drillStreak = drill.chosen === drill.correct ? drillStreak + 1 : 0;
    } else if (d.drillNext !== undefined) drill = nextDrill();
    else if (d.claim !== undefined && claim && claim.chosen === null) {
      claim.chosen = d.claim === '1';
      claimScore = { right: claimScore.right + (claim.chosen === claim.isTrue ? 1 : 0), total: claimScore.total + 1 };
    } else if (d.claimNext !== undefined) claim = nextClaim();
    else return;
    renderMemoryPage(root);
    if (d.memTab) root.scrollTop = 0;
  };
}
