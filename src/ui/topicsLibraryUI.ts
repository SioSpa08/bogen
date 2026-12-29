import { DOMAINS, EXPERIMENT_BY_ID, EXPERIMENTS, getExperimentsByDomain } from '../physics/curriculum/catalog';
import {
  inferGradeFromDomain,
  isAbiturRelevant,
  type DomainId,
  type ExperimentSpec,
  type GradeLevel,
  type RelevanceFilter,
} from '../physics/curriculum/catalogTypes';
import { getChaptersOf, getLevel, LEVEL_META, type Chapter, type ExperimentLevel } from '../physics/curriculum/structure';
import { store, type TopicSubTab } from '../state/store';
import { escapeAttr, setSafeHtml } from './domSafe';
import { searchExperiments } from './experimentSearch';
import { renderRichMath } from './katexHelper';
import { renderLegalFooterHtml } from './legalUI';
import { revealOnScroll } from './motionChoreography';
import { mountPreviews, previewHtml } from './scenePreview';

const LEVEL_FILTERS: ReadonlyArray<readonly [RelevanceFilter, string, ExperimentLevel | null]> = [
  ['foundation', 'Grundlagen', 'grund'],
  ['core', 'Kernversuche', 'kern'],
  ['extension', 'Vertiefung', 'vertiefung'],
  ['application', 'Anwendungen', 'anwendung'],
  ['capstone', 'Alles zusammen', 'komplett'],
  ['abi', 'Fürs Abitur', null],
];

const gradeOf = (e: ExperimentSpec): GradeLevel => e.grade ?? inferGradeFromDomain(e.domain);
/** Ein typischer Versuch als Bild für den ganzen Fachbereich. */
const FACE: Record<DomainId, string> = { ef: 'ef-looping', rel: 'app-gps-relativity', if1: 'em-kirchhoff', if2: 'wave-doppler', if3: 'q-doubleslit', if4: 'nuc-bohr', thermo: 'th-heat-pump', astro: 'ast-blackhole', aero: 'aero-airfoil' };
const isDone = (id: string): boolean => store.get().completedTeachIds.includes(id);

function levelBadge(id: string): string {
  const level = getLevel(id);
  return `<span class="level-badge lv-${level}" title="${escapeAttr(LEVEL_META[level].hint)}">${LEVEL_META[level].label}</span>`;
}

function cardHtml(exp: ExperimentSpec): string {
  return `<article class="exp-card" data-open-exp="${exp.id}">
    ${previewHtml(exp.id)}
    <div class="exp-card-body">
      <h3><button type="button" class="exp-title" data-launch-exp="${exp.id}" data-launch-tab="lab">${renderRichMath(exp.shortTitle)}</button></h3>
      <p>${renderRichMath(exp.understand.summary)}</p>
      <div class="exp-card-meta">${levelBadge(exp.id)}<span>${gradeOf(exp)}</span>${isDone(exp.id) ? '<span class="exp-done" title="Im Lernmodus geschafft">✓ geschafft</span>' : ''}
        <button type="button" class="text-link-btn" data-launch-exp="${exp.id}" data-launch-tab="teach">Lernen</button>
      </div>
    </div>
  </article>`;
}

const rowHtml = (exp: ExperimentSpec): string => `<li class="exp-row">
    <button type="button" class="exp-title" data-launch-exp="${exp.id}" data-launch-tab="lab">${renderRichMath(exp.shortTitle)}</button>
    ${isDone(exp.id) ? '<span class="exp-done" title="Im Lernmodus geschafft">✓</span>' : ''}
    ${levelBadge(exp.id)}
  </li>`;

function itemsHtml(items: ExperimentSpec[], view: 'cards' | 'list'): string {
  return view === 'cards' ? `<div class="exp-grid grid-12">${items.map(cardHtml).join('')}</div>` : `<ul class="exp-list">${items.map(rowHtml).join('')}</ul>`;
}

/** Ein Kapitel: Titel, Leitgedanke, Versuche in Lernreihenfolge. */
function chapterHtml(c: Chapter, items: ExperimentSpec[], view: 'cards' | 'list'): string {
  return `<section class="chapter" id="kapitel-${c.id}">
    <header><h3 class="chapter-title">${c.title}</h3><p>${renderRichMath(c.idea)}</p></header>
    ${itemsHtml(items, view)}
  </section>`;
}

function domainHtml(domain: DomainId, visible: Set<string>, view: 'cards' | 'list', overview: boolean): string {
  const meta = DOMAINS.find((d) => d.id === domain);
  const special: ExperimentSpec[] = [];
  const chapters = getChaptersOf(domain)
    .map((c) => {
      const items = c.items.flatMap(([id, level]) => {
        const exp = EXPERIMENT_BY_ID[id];
        if (!exp || !visible.has(id)) return [];
        if (level === 'spezial') {
          special.push(exp);
          return [];
        }
        return [exp];
      });
      return items.length > 0 ? chapterHtml(c, items, view) : '';
    })
    .join('');
  if (!chapters && special.length === 0) return '';
  return `<section class="lib-domain">
    <header class="lib-domain-head">
      ${overview ? previewHtml(FACE[domain]) : ''}
      <div>
        <h2>${meta?.title ?? domain}</h2>
        ${overview ? `<button type="button" class="text-link-btn" data-lib-domain="${domain}">Mit Bildern ansehen</button>` : ''}
      </div>
    </header>
    <div class="${view === 'list' ? 'chapter-columns' : ''}">${chapters}</div>
    ${
      special.length > 0
        ? `<details class="lib-special"><summary>Spezialthemen über den Schulstoff hinaus (${special.length})</summary>${itemsHtml(special, view)}</details>`
        : ''
    }
  </section>`;
}

export function renderTopicsLibrary(container: HTMLElement): void {
  const s = store.get();
  const { gradeFilter: grade, domainFilter: domain, relevanceFilter: rel } = s;
  const q = s.librarySearch.trim();
  const levelWanted = LEVEL_FILTERS.find(([id]) => id === rel)?.[2] ?? null;

  const pool = EXPERIMENTS.filter(
    (e) =>
      (grade === 'all' || gradeOf(e) === grade) &&
      (domain === 'all' || e.domain === domain) &&
      (rel === 'all' || (rel === 'abi' ? isAbiturRelevant(e) : getLevel(e.id) === levelWanted))
  );
  const found = searchExperiments(q, pool);
  const visible = new Set(found.map((e) => e.id));
  const filtered = grade !== 'all' || domain !== 'all' || rel !== 'all' || q !== '';
  // Ohne Auswahl ist eine kompakte Übersicht hilfreicher als 135 Karten
  const overview = domain === 'all' && !q;
  const view = overview ? 'list' : s.libraryView;

  let body: string;
  if (found.length === 0) {
    body = `<div class="sheet"><p>Dazu gibt es keinen Versuch. Versuch ein anderes Wort oder nimm Filter weg.</p><button type="button" class="icon-btn" data-lib-clear>Alles zeigen</button></div>`;
  } else if (q) {
    body = itemsHtml(found, view);
  } else {
    body = DOMAINS.filter((d) => domain === 'all' || d.id === domain)
      .map((d) => domainHtml(d.id, visible, view, overview))
      .join('');
  }

  setSafeHtml(
    container,
    `<div class="page-shell library">
      <header class="page-head">
        <h1>Bibliothek</h1>
        <p>${filtered ? `${found.length} von ${EXPERIMENTS.length} Versuchen` : `${EXPERIMENTS.length} Versuche, geordnet nach Kapiteln. Innerhalb eines Kapitels baut einer auf dem anderen auf.`}</p>
      </header>
      <div class="lib-layout grid-12">
        <aside class="lib-side">
          <input class="search-input" id="lib-search-input" type="search" placeholder="Suchen" value="${escapeAttr(s.librarySearch)}" aria-label="Bibliothek durchsuchen" />
          <nav class="lib-nav" aria-label="Fachbereiche">
            <button type="button" class="${domain === 'all' ? 'active' : ''}" data-lib-domain="all"><span>Alle</span><small>${EXPERIMENTS.length}</small></button>
            ${DOMAINS.map((d) => `<button type="button" class="${domain === d.id ? 'active' : ''}" data-lib-domain="${d.id}"><span>${d.title}</span><small>${getExperimentsByDomain(d.id).length}</small></button>`).join('')}
          </nav>
          <div class="lib-filters">
            <div class="chip-row" role="group" aria-label="Art des Versuchs">
              ${LEVEL_FILTERS.map(([id, label]) => `<button type="button" class="pill ${rel === id ? 'active' : ''}" data-lib-rel="${id}" aria-pressed="${rel === id}">${label}</button>`).join('')}
            </div>
            <div class="chip-row" role="group" aria-label="Jahrgangsstufe">
              ${(['EF', 'Q1', 'Q2'] as const).map((g) => `<button type="button" class="pill ${grade === g ? 'active' : ''}" data-lib-grade="${g}" aria-pressed="${grade === g}">${g}</button>`).join('')}
            </div>
            ${filtered ? '<button type="button" class="text-link-btn" data-lib-clear>Filter zurücksetzen</button>' : ''}
            ${
              overview
                ? ''
                : `<div class="tool-segment" role="group" aria-label="Darstellung">
              <button type="button" class="seg-btn ${view === 'cards' ? 'active' : ''}" data-lib-view="cards">Karten</button>
              <button type="button" class="seg-btn ${view === 'list' ? 'active' : ''}" data-lib-view="list">Liste</button>
            </div>`
            }
          </div>
        </aside>
        <div class="lib-main">${body}</div>
      </div>
      ${renderLegalFooterHtml()}
    </div>`
  );
  mountPreviews(container);

  const searchInp = container.querySelector<HTMLInputElement>('#lib-search-input');
  if (searchInp) {
    searchInp.oninput = () => {
      const pos = searchInp.selectionStart ?? searchInp.value.length;
      store.update({ librarySearch: searchInp.value });
      const next = container.querySelector<HTMLInputElement>('#lib-search-input');
      next?.focus();
      next?.setSelectionRange(pos, pos);
    };
  }

  container.onclick = (e) => {
    const target = e.target as Element;
    const btn = target.closest<HTMLElement>('button');
    if (!btn) {
      const card = target.closest<HTMLElement>('[data-open-exp]');
      if (card?.dataset.openExp) store.selectExperiment(card.dataset.openExp, undefined, 'lab');
      return;
    }
    const d = btn.dataset;
    const cur = store.get();
    if (d.launchExp) store.selectExperiment(d.launchExp, undefined, d.launchTab as TopicSubTab);
    else if (d.libDomain) {
      store.update({ domainFilter: d.libDomain as DomainId | 'all', subtopicFilter: 'all' });
      container.scrollTop = 0;
    } else if (d.libRel) store.update({ relevanceFilter: cur.relevanceFilter === d.libRel ? 'all' : (d.libRel as RelevanceFilter) });
    else if (d.libGrade) store.update({ gradeFilter: cur.gradeFilter === d.libGrade ? 'all' : (d.libGrade as GradeLevel) });
    else if (d.libView) store.update({ libraryView: d.libView as 'cards' | 'list' });
    else if (d.libClear !== undefined) {
      store.update({ gradeFilter: 'all', domainFilter: 'all', subtopicFilter: 'all', relevanceFilter: 'all', librarySearch: '' });
    }
  };

  // Karten beim Wechsel ruhig einblenden, beim Tippen nicht
  if (!q) revealOnScroll(container.querySelectorAll('.exp-card, .lib-domain-head'));
}
