import { ALL_FORMULAS, DOMAINS, EXPERIMENT_BY_ID, EXPERIMENTS, getExperimentsByDomain } from '../physics/curriculum/catalog';
import type { DomainId } from '../physics/curriculum/catalogTypes';
import { getChaptersOf, getLevel, LEVEL_META } from '../physics/curriculum/structure';
import { type AppMode, store } from '../state/store';
import { escapeAttr, setSafeHtml } from './domSafe';
import { searchExperiments } from './experimentSearch';
import { heroField } from './heroField';
import { renderRichMath } from './katexHelper';
import { renderLegalFooterHtml } from './legalUI';
import { revealOnScroll } from './motionChoreography';
import { mountPreviews, previewHtml } from './scenePreview';

/** Fragen aus dem Alltag und der Versuch, der sie beantwortet. */
const QUESTIONS: ReadonlyArray<readonly [id: string, question: string]> = [
  ['app-gps-relativity', 'Woher weiß mein Handy, wo ich bin?'],
  ['wave-doppler', 'Warum klingt ein Krankenwagen beim Vorbeifahren tiefer?'],
  ['aero-airfoil', 'Warum bleibt ein Flugzeug oben?'],
  ['cap-aurora', 'Was lässt den Himmel grün leuchten?'],
  ['fluid-archimedes', 'Warum schwimmt ein Schiff aus Stahl?'],
  ['app-induction-cooktop', 'Wieso wird beim Induktionsherd nur der Topf heiß?'],
  ['ef-looping', 'Warum fällt man im Looping nicht heraus?'],
  ['app-anc-headphones', 'Wie macht ein Kopfhörer Lärm leise?'],
];

let homeSearchQuery = '';

const ARROW = '<span class="go" aria-hidden="true">→</span>';
const link = (attr: string, text: string): string => `<li><button type="button" class="path-link" ${attr}><span>${text}</span>${ARROW}</button></li>`;

function pathHtml(title: string, text: string, links: readonly string[]): string {
  return `<article class="path"><h2>${title}</h2><p>${text}</p><ul>${links.join('')}</ul></article>`;
}

function resultsHtml(q: string): string {
  if (!q) return '';
  const hits = searchExperiments(q);
  if (hits.length === 0) return '<div class="home-hits"><p class="muted">Dazu gibt es keinen Versuch. Versuch ein anderes Wort.</p></div>';
  return `<div class="home-hits">
    <ul>${hits
      .slice(0, 8)
      .map((e) => `<li><button type="button" class="path-link" data-home-exp="${e.id}"><span>${renderRichMath(e.shortTitle)}</span><small>${LEVEL_META[getLevel(e.id)].label}</small></button></li>`)
      .join('')}</ul>
    ${hits.length > 8 ? `<button type="button" class="text-link-btn" id="home-search-open-grid">Alle ${hits.length} Treffer in der Bibliothek zeigen</button>` : ''}
  </div>`;
}

export function renderHomeView(container: HTMLElement): void {
  const q = homeSearchQuery.trim();
  const done = store.get().completedTeachIds;
  const nextUp = EXPERIMENTS.find((e) => !done.includes(e.id) && getLevel(e.id) !== 'spezial') ?? EXPERIMENTS[0];

  setSafeHtml(
    container,
    `<div class="home">
      <section class="hero">
        <div class="hero-field" id="home-hero-field"></div>
        <div class="hero-inner grid-12">
          <div class="hero-copy">
            <h1>Physik zum Ausprobieren</h1>
            <p class="home-lead">${EXPERIMENTS.length} Versuche, die du selbst verändern kannst. Dazu immer die Erklärung, warum es genau so ist.</p>
            <div class="hero-actions">
              <button type="button" class="icon-btn primary cta" data-home-learn="${nextUp.id}">${done.length === 0 ? 'Mit dem ersten Versuch anfangen' : `Weiter mit: ${renderRichMath(nextUp.shortTitle)}`}</button>
              <button type="button" class="text-link-btn" id="home-grid-all">Alle Versuche ansehen</button>
            </div>
            ${done.length > 0 ? `<p class="hero-done">${done.length} von ${EXPERIMENTS.length} geschafft</p>` : ''}
          </div>
          <p class="hero-note">Hier überlagern sich Wellen aus zwei Quellen. Beweg den Zeiger oder tipp ins Bild, dann wandert eine Quelle mit. <button type="button" class="text-link-btn" data-home-exp="wave-ripple">Zum Versuch</button></p>
        </div>
      </section>

      <div class="home-body">
        <section class="home-search" aria-label="Suche">
          <input id="home-search-input" class="search-input home-search-input" type="search" placeholder="Versuch, Formel oder Thema suchen" value="${escapeAttr(homeSearchQuery)}" aria-label="Suchen" />
          ${resultsHtml(q)}
        </section>

        <section class="paths grid-12" aria-label="Wege durch die Seite">
          ${pathHtml('Ich lerne', 'Vom einfachen zum schweren, mit Fragen zwischendurch und Merkhilfen für die Klausur.', [
            link(`data-home-learn="${nextUp.id}"`, 'Schritt für Schritt lernen'),
            link('data-home-mode="merkhilfen"', 'Formeldreiecke und Eselsbrücken'),
            link('data-home-mode="abi"', 'Aufgaben mit Lösung üben'),
            link('data-home-mode="formula"', `${ALL_FORMULAS.length} Formeln nachschlagen`),
          ])}
          ${pathHtml('Ich unterrichte', 'Fertige Reihen und Stunden, Versuche für die Tafel und Arbeitsblätter zum Drucken.', [
            link('data-home-mode="unterricht"', 'Unterrichtsreihen und Stunden'),
            link('data-home-mode="topics"', 'Versuche nach Kapiteln'),
            link('data-home-mode="mindmap"', 'Was baut worauf auf?'),
          ])}
          ${pathHtml('Ich bin neugierig', 'Ohne Vorwissen. Fang mit einer Frage an, die du dir schon mal gestellt hast.', [
            link('data-home-jump="home-questions"', 'Fragen aus dem Alltag'),
            link('data-home-mode="zusammenhang"', 'Ideen, die sich durch alles ziehen'),
            link('data-home-random', 'Zufälliger Versuch'),
          ])}
        </section>

        <section class="questions" id="home-questions" aria-labelledby="home-questions-title">
          <h2 id="home-questions-title">Fragen aus dem Alltag</h2>
          <div class="grid-12">
            ${QUESTIONS.map(
              ([id, text]) => `<button type="button" class="question" data-home-exp="${id}">
                ${previewHtml(id)}
                <strong>${text}</strong>
                <small>${renderRichMath(EXPERIMENT_BY_ID[id].shortTitle)}</small>
              </button>`
            ).join('')}
          </div>
        </section>

        <section class="domains" aria-labelledby="home-domains-title">
          <h2 id="home-domains-title">Fachbereiche</h2>
          <div class="grid-12" id="home-domains-track">
            ${DOMAINS.map((d) => {
              const n = getExperimentsByDomain(d.id).length;
              return `<button type="button" class="domain" data-home-domain-card="${d.id}" data-home-domain="${d.id}">
                <strong>${d.title}</strong>
                <span>${getChaptersOf(d.id).slice(0, 3).map((c) => c.title.replace(/^Alles zusammen: .*/, '')).filter(Boolean).join(', ')}</span>
                <small>${n} Versuche ${ARROW}</small>
              </button>`;
            }).join('')}
          </div>
        </section>
      </div>
      ${renderLegalFooterHtml()}
    </div>`
  );

  const host = container.querySelector<HTMLElement>('#home-hero-field');
  if (host) heroField().attach(host);
  mountPreviews(container);
  if (!q) revealOnScroll(container.querySelectorAll('.path, .question, .domain, .questions > h2, .domains > h2'));

  const openLibrary = (domain: DomainId | 'all', search = '') =>
    store.update({ mode: 'topics', domainFilter: domain, subtopicFilter: 'all', gradeFilter: 'all', librarySearch: search });

  const input = container.querySelector<HTMLInputElement>('#home-search-input');
  if (input) {
    input.oninput = () => {
      const pos = input.selectionStart ?? input.value.length;
      homeSearchQuery = input.value;
      renderHomeView(container);
      const again = container.querySelector<HTMLInputElement>('#home-search-input');
      again?.focus();
      again?.setSelectionRange(pos, pos);
    };
    input.onkeydown = (e) => {
      if (e.key === 'Enter' && homeSearchQuery.trim()) openLibrary('all', homeSearchQuery.trim());
    };
  }

  container.onclick = (e) => {
    const btn = (e.target as Element).closest<HTMLElement>('button');
    if (!btn) return;
    const d = btn.dataset;
    if (d.homeLearn) store.selectExperiment(d.homeLearn, undefined, 'teach');
    else if (d.homeExp && EXPERIMENT_BY_ID[d.homeExp]) store.selectExperiment(d.homeExp, undefined, 'lab');
    else if (d.homeRandom !== undefined) store.selectExperiment(EXPERIMENTS[Math.floor(Math.random() * EXPERIMENTS.length)].id, undefined, 'lab');
    else if (d.homeDomain) openLibrary(d.homeDomain as DomainId);
    else if (d.homeJump) document.getElementById(d.homeJump)?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    else if (btn.id === 'home-grid-all') openLibrary('all');
    else if (btn.id === 'home-search-open-grid') openLibrary('all', homeSearchQuery.trim());
    else if (d.homeMode) {
      const mode = d.homeMode as AppMode;
      store.update(mode === 'formula' ? { mode, formulaScope: 'all', formulaTab: 'explain' } : { mode });
    }
  };
}
