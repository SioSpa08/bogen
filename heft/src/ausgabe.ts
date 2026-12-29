import { liesAlles } from './erkennen';
import { fehlerVon } from './fehler';
import { lage } from './lage';
import { KAPITEL, kapitelVon, type Kapitel, type Schritt, TEIL, type Teil } from './lernen';
import { gibAus } from './pdf';
import type { Seite } from './typen';
import { titelVon } from './wiederholen';

/**
 * Gibt Wissen als Markdown weiter, zum Beispiel an LearnHarness auf dem Mac. Dort werden daraus einzelne Aussagen und
 * Begründungen, deshalb stehen hier ganze Sätze in Lesereihenfolge. Hinaus geht nur, was man selbst antippt.
 */
const rein = (t: string): string => t.replace(/[\u00a0\u202f]/g, ' ').trim();
const antwort = (s: Schritt): string =>
  s.teile
    .map((q) => {
      if (q.art === 'formel') return `$$${rein(q.inhalt)}$$${q.bemerkung ? `\n\n${rein(q.bemerkung)}` : ''}`;
      return q.art === 'merk' ? `**Merke:** ${rein(q.inhalt)}` : rein(q.inhalt);
    })
    .join('\n\n');

const teilText = (t: Teil): string => [`## ${rein(t.titel)}`, ...t.schritte.map((s) => `### ${s.beispiel ? 'Beispiel: ' : ''}${rein(s.frage)}\n\n${antwort(s)}`)].join('\n\n');
export const wissenText = (k: Kapitel): string => `# ${k.name}\n\n${k.teile.map(teilText).join('\n\n')}\n`;

/** Kapitel, in denen man schon etwas gelernt hat. */
export const gelernt = (): Kapitel[] => {
  const da = new Set([...lage.staende.keys()].flatMap((id) => kapitelVon(id)?.id ?? []));
  return KAPITEL.filter((k) => da.has(k.id));
};

/** Alle offenen Fehler als Auftrag für ein Gespräch: abfragen statt vorsagen. `null`, wenn gerade alles sitzt. */
export function fehlerText(): string | null {
  const teile = [...TEIL.values()].flatMap((t) => {
    const f = fehlerVon(t);
    return f.length ? [{ t, f }] : [];
  });
  if (!teile.length) return null;
  const kopf = '# Frag mich ab\n\nDiese Fragen konnte ich beim freien Aufschreiben nicht oder nur falsch beantworten. Stell mir immer nur eine davon und warte auf meine Antwort. Stocke ich, gib mir zuerst einen Hinweis und nicht die Lösung. Vergleich meine Antwort danach mit der Lösung hier und sag mir, was gefehlt hat.';
  return `${[
    kopf,
    ...teile.map(({ t, f }) =>
      [`## ${kapitelVon(t.id)!.name}: ${rein(t.titel)}`, ...f.map((q) => `### ${rein(q.frage)}\n\nBei mir ${q.art === 'falsch' ? 'war das falsch' : 'hat das gefehlt'}.\n\nLösung:\n\n${antwort(t.schritte.find((s) => s.frage === q.frage)!)}`)].join('\n\n')
    ),
  ].join('\n\n')}\n`;
}

/** Eine eigene Seite: Titel, Aufgabe, gesetzte Formeln und, auf dem iPad, die gelesene Handschrift. Leer, wenn nichts Lesbares darauf steht. */
export async function seitenText(s: Seite): Promise<string> {
  const formeln = s.dinge.flatMap((d) => (d.t === 'f' ? [{ y: d.y, zeile: d.text ? rein(d.text.inhalt) : `$$${d.tex}$$` }] : [])).sort((a, b) => a.y - b.y);
  const teile = [rein(s.aufgabe?.text ?? ''), rein(await liesAlles(s)), ...formeln.map((f) => f.zeile)].filter(Boolean);
  return teile.length ? `# ${rein(titelVon(s))}\n\n${teile.join('\n\n')}\n` : '';
}

export const gibText = (text: string, name: string): Promise<void> => gibAus(new Blob([text], { type: 'text/markdown' }), `${name}.md`);
