import { huelle, rufe } from './huelle';
import { HELL, zeichneStrich } from './tinte';
import type { Foto, Seite, Strich } from './typen';
import { spanne } from './wiederholen';
import { sprache } from './sprache';

/** Schrifterkennung macht das iPad selbst, ohne Internet. Im Browser gibt es sie nicht. */
export const kannLesen = Boolean(huelle);

/** Liest Handschrift. Zurück kommen die Zeilen von oben nach unten. */
export async function lies(striche: readonly Strich[], worte: string[] = []): Promise<string> {
  const da = striche.filter((s) => s.mit !== 'marker' && !s.frage);
  if (!kannLesen || !da.length) return '';
  const k = da.map(spanne);
  const [x1, y1, x2, y2] = [Math.min(...k.map((q) => q[0])), Math.min(...k.map((q) => q[1])), Math.max(...k.map((q) => q[2])), Math.max(...k.map((q) => q[3]))];
  const rand = 24;
  const mass = Math.min(2, 4000 / Math.max(x2 - x1, y2 - y1, 1));
  const c = document.createElement('canvas');
  c.width = Math.ceil((x2 - x1 + 2 * rand) * mass);
  c.height = Math.ceil((y2 - y1 + 2 * rand) * mass);
  const q = c.getContext('2d')!;
  q.fillStyle = '#fff';
  q.fillRect(0, 0, c.width, c.height);
  q.scale(mass, mass);
  q.translate(rand - x1, rand - y1);
  for (const s of da) zeichneStrich(q, { ...s, farbe: undefined, linie: undefined }, { ...HELL, stift: '#000', bleistift: '#000' });
  return liesBild(c.toDataURL('image/png'), worte);
}
const liesBild = (bild: string, worte: string[]): Promise<string> => rufe<string[]>('lies', { bild: bild.split(',')[1], worte, sprache: sprache() }).then((z) => z.join('\n'), () => '');

/** Alles Lesbare auf einer Seite, auch auf eingeklebten Fotos. Beim Prüfen Nachgetragenes zählt nicht. */
export async function liesAlles(s: Seite, worte: string[] = []): Promise<string> {
  if (!kannLesen) return '';
  const fotos = s.dinge.filter((d): d is Foto => d.t === 'b');
  const teile = await Promise.all([lies(s.dinge.filter((d): d is Strich => d.t === 's' && !d.korrektur), worte), ...fotos.map((f) => liesBild(f.bild, worte))]);
  return teile.filter(Boolean).join('\n');
}

export const glatt = (t: string): string[] => t.toLowerCase().replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ß/g, 'ss').split(/[^a-z0-9]+/).filter(Boolean);
/** Wie viele Buchstaben muss man ändern, damit aus a b wird? */
function abstand(a: string, b: string): number {
  let vor = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const neu = [i];
    for (let j = 1; j <= b.length; j++) neu[j] = Math.min(vor[j] + 1, neu[j - 1] + 1, vor[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    vor = neu;
  }
  return vor[b.length];
}
/** Kommt das Stichwort im Text vor? Kleine Lesefehler und Endungen zählen nicht. */
export function genannt(text: string, stichworte: readonly string[]): boolean[] {
  const worte = glatt(text);
  const da = (w: string): boolean =>
    worte.some((q) => {
      if (w.length < 4) return q === w;
      const stamm = w.slice(0, Math.max(4, w.length - 2));
      return q.includes(stamm) || abstand(q, w) <= (w.length > 7 ? 2 : 1);
    });
  return stichworte.map((s) => {
    const alle = glatt(s);
    const wichtig = alle.filter((w) => w.length > 3);
    return (wichtig.length ? wichtig : alle).every(da);
  });
}
