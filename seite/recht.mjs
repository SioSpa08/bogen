/**
 * Datenschutz, Cookies, Impressum und Fehlerseite. Links steht wie im Heft die Frage, rechts die Antwort.
 * Wer die Seite betreibt, steht in `anbieter.json`: {"name": "", "strasse": "", "ort": "", "email": ""}. Ohne diese Datei steht dort nur der Weg über GitHub.
 */
import { ADRESSE, fusszeile, heil, kopfzeilen, schriftzug, symbolVon } from './vorlage.mjs';

const GITHUB = 'https://github.com/SioSpa08/bogen';
const PAGES = 'https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages';
const ERKLAERUNG = 'https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement';
const GESETZ = 'https://www.gesetze-im-internet.de/ttdsg/__25.html';
const a = (wo, wort) => `<a href="${wo}">${wort}</a>`;

/** Was die App im Browser ablegt. Der Test vergleicht die Liste mit dem Quelltext. */
export const SPEICHER = [
  { name: 'bogen', wo: 'IndexedDB', de: ['Deine Seiten, Hefte, Ordner und dein Lernstand', 'bis du sie löschst'], en: ['Your pages, notebooks, folders and progress', 'until you delete them'] },
  { name: 'bogen-sprache', wo: 'localStorage', de: ['Deutsch oder Englisch', 'bis du sie löschst'], en: ['German or English', 'until you delete it'] },
  { name: 'bogen-stifte', wo: 'localStorage', de: ['Farbe, Dicke und Schreibhilfe deiner Stifte', 'bis du sie löschst'], en: ['Colour, width and writing aid of your pens', 'until you delete it'] },
  { name: 'bogen-schrift', wo: 'localStorage', de: ['Die gewählte Handschrift', 'bis du sie löschst'], en: ['The handwriting you chose', 'until you delete it'] },
  { name: 'bogen-heft', wo: 'localStorage', de: ['Welches Heft zuletzt offen war', 'bis du sie löschst'], en: ['Which notebook was open last', 'until you delete it'] },
  { name: 'bogen-stellen', wo: 'localStorage', de: ['Welche Seite in jedem Heft zuletzt offen war', 'bis du sie löschst'], en: ['Which page was open last in each notebook', 'until you delete it'] },
  { name: 'bogen-bereich', wo: 'localStorage', de: ['Ob du zuletzt Physik oder Mathe gelernt hast', 'bis du sie löschst'], en: ['Whether you last studied physics or maths', 'until you delete it'] },
  { name: 'bogen-offen', wo: 'localStorage', de: ['Welche Seite beim nächsten Start aufgeht', 'bis du die Seite schließt'], en: ['Which page opens at the next start', 'until you close that page'] },
  { name: 'bogen-einfuehrung', wo: 'localStorage', de: ['Welche Hinweise du schon gesehen hast', 'bis du sie löschst'], en: ['Which hints you have already seen', 'until you delete it'] },
  { name: 'bogen-als-app', wo: 'localStorage', de: ['Dass du den Hinweis zum Installieren geschlossen hast', 'bis du sie löschst'], en: ['That you closed the hint about installing', 'until you delete it'] },
  { name: 'bogen-offline', wo: 'localStorage', de: ['Dass Bogen schon gesagt hat, dass es offline geht', 'bis du sie löschst'], en: ['That Bogen already told you it works offline', 'until you delete it'] },
  { name: 'stelle-…', wo: 'sessionStorage', de: ['Wie weit du auf einer Seite gerollt warst', 'bis du den Tab schließt'], en: ['How far you had scrolled on a page', 'until you close the tab'] },
  { name: 'workbox-precache-…', wo: 'Cache', de: ['Die Dateien der App, damit sie ohne Internet läuft', 'bis zur nächsten Version'], en: ['The files of the app, so it runs offline', 'until the next version'] },
];
const tabelle = (s) => `<table><thead><tr>${(s === 'de' ? ['Name', 'Ort', 'Wofür', 'Wie lange'] : ['Name', 'Place', 'What for', 'How long']).map((q) => `<th scope="col">${q}</th>`).join('')}</tr></thead><tbody>${SPEICHER.map((q) => `<tr><th scope="row"><code>${q.name}</code></th><td>${q.wo}</td><td>${q[s][0]}</td><td>${q[s][1]}</td></tr>`).join('')}</tbody></table>`;

const SEITEN = {
  datenschutz: {
    de: {
      titel: 'Datenschutz', beschreibung: 'Was Bogen und diese Website mit Daten machen.',
      teile: () => [
        ['Kurz gesagt', ['Bogen sammelt nichts. Es gibt kein Konto, keine Werbung, keine Auswertung und keinen eigenen Server. Was du schreibst, bleibt auf deinem Gerät.']],
        ['Was passiert, wenn ich diese Website öffne?', [
          `Die Seite liegt bei GitHub Pages. Beim Aufruf bekommt GitHub deine IP-Adresse und speichert sie ${a(PAGES, 'aus Sicherheitsgründen')}, auch wenn du dort nicht angemeldet bist. Ohne IP-Adresse kann kein Server eine Seite ausliefern. Wir bekommen diese Daten nicht zu sehen.`,
          'Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO: das berechtigte Interesse, die Seite sicher und kostenlos bereitzustellen.',
          `Zuständig ist GitHub B.V., Prins Bernhardplein 200, 1097 JB Amsterdam, Niederlande, zusammen mit GitHub, Inc. in den USA. GitHub ist nach dem EU-US Data Privacy Framework zertifiziert. Mehr steht in der ${a(ERKLAERUNG, 'Datenschutzerklärung von GitHub')}.`,
        ]],
        ['Lädt die Seite etwas von anderen?', ['Nein. Schriften, Bilder und Skripte liegen auf derselben Adresse. Eine Sicherheitsregel in jeder Seite verbietet dem Browser alles andere.']],
        ['Was macht die Web-App?', [`Sie speichert deine Seiten im Speicher deines Browsers und schickt sie nirgendwohin. Was genau dort liegt, steht unter ${a('../cookies/', 'Cookies')}. Räumst du die Browserdaten auf, sind auch die Seiten weg. Sichere sie vorher in den Einstellungen mit „Alles sichern“.`]],
        ['Und die Apps für iPad, Mac und Android?', ['Auch dort bleibt alles auf dem Gerät. Koppelst du iPad und Mac, reden sie nur im selben WLAN miteinander, verschlüsselt und ohne Server. Die Android-App hat keine Erlaubnis fürs Internet.', 'Die Kamera, deine Fotos und Dateien benutzt Bogen nur, wenn du selbst etwas importierst.']],
        ['Was, wenn ich euch schreibe?', ['Fehler meldest du über GitHub. Was du dort schreibst, ist öffentlich und liegt bei GitHub. Schreib also nichts Privates hinein.']],
        ['Welche Rechte habe ich?', ['Du kannst Auskunft, Berichtigung, Löschung und Einschränkung verlangen, der Verarbeitung widersprechen und dich bei einer Datenschutz-Aufsichtsbehörde beschweren. Bei uns liegen keine Daten über dich. Für die Protokolle von GitHub wendest du dich an privacy@github.com.', `Wer verantwortlich ist, steht im ${a('../impressum/', 'Impressum')}.`]],
      ],
    },
    en: {
      titel: 'Privacy', beschreibung: 'What Bogen and this website do with data.',
      teile: () => [
        ['In short', ['Bogen collects nothing. There is no account, no advertising, no tracking and no server of our own. What you write stays on your device.']],
        ['What happens when I open this website?', [
          `The site is hosted on GitHub Pages. When you visit, GitHub receives your IP address and stores it ${a(PAGES, 'for security purposes')}, even if you are not signed in there. No server can deliver a page without an IP address. We never get to see this data.`,
          'The legal basis is Art. 6(1)(f) GDPR: the legitimate interest in providing the site safely and free of charge.',
          `Responsible are GitHub B.V., Prins Bernhardplein 200, 1097 JB Amsterdam, Netherlands, and GitHub, Inc. in the USA. GitHub is certified under the EU-U.S. Data Privacy Framework. Read more in ${a(ERKLAERUNG, 'GitHub’s privacy statement')}.`,
        ]],
        ['Does the site load anything from others?', ['No. Fonts, pictures and scripts come from the same address. A security rule in every page forbids the browser to load anything else.']],
        ['What does the web app do?', [`It keeps your pages in your browser’s storage and sends them nowhere. The page on ${a('../cookies/', 'cookies')} lists exactly what is stored. If you clear your browser data, your pages are gone too. Save them first with “Back up everything” in the settings.`]],
        ['And the apps for iPad, Mac and Android?', ['Everything stays on the device there too. If you pair an iPad and a Mac, they only talk to each other on the same Wi-Fi, encrypted and without a server. The Android app has no permission to use the internet.', 'Bogen only uses the camera, your photos and your files when you import something yourself.']],
        ['What if I write to you?', ['You report problems on GitHub. What you write there is public and stored by GitHub, so please leave out anything private.']],
        ['What are my rights?', ['You can ask for access, correction, deletion and restriction, object to processing, and complain to a data protection authority. We hold no data about you. For GitHub’s logs, contact privacy@github.com.', `The ${a('../impressum/', 'imprint')} says who is responsible.`]],
      ],
    },
  },
  cookies: {
    de: {
      titel: 'Cookies', beschreibung: 'Diese Seite setzt keine Cookies. Hier steht, was die Web-App in deinem Browser ablegt.',
      teile: () => [
        ['Setzt Bogen Cookies?', ['Nein, keine. Weder diese Website noch die App.']],
        ['Warum fragt mich hier niemand?', [`Eine Frage wie „Alle akzeptieren?“ braucht es nur, wenn etwas gespeichert wird, das für den Dienst nicht unbedingt nötig ist. Hier ist alles nötig: Ohne Speicher wären deine Seiten nach dem Schließen weg. So regelt es ${a(GESETZ, '§ 25 Abs. 2 TDDDG')}.`]],
        ['Was liegt gerade in deinem Browser?', ['<span data-speicher data-leer="Nichts. Du hast die Web-App hier noch nicht benutzt." data-voll="Cookies: {c}. Einträge von Bogen: {n}.">Das kann diese Seite nur mit JavaScript nachsehen.</span>']],
        ['Was legt die Web-App ab?', ['Erst wenn du sie öffnest, und nur das hier:', tabelle('de')]],
        ['Wie werde ich das wieder los?', ['In der App unter Einstellungen mit „Alles löschen“, oder im Browser über „Websitedaten löschen“. Danach sind auch deine Seiten weg.']],
      ],
    },
    en: {
      titel: 'Cookies', beschreibung: 'This site sets no cookies. Here is what the web app keeps in your browser.',
      teile: () => [
        ['Does Bogen set cookies?', ['No, none. Neither this website nor the app.']],
        ['Why is nobody asking me?', [`A question like “Accept all?” is only needed when something is stored that the service could do without. Everything here is needed: without storage, your pages would be gone as soon as you close the tab. The rule is ${a(GESETZ, 'Section 25(2) TDDDG')}, a German law.`]],
        ['What is in your browser right now?', ['<span data-speicher data-leer="Nothing. You have not used the web app here yet." data-voll="Cookies: {c}. Entries from Bogen: {n}.">This page can only look that up with JavaScript.</span>']],
        ['What does the web app store?', ['Only once you open it, and only this:', tabelle('en')]],
        ['How do I get rid of it?', ['In the app, choose “Delete everything” in the settings, or clear the website data in your browser. Your pages will be gone too.']],
      ],
    },
  },
  impressum: {
    de: {
      titel: 'Impressum', beschreibung: 'Wer hinter Bogen steht.',
      teile: (wer) => [
        ['Wer steht dahinter?', wer ? [`${heil(wer.name)}<br>${heil(wer.strasse)}<br>${heil(wer.ort)}`] : [`Bogen ist ein privates, kostenloses Projekt von ${a('https://github.com/SioSpa08', 'SioSpa08')} auf GitHub.`]],
        ['Wie erreiche ich euch?', [...(wer ? [a(`mailto:${heil(wer.email)}`, heil(wer.email))] : []), `Fehler und Wünsche: ${a(`${GITHUB}/issues`, 'auf GitHub')}. Was dort steht, ist öffentlich.`]],
        ['Wer hat was gemacht?', [`Die Lizenzen der Schriften, Symbole und Programmteile stehen in der App unter Einstellungen, Lizenzen, und im ${a(GITHUB, 'Quelltext')}.`]],
        ['Stimmt das alles?', ['Lernzettel, Formeln und Versuche sind sorgfältig geprüft. Fehler kann es trotzdem geben. Entscheidend ist, was im Unterricht und in der Vorlesung gilt. Für Links auf andere Seiten sind deren Betreiber verantwortlich.']],
        ['Darf ich Bogen weitergeben?', [`Ja, solange niemand damit Geld verdient. Genau steht es in der ${a(`${GITHUB}/blob/main/LICENSE.md`, 'Lizenz')}. Bogen kommt ohne Gewähr.`]],
      ],
    },
    en: {
      titel: 'Imprint', beschreibung: 'Who is behind Bogen.',
      teile: (wer) => [
        ['Who is behind it?', wer ? [`${heil(wer.name)}<br>${heil(wer.strasse)}<br>${heil(wer.ort)}`] : [`Bogen is a private, free project by ${a('https://github.com/SioSpa08', 'SioSpa08')} on GitHub.`]],
        ['How do I reach you?', [...(wer ? [a(`mailto:${heil(wer.email)}`, heil(wer.email))] : []), `Problems and wishes: ${a(`${GITHUB}/issues`, 'on GitHub')}. What you write there is public.`]],
        ['Who made what?', [`The licences of fonts, icons and libraries are listed in the app under Settings, Licences, and in the ${a(GITHUB, 'source code')}.`]],
        ['Is all of it correct?', ['Study sheets, formulas and experiments have been checked with care. There can still be mistakes. What counts is what your class or lecture teaches. Other websites we link to are the responsibility of their owners.']],
        ['May I share Bogen?', [`Yes, as long as nobody makes money with it. The ${a(`${GITHUB}/blob/main/LICENSE.md`, 'licence')} has the details. Bogen comes without warranty.`]],
      ],
    },
  },
};

const kopf = (t, heim, andere) => `<a class="sprung" href="#inhalt">${heil(t.sprung)}</a>
<header class="kopf">
  <a class="marke" href="${heim}" aria-label="Bogen">${symbolVon(t)}${schriftzug()}</a>
  ${andere ? `<nav aria-label="${heil(t.menue)}"><a class="sprache" href="${andere}" hreflang="${t.lang === 'de' ? 'en' : 'de'}" lang="${t.lang === 'de' ? 'en' : 'de'}">${t.andereSprache}</a></nav>` : ''}
</header>`;

/** Alle Rechtsseiten als [Pfad, Inhalt]. */
export function rechtsseiten(texte, wer) {
  return Object.values(texte).flatMap((t0) =>
    Object.entries(SEITEN).map(([name, in2]) => {
      const q = in2[t0.lang];
      const weg = `${t0.lang === 'de' ? '' : 'en/'}${name}/`;
      const t = { ...t0, wurzel: t0.lang === 'de' ? '../' : '../../' };
      const andere = t0.lang === 'de' ? `../en/${name}/` : `../../${name}/`;
      return [`${weg}index.html`, `${kopfzeilen(t, { titel: `${q.titel} · Bogen`, beschreibung: q.beschreibung, weg, andere, mehr: `<script src="${t.wurzel}skript.js" defer></script>\n` })}
<body class="recht">
${kopf(t, '../', andere)}
<main id="inhalt" tabindex="-1">
<h1>${q.titel}</h1>
${q.teile(wer).map(([frage, antworten]) => `<section><h2>${frage}</h2><div>${antworten.map((p) => (p.startsWith('<table') ? `<div class="rollt" role="region" aria-label="${heil(frage)}" tabindex="0">${p}</div>` : `<p>${p}</p>`)).join('')}</div></section>`).join('\n')}
</main>
${fusszeile(t, '../', andere)}
</body>
</html>
`];
    })
  );
}

/** Für Adressen, die es nicht gibt. Sie erscheint an jeder Stelle, deshalb sind hier alle Wege vollständig. */
export function fehlerseite(texte) {
  const wurzel = new URL(ADRESSE).pathname;
  const t = { ...texte.de, wurzel };
  return `${kopfzeilen(t, { titel: 'Seite nicht gefunden · Bogen', beschreibung: 'Diese Seite gibt es nicht.', weg: '404.html', mehr: '<meta name="robots" content="noindex">\n' })}
<body class="recht fehlt">
${kopf(t, wurzel)}
<main id="inhalt" tabindex="-1">
<h1>Diese Seite fehlt im Heft.</h1>
<section><h2>Was nun?</h2><div><p>Vielleicht ist der Link alt oder hat einen Tippfehler. Deine eigenen Seiten sind davon nicht betroffen.</p><p class="knoepfe"><a class="knopf dunkel" href="${wurzel}">Zur Startseite</a><a class="knopf" href="${wurzel}app/">Bogen öffnen</a></p></div></section>
<section lang="en"><h2>Page not found</h2><div><p>The link may be old or mistyped. Your own pages are not affected.</p><p class="knoepfe"><a class="knopf" href="${wurzel}en/">Go to the start page</a></p></div></section>
</main>
${fusszeile(t, wurzel)}
</body>
</html>
`;
}
