import { readFileSync } from 'node:fs';
import { ZEILEN } from './geschrieben.mjs';

/** Unter dieser Adresse steht die Seite. Vorschaubilder brauchen sie vollständig. */
export const ADRESSE = 'https://siospa08.github.io/bogen/';
const { schrift, marke } = JSON.parse(readFileSync(new URL('./handschrift.json', import.meta.url), 'utf8'));
/** Diese Zeilen der Mitschrift sind am Anfang schon unklar. */
const OFFEN = [1, 2];
export const heil = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

/** Der Name in Handschrift, für jede Seite gleich. */
export const schriftzug = () => hand(marke, 1);
/** Handschrift als Linien. Jeder Zug hat die Länge 1, so kann er sich selbst schreiben. */
function hand(q, em, klasse = '', ab = 0, dicke = 9) {
  const [x1, y1, x2, y2] = q.kasten;
  const [x, y, w, h] = [x1 - 8, y1 - 8, x2 - x1 + 16, y2 - y1 + 16];
  return `<svg class="hand ${klasse}" viewBox="${x} ${y} ${w} ${h}" style="--w:${(w / 100) * em}" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="${dicke}" stroke-linecap="round" stroke-linejoin="round">${q.d.map((d, i) => `<path pathLength="1" style="--i:${i + ab}" d="${d}"/>`).join('')}</g></svg>`;
}

/**
 * Nur Eigenes darf laden: kein fremdes Skript, kein Bild von außen, keine Anfrage ins Netz, kein Formular.
 * Die Maße der Handschrift stehen als Stil am Element, mehr Ausnahmen gibt es nicht.
 */
const REGELN = "default-src 'none'; script-src 'self'; style-src 'self'; style-src-attr 'unsafe-inline'; img-src 'self'; font-src 'self'; frame-src 'self'; connect-src 'none'; base-uri 'none'; form-action 'none'";

/** Kopf jeder Seite. `weg` ist die Adresse unterhalb von ADRESSE. */
export const kopfzeilen = (t, { titel, beschreibung, weg, andere, mehr = '' }) => `<!doctype html>
<html lang="${t.lang}">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${REGELN}">
<meta name="referrer" content="no-referrer">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${heil(titel)}</title>
<meta name="description" content="${heil(beschreibung)}">
<meta name="theme-color" content="#ffffff">
<link rel="canonical" href="${ADRESSE}${weg}">
${andere ? `<link rel="alternate" hreflang="${t.lang === 'de' ? 'en' : 'de'}" href="${andere}">\n` : ''}<link rel="icon" href="${t.wurzel}bilder/symbol.png">
<link rel="apple-touch-icon" href="${t.wurzel}bilder/symbol.png">
<link rel="stylesheet" href="${t.wurzel}stil.css">
${mehr}</head>`;

export const symbolVon = (t) => `<img class="symbol" src="${t.wurzel}bilder/symbol.png" alt="" width="36" height="36">`;
/** `heim`: wo die Startseite in dieser Sprache liegt. */
export const fusszeile = (t, heim, andere) => `<footer>
  <a class="marke" href="${heim}" aria-label="Bogen">${symbolVon(t)}${hand(marke, 1)}</a>
  <nav aria-label="${heil(t.unten)}">
    <a href="${heim}datenschutz/">${t.fuss[2]}</a><a href="${heim}cookies/">${t.fuss[3]}</a><a href="${heim}impressum/">${t.fuss[4]}</a><a href="https://github.com/SioSpa08/bogen/blob/main/LICENSE.md">${t.fuss[0]}</a><a href="https://github.com/SioSpa08/bogen/issues">${t.fuss[1]}</a>${andere ? `<a href="${andere}" hreflang="${t.lang === 'de' ? 'en' : 'de'}" lang="${t.lang === 'de' ? 'en' : 'de'}">${t.andereSprache}</a>` : ''}
  </nav>
</footer>`;

export function seite(t, zahlen, kapitel, uebersetzt) {
  const z = (s) => heil(s.replace(/\{(\w+)\}/g, (_, k) => zahlen[k]));
  const s = schrift[t.lang];
  const bild = (name, alt, w, h, mehr = '') => `<img src="${t.wurzel}bilder/${name}-${t.lang}.webp" alt="${heil(alt)}" width="${w}" height="${h}" loading="lazy" decoding="async" ${mehr}>`;
  const symbol = symbolVon(t);
  const gruppe = (mathe) => kapitel.filter(([f]) => (f === 'Mathe') === mathe).map(([, n]) => `<li><span>${heil(uebersetzt(n, t.lang))}</span>${hand(s.formeln[n], 1)}</li>`).join('');
  const frage = s.frage.map((q, i) => hand(q, 1, '', i * s.frage[0].d.length)).join('');
  const zeilen = ZEILEN[t.lang];
  const mehr = `<meta property="og:title" content="${heil(t.titel)}">
<meta property="og:description" content="${heil(t.beschreibung)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${ADRESSE}${t.lang === 'de' ? '' : 'en/'}">
<meta property="og:image" content="${ADRESSE}bilder/teilen-${t.lang}.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="preload" href="${t.wurzel}schrift/ibm-plex-sans-latin-600-normal.woff2" as="font" type="font/woff2" crossorigin>
<script src="${t.wurzel}skript.js" defer></script>
`;
  return `${kopfzeilen(t, { titel: t.titel, beschreibung: t.beschreibung, weg: t.lang === 'de' ? '' : 'en/', andere: t.andere, mehr })}
<body>
<a class="sprung" href="#inhalt">${heil(t.sprung)}</a>
<header class="kopf">
  <a class="marke" href="./" aria-label="Bogen">${symbol}${hand(marke, 1)}</a>
  <nav aria-label="${heil(t.menue)}">
    <a href="#schreiben">${t.nav[0]}</a><a href="#lernen">${t.nav[1]}</a><a href="#laden">${t.nav[2]}</a>
    <a class="sprache" href="${t.andere}" hreflang="${t.lang === 'de' ? 'en' : 'de'}" lang="${t.lang === 'de' ? 'en' : 'de'}">${t.andereSprache}</a>
  </nav>
</header>
<main id="inhalt" tabindex="-1">
<div class="papier">
<section class="anfang">
  <div class="angebot">
    <h1>${heil(t.h1)}</h1>
    <p>${heil(t.intro)}</p>
    <div class="knoepfe"><a class="knopf dunkel" href="${t.wurzel}app/">${t.los}</a><a class="knopf" href="#laden">${t.laden}</a></div>
  </div>
  <div class="karo">
    <div class="frage" role="img" aria-label="${heil(t.lang === 'de' ? 'Warum fällt ohne Luft alles gleich schnell?' : 'Without air, why does it all fall equally fast?')}">${frage}</div>
    <div class="antwort" id="antwort" role="img" aria-label="${heil(t.antwort)}">${hand(s.a1, 1)}${hand(s.a2, 1)}${hand(s.a3, 1, 'formel')}</div>
  </div>
  <div class="bogen"><button type="button" class="griff" aria-expanded="false" aria-controls="antwort"><i></i>${heil(t.zieh)}</button></div>
</section>

<section class="zudecken" id="lernen">
  <div class="worte">
    <h2>${heil(t.zudecken.h)}</h2>
    <p>${heil(t.zudecken.p)} <a href="https://doi.org/10.1177/1529100612453266">${heil(t.zudecken.quelle)}</a></p>
    <p>${heil(t.zudecken.q)}</p>
  </div>
  <figure class="ipad">${bild('zettel', t.zudecken.bild, 1180, 820)}</figure>
</section>
</div>

<section class="schreiben" id="schreiben">
  <h2>${heil(t.schreiben.h)}</h2>
  <div class="randnotizen">${t.schreiben.p.map((p) => `<p>${heil(p)}</p>`).join('')}</div>
  <figure class="ipad">${bild('seite', t.schreiben.bild, 1180, 820)}</figure>
</section>

<section class="graph">
  <figure>${bild('graph', t.graph.bild, 960, 860)}</figure>
  <div class="worte"><h2>${heil(t.graph.h)}</h2>${t.graph.p.map((p) => `<p>${heil(p)}</p>`).join('')}</div>
</section>

<section class="fragen" id="fragen">
  <div class="worte"><h2>${heil(t.fragen.h)}</h2><p>${heil(t.fragen.p)}</p></div>
  <div class="mitschrift">
    <ol>${zeilen.map((q, i) => `<li><button type="button" class="kasten" aria-pressed="${OFFEN.includes(i)}" aria-label="${heil(t.fragen.marke.replace('{}', q))}"><i></i></button><span role="img" aria-label="${heil(q)}">${hand(s.zeilen[i], 1)}</span></li>`).join('')}</ol>
    <p class="neben">${heil(t.fragen.probier)}</p>
  </div>
  <div class="sammlung" data-leer="${heil(t.fragen.leer)}" data-haken="${heil(t.fragen.haken)}">
    <h3 id="sammlung">${heil(t.fragen.liste)}</h3>
    <ul aria-labelledby="sammlung" aria-live="polite">${OFFEN.map((i) => `<li data-nr="${i}"><button type="button" class="kasten" aria-label="${heil(t.fragen.haken.replace('{}', zeilen[i]))}"><i></i></button><span role="img" aria-label="${heil(zeilen[i])}">${hand(s.zeilen[i], 1)}</span></li>`).join('')}</ul>
  </div>
</section>

<section class="versuch">
  <div class="worte"><h2>${heil(t.versuch.h)}</h2><p>${heil(t.versuch.p)}</p></div>
  <div class="buehne" data-app="${t.wurzel}app/?vorschau&amp;sprache=${t.lang}#/thema/ef-incline" data-titel="${heil(t.versuch.bild)}">
    ${bild('versuch', t.versuch.bild, 1180, 820)}
    <a class="knopf bernstein" href="${t.wurzel}app/?sprache=${t.lang}#/thema/ef-incline">${heil(t.versuch.los)}</a>
  </div>
  <p class="klein">${heil(t.versuch.klein)}</p>
</section>

<section class="themen">
  <div class="worte"><h2>${z(t.themen.h)}</h2><p>${z(t.themen.p)}</p></div>
  <div class="listen">
    <div><h3>${t.themen.namen.Physik}</h3><ol>${gruppe(false)}</ol></div>
    <div><h3>${t.themen.namen.Mathe}</h3><ol>${gruppe(true)}</ol></div>
  </div>
</section>

<section class="klausur">
  <div class="worte"><h2>${heil(t.klausur.h)}</h2><p>${heil(t.klausur.p)}</p></div>
  <div class="blaetter">${bild('aufgabe', t.klausur.bild, 1080, 1890)}${bild('erwartung', t.klausur.bild2, 1080, 1890)}</div>
</section>

<section class="alles">
  <h2>${heil(t.alles.h)}</h2>
  <dl>${t.alles.liste.map(([n, p]) => `<div><dt>${heil(n)}</dt><dd>${z(p)}</dd></div>`).join('')}</dl>
</section>

<section class="abgleich">
  <div class="worte"><h2>${heil(t.abgleich.h)}</h2><p>${heil(t.abgleich.p)}</p><p>${heil(t.abgleich.q)}</p></div>
  <div class="paar" aria-hidden="true">
    <div class="tablet"><div><strong>048 213</strong><span>${heil(t.abgleich.frage)}</span><b>${heil(t.abgleich.ja)}</b></div></div>
    <div class="fenster"><i></i><i></i><i></i><div><strong>048 213</strong><span>${heil(t.abgleich.frage)}</span><b>${heil(t.abgleich.ja)}</b></div></div>
  </div>
</section>

<section class="ruhe">
  <h2>${t.ruhe.h.split('. ').map((q) => `<span>${heil(q.replace(/\.$/, ''))}.</span>`).join(' ')}</h2>
  <p>${heil(t.ruhe.p)}</p>
</section>

<section class="laden" id="laden">
  <div class="worte"><h2>${heil(t.installieren.h)}</h2><p>${heil(t.installieren.p)}</p></div>
  <ul>${t.installieren.zeilen.map(([n, p, k, wo], i) => `<li><h3>${n}</h3><p>${heil(p)}</p>${wo ? `<a class="knopf ${i ? '' : 'dunkel'}" href="${wo}" aria-label="${heil(`${k}: ${n}`)}">${k}</a>` : `<span class="spaeter">${t.installieren.spaeter}</span>`}</li>`).join('')}</ul>
</section>

<section class="ausblick">
  <div><h2>${heil(t.bald.h)}</h2><p>${heil(t.bald.p)}</p></div>
  <div><h2>${heil(t.offen.h)}</h2><p>${heil(t.offen.p)}</p><a class="knopf" href="https://github.com/SioSpa08/bogen">${heil(t.offen.los)}</a></div>
</section>
</main>
${fusszeile(t, './', t.andere)}
</body>
</html>
`;
}
