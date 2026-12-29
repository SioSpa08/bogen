import type { ThemeId } from '../design/tokens';
import { EXPERIMENT_BY_ID, getDefaultParams } from '../physics/curriculum/catalog';
import { loadExperimentRuntime } from '../physics/simulations/registry';
import { store } from '../state/store';
import { paintScene, SCENE_FONTS } from '../vis2d/sceneStage';
import { hasScene, loadScene } from '../vis2d/scenes';
import { setSafeHtml } from './domSafe';

/**
 * Vorschaubilder sind die echten Versuchsbilder, kurz nach dem Start festgehalten.
 * Gezeichnet wird erst, wenn ein Bild fast zu sehen ist, eins nach dem anderen und nur in Pausen.
 */
const WIDTH = 760;
const HEIGHT = 475;
/** Manche Versuche zeigen erst später etwas Typisches (Sekunden). */
const MOMENT: Record<string, number> = { 'ast-rocket': 40, 'cap-rocket-orbit': 60, 'cap-reentry': 60, 'aero-rto-brake': 14, 'nuc-decay': 5, 'cap-climate-albedo': 6, 'q-doubleslit': 6 };

const pictures = new Map<string, string>();
const queue: Array<{ el: HTMLElement; id: string; theme: ThemeId }> = [];
let busy = false;

/** Platzhalter für ein Vorschaubild; gefüllt wird er durch `mountPreviews`. */
export const previewHtml = (id: string): string => `<span class="shot" data-shot="${id}" aria-hidden="true"></span>`;

const idle = (fn: () => void): void => {
  if ('requestIdleCallback' in window) window.requestIdleCallback(fn, { timeout: 400 });
  else setTimeout(fn, 30);
};

function show(el: HTMLElement, url: string): void {
  const img = document.createElement('img');
  img.alt = '';
  img.decoding = 'async';
  img.src = url;
  el.replaceChildren(img);
}

async function showDrawing(el: HTMLElement, id: string): Promise<void> {
  const { renderExperimentThumbnailSvg } = await import('./simThumbnails');
  if (el.isConnected) setSafeHtml(el, renderExperimentThumbnailSvg(id));
}

async function render(id: string, theme: ThemeId): Promise<string> {
  const spec = EXPERIMENT_BY_ID[id];
  const [scene, runtime] = await Promise.all([loadScene(id), loadExperimentRuntime(id), ...SCENE_FONTS.map((f) => document.fonts.load(f))]);
  if (!spec || !scene) return '';
  const params = getDefaultParams(spec);
  runtime.reset(params);
  const end = MOMENT[id] ?? 1.2;
  const dt = end > 10 ? 0.05 : 0.02;
  for (let t = 0; t < end; t += dt) runtime.step(dt, params);
  const canvas = document.createElement('canvas');
  // Ohne Rückruf zeichnet paintScene nur den Hintergrund
  let drawn = false;
  paintScene(canvas, scene, runtime.snapshot(params), params, { width: WIDTH, height: HEIGHT, dpr: 1, theme, clock: 1.7, hideValues: false }, () => {
    drawn = true;
  });
  if (!drawn) return '';
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/webp', 0.88));
  return blob ? URL.createObjectURL(blob) : '';
}

function next(): void {
  if (busy) return;
  const job = queue.shift();
  if (!job) return;
  const { el, id, theme } = job;
  if (!el.isConnected || el.dataset.shotTheme !== theme) {
    next();
    return;
  }
  busy = true;
  idle(() => {
    const key = `${id}|${theme}`;
    const have = pictures.get(key);
    void (have === undefined ? render(id, theme).catch(() => '') : Promise.resolve(have)).then((url) => {
      pictures.set(key, url);
      if (el.isConnected && el.dataset.shotTheme === theme) {
        if (url) show(el, url);
        else void showDrawing(el, id);
      }
      busy = false;
      next();
    });
  });
}

let near: IntersectionObserver | null = null;
const enqueue = (el: HTMLElement): void => {
  queue.push({ el, id: el.dataset.shot ?? '', theme: el.dataset.shotTheme as ThemeId });
  next();
};

/** Füllt alle Platzhalter unter `root`, passend zum gewählten Design. */
export function mountPreviews(root: ParentNode): void {
  const theme = store.get().theme;
  near ??=
    'IntersectionObserver' in window
      ? new IntersectionObserver(
          (list) => {
            for (const e of list) {
              if (!e.isIntersecting) continue;
              near?.unobserve(e.target);
              enqueue(e.target as HTMLElement);
            }
          },
          { rootMargin: '240px' }
        )
      : null;
  root.querySelectorAll<HTMLElement>('[data-shot]').forEach((el) => {
    const id = el.dataset.shot ?? '';
    if (el.dataset.shotTheme === theme) return;
    el.dataset.shotTheme = theme;
    const url = pictures.get(`${id}|${theme}`);
    if (url) show(el, url);
    else if (!hasScene(id)) void showDrawing(el, id);
    else if (near) near.observe(el);
    else enqueue(el);
  });
}
