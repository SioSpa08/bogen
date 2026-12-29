import { icon, mach, melde } from './dom';
import { vonVorn } from './einfuehrung';
import { unterseite } from './heft';
import { android, huelle, spuere } from './huelle';
import { type Ansicht, app, gehe, lage } from './lage';
import { alsApp, beiNetz, installiere, offlineBereit } from './netz';
import { gibAus } from './pdf';
import { arbeite, haltKnopf, ploppe } from './regung';
import { dieSchrift, hatEigene, nutzeGelernt, nutzeProben, nutzeSchrift, type Schriftart, STILE } from './schrift';
import { fehlerText, gelernt, gibText, wissenText } from './ausgabe';
import { schriftBeispiel } from './schriftprobe';
import { merkeSprache, type Sprache, SPRACHEN, sprache } from './sprache';
import { beiVerbund, koppeln, trenne, verbund } from './verbund';
import { alleSachen, liesSicherung, loescheAlles, packe, raeumeEin, spieleEin } from './speicher';

declare const __VERSION__: string;

/** Liest Übungsstand und eigene Schrift vom Gerät. */
export async function ladeSachen(): Promise<void> {
  await raeumeEin();
  const { proben, gelernt, staende, halbe, klausur, hefte, ordner } = await alleSachen();
  lage.hefte = new Map(hefte.map((h) => [h.id, h]));
  lage.ordner = new Map(ordner.map((o) => [o.id, o]));
  lage.staende = new Map(staende.map((s) => [s.id, s]));
  lage.halbe = new Map(halbe.map((h) => [h.id, h]));
  lage.klausur = klausur;
  nutzeGelernt(gelernt);
  nutzeProben(proben);
}

export async function einstellungen(): Promise<Ansicht> {
  const { seite, haupt } = unterseite('Einstellungen', '#/', 'Start');
  haupt.classList.add('einstellungen');
  /** Ein Abschnitt: Überschrift und eine Gruppe von Zeilen. */
  const gruppe = (titel: string, ...zeilen: Array<Node | string>): HTMLElement => {
    const t = mach('section', 'einstellung');
    const g = mach('div', 'gruppe');
    g.append(...zeilen);
    if (titel) t.append(mach('h2', '', titel));
    t.append(g);
    return t;
  };
  const zeile = (text: string, bild: string, tu: () => void): HTMLButtonElement => {
    const b = mach('button', 'eintrag');
    b.append(mach('span', '', text), icon(bild));
    b.onclick = tu;
    return b;
  };
  /** Eine Zeile, die sich aufklappt. */
  const klappe = (titel: string, ...was: Node[]): HTMLDetailsElement => {
    const d = mach('details', 'eintrag-klappe');
    const kopf = mach('summary', 'eintrag');
    kopf.append(mach('span', '', titel), icon('caret-right'));
    const drin = mach('div', 'lesetext');
    drin.append(...was);
    d.append(kopf, drin);
    return d;
  };
  /** Eine von mehreren Zeilen ist angehakt. */
  const auswahl = (g: HTMLElement, name: string): HTMLElement => {
    g.setAttribute('role', 'radiogroup');
    g.setAttribute('aria-label', name);
    return g;
  };
  const haken = (b: HTMLElement): void => {
    for (const q of b.parentElement!.querySelectorAll('[role=radio]')) q.setAttribute('aria-checked', String(q === b));
    ploppe(b.querySelector('.icon'));
    spuere('tick');
  };

  const schriften = auswahl(mach('div'), 'Schrift');
  schriften.append(
    ...([...(hatEigene() ? (['eigene'] as const) : []), ...(Object.keys(STILE) as Array<keyof typeof STILE>)] as Schriftart[]).map((art) => {
      const b = mach('button', 'eintrag schrift-zeile');
      const name = art === 'eigene' ? 'Meine' : STILE[art].name;
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-label', name);
      b.setAttribute('aria-checked', String(dieSchrift() === art));
      b.append(schriftBeispiel(art), mach('span', '', name), icon('check'));
      b.onclick = () => {
        nutzeSchrift(art);
        haken(b);
      };
      return b;
    })
  );

  const sprachen = auswahl(mach('div'), 'Sprache');
  for (const [s, name] of Object.entries(SPRACHEN) as Array<[Sprache, string]>) {
    const b = mach('button', 'eintrag wahl-zeile');
    const wort = mach('span', '', name);
    // Jede Sprache steht in sich selbst da, sonst findet man nicht zurück
    wort.dataset.eigen = '';
    b.lang = s;
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(s === sprache()));
    b.append(wort, icon('check'));
    b.onclick = async () => {
      if (s === sprache()) return;
      haken(b);
      merkeSprache(s);
      // Alle Texte werden neu gelesen. Weiches Ausblenden, damit nichts blitzt
      await app.animate({ opacity: [1, 0] }, { duration: 180, easing: 'ease-in', fill: 'forwards' }).finished.catch(() => undefined);
      location.reload();
    };
    sprachen.append(b);
  }

  const datei = mach('input');
  datei.type = 'file';
  datei.accept = '.json,application/json';
  datei.hidden = true;
  datei.onchange = () => {
    const d = datei.files?.[0];
    datei.value = '';
    if (d) void holeSicherung(d);
  };
  const sichern = zeile('Alles sichern', 'upload-simple', () => {
    void arbeite('Sicherung', packe, 'Sicherung ist fertig', 'Die Sicherung hat nicht geklappt').then((t) => {
      if (t) void gibAus(new Blob([t], { type: 'application/json' }), `Bogen ${new Date().toLocaleDateString('de-DE')}.json`);
    });
  });
  const wissen = zeile('Gelerntes als Text', 'upload-simple', () => {
    const k = gelernt();
    if (k.length) void gibText(k.map(wissenText).join('\n'), 'Bogen Wissen');
    else melde('Du hast noch kein Kapitel angefangen.');
  });
  const fehler = zeile('Meine Fehler als Text', 'upload-simple', () => {
    const t = fehlerText();
    if (t) void gibText(t, 'Bogen Fehler');
    else melde('Gerade sind keine Fehler offen.');
  });

  /** Das zweite Gerät. Im Browser gibt es den Abgleich nicht. */
  const abgleich = mach('div');
  const zeigeVerbund = (): void => {
    const p = verbund.partner;
    if (!p) {
      abgleich.replaceChildren(zeile('Gerät koppeln', 'caret-right', koppeln));
      return;
    }
    const z = mach('div', 'eintrag');
    const wann = verbund.zuletzt ? new Date(verbund.zuletzt).toLocaleString(sprache(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : undefined;
    const stand = mach('span', 'neben', verbund.laeuft ? 'Gleicht ab' : verbund.da ? 'Auf demselben Stand' : (wann ?? 'Nicht verbunden'));
    z.append(mach('span', '', p.name), stand);
    abgleich.replaceChildren(z, haltKnopf('Trennen', 'x', () => void trenne()));
  };
  zeigeVerbund();
  const schluss = beiVerbund(zeigeVerbund);

  /** Nur im Browser: Läuft es ohne Internet, liegt es auf dem Home-Bildschirm? */
  const browser = mach('div');
  const zeigeNetz = (): void => {
    const z = mach('div', 'eintrag');
    z.append(mach('span', '', 'Ohne Internet'), offlineBereit() ? mach('span', 'neben', 'Bereit') : mach('span', 'neben', 'Noch nicht geladen'));
    browser.replaceChildren(z, ...(alsApp() ? [] : [zeile('Auf den Home-Bildschirm legen', 'caret-right', () => void installiere())]));
  };
  zeigeNetz();
  const netzAus = beiNetz(zeigeNetz);

  const wo = huelle ? 'Alles liegt nur auf diesem Gerät, auch in der Dateien-App unter „Bogen“.' : `Alles liegt nur auf diesem Gerät, im Speicher ${android ? 'der App' : 'des Browsers'}.`;
  const daten = klappe('Datenschutz', mach('p', '', `${wo} Es gibt kein Konto, keine Werbung und keine Auswertung. Bogen schickt nichts ins Internet und funktioniert ohne.`));
  const lizenzen = klappe('Lizenzen');
  lizenzen.ontoggle = async () => {
    const liste = lizenzen.querySelector('.lesetext')!;
    if (liste.childElementCount) return;
    const { LIZENZEN } = await import('./lizenzen');
    liste.replaceChildren(
      ...LIZENZEN.map((l) => {
        const d = mach('details');
        d.append(mach('summary', '', `${l.name}, ${l.art}`), mach('pre', '', l.text.trim()));
        return d;
      })
    );
  };
  const version = mach('div', 'eintrag');
  version.append(mach('span', '', 'Version'), mach('span', 'neben', __VERSION__));

  const weg = haltKnopf('Alles löschen', 'trash', () => {
    void arbeite(
      'Löschen',
      async () => {
        // Sonst käme vom anderen Gerät gleich alles zurück
        await trenne();
        await loescheAlles();
        await ladeSachen();
        gehe('#/');
      },
      'Alles ist gelöscht',
      'Das Löschen hat nicht geklappt'
    );
  });
  // Die Web-App liegt neben der Vorstellungsseite, dort stehen Datenschutz und Impressum
  const neben = sprache() === 'en' ? '../en/' : '../';
  const rechtliches = huelle || android || !location.pathname.endsWith('/app/') ? [] : [zeile('Datenschutz', 'arrow-right', () => location.assign(`${neben}datenschutz/`)), zeile('Impressum', 'arrow-right', () => location.assign(`${neben}impressum/`))];
  haupt.append(
    gruppe('Sprache', sprachen),
    gruppe('Schrift', schriften, zeile(hatEigene() ? 'Meine Buchstaben ändern' : 'Meine Schrift schreiben', 'caret-right', () => gehe('#/schrift'))),
    ...(huelle ? [gruppe('Abgleich mit einem zweiten Gerät', abgleich)] : android ? [] : [gruppe('Bogen als App', browser)]),
    gruppe('Sicherung', sichern, zeile('Sicherung laden', 'download-simple', () => datei.click()), datei),
    gruppe('Lernstoff ausgeben', wissen, fehler),
    gruppe(
      'Über Bogen',
      version,
      zeile('Einführung noch einmal zeigen', 'arrow-counter-clockwise', () => {
        vonVorn();
        gehe('#/');
      }),
      daten,
      lizenzen,
      ...rechtliches
    ),
    gruppe('', weg)
  );
  app.replaceChildren(seite);
  document.title = 'Einstellungen';
  return {
    raeumeAuf: () => {
      schluss();
      netzAus();
    },
  };
}

export async function holeSicherung(datei: File): Promise<void> {
  const n = await arbeite(
    'Sicherung laden',
    async () => {
      const q = await spieleEin(liesSicherung(await datei.text()));
      await ladeSachen();
      return q;
    },
    'Sicherung ist geladen',
    'Das ist keine Sicherung von Bogen'
  );
  if (n !== undefined) gehe('#/');
}
