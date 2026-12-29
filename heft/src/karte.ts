import { type Deutung, deute, ergaenze, lerne, werteAuf } from './deuten';
import { ausFormel, besterAusgleich, DIAGRAMM, entpacke, loeseZahlen, packe, type Punkt, weite } from './diagramm';
import { hand, icon, knopf, mach } from './dom';
import { alsTex, ausTex, type Gelesen } from './formelleser';
import { formelSvg, formelTafel } from './formelschrift';
import { alsErgebnis, einheitVon, FEST, inSI, istFunktion, istWinkel, liesEingabe, liesGleichung, nachAchse, type Rechnung } from './rechnen';
import { schuettle, wachse } from './regung';
import { eigeneProben } from './schrift';
import { sichereSchrift } from './speicher';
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
    const r = rechnungAus(seite, was.tex);
    el.setAttribute('aria-label', 'Formel');
    const zeile = mach('div', 'tipp-zeile');
    if (r) zeile.append(knopf('dunkel', 'Graph', 'wave-sine', () => zeichneOderFrage(el, seite, was, r, h)), knopf('', 'Ausrechnen', 'function', () => fuelle(el, frageWerte(seite, was, r, h, false))));
    zeile.append(knopf(r ? 'still' : '', 'Ändern', 'pencil-line', () => fuelle(el, lesart(el, seite, was.tex, [], null, was, h))));
    el.append(zeile);
    return el;
  }
  const d = deute(was, seite.fach === 'Mathe', text);
  if (!d) return null;
  el.setAttribute('aria-label', 'Erkannt');
  if (d.art === 'formel') {
    const ys = was.flatMap((s) => s.p.filter((_, i) => i % 3 === 1));
    const y = Math.min(...ys);
    el.append(...lesart(el, seite, d.vorschlaege[0], d.vorschlaege.slice(1), d.gelesen, { t: 'f', x: 0, y, w: 0, h: Math.max(...ys) - y, tex: '' }, h));
  }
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
  wachse(el, () => el.replaceChildren(...inhalt));
  el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

/* ---------- Eine gelesene Formel ansehen und verbessern ---------- */

const rechnungAus = (seite: Seite, tex: string): Rechnung | null => liesGleichung(tex, seite.fach === 'Mathe' || istFunktion(tex) ? NATUR : []);
/** Was sich von Hand leicht verwechselt. Jede Gruppe steht füreinander ein. */
const AEHNLICH = ['1lI/(', '0OoθΦ', '5sS6', '2zZ', 'uvUVνμ', 'aαdq9g', 'pρP', 'wωW', 'xX', 'tfτ+', 'nηmhu', 'ecεEC', 'βB8', 'φψΦΨ', 'λAΔ', 'rγv', 'ygY4', 'kKR', 'TJF7', 'MmHN', 'δσ6∂', 'πn', '+t−', '−=·', '·,', '3', '4'];

/**
 * Die Formel steht groß da. Wer ein Zeichen antippt, bekommt darunter, was es sonst sein könnte. Was verbessert wurde,
 * merkt sich der Leser für das nächste Mal.
 */
function lesart(el: HTMLElement, seite: Seite, erste: string, andere: readonly string[], g: Gelesen | null, ort: Formel, h: KartenWunsch): HTMLElement[] {
  let tex = erste;
  let wahl = -1;
  const brett = mach('div', 'tafel');
  const tasten = mach('div', 'tasten');
  const zeile = mach('div', 'tipp-zeile');
  const liste = mach('div', 'lesarten');
  const nimm = (neu: string): void => {
    if (!formelTafel(neu)) return;
    tex = neu;
    wahl = -1;
    zeige();
  };
  const merke = (): void => {
    const neu = g && lerne(g, tex);
    if (neu) void sichereSchrift(eigeneProben(), neu).catch(() => undefined);
  };
  const einsetzen = (): void => {
    merke();
    h.ersetze({ t: 'f', x: 0, y: 0, w: 0, h: 0, tex });
  };
  const zeige = (): void => {
    const f = formelTafel(tex);
    const bild = formelSvg(tex, 34);
    if (!f || !bild) return;
    const { satz, teile, felder } = f;
    brett.replaceChildren(bild);
    const rand = 34 * 0.085;
    const [b, hoehe] = [satz.w * 34 + 2 * rand, (satz.auf + satz.ab) * 34 + 2 * rand];
    const knoepfe = felder.map((q, i) => {
      const k = mach('button', 'zeichenfeld');
      k.setAttribute('aria-label', `${i + 1}. Zeichen ändern`);
      k.setAttribute('aria-expanded', String(q.nr === wahl));
      Object.assign(k.style, { left: `${(100 * (q.l * 34 + rand - 3)) / b}%`, width: `${(100 * ((q.r - q.l) * 34 + 6)) / b}%`, top: `${(100 * ((q.o + satz.auf) * 34 + rand - 3)) / hoehe}%`, height: `${(100 * ((q.u - q.o) * 34 + 6)) / hoehe}%` });
      k.onclick = (e) => {
        e.stopPropagation();
        waehleFeld(q.nr);
      };
      return k;
    });
    brett.append(...knoepfe);
    // Kleine Zeichen trifft man schlecht: Es zählt das nächste, egal ob der Finger genau darauf liegt
    brett.onclick = (e) => {
      const r = bild.getBoundingClientRect();
      const [x, y] = [((e.clientX - r.left) / r.width) * b / 34 - rand / 34, ((e.clientY - r.top) / r.height) * hoehe / 34 - rand / 34 - satz.auf];
      const weit = (q: (typeof felder)[number]): number => Math.hypot(Math.max(q.l - x, 0, x - q.r), 0.7 * Math.max(q.o - y, 0, y - q.u));
      const nah = [...felder].sort((p, q) => weit(p) - weit(q))[0];
      if (nah && weit(nah) < 0.6) waehleFeld(nah.nr);
    };
    const waehleFeld = (nr: number): void => {
      wahl = wahl === nr ? -1 : nr;
      for (const [i, q] of felder.entries()) knoepfe[i].setAttribute('aria-expanded', String(q.nr === wahl));
      wachse(el, () => zeigeTasten(teile, felder.map((q) => q.nr)));
    };
    zeigeTasten(teile, felder.map((q) => q.nr));
    const r = rechnungAus(seite, tex);
    const los = knopf('dunkel', 'Graph', 'wave-sine', () => {
      merke();
      if (r) zeichneOderFrage(el, seite, { ...ort, tex }, r, h);
    });
    const setz = knopf(r ? '' : 'dunkel', 'Übernehmen', 'check', einsetzen);
    zeile.replaceChildren(...(r ? [los] : []), setz, knopf('still', 'Tippen', 'pencil-line', tippe));
    liste.replaceChildren(...[erste, ...andere].filter((q) => q !== tex).slice(0, 3).flatMap((q) => vorschlag(q, () => nimm(q))));
  };
  /** Welches gelesene Stück gehört zu diesem Teil der Formel? */
  const stueckZu = (teile: readonly string[], nrn: readonly number[], nr: number): Gelesen['stuecke'][number] | undefined => {
    const echte = nrn.filter((n) => ausTex(teile[n]) && !'−=·:,-'.includes(ausTex(teile[n])));
    return g && echte.length === g.stuecke.length ? g.stuecke[echte.indexOf(nr)] : undefined;
  };
  const zeigeTasten = (teile: readonly string[], nrn: readonly number[]): void => {
    tasten.replaceChildren();
    tasten.hidden = wahl < 0;
    if (wahl < 0) return;
    const [alt, nr] = [teile[wahl], wahl];
    const c = ausTex(alt) || (alt === '-' ? '−' : '');
    const tausche = (neu: string, von = nr, bis = nr): void => nimm([...teile.slice(0, von), /^\\[a-zA-Z]+$/.test(neu) ? `${neu} ` : neu, ...teile.slice(bis + 1)].join('').replace(/(\d),(\d)/g, '$1{,}$2'));
    const s = stueckZu(teile, nrn, nr);
    // Bei Zahlen stehen immer alle Ziffern da, der Reihe nach
    const kandidaten = new Set<string>([...(/\d/.test(c) ? '1234567890' : ''), ...(s && s.zeichen !== c ? [s.zeichen] : []), ...(s?.sonst.slice(0, 4) ?? []), ...AEHNLICH.filter((q) => q.includes(c)).join('')]);
    kandidaten.delete(c);
    const taste = (name: string, bild: Node | null, tu: () => void): void => {
      if (!bild) return;
      const k = mach('button', 'taste');
      k.setAttribute('aria-label', name);
      k.append(bild);
      k.onclick = tu;
      tasten.append(k);
    };
    for (const q of [...kandidaten].slice(0, /\d/.test(c) ? 13 : 9)) taste(q, formelSvg(alsTex(q), 24), () => tausche(alsTex(q).replace(/^\^\{(.*)\}$/, '^{$1}')));
    // Hoch, tief oder auf die Zeile
    const vorn = teile.slice(0, nr).filter((q) => q.trim());
    const allein = /^[\^_]\{$/.test(vorn.slice(-2).join('')) && teile[nr + 1] === '}';
    const basis = vorn[vorn.length - 1] ?? '';
    if (allein) {
      const von = teile.lastIndexOf(vorn[vorn.length - 2], nr);
      const b = [...vorn].slice(0, -2).pop() ?? '';
      if (/^(?:[a-zA-Z\d]|\\[a-z]+)$/.test(b)) taste('Auf die Zeile', formelSvg(`${b} ${alt}`, 24), () => tausche(` ${alt}`, von, nr + 1));
    } else if (/^(?:[a-zA-Z\d]|\\(?!cdot|frac|sqrt|sin|cos|tan|ln|log)[a-z]+)$/i.test(basis) && c && !'=·,+'.includes(c)) {
      taste('Hochstellen', formelSvg(`${basis}^{${alt}}`, 24), () => tausche(`^{${alt}}`));
      if (!/\d/.test(basis)) taste('Tiefstellen', formelSvg(`${basis}_{${alt}}`, 24), () => tausche(`_{${alt}}`));
    }
    const i = mach('input', 'taste');
    i.setAttribute('aria-label', 'Anderes Zeichen');
    i.placeholder = '…';
    i.autocapitalize = 'off';
    i.autocomplete = 'off';
    i.oninput = () => {
      const q = i.value.trim().slice(-1);
      if (!q) return;
      const neu = q === '*' || q === '·' ? '\\cdot' : alsTex(q);
      if (formelTafel(neu)) tausche(neu);
      else schuettle(i);
    };
    tasten.append(i);
    if (nrn.length > 1) taste('Zeichen löschen', icon('trash'), () => (allein ? tausche('', teile.lastIndexOf(vorn[vorn.length - 2], nr), nr + 1) : tausche('')));
  };
  /** Wer lieber tippt, schreibt die ganze Formel als Text. */
  const tippe = (): void => {
    const i = mach('input', 'breit');
    i.value = alsGetipptes(tex);
    i.setAttribute('aria-label', 'Formel');
    i.autocapitalize = 'off';
    i.spellcheck = false;
    const bild = mach('span', 'gesetzt');
    const ok = knopf('dunkel nur-icon', '', 'check', () => {
      const neu = ausGetipptem(i.value);
      if (!neu) return schuettle(i);
      tex = neu;
      einsetzen();
    });
    ok.setAttribute('aria-label', 'Einsetzen');
    const zeichne = (): void => {
      const neu = ausGetipptem(i.value);
      bild.replaceChildren(...(neu ? [formelSvg(neu, 25)].filter((q) => q !== null) : []));
    };
    i.oninput = zeichne;
    i.onkeydown = (e) => e.key === 'Enter' && ok.click();
    zeichne();
    const reihe = mach('div', 'tipp-zeile');
    reihe.append(i, ok);
    el.replaceChildren(bild, reihe);
    i.focus();
  };
  zeige();
  return brett.childElementCount ? [brett, tasten, zeile, liste] : [];
}
function vorschlag(tex: string, tu: () => void): HTMLElement[] {
  const bild = formelSvg(tex, 25);
  if (!bild) return [];
  const b = mach('button', 'vorschlag');
  b.setAttribute('aria-label', `Formel ${tex}`);
  b.append(bild);
  b.onclick = tu;
  return [b];
}
const knoepfeFuer = (liste: readonly string[], h: KartenWunsch): HTMLElement[] => liste.flatMap((tex) => vorschlag(tex, () => h.ersetze({ t: 'f', x: 0, y: 0, w: 0, h: 0, tex })));

/* ---------- Diagramm aus einer Formel ---------- */

/** Übliche Werte, wenn auf der Seite nichts steht. Alles lässt sich danach am Regler ändern. */
const UEBLICH: Record<string, number> = { t: 10, x: 10, s: 10, v: 10, h: 5, a: 2, D: 20, U: 10, R: 10, r: 0.5 };
const ueblich = (g: string, tex: string): number => (istWinkel(g, tex) ? 30 : (UEBLICH[g.replace(/_\{.*/, '')] ?? 1));
const zahl = (v: number): string => (v && (Math.abs(v) >= 1e5 || Math.abs(v) < 1e-3) ? v.toExponential(2).replace(/\.?0*e\+?/, ' · 10^') : String(Number(v.toPrecision(4)))).replace('.', ',');

/** Zeichnet sofort. Nur wenn auf der Seite für dieselbe Größe mehrere Werte stehen, wird vorher gefragt, welcher gilt. */
function zeichneOderFrage(el: HTMLElement, seite: Seite, d: Formel, r: Rechnung, h: KartenWunsch): void {
  const teile = frageWerte(seite, d, r, h, true);
  if (teile.length) fuelle(el, teile);
}
function frageWerte(seite: Seite, d: Formel, r: Rechnung, h: KartenWunsch, zeichnen: boolean): HTMLElement[] {
  const funktion = istFunktion(d.tex) && r.groessen.includes('x');
  const mathe = seite.fach === 'Mathe' || funktion;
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
  let x = funktion ? 'x' : zeichnen ? (groessen.find((g) => !werte.get(g)!.alle.length) ?? groessen[0]) : '';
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
  const zeichne = (): void => {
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
    if (!mathe) {
      h.dazu(diagramm(ausFormel(d.tex, r, x, w[x], w, einheit)));
      return;
    }
    // Jede Zahl der Funktion wird ein Regler
    const frei = loeseZahlen(d.tex);
    const r2 = liesGleichung(frei.tex, NATUR);
    const [tex, rr, werte] = r2 ? [frei.tex, r2, { ...w, ...frei.werte }] : [d.tex, r, w];
    const namen = r2 ? Object.keys(frei.werte).join('|') : '';
    const { bis, beide } = x === 'x' ? weite((v) => rr.rechne({ ...werte, x: v })) : { bis: w[x], beide: false };
    h.dazu(diagramm({ ...ausFormel(tex, rr, x, bis, werte, einheit), yName: `$${d.tex.split('=')[0].trim()}$`, frei: NATUR.join('|'), ...(namen ? { zahlen: namen } : {}), ...(beide ? { beide: true } : {}), bei: bis / 2 }));
  };
  if (![...werte.values()].some((w) => w.alle.length > 1)) {
    zeichne();
    return [];
  }
  return [zeilen, knopf('dunkel', 'Zeichnen', 'check', zeichne)];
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
