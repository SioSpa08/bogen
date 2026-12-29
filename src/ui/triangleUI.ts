import { EXPERIMENT_BY_ID } from '../physics/curriculum/catalog';
import {
  solveTriangle,
  TRIANGLE_BY_ID,
  type FormulaTriangle,
  type TrianglePart,
  type TriangleQuantity,
} from '../physics/curriculum/triangles';
import { escapeAttr, setSafeHtml } from './domSafe';
import { katexToHtml, renderRichMath } from './katexHelper';

interface TriangleState {
  hidden: TrianglePart;
  /** Eingaben im Rechner, so wie getippt. */
  inputs: Partial<Record<TrianglePart, string>>;
}

const states = new Map<string, TriangleState>();
const stateOf = (id: string): TriangleState => {
  let st = states.get(id);
  if (!st) {
    st = { hidden: 'top', inputs: {} };
    states.set(id, st);
  }
  return st;
};

/** Zahl deutsch schreiben; sehr große und kleine Werte als Zehnerpotenz. */
export function formatNumber(v: number): string {
  if (v === 0) return '0';
  const abs = Math.abs(v);
  if (abs >= 1e6 || abs < 1e-3) {
    const exp = Math.floor(Math.log10(abs));
    const sup = String(exp).replace(/[-\d]/g, (c) => (c === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(c)]));
    return `${(v / 10 ** exp).toLocaleString('de-DE', { maximumSignificantDigits: 4 })} · 10${sup}`;
  }
  return v.toLocaleString('de-DE', { maximumSignificantDigits: 5 });
}

/** Liest „3,5“, „1.000“, „6,6e-34“ und „6,6*10^-34“. */
export function parseNumber(raw: string): number {
  const s = raw
    .trim()
    .replace(/\s/g, '')
    .replace(/[*·x]10\^?([-+]?\d+)/i, 'e$1');
  const norm = s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s;
  return norm === '' ? Number.NaN : Number(norm);
}

const others = (hidden: TrianglePart): [TrianglePart, TrianglePart] =>
  hidden === 'top' ? ['left', 'right'] : hidden === 'left' ? ['top', 'right'] : ['top', 'left'];

export function triangleFormula(t: FormulaTriangle, hidden: TrianglePart): string {
  if (hidden === 'top') return `${t.top.tex} = ${t.left.tex} \\cdot ${t.right.tex}`;
  return hidden === 'left'
    ? `${t.left.tex} = \\frac{${t.top.tex}}{${t.right.tex}}`
    : `${t.right.tex} = \\frac{${t.top.tex}}{${t.left.tex}}`;
}

export function triangleFigureHtml(t: FormulaTriangle, hidden: TrianglePart | null, interactive = true): string {
  const cell = (part: TrianglePart): string => {
    const q = t[part];
    const covered = part === hidden;
    const inner = `<span class="tri-sym">${covered ? '?' : katexToHtml(q.tex)}</span>`;
    return interactive
      ? `<button type="button" class="tri-cell tri-${part} ${covered ? 'covered' : ''}" data-tri-part="${part}" aria-pressed="${covered}" aria-label="${escapeAttr(q.name)} abdecken" title="${escapeAttr(q.name)}">${inner}</button>`
      : `<span class="tri-cell tri-${part} ${covered ? 'covered' : ''}">${inner}</span>`;
  };
  return `<div class="tri-figure">
    <svg viewBox="0 0 240 210" aria-hidden="true">
      <path d="M120 6 L234 204 L6 204 Z" />
      <line x1="60" y1="110" x2="180" y2="110" />
      <line x1="120" y1="110" x2="120" y2="204" />
    </svg>
    ${cell('top')}${cell('left')}${cell('right')}
  </div>`;
}

const inputHtml = (t: FormulaTriangle, part: TrianglePart, st: TriangleState): string => {
  const q: TriangleQuantity = t[part];
  return `<label class="tri-input">
    <span>${katexToHtml(q.tex)} <small>${q.name}</small></span>
    <span class="tri-input-row"><input type="text" inputmode="decimal" autocomplete="off" data-tri-input="${part}" value="${escapeAttr(st.inputs[part] ?? formatPlain(q.example))}" aria-label="${escapeAttr(q.name)}" /><em>${q.unit}</em></span>
  </label>`;
};

/** Beispielwert so, dass man ihn im Eingabefeld weiterschreiben kann. */
const formatPlain = (v: number): string => {
  const abs = Math.abs(v);
  return (abs >= 1e6 || (abs < 1e-3 && abs > 0) ? v.toExponential(3).replace(/\.?0+e/, 'e').replace('e+', 'e') : String(v)).replace('.', ',');
};

function resultText(t: FormulaTriangle, st: TriangleState): string {
  const [pa, pb] = others(st.hidden);
  const a = parseNumber(st.inputs[pa] ?? formatPlain(t[pa].example));
  const b = parseNumber(st.inputs[pb] ?? formatPlain(t[pb].example));
  if (Number.isNaN(a) || Number.isNaN(b)) return 'Trag zwei Zahlen ein.';
  const r = solveTriangle(st.hidden, a, b);
  if (r === null) return 'Durch null kann man nicht teilen.';
  const q = t[st.hidden];
  return `${q.name}: <strong>${formatNumber(r)} ${q.unit}</strong>`;
}

/**
 * Formeldreieck mit Rechner. `detail: 'full'` zeigt zusätzlich Begründung, Beispiel und Grenzen.
 * Klicks und Eingaben laufen über mountTriangles().
 */
export function triangleCardHtml(t: FormulaTriangle, detail: 'compact' | 'full' = 'compact'): string {
  const st = stateOf(t.id);
  const [pa, pb] = others(st.hidden);
  return `<div class="tri-card ${detail}" data-tri="${t.id}" data-tri-detail="${detail}">
    <div class="tri-left">
      ${triangleFigureHtml(t, st.hidden)}
      <p class="tri-tip">Tippe auf die Größe, die du suchst.</p>
    </div>
    <div class="tri-right">
      <div class="tri-formula" aria-live="polite">${katexToHtml(triangleFormula(t, st.hidden), true)}</div>
      <div class="tri-calc">${inputHtml(t, pa, st)}${inputHtml(t, pb, st)}</div>
      <div class="tri-result" aria-live="polite">${resultText(t, st)}</div>
      ${
        detail === 'full'
          ? ''
          : `<p class="tri-mnemonic">${renderRichMath(t.mnemonic)}</p>`
      }
    </div>
    ${
      detail === 'full'
        ? `<dl class="tri-facts">
            <div><dt>Merkspruch</dt><dd>${renderRichMath(t.mnemonic)}</dd></div>
            <div><dt>Warum mal?</dt><dd>${renderRichMath(t.why)}</dd></div>
            <div><dt>Beispiel</dt><dd>${renderRichMath(t.everyday)}</dd></div>
            ${t.limit ? `<div><dt>Vorsicht</dt><dd>${renderRichMath(t.limit)}</dd></div>` : ''}
            <div><dt>Ausprobieren</dt><dd class="link-row">${t.experiments
              .filter((id) => EXPERIMENT_BY_ID[id])
              .map((id) => `<button type="button" class="text-link-btn" data-goto-exp="${id}">${renderRichMath(EXPERIMENT_BY_ID[id].shortTitle)}</button>`)
              .join('')}</dd></div>
          </dl>`
        : ''
    }
  </div>`;
}

/** Aktiviert alle Dreiecke innerhalb von `root`. Darf nach jedem Rendern erneut aufgerufen werden. */
export function mountTriangles(root: HTMLElement): void {
  root.querySelectorAll<HTMLElement>('[data-tri]').forEach((card) => {
    const t = TRIANGLE_BY_ID[card.dataset.tri ?? ''];
    if (!t) return;
    const st = stateOf(t.id);
    card.querySelectorAll<HTMLButtonElement>('[data-tri-part]').forEach((btn) => {
      btn.onclick = () => {
        st.hidden = btn.dataset.triPart as TrianglePart;
        const holder = document.createElement('div');
        setSafeHtml(holder, triangleCardHtml(t, card.dataset.triDetail === 'full' ? 'full' : 'compact'));
        const parent = card.parentElement;
        const next = holder.firstElementChild as HTMLElement | null;
        if (!parent || !next) return;
        card.replaceWith(next);
        mountTriangles(parent);
        next.querySelector<HTMLButtonElement>(`[data-tri-part="${st.hidden}"]`)?.focus();
      };
    });
    card.querySelectorAll<HTMLInputElement>('[data-tri-input]').forEach((inp) => {
      inp.oninput = () => {
        st.inputs[inp.dataset.triInput as TrianglePart] = inp.value;
        const out = card.querySelector('.tri-result');
        if (out) setSafeHtml(out, resultText(t, st));
      };
    });
  });
}
