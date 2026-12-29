import { ANALOGIES, BIG_IDEAS } from '../physics/curriculum/bigIdeas';
import { DOMAINS, EXPERIMENT_BY_ID } from '../physics/curriculum/catalog';
import type { DomainId } from '../physics/curriculum/catalogTypes';
import { getChaptersOf } from '../physics/curriculum/structure';
import { store } from '../state/store';
import { setSafeHtml } from './domSafe';
import { renderRichMath } from './katexHelper';
import { renderExperimentThumbnailSvg } from './simThumbnails';

/** Wie die Fachbereiche aufeinander aufbauen, in Lernreihenfolge. */
const STORY: ReadonlyArray<readonly [DomainId, string]> = [
  ['ef', 'Alles beginnt mit Bewegung. Kräfte ändern sie, Energie und Impuls bleiben dabei erhalten.'],
  ['if1', 'Felder sind Kräfte ohne Berührung. Die Bahnen darin kennst du schon: Parabel und Kreis.'],
  ['if2', 'Zieht eine Kraft immer zur Mitte zurück, schwingt es. Gibt jeder Punkt das weiter, läuft eine Welle.'],
  ['if3', 'Licht ist eine Welle und kommt trotzdem in Portionen an. Umgekehrt haben Teilchen eine Wellenlänge.'],
  ['if4', 'Im Atom werden aus stehenden Wellen feste Energiestufen. Im Kern steckt die Energie in der Masse.'],
  ['rel', 'Licht ist für alle gleich schnell. Also müssen Zeit und Länge nachgeben.'],
  ['thermo', 'Wärme ist die Bewegung sehr vieler Teilchen. Einzeln Mechanik, zusammen Statistik.'],
  ['astro', 'Dieselben Gesetze, nur größer: Gravitation, Licht und Kernfusion.'],
  ['aero', 'Druck und Strömung sind Energie und Impuls, angewandt auf Luft und Wasser.'],
];

let ideaId = BIG_IDEAS[0].id;
let analogyId = ANALOGIES[0].id;
let openDomain: DomainId | null = null;

const expButton = (id: string): string =>
  `<button type="button" class="text-link-btn" data-goto-exp="${id}">${renderRichMath(EXPERIMENT_BY_ID[id].shortTitle)}</button>`;

export function showIdea(id: string): void {
  if (BIG_IDEAS.some((i) => i.id === id)) ideaId = id;
}
export function showAnalogy(id: string): void {
  if (ANALOGIES.some((a) => a.id === id)) analogyId = id;
}

export function renderBigPicturePage(root: HTMLElement): void {
  const idea = BIG_IDEAS.find((i) => i.id === ideaId) ?? BIG_IDEAS[0];
  const an = ANALOGIES.find((a) => a.id === analogyId) ?? ANALOGIES[0];
  setSafeHtml(
    root,
    `<div class="page-shell">
      <header class="page-head">
        <h1>Das große Ganze</h1>
        <p>Physik besteht aus wenigen Ideen, die immer wiederkommen. Hier siehst du, welche das sind und wo sie auftauchen.</p>
      </header>

      <section class="idea-section" aria-labelledby="ideas-h">
        <h2 id="ideas-h">${BIG_IDEAS.length} Ideen, die überall stecken</h2>
        <div class="split-pane">
          <nav class="pick-list" aria-label="Idee wählen">
            ${BIG_IDEAS.map((i) => `<button type="button" class="pick-item ${i.id === idea.id ? 'active' : ''}" data-idea="${i.id}"><span>${i.title}</span></button>`).join('')}
          </nav>
          <div class="sheet">
            <h3 class="idea-title">${idea.title}</h3>
            <p class="idea-core">${renderRichMath(idea.core)}</p>
            <p><strong>Warum ist das so?</strong> ${renderRichMath(idea.why)}</p>
            <ol class="idea-thread">
              ${idea.thread
                .map(
                  ([id, note]) => `<li>
                    <button type="button" class="idea-stop" data-goto-exp="${id}">
                      <span class="idea-thumb">${renderExperimentThumbnailSvg(id)}</span>
                      <span><strong>${renderRichMath(EXPERIMENT_BY_ID[id].shortTitle)}</strong><span>${renderRichMath(note)}</span></span>
                    </button>
                  </li>`
                )
                .join('')}
            </ol>
          </div>
        </div>
      </section>

      <section class="idea-section" aria-labelledby="analog-h">
        <h2 id="analog-h">Einmal verstehen, zweimal können</h2>
        <p class="muted">Diese Paare folgen denselben Gleichungen. Nur die Namen der Größen sind andere.</p>
        <div class="chip-row" role="group" aria-label="Vergleich wählen">
          ${ANALOGIES.map((a) => `<button type="button" class="pill ${a.id === an.id ? 'active' : ''}" data-analogy="${a.id}">${a.title}</button>`).join('')}
        </div>
        <div class="sheet">
          <div class="table-scroll"><table class="compare-table">
            <thead><tr><th></th><th>${an.left.name}</th><th>${an.right.name}</th></tr></thead>
            <tbody>${an.rows.map(([l, a, b]) => `<tr><th scope="row">${l}</th><td>${renderRichMath(a)}</td><td>${renderRichMath(b)}</td></tr>`).join('')}</tbody>
          </table></div>
          <p class="idea-core">${renderRichMath(an.punchline)}</p>
          <div class="link-row">${expButton(an.left.experimentId)}${expButton(an.right.experimentId)}</div>
        </div>
      </section>

      <section class="idea-section" aria-labelledby="path-h">
        <h2 id="path-h">Wie die Themen aufeinander aufbauen</h2>
        <ol class="story">
          ${STORY.map(([dom, line]) => {
            const meta = DOMAINS.find((d) => d.id === dom);
            const open = openDomain === dom;
            return `<li>
              <button type="button" class="story-head" data-story="${dom}" aria-expanded="${open}"><strong>${meta?.title ?? dom}</strong><span>${line}</span></button>
              ${
                open
                  ? `<div class="story-body">${getChaptersOf(dom)
                      .map((c) => `<div><h3>${c.title}</h3><p>${renderRichMath(c.idea)}</p></div>`)
                      .join('')}<button type="button" class="icon-btn" data-open-dom="${dom}">Versuche dazu</button></div>`
                  : ''
              }
            </li>`;
          }).join('')}
        </ol>
        <button type="button" class="text-link-btn" data-open-map>Alle Verbindungen als Mindmap ansehen</button>
      </section>
    </div>`
  );
  root.onclick = (e) => {
    const btn = (e.target as Element).closest<HTMLElement>('button');
    if (!btn) return;
    const d = btn.dataset;
    if (d.gotoExp) store.selectExperiment(d.gotoExp, undefined, 'lab');
    else if (d.openDom) store.update({ mode: 'topics', domainFilter: d.openDom as DomainId, subtopicFilter: 'all', relevanceFilter: 'all', gradeFilter: 'all', librarySearch: '' });
    else if (d.openMap !== undefined) store.update({ mode: 'mindmap' });
    else {
      if (d.idea) ideaId = d.idea;
      else if (d.analogy) analogyId = d.analogy;
      else if (d.story) openDomain = openDomain === d.story ? null : (d.story as DomainId);
      else return;
      renderBigPicturePage(root);
    }
  };
}
