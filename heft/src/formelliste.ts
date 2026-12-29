import { KAPITEL, kernfragen, type Teil, themaVon } from './lernen';
import { t } from './sprache';

/** Nur ausgerechnet, keine Formel zum Nachschlagen. */
const nurZahlen = (tex: string): boolean => tex.includes('\\approx') && /\d(\{,\}|[.,])\d/.test(tex);
export interface FormelEintrag {
  teil: Teil;
  thema: string;
  tex: string;
  dazu: string;
  /** Darin wird gesucht, auch in der Frage, die im Lernzettel dazu gehört. */
  worte: string;
}
/** Jede Formel aus den Lernzetteln, in ihrer Reihenfolge und nur einmal je Thema. */
export function formelListe(): FormelEintrag[] {
  const schon = new Set<string>();
  return KAPITEL.flatMap((k) =>
    k.teile.flatMap((teil) =>
      kernfragen(teil).flatMap((s) =>
        s.teile.flatMap((z): FormelEintrag[] => {
          const thema = themaVon(k);
          if (z.art !== 'formel' || nurZahlen(z.inhalt) || schon.has(thema + z.inhalt)) return [];
          schon.add(thema + z.inhalt);
          return [{ teil, thema, tex: z.inhalt, dazu: z.bemerkung, worte: `${k.name} ${teil.titel} ${t(thema)} ${s.frage} ${z.bemerkung} ${s.stichworte.join(' ')}`.toLowerCase() }];
        })
      )
    )
  );
}
