import { sprache } from './sprache';
import { setSafeHtml } from '../../src/ui/domSafe';


/**
 * Setzt Text mit Formeln unsichtbar im Browser und merkt sich, wo was steht.
 * So sehen Formeln auf dem Papier, in der Vorschau und im PDF genau gleich aus.
 */
export interface Satz {
  w: number;
  h: number;
  male: (c: CanvasRenderingContext2D, x: number, y: number, farbe: string, bis?: number) => void;
}

const fertig = new Map<string, Promise<Satz>>();
let mess: CanvasRenderingContext2D | null = null;

export function setze(html: string, groesse: number, breite?: number): Promise<Satz> {
  const key = `${groesse}|${breite ?? ''}|${html}`;
  let s = fertig.get(key);
  if (!s) {
    s = lies(html, groesse, breite);
    fertig.set(key, s);
  }
  return s;
}

async function lies(html: string, groesse: number, breite?: number): Promise<Satz> {
  const box = document.createElement('div');
  box.className = 'satz';
  box.style.fontSize = `${groesse}px`;
  if (breite) box.style.width = `${breite}px`;
  setSafeHtml(box, html);
  document.body.append(box);
  // Erst jetzt weiß der Browser, welche Formelschriften gebraucht werden
  box.getBoundingClientRect();
  await document.fonts.ready;
  const o = box.getBoundingClientRect();
  const teile: Array<(c: CanvasRenderingContext2D) => void> = [];
  const lauf = document.createTreeWalker(box, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
    acceptNode: (n) => (n instanceof Element && n.classList.contains('katex-mathml') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  for (let n = lauf.nextNode(); n; n = lauf.nextNode()) {
    if (n instanceof SVGSVGElement) {
      const r = n.getBoundingClientRect();
      const [, , , vh] = (n.getAttribute('viewBox') ?? '0 0 1 1').split(/\s+/).map(Number);
      const d = n.querySelector('path')?.getAttribute('d');
      if (!d || !r.width) continue;
      const p = new Path2D(d);
      teile.push((c) => {
        c.save();
        c.beginPath();
        c.rect(r.left - o.left, r.top - o.top, r.width, r.height);
        c.clip();
        c.translate(r.left - o.left, r.top - o.top);
        c.scale(r.height / vh, r.height / vh);
        c.fill(p);
        c.restore();
      });
    } else if (n instanceof HTMLElement) {
      const st = getComputedStyle(n);
      const dick = Number.parseFloat(st.borderBottomWidth);
      if (!dick || st.borderBottomStyle === 'none') continue;
      const r = n.getBoundingClientRect();
      teile.push((c) => c.fillRect(r.left - o.left, r.bottom - o.top - dick, r.width, Math.max(dick, 0.9)));
    } else if (n instanceof Text && n.data.trim()) {
      const st = getComputedStyle(n.parentElement!);
      const font = `${st.fontStyle} ${st.fontWeight} ${st.fontSize} ${st.fontFamily}`;
      mess ??= document.createElement('canvas').getContext('2d')!;
      mess.font = font;
      const auf = mess.measureText('x').fontBoundingBoxAscent;
      const r = document.createRange();
      // Wort für Wort, damit umbrochener Text in der richtigen Zeile landet
      for (const m of n.data.matchAll(/\S+/g)) {
        r.setStart(n, m.index);
        r.setEnd(n, m.index + m[0].length);
        const q = r.getClientRects()[0];
        if (!q) continue;
        const [x, y, wort] = [q.left - o.left, q.top - o.top + auf, m[0]];
        teile.push((c) => {
          c.font = font;
          c.fillText(wort, x, y);
        });
      }
    }
  }
  box.remove();
  return {
    w: o.width,
    h: o.height,
    male: (c, x, y, farbe) => {
      c.save();
      c.translate(x, y);
      c.fillStyle = farbe;
      c.textBaseline = 'alphabetic';
      for (const t of teile) t(c);
      c.restore();
    },
  };
}

/** Deutsches Komma ohne Lücke dahinter, auch in Formeln. */
export const komma = (tex: string): string => tex.replace(/(\d)[.,](?=\d)/g, sprache() === 'de' ? '$1{,}' : '$1.');
