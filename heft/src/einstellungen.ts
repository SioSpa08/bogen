import { icon, knopf, mach, melde, ueberschrift } from './dom';
import { vonVorn } from './einfuehrung';
import { unterseite } from './heft';
import { huelle, spuere } from './huelle';
import { type Ansicht, app, gehe, lage } from './lage';
import { gibAus } from './pdf';
import { arbeite, haltKnopf, ploppe } from './regung';
import { dieSchrift, hatEigene, nutzeProben, nutzeSchrift, type Schriftart, STILE } from './schrift';
import { fehlerText, gelernt, gibText, wissenText } from './ausgabe';
import { schriftBeispiel } from './schriftprobe';
import { merkeSprache, type Sprache, SPRACHEN, sprache } from './sprache';
import { alleSachen, liesSicherung, loescheAlles, packe, spieleEin } from './speicher';

declare const __VERSION__: string;

/** Liest Übungsstand und eigene Schrift vom Gerät. */
export async function ladeSachen(): Promise<void> {
  const { proben, staende, halbe, klausur } = await alleSachen();
  lage.staende = new Map(staende.map((s) => [s.id, s]));
  lage.halbe = new Map(halbe.map((h) => [h.id, h]));
  lage.klausur = klausur;
  nutzeProben(proben);
}

export async function einstellungen(): Promise<Ansicht> {
  const { seite, haupt } = unterseite('Einstellungen', '#/', 'Start');
  const teil = (titel: string, ...was: Node[]): HTMLElement => {
    const t = mach('section', 'einstellung');
    t.append(ueberschrift('h2', titel, 26), ...was);
    return t;
  };

  const schriften = mach('div', 'schriften');
  schriften.setAttribute('role', 'radiogroup');
  schriften.setAttribute('aria-label', 'Schrift');
  const zeigeSchriften = (): void =>
    schriften.replaceChildren(
      ...([...(hatEigene() ? (['eigene'] as const) : []), ...(Object.keys(STILE) as Array<keyof typeof STILE>)] as Schriftart[]).map((art) => {
        const b = mach('button', 'schrift-zeile');
        const name = art === 'eigene' ? 'Meine' : STILE[art].name;
        b.setAttribute('role', 'radio');
        b.setAttribute('aria-label', name);
        b.setAttribute('aria-checked', String(dieSchrift() === art));
        b.append(schriftBeispiel(art), mach('span', '', name), icon('check'));
        b.onclick = () => {
          nutzeSchrift(art);
          for (const q of schriften.children) q.setAttribute('aria-checked', String(q === b));
          ploppe(b.querySelector('.icon'));
          spuere('tick');
        };
        return b;
      })
    );
  zeigeSchriften();
  const probe = mach('div', 'weitergabe');
  probe.append(schriften, knopf('', hatEigene() ? 'Meine Buchstaben ändern' : 'Meine Schrift schreiben', 'pen-nib', () => gehe('#/schrift')));

  const sprachen = mach('div', 'wahl sprachen');
  sprachen.setAttribute('role', 'radiogroup');
  sprachen.setAttribute('aria-label', 'Sprache');
  for (const [s, name] of Object.entries(SPRACHEN) as Array<[Sprache, string]>) {
    const b = mach('button', '', name);
    // Jede Sprache steht in sich selbst da, sonst findet man nicht zurück
    b.dataset.eigen = '';
    b.lang = s;
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(s === sprache()));
    b.onclick = async () => {
      if (s === sprache()) return;
      for (const q of sprachen.children) q.setAttribute('aria-checked', String(q === b));
      spuere('tick');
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
  const sicherung = mach('div', 'reihe');
  sicherung.append(
    knopf('', 'Alles sichern', 'upload-simple', () => {
      void arbeite('Sicherung', packe, 'Sicherung ist fertig', 'Die Sicherung hat nicht geklappt').then((t) => {
        if (t) void gibAus(new Blob([t], { type: 'application/json' }), `Bogen ${new Date().toLocaleDateString('de-DE')}.json`);
      });
    }),
    knopf('', 'Sicherung laden', 'download-simple', () => datei.click()),
    datei
  );

  const weiter = mach('div', 'weitergabe');
  const wissen = mach('div', 'reihe');
  wissen.append(
    knopf('', 'Gelerntes', 'upload-simple', () => {
      const k = gelernt();
      if (k.length) void gibText(k.map(wissenText).join('\n'), 'Bogen Wissen');
      else melde('Du hast noch kein Kapitel angefangen.');
    }),
    knopf('', 'Meine Fehler', 'upload-simple', () => {
      const t = fehlerText();
      if (t) void gibText(t, 'Bogen Fehler');
      else melde('Gerade sind keine Fehler offen.');
    })
  );
  weiter.append(mach('p', 'lesetext', 'Auf dem Mac liest LearnHarness „Gelerntes“ unter „Extract files…“ ein. „Meine Fehler“ fügst du dort in ein Gespräch ein, dann fragt es dich ab. Den Text bekommt dabei das KI-Modell, das du dort eingestellt hast.'), wissen);

  const wo = huelle ? 'Alles liegt nur auf diesem iPad, auch in der Dateien-App unter „Bogen“.' : 'Alles liegt nur auf diesem Gerät, im Speicher des Browsers.';
  const daten = mach('p', 'lesetext', `${wo} Es gibt kein Konto, keine Werbung und keine Auswertung. Bogen schickt nichts ins Internet und funktioniert ohne.`);

  const lizenzen = mach('details', 'lesetext');
  const liste = mach('div', 'lizenzen');
  lizenzen.append(mach('summary', '', 'Lizenzen'), liste);
  lizenzen.ontoggle = async () => {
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

  const weg = haltKnopf('Alles löschen', 'trash', () => {
    void arbeite(
      'Löschen',
      async () => {
        await loescheAlles();
        await ladeSachen();
        gehe('#/');
      },
      'Alles ist gelöscht',
      'Das Löschen hat nicht geklappt'
    );
  });
  const nochmal = knopf('', 'Noch einmal zeigen', 'arrow-counter-clockwise', () => {
    vonVorn();
    gehe('#/');
  });
  haupt.append(teil('Sprache', sprachen), teil('Schrift', probe), teil('Einführung', nochmal), teil('Sicherung', sicherung), teil('LearnHarness', weiter), teil('Datenschutz', daten), teil('Über Bogen', mach('p', 'lesetext', `Version ${__VERSION__}`), lizenzen, weg));
  app.replaceChildren(seite);
  document.title = 'Einstellungen';
  return {};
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
