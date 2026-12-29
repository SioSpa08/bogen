/**
 * Nimmt alle Bilder der Website und des README aus der echten App auf, immer mit der Beispielseite.
 * Vorher: npm run heft. Braucht cwebp. BOGEN_BROWSER kann auf einen installierten Chromium zeigen.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { TEXTE } from './texte.mjs';

const APP = process.env.BOGEN_ADRESSE || 'http://localhost:5176';
const hier = (p) => fileURLToPath(new URL(p, import.meta.url));
const roh = mkdtempSync(join(tmpdir(), 'bogen-'));
const browser = await chromium.launch({ executablePath: process.env.BOGEN_BROWSER || undefined });

async function oeffne(sprache, hoch = 820) {
  const c = await browser.newContext({ viewport: { width: 1180, height: hoch }, deviceScaleFactor: 2, locale: sprache === 'en' ? 'en-GB' : 'de-DE', hasTouch: true });
  await c.addInitScript((s) => {
    localStorage.setItem('bogen-einfuehrung', '["alle"]');
    localStorage.setItem('bogen-als-app', '1');
    localStorage.setItem('bogen-sprache', s);
  }, sprache);
  const p = await c.newPage();
  p.setDefaultTimeout(6000);
  await p.goto(APP);
  await p.waitForTimeout(500);
  return p;
}
const geh = async (p, weg, ms = 2600) => {
  await p.goto(`${APP}/#${weg}`);
  await p.waitForTimeout(ms);
};
async function nimmAuf(p, name, breite = 1770, clip) {
  await p.mouse.move(2, 2);
  await p.screenshot({ path: `${roh}/${name}.png`, clip });
  execFileSync('cwebp', ['-quiet', '-q', '84', '-resize', String(breite), '0', `${roh}/${name}.png`, '-o', hier(`bilder/${name}.webp`)]);
}

/** Legt die Beispielseite ins Heft. Auf Englisch steht derselbe Inhalt übersetzt da, die Zeichnung bleibt. */
const legBeispiel = async (sprache) => {
  const [{ beispiele }, { sichereAlle, raeumeEin }, { schreibe }, { KARO, RAND }] = await Promise.all([import('/tests/beispiel.ts'), import('/src/speicher.ts'), import('/src/schrift.ts'), import('/src/typen.ts')]);
  const [seite] = await beispiele();
  if (sprache === 'en') {
    const zeile = (k) => seite.kopf + k * KARO;
    const zeichnung = seite.dinge.filter((d) => {
      if (d.t === 'f') return true;
      const xs = d.t === 's' ? d.p.filter((_, i) => i % 3 === 0) : [d.x];
      const ys = d.t === 's' ? d.p.filter((_, i) => i % 3 === 1) : [d.y];
      const oben = Math.min(...ys);
      const lang = Math.max(...xs) - Math.min(...xs) > 400;
      return Math.min(...xs) > RAND && Math.max(...ys) < zeile(8.6) && (oben > zeile(4.4) || (d.mit === 'bleistift' && oben > zeile(2.5)) || (lang && oben > zeile(3)));
    });
    const schreib = (text, x, k, g) => schreibe(text).zuege.map((z) => ({ t: 's', mit: 'stift', glatt: true, p: z.flatMap((v, i) => (i % 2 ? [zeile(k) - 4 + v * g, 0.5] : [x + v * g])) }));
    const fragen = [['When does a', 1], ['standing wave form?', 2], ['What is a node?', 10], ['Which λ fit', 15], ['on the string?', 16]];
    const antworten = [['When two equal waves run towards each other,', 1], ['for example back and forth on a string.', 2], ['A point that never moves (K).', 10], ['Between them are the antinodes (B).', 11], ['From node to node: λ/2', 12], ['There must be a node at both ends. So only', 15], ['half wavelengths fit onto the length L:', 16]];
    seite.dinge = [...fragen.flatMap(([t, k]) => schreib(t, KARO, k, 21)), ...antworten.flatMap(([t, k]) => schreib(t, RAND + KARO, k, 22)), ...zeichnung];
    seite.titel = 'Standing waves';
  }
  await sichereAlle([seite]);
  await raeumeEin();
};

async function klausur(s) {
  const p = await oeffne(s, 1500);
  await geh(p, '/klausur/scooter', 2200);
  const ohneKnopf = () => p.evaluate(() => document.querySelector('.klausurblatt > .knopf')?.style.setProperty('visibility', 'hidden'));
  const blatt = async (name, ab = 0) => {
    const r = await p.locator('.druckblatt').first().boundingBox();
    const y = ab || r.y;
    await nimmAuf(p, `${name}-${s}`, 1080, { x: r.x, y, width: r.width, height: Math.min(r.y + r.height - y, r.width * 1.75) });
  };
  await ohneKnopf();
  await blatt('aufgabe');
  // Ein paar Striche, sonst gibt es nichts auszuwerten
  const r = await p.locator('.papier').boundingBox();
  for (let i = 0; i < 4; i++) {
    const [x, y] = [r.x + 190, r.y + 160 + i * 36];
    await p.mouse.move(x, y);
    await p.mouse.down();
    for (let w = 0; w < 220; w += 8) await p.mouse.move(x + w, y + 9 * Math.sin(w / 7));
    await p.mouse.up();
  }
  await p.waitForTimeout(500);
  await p.locator('.leiste-rechts .knopf.bernstein').click();
  await p.waitForTimeout(600);
  for (let i = 0; i < Math.min(6, await p.locator('.erwartet').count()); i++) {
    const punkte = p.locator('.erwartet').nth(i).locator('button');
    await punkte.nth(i % 3 === 1 ? 0 : (await punkte.count()) - 1).click();
  }
  await p.waitForTimeout(300);
  await ohneKnopf();
  await blatt('erwartung', (await p.locator('.erwartet').first().boundingBox()).y - 118);
}

async function heft(s) {
  const p = await oeffne(s);
  await p.evaluate(legBeispiel, s);
  await p.reload();
  await geh(p, '/lernen', 1600);
  await nimmAuf(p, `lernecke-${s}`);
  await geh(p, '/heft/heft-physik', 900);
  await p.locator('.karte').first().click();
  await p.waitForTimeout(1800);
  await nimmAuf(p, `seite-${s}`);
  if (!process.env.BOGEN_MEHR || s !== 'en') return;
  // Zusätzliche Bilder für Werbung, sie gehören nicht zur Website
  const mehr = (name) => p.screenshot({ path: join(process.env.BOGEN_MEHR, `${name}.png`) });
  await p.locator('.werkzeug').first().click();
  await p.waitForTimeout(500);
  await mehr('pen-settings');
  await p.keyboard.press('Escape');
  for (const y of [346, 476]) {
    await p.evaluate((oben) => {
      const c = document.querySelector('.frisch');
      const r = c.getBoundingClientRect();
      const k = Number(getComputedStyle(document.querySelector('.papier')).getPropertyValue('--k'));
      const ecken = [[0, 0], [20, 1], [19, 21], [1, 20], [0, 0]];
      const punkte = ecken.slice(1).flatMap(([x2, y2], i) => Array.from({ length: 8 }, (_, j) => [ecken[i][0] + ((x2 - ecken[i][0]) * (j + 1)) / 8, ecken[i][1] + ((y2 - ecken[i][1]) * (j + 1)) / 8]));
      const los = (n, [x, y]) => c.dispatchEvent(new PointerEvent(n, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'pen', pressure: 0.5, button: n === 'pointermove' ? -1 : 0, buttons: 1, clientX: r.left + (234 + x) * k, clientY: r.top + (oben + y) * k }));
      los('pointerdown', [0, 0]);
      for (const q of punkte) los('pointermove', q);
      los('pointerup', [0, 0]);
    }, y);
    await p.waitForTimeout(900);
  }
  await geh(p, '/lernen', 1600);
  await mehr('open-questions');
}

/** Eine Funktion von Hand, angetippt, und darunter ihr Graph mit Regler. */
async function graph(s) {
  const p = await oeffne(s, 1100);
  await p.evaluate(async () => {
    const [sp, fs, { RAND, KARO }] = await Promise.all([import('/src/speicher.ts'), import('/src/formelschrift.ts'), import('/src/typen.ts')]);
    const dinge = fs.setzeFormel('f(x) = x^3 - 3x').zuege.map((q) => ({ t: 's', mit: 'stift', p: Array.from({ length: q.length / 2 }, (_, i) => [RAND + 2 * KARO + q[2 * i] * 40, 9 * KARO + q[2 * i + 1] * 40, 0.5]).flat() }));
    const seite = { ...sp.neueSeite('Mathe', 'mitschrift'), dinge, heft: 'heft-mathe' };
    await sp.sichere(seite);
    location.hash = `#/seite/${seite.id}`;
  });
  await p.waitForTimeout(1200);
  await p.evaluate(() => {
    const c = document.querySelector('.frisch');
    const r = c.getBoundingClientRect();
    const k = r.width / 1092;
    for (const n of ['pointerdown', 'pointerup']) c.dispatchEvent(new PointerEvent(n, { bubbles: true, pointerId: 9, pointerType: 'touch', clientX: r.left + 330 * k, clientY: r.top + 228 * k }));
  });
  await p.locator('.tipp-karte .knopf.dunkel').click();
  await p.waitForTimeout(2600);
  const [papier, karte] = [await p.locator('.papier').boundingBox(), await p.locator('.fenster-karte').boundingBox()];
  const k = papier.width / 1092;
  const breite = 780 * k;
  await nimmAuf(p, `graph-${s}`, 1440, { x: papier.x + 273 * k, y: papier.y + 169 * k, width: breite, height: Math.min((breite * 860) / 960, karte.y + karte.height + 20 - papier.y - 169 * k) });
}

async function einzeln(s, name, weg) {
  const p = await oeffne(s);
  await geh(p, weg);
  await nimmAuf(p, `${name}-${s}`);
}

/** Das Vorschaubild für geteilte Links: der Satz, die Frage in Handschrift, unten der Bogen. */
async function teilen(s) {
  const { schrift, marke } = JSON.parse(readFileSync(hier('handschrift.json'), 'utf8'));
  const plex = readFileSync(hier('schrift/ibm-plex-sans-latin-600-normal.woff2')).toString('base64');
  const [B, H, RAND, KARO] = [1200, 630, 320, 32];
  const hand = (q, x, y, em) => `<g transform="translate(${x} ${y}) scale(${em / 100})" stroke-width="9.5">${q.d.map((d) => `<path d="${d}"/>`).join('')}</g>`;
  let karos = '';
  for (let x = RAND % KARO; x < B; x += KARO) karos += `<path d="M${x} 0V${H}"/>`;
  for (let y = 20; y < H; y += KARO) karos += `<path d="M0 ${y}H${B}"/>`;
  const worte = TEXTE[s].h1.split(' ');
  const erste = s === 'de' ? 3 : 2;
  const satz = (w, y) => `<text x="${RAND + 44}" y="${y}">${w.join(' ')}</text>`;
  const p = await browser.newPage({ viewport: { width: B, height: H } });
  await p.setContent(`<style>@font-face{font-family:P;src:url(data:font/woff2;base64,${plex})}body{margin:0;background:#fff}svg{display:block}text{font:600 104px P;letter-spacing:-.03em;fill:#1b1d22}</style>
<svg width="${B}" height="${H}"><g stroke="#dee1e7">${karos}</g><path d="M${RAND} 0V${H}" stroke="#b8c0ca" stroke-width="2"/>
<g fill="none" stroke="#1b1d22" stroke-linecap="round" stroke-linejoin="round">${hand(marke, 36, 96, 44)}${hand(schrift[s].frage[0], 30, 452, 25)}${hand(schrift[s].frage[1], 30, 490, 25)}</g>
${satz(worte.slice(0, erste), 180)}${satz(worte.slice(erste), 292)}
<path d="M${RAND} 700V432a40 40 0 0 1 40-40H${B}V700Z" fill="#f0b23e"/><rect x="724" y="412" width="72" height="8" rx="4" fill="#7a5310"/></svg>`);
  await p.waitForTimeout(300);
  await p.screenshot({ path: hier(`bilder/teilen-${s}.png`) });
}

/** Zahlen und Kapitelnamen der Website kommen aus der App, damit sie immer stimmen. */
async function inhalt() {
  const p = await oeffne('en');
  const daten = await p.evaluate(async () => {
    const [{ KAPITEL, TEIL }, { VERSUCHE }, { KLAUSUREN }, { t }, { formelListe }] = await Promise.all([import('/src/lernen.ts'), import('/src/abitur.ts'), import('/src/klausuren.ts'), import('/src/sprache.ts'), import('/src/formelliste.ts')]);
    return {
      zahlen: { kapitel: KAPITEL.length, zettel: TEIL.size, versuche: Object.values(VERSUCHE).flat().length, klausuren: KLAUSUREN.size ?? KLAUSUREN.length, formeln: formelListe().length },
      kapitel: KAPITEL.map((k) => [k.fach, k.name]),
      englisch: Object.fromEntries(KAPITEL.map((k) => [k.name, t(k.name)])),
    };
  });
  writeFileSync(hier('inhalt.json'), JSON.stringify(daten, null, 1));
  return daten.zahlen;
}

await Promise.all(['de', 'en'].flatMap((s) => [einzeln(s, 'zettel', '/lernen/bewegung.l.wurf'), einzeln(s, 'versuch', '/thema/ef-incline'), heft(s), graph(s), klausur(s), teilen(s)]));
console.log(await inhalt());
await browser.close();
