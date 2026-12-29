import { renderRichMath } from '../../src/ui/katexHelper';
import EN from './en.txt?raw';

/**
 * Der deutsche Text ist überall der Schlüssel, übersetzt wird nur hier. Was fertig im Dokument steht, übersetzt
 * `uebersetzeDokument`, was in Handschrift oder auf die Zeichenfläche kommt, geht vorher durch `t`.
 * Eine weitere Sprache braucht nur eine Datei wie `en.txt` und eine Zeile in `WOERTER`.
 */
const WOERTER = { en: EN } as const;
export type Sprache = 'de' | keyof typeof WOERTER;
export const SPRACHEN: Readonly<Record<Sprache, string>> = { de: 'Deutsch', en: 'English' };

const KEY = 'bogen-sprache';
let jetzt: Sprache = 'de';
try {
  const da = localStorage.getItem(KEY);
  // Im Rahmen auf der Website zählt die Sprache der Seite, gemerkt wird sie nicht
  const wunsch = new URLSearchParams(globalThis.location?.search).get('sprache');
  if (wunsch && wunsch in SPRACHEN) jetzt = wunsch as Sprache;
  else if (da && da in SPRACHEN) jetzt = da as Sprache;
  else if (!Object.keys(localStorage).some((k) => k.startsWith('bogen-'))) {
    // Der allererste Start: Es zählt die Sprache des Geräts. Wer Bogen schon kennt, behält seine
    const geraet = (globalThis as { bogenGeraet?: string }).bogenGeraet ?? navigator.language;
    jetzt = /^de\b/i.test(geraet) ? 'de' : 'en';
    localStorage.setItem(KEY, jetzt);
  }
} catch {
  /* dann bleibt es Deutsch */
}
export const sprache = (): Sprache => jetzt;
export function nimmSprache(s: Sprache): void {
  if (s !== jetzt) buch = null;
  jetzt = s;
}
export function merkeSprache(s: Sprache): void {
  localStorage.setItem(KEY, s);
  nimmSprache(s);
}

interface Buch {
  genau: Map<string, string>;
  /** Zeilen mit `{}` für irgendetwas oder `{#}` für eine Zahl. */
  muster: Array<[RegExp, string]>;
  schon: Map<string, string>;
  /** Was schon übersetzt ist, kommt manchmal ein zweites Mal vorbei. */
  fertig: Set<string>;
}
let buch: Buch | null = null;
/** Texte, die schon in der gewählten Sprache geschrieben sind, zum Beispiel die Lernzettel, samt der Wörter in ihren Formeln. */
const eigene = new Set<string>();
const FORMEL = /(\$[^$]*\$)/;
export function schonUebersetzt(texte: Iterable<string>): void {
  for (const s of texte) for (const q of [s, ...s.split(FORMEL), ...[...s.matchAll(/\\text\{([^{}]*)\}/g)].map((m) => m[1])]) if (q.trim()) eigene.add(q.trim());
}
/** Was noch keine Übersetzung hat. Damit prüft der Test, dass nichts fehlt. */
export const fehlt = new Set<string>();
if (import.meta.env.DEV && typeof window !== 'undefined') (window as unknown as { bogenFehlt: Set<string> }).bogenFehlt = fehlt;

function lies(roh: string): Buch {
  const b: Buch = { genau: new Map(), muster: [], schon: new Map(), fertig: new Set() };
  for (const z of roh.split('\n')) {
    const [de, neu] = z.split(' => ');
    if (neu === undefined || z.startsWith('//')) continue;
    if (!/\{#?\}/.test(de)) b.genau.set(de, neu);
    else {
      const teile = de.split(/(\{#?\})/).map((q) => (q === '{}' ? '(.+?)' : q === '{#}' ? '([−+-]?[\\d.,]+)' : q.replace(/[.*+?^$()|[\]\\{}]/g, '\\$&')));
      b.muster.push([new RegExp(`^${teile.join('')}$`, 's'), neu]);
    }
  }
  // Das längste Muster zuerst, es passt am genauesten
  b.muster.sort((x, y) => y[0].source.length - x[0].source.length);
  return b;
}
const WORT = /[A-Za-zÄÖÜäöüß]{2}/;
/** Einheiten und Funktionsnamen heißen überall gleich. */
const GLEICH = /(?<![A-Za-zÄÖÜäöüß])([mckµnpfMGT]?(m|s|g|V|A|T|J|N|W|Pa|Hz|eV|Wb|F|H|C|Ω|mol|bar|Bq|Sv|Gy)|km\/h|min|rad|sin|cos|tan|ln|lg|log|lim|div|rot|grad|max|const)(?![A-Za-zÄÖÜäöüß])/g;

/** Deutscher Text in der gewählten Sprache. Unbekanntes bleibt, wie es ist, zum Beispiel eigene Titel. */
export function t(de: string): string {
  if (jetzt === 'de' || !de) return de;
  buch ??= lies(WOERTER[jetzt]);
  const alt = buch.schon.get(de);
  if (alt !== undefined) return alt;
  const neu = finde(de, buch);
  if (buch.schon.size > 4000) {
    buch.schon.clear();
    buch.fertig.clear();
  }
  buch.schon.set(de, neu);
  if (neu !== de) buch.fertig.add(neu.trim());
  return neu;
}
function finde(de: string, b: Buch): string {
  const kern = de.trim();
  const rand = (s: string): string => de.replace(kern, () => s);
  if (!kern || b.fertig.has(kern) || eigene.has(kern)) return de;
  const da = b.genau.get(kern);
  if (da !== undefined) return rand(da);
  for (const [r, neu] of b.muster) {
    const m = r.exec(kern);
    if (!m) continue;
    let i = 0;
    return rand(neu.replace(/\{#?\}/g, () => t(m[++i])));
  }
  // Text mit Formeln darin: Stück für Stück
  if (FORMEL.test(kern)) return de.split(FORMEL).map((q, i) => (i % 2 ? zahlen(q) : t(q))).join('');
  if (WORT.test(kern.replace(GLEICH, ''))) {
    fehlt.add(kern);
    return de;
  }
  return zahlen(de);
}
/** Wörter, die in Formeln unten am Buchstaben stehen. */
const INDEX: Readonly<Record<string, string>> = { vorher: 'before', nachher: 'after', Lage: 'pot', Bewegung: 'kin', Wärme: 'heat', Haft: 'static', Gleit: 'kinetic', Spann: 'spring', ges: 'tot', eff: 'rms', warm: 'hot', kalt: 'cold', rein: 'abs', raus: 'rad' };
/** Im Englischen steht ein Punkt, wo im Deutschen ein Komma steht. */
export const zahlen = (s: string): string =>
  jetzt === 'de'
    ? s
    : s
        .replace(/(\d)\{,\}(?=\d)/g, '$1.')
        .replace(/(\d),(?=\d)/g, '$1.')
        .replace(/_\{([A-Za-zä]{3,})\}/g, (alles, w: string) => (INDEX[w] ? `_{${INDEX[w]}}` : alles))
        .replace(/\\text\{([^{}]*)\}/g, (_, w: string) => `\\text{${t(w)}}`);

/** Text mit Formeln fürs Dokument, schon übersetzt. */
export const reich = (s: string): string => renderRichMath(t(s));

const ATTRIBUTE = ['aria-label', 'title', 'placeholder', 'alt'] as const;
function uebersetze(k: Node): void {
  if (k instanceof Text) {
    if (k.data.trim() && !k.parentElement?.closest('.katex, [data-eigen], textarea, script, style')) {
      const neu = t(k.data);
      if (neu !== k.data) k.data = neu;
    }
    return;
  }
  if (!(k instanceof Element)) return;
  for (const a of ATTRIBUTE) {
    const v = k.getAttribute(a);
    const neu = v && !k.closest('[data-eigen]') ? t(v) : v;
    if (v && neu && neu !== v) k.setAttribute(a, neu);
  }
  for (const q of k.childNodes) uebersetze(q);
}
/** Übersetzt alles, was ins Dokument kommt, noch bevor es zu sehen ist. Auf Deutsch läuft hier nichts. */
export function uebersetzeDokument(): void {
  document.documentElement.lang = jetzt;
  if (jetzt === 'de') return;
  uebersetze(document.head);
  uebersetze(document.body);
  new MutationObserver((alle) => {
    for (const m of alle) {
      if (m.type === 'childList') for (const k of m.addedNodes) uebersetze(k);
      else uebersetze(m.target);
    }
  }).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...ATTRIBUTE] });
}
