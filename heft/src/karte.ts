import { type Deutung, deute, ergaenze, werteAuf } from './deuten';
import { ausFormel, besterAusgleich, DIAGRAMM, entpacke, packe, type Punkt } from './diagramm';
import { hand, knopf, mach } from './dom';
import { formelSvg } from './formelschrift';
import { alsErgebnis, einheitVon, FEST, inSI, istWinkel, liesEingabe, liesGleichung, nachAchse, type Rechnung } from './rechnen';
import { schuettle } from './regung';
import { alsGetipptes, ausGetipptem } from './tippen';
import { type Formel, KARO, type Kasten, type Seite, type Strich, type Versuch } from './typen';

export interface KartenWunsch {
  /** An die Stelle des Geschriebenen. */
  ersetze: (d: Kasten) => void;
  /** Unter das Letzte auf der Seite. */
  dazu: (d: Kasten) => void;
  /** Direkt unter das Angetippte. */
  darunter: (d: Kasten) => void;
}
const diagramm = (params: Versuch['params'], karos = 24): Versuch => ({ t: 'v', x: 0, y: 0, w: karos * KARO, h: Math.round(karos * 0.625 * KARO), id: DIAGRAMM, params, bild: '' });

/** In Mathe sind das gewöhnliche Buchstaben. */
const NATUR = Object.keys(FEST).filter((k) => k !== '\\pi');

/** Was man mit dem Angetippten machen kann. `null`, wenn dort nichts Lesbares steht. */
export function baueKarte(seite: Seite, was: Formel | Strich[], text: string, h: KartenWunsch): HTMLElement | null {
  const el = mach('div', 'tipp-karte');
  el.setAttribute('role', 'group');
  if (!Array.isArray(was)) {
    const mathe = seite.fach === 'Mathe';
    const r = liesGleichung(was.tex, mathe ? NATUR : []);
    if (!r) return null;
    el.setAttribute('aria-label', 'Formel');
    const zeile = mach('div', 'tipp-zeile');
    zeile.append(knopf('dunkel', 'Diagramm', 'wave-sine', () => fuelle(el, frageWerte(seite, was, r, h, true))), knopf('', 'Ausrechnen', 'function', () => fuelle(el, frageWerte(seite, was, r, h, false))));
    el.append(zeile);
    return el;
  }
  const d = deute(was, seite.fach === 'Mathe', text);
  if (!d) return null;
  el.setAttribute('aria-label', 'Erkannt');
  if (d.art === 'formel') el.append(...vorschlaege(d.vorschlaege, h));
  else if (d.art === 'messreihe') el.append(...tabelle(d, h));
  else el.append(...skizze(d, h, Math.max(...was.flatMap((s) => s.p.filter((_, i) => i % 3 === 0))) - Math.min(...was.flatMap((s) => s.p.filter((_, i) => i % 3 === 0)))));
  return el.childElementCount ? el : null;
}
/** Beim Schreiben: So könnte die Formel weitergehen. Nur zum Antippen, nichts wird gesperrt. */
export function baueErgaenzung(seite: Seite, striche: Strich[], h: KartenWunsch): HTMLElement | null {
  const liste = ergaenze(striche, seite);
  if (!liste.length) return null;
  const el = mach('div', 'tipp-karte leise');
  el.setAttribute('role', 'group');
  el.setAttribute('aria-label', 'Formel ergänzen');
  el.append(...knoepfeFuer(liste, h));
  return el;
}
function fuelle(el: HTMLElement, inhalt: HTMLElement[]): void {
  el.replaceChildren(...inhalt);
  el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

function vorschlaege(liste: readonly string[], h: KartenWunsch): HTMLElement[] {
  const zeile = mach('div', 'tipp-zeile');
  const aendern = knopf('still', 'Ändern', 'pencil-line', () => {
    // Ein falsch gelesenes Zeichen verbessert man einfach im Text
    const i = mach('input', 'breit');
    i.value = alsGetipptes(liste[0]);
    i.setAttribute('aria-label', 'Formel');
    i.autocapitalize = 'off';
    i.spellcheck = false;
    const zeige = mach('span', 'gesetzt');
    const ok = knopf('dunkel nur-icon', '', 'check', () => {
      const tex = ausGetipptem(i.value);
      if (tex) h.ersetze({ t: 'f', x: 0, y: 0, w: 0, h: 0, tex });
      else schuettle(i);
    });
    ok.setAttribute('aria-label', 'Einsetzen');
    const zeichne = (): void => {
      const tex = ausGetipptem(i.value);
      zeige.replaceChildren(...(tex ? [formelSvg(tex, 25)].filter((q) => q !== null) : []));
    };
    i.oninput = zeichne;
    i.onkeydown = (e) => e.key === 'Enter' && ok.click();
    zeichne();
    zeile.parentElement?.replaceChildren(zeige, zeile);
    zeile.replaceChildren(i, ok);
    i.focus();
  });
  zeile.append(aendern);
  const knoepfe = knoepfeFuer(liste, h);
  return knoepfe.length ? [...knoepfe, zeile] : [];
}
function knoepfeFuer(liste: readonly string[], h: KartenWunsch): HTMLElement[] {
  return liste.flatMap((tex) => {
    const bild = formelSvg(tex, 25);
    if (!bild) return [];
    const b = mach('button', 'vorschlag');
    b.setAttribute('aria-label', `Formel ${tex}`);
    b.append(bild);
    b.onclick = () => h.ersetze({ t: 'f', x: 0, y: 0, w: 0, h: 0, tex });
    return b;
  });
}

/* ---------- Diagramm aus einer Formel ---------- */

/** Übliche Werte, wenn auf der Seite nichts steht. Alles lässt sich danach am Regler ändern. */
const UEBLICH: Record<string, number> = { t: 10, x: 10, s: 10, v: 10, h: 5, a: 2, D: 20, U: 10, R: 10, r: 0.5 };
const ueblich = (g: string, tex: string): number => (istWinkel(g, tex) ? 30 : (UEBLICH[g.replace(/_\{.*/, '')] ?? 1));
const zahl = (v: number): string => (v && (Math.abs(v) >= 1e5 || Math.abs(v) < 1e-3) ? v.toExponential(2).replace(/\.?0*e\+?/, ' · 10^') : String(Number(v.toPrecision(4)))).replace('.', ',');

function frageWerte(seite: Seite, d: Formel, r: Rechnung, h: KartenWunsch, zeichnen: boolean): HTMLElement[] {
  const mathe = seite.fach === 'Mathe';
  const auf = werteAuf(seite, new Set([d])).map((w) => ({ ...w, ...inSI(w.wert, w.einheit) }));
  const groessen = nachAchse(r.groessen);
  const mit = (g: string, v: number): string => [zahl(v), einheit[g]].filter(Boolean).join(' ');
  const einheit: Record<string, string> = Object.fromEntries([r.links, ...groessen].map((g) => [g, auf.find((w) => w.name === g && w.einheit)?.einheit ?? (mathe ? '' : einheitVon(g, d.tex))]));
  /** Jeder Wert nur einmal. Vorn steht der, der am nächsten über der Formel steht. */
  const werte = new Map(
    groessen.map((g) => {
      const alle = auf.filter((w) => w.name === g);
      const naechster = alle.filter((w) => w.y <= d.y + d.h).sort((a, b) => b.y - a.y)[0] ?? alle[0];
      return [g, { alle: [...new Set(alle.map((w) => w.wert))], wahl: naechster?.wert }];
    })
  );
  // Waagerecht kommt am ehesten, wofür kein fester Wert dasteht
  let x = zeichnen ? (groessen.find((g) => !werte.get(g)!.alle.length) ?? groessen[0]) : '';
  const felder = new Map<string, HTMLInputElement>();
  const zeilen = mach('div', 'tipp-zeilen');
  const symbol = (g: string, vor = ''): HTMLElement => {
    const s = mach('span', 'groesse');
    if (vor) s.append(mach('span', '', vor));
    s.append(hand(`$${g}$`, 23, undefined, true));
    return s;
  };
  const feld = (g: string, wert: number, name: string): HTMLInputElement => {
    const i = mach('input');
    i.value = mit(g, wert);
    i.setAttribute('aria-label', name);
    i.autocomplete = 'off';
    i.onfocus = () => i.select();
    i.oninput = () => {
      i.classList.toggle('falsch', !liesEingabe(i.value));
      zeigeErgebnis();
    };
    return i;
  };
  /** Alle Eingaben als Zahlen in Grundeinheiten. `null`, solange etwas fehlt. */
  const liesFelder = (): Record<string, number> | null => {
    const w: Record<string, number> = {};
    for (const [g, i] of felder) {
      const e = liesEingabe(i.value);
      if (!e) return null;
      w[g] = e.wert;
      if (e.einheit) einheit[g] = e.einheit;
    }
    return w;
  };
  const ergebnis = mach('span', 'gesetzt');
  let ergebnisTex = '';
  const zeigeErgebnis = (): void => {
    if (zeichnen) return;
    const w = liesFelder();
    const v = w ? r.rechne(w) : Number.NaN;
    ergebnisTex = Number.isFinite(v) ? `${r.links} = ${alsErgebnis(v)}${einheit[r.links] ? `\\,\\text{${einheit[r.links]}}` : ''}` : '';
    const bild = ergebnisTex ? formelSvg(ergebnisTex, 27) : null;
    ergebnis.replaceChildren(...(bild ? [bild] : []));
  };
  const baue = (): void => {
    felder.clear();
    zeilen.replaceChildren();
    if (zeichnen) baueAchse();
    baueGroessen();
    zeigeErgebnis();
  };
  const baueAchse = (): void => {
    const achse = mach('div', 'tipp-zeile');
    if (groessen.length > 1) {
      const wahl = mach('div', 'wahl');
      wahl.setAttribute('role', 'radiogroup');
      wahl.setAttribute('aria-label', 'Waagerechte Achse');
      for (const g of groessen) {
        const b = mach('button');
        b.setAttribute('role', 'radio');
        b.setAttribute('aria-checked', String(g === x));
        b.setAttribute('aria-label', g.replace(/\\/g, ''));
        b.append(hand(`$${g}$`, 22, undefined, true));
        b.onclick = () => {
          x = g;
          baue();
        };
        wahl.append(b);
      }
      achse.append(mach('span', 'groesse', 'Waagerecht'), wahl);
    } else achse.append(symbol(x));
    const schon = werte.get(x)!.wahl;
    const bis = feld(x, istWinkel(x, d.tex) ? 90 : schon ? schon * 1.5 : mathe ? 5 : ueblich(x, d.tex), 'bis');
    felder.set(x, bis);
    achse.append(mach('span', '', 'bis'), bis);
    zeilen.append(achse);
  };
  const baueGroessen = (): void => {
    // Was mehrmals auf der Seite steht, wird zuerst gefragt
    const andere = groessen.filter((g) => g !== x).sort((a, b) => Number(werte.get(b)!.alle.length > 1) - Number(werte.get(a)!.alle.length > 1));
    for (const g of andere) {
      const w = werte.get(g)!;
      const z = mach('div', 'tipp-zeile');
      const i = feld(g, w.wahl ?? (mathe ? 1 : ueblich(g, d.tex)), g.replace(/\\/g, ''));
      felder.set(g, i);
      if (w.alle.length > 1) {
        const wahl = mach('div', 'wahl');
        for (const v of w.alle) {
          const b = mach('button', '', mit(g, v));
          b.setAttribute('aria-pressed', String(v === w.wahl));
          b.onclick = () => {
            i.value = mit(g, v);
            i.classList.remove('falsch');
            w.wahl = v;
            zeigeErgebnis();
            for (const q of wahl.children) q.setAttribute('aria-pressed', String(q === b));
          };
          wahl.append(b);
        }
        z.classList.add('frage');
        z.append(symbol(g, 'Welches'), wahl, i);
      } else z.append(symbol(g), i);
      zeilen.append(z);
    }
  };
  baue();
  if (!zeichnen)
    return [zeilen, ergebnis, knopf('dunkel', 'Einsetzen', 'check', () => {
      if (ergebnisTex) h.darunter({ t: 'f', x: 0, y: 0, w: 0, h: 0, tex: ergebnisTex });
      else schuettle(zeilen);
    })];
  const los = knopf('dunkel', 'Zeichnen', 'check', () => {
    const w: Record<string, number> = {};
    for (const [g, i] of felder) {
      const e = liesEingabe(i.value);
      if (!e || (g === x && !(e.wert > 0))) {
        i.classList.add('falsch');
        schuettle(i);
        return;
      }
      w[g] = e.wert;
      if (e.einheit) einheit[g] = e.einheit;
    }
    const p = ausFormel(d.tex, r, x, w[x], w, einheit);
    h.dazu(diagramm(mathe ? { ...p, yName: `$${d.tex.split('=')[0].trim()}$`, frei: NATUR.join('|'), ...(x === 'x' ? { beide: true, bei: w[x] / 2 } : {}) } : p));
  });
  return [zeilen, los];
}

/* ---------- Messreihe ---------- */

const GRIECHISCH: Record<string, string> = { '\\Delta': 'Δ', '\\alpha': 'α', '\\lambda': 'λ', '\\varphi': 'φ', '\\omega': 'ω', '\\Omega': 'Ω', '\\mu': 'µ', '\\rho': 'ρ', '\\theta': 'θ', '\\Phi': 'Φ' };
/** „$v_{0}$ in m/s“ als einfacher Text zum Bearbeiten und wieder zurück. */
export const klar = (t: string): string => t.replace(/\$/g, '').replace(/_\{(.*?)\}/g, '_$1').replace(/\\[a-zA-Z]+ ?/g, (m) => GRIECHISCH[m.trim()] ?? '');
export const alsName = (t: string): string => {
  const m = /^\s*(Δ?)\s*([^\s_/]{1,2})(?:_?(\w+))?\s*(?:(?:in|\/)\s*(.+?))?\s*$/.exec(t);
  if (!m) return t.trim();
  const tex = (c: string): string => Object.entries(GRIECHISCH).find(([, z]) => z === c)?.[0] ?? c;
  return `$${m[1] ? '\\Delta ' : ''}${tex(m[2])}${m[3] ? `_{${m[3]}}` : ''}$${m[4] ? ` in ${m[4]}` : ''}`;
};

function tabelle(d: Extract<Deutung, { art: 'messreihe' }>, h: KartenWunsch): HTMLElement[] {
  const t = mach('div', 'messreihe');
  t.style.setProperty('--n', String(d.x.length));
  const zeile = (name: string, wert: string, werte: string[]): [HTMLInputElement, HTMLInputElement[]] => {
    const kopf = mach('input', 'kopf');
    kopf.value = klar(wert);
    kopf.setAttribute('aria-label', name);
    const felder = werte.map((v, i) => {
      const f = mach('input');
      f.value = v;
      f.inputMode = 'decimal';
      f.setAttribute('aria-label', `${name} ${i + 1}`);
      const pruefe = (): void => void f.classList.toggle('falsch', !liesEingabe(f.value));
      f.oninput = pruefe;
      pruefe();
      return f;
    });
    t.append(kopf, ...felder);
    return [kopf, felder];
  };
  const [kx, fx] = zeile('Waagerecht', d.xName, d.x);
  const [ky, fy] = zeile('Senkrecht', d.yName, d.y);
  const los = knopf('dunkel', 'Diagramm', 'wave-sine', () => {
    const leer = [...fx, ...fy].find((f) => !liesEingabe(f.value));
    if (leer) {
      leer.focus();
      schuettle(leer);
      return;
    }
    const punkte = fx.map((f, i): Punkt => [liesEingabe(f.value)!.wert, liesEingabe(fy[i].value)!.wert]);
    h.dazu(diagramm({ punkte: packe(punkte), art: besterAusgleich(punkte)?.art ?? 'keine', xName: alsName(kx.value || 'x'), yName: alsName(ky.value || 'y') }));
  });
  return [t, los];
}

/* ---------- Skizze ---------- */

function skizze(d: Extract<Deutung, { art: 'skizze' }>, h: KartenWunsch, breit: number): HTMLElement[] {
  const zeile = mach('div', 'tipp-zeile');
  const feld = (name: string, wert: string): HTMLInputElement => {
    const i = mach('input');
    i.value = klar(wert);
    i.placeholder = name;
    i.setAttribute('aria-label', name);
    zeile.append(i);
    return i;
  };
  const [x, y] = [feld('Waagerecht', d.xName), feld('Senkrecht', d.yName)];
  if (!entpacke(d.kurve).length) return [];
  return [zeile, knopf('dunkel', 'Sauber zeichnen', 'check', () => h.ersetze(diagramm({ kurve: d.kurve, nullY: d.nullY, xName: x.value ? alsName(x.value) : '', yName: y.value ? alsName(y.value) : '' }, Math.round(Math.max(14, Math.min(26, (breit * 1.25) / KARO))))))];
}
