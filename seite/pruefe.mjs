/**
 * Prüft die fertige Website so, wie sie bei GitHub liegt, unter /bogen/: alle Links, nichts von außen, nur mit der Tastatur,
 * ohne Bilder, ohne JavaScript, auf schmalen Bildschirmen, Kontrast und Fehlerseite. Vorher: npm run seite.
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const dist = fileURLToPath(new URL('./dist', import.meta.url));
const ART = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const server = createServer((q, r) => {
  const weg = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  let datei = weg.startsWith('/bogen/') ? dist + weg.slice(6) : '';
  if (datei && existsSync(datei) && statSync(datei).isDirectory()) datei += datei.endsWith('/') ? 'index.html' : '/index.html';
  const da = datei && !datei.includes('..') && existsSync(datei);
  r.writeHead(da ? 200 : 404, { 'content-type': ART[da ? extname(datei) : '.html'] ?? 'application/octet-stream' });
  r.end(readFileSync(da ? datei : `${dist}/404.html`));
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const HIER = `http://127.0.0.1:${server.address().port}`;
const START = `${HIER}/bogen/`;
const browser = await chromium.launch({ executablePath: process.env.BOGEN_BROWSER || undefined });
const maengel = [];
const erwarte = (gut, was) => gut || maengel.push(was);

async function oeffne(weg, { js = true, w = 1280, h = 800, ruhig = false, vorher } = {}) {
  const c = await browser.newContext({ viewport: { width: w, height: h }, javaScriptEnabled: js, reducedMotion: ruhig ? 'reduce' : 'no-preference', serviceWorkers: 'block' });
  const p = await c.newPage();
  p.setDefaultTimeout(4000);
  p.on('pageerror', (e) => maengel.push(`${weg}: ${e.message}`));
  p.on('console', (m) => m.type() === 'error' && !/404|ERR_FAILED/.test(m.text()) && maengel.push(`${weg}: ${m.text()}`));
  p.on('request', (q) => q.url().startsWith(HIER) || q.url().startsWith('data:') || maengel.push(`${weg} fragt draußen: ${q.url()}`));
  await vorher?.(p);
  await p.goto(HIER + weg);
  return p;
}
const SEITEN = ['', 'en/', ...['datenschutz/', 'cookies/', 'impressum/'].flatMap((q) => [q, `en/${q}`])].map((q) => `/bogen/${q}`);

/** Kontrast nach WCAG für jeden sichtbaren Text, gemessen gegen die erste deckende Fläche darunter. */
const kontrast = () => {
  const zahl = (f) => (f.match(/[\d.]+/g) ?? []).map(Number);
  const hell = ([r, g, b]) => [r, g, b].map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  const schlecht = [];
  const gang = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (gang.nextNode()) {
    const e = gang.currentNode.parentElement;
    if (!gang.currentNode.data.trim() || e.closest('script, style, .sprung') || !e.getClientRects().length) continue;
    let unten = e;
    while (unten && (zahl(getComputedStyle(unten).backgroundColor)[3] ?? 1) < 1) unten = unten.parentElement;
    const [a, b] = [hell(zahl(getComputedStyle(e).color)), hell(unten ? zahl(getComputedStyle(unten).backgroundColor) : [255, 255, 255])];
    const k = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    const s = getComputedStyle(e);
    const gross = Number.parseFloat(s.fontSize) >= 24 || (Number.parseFloat(s.fontSize) >= 18.7 && Number(s.fontWeight) >= 700);
    if (k < (gross ? 3 : 4.5)) schlecht.push(`${e.textContent.trim().slice(0, 30)} ${k.toFixed(1)}`);
  }
  return schlecht;
};

await Promise.all([
  // Links, Überschriften, Namen, Kontrast, Breite
  ...SEITEN.map(async (weg) => {
    const p = await oeffne(weg);
    const links = await p.evaluate(() => [...document.querySelectorAll('a[href]')].map((a) => a.href));
    for (const l of new Set(links.filter((q) => q.startsWith(HIER)))) {
      const u = new URL(l);
      const r = await p.request.get(u.origin + u.pathname);
      erwarte(r.ok(), `${weg}: toter Link ${u.pathname}`);
      if (u.hash && u.pathname === weg) erwarte(await p.locator(u.hash).count(), `${weg}: Sprungziel fehlt ${u.hash}`);
    }
    for (const m of await p.evaluate(() => {
      const aus = [];
      if (document.querySelectorAll('h1').length !== 1) aus.push('nicht genau eine h1');
      let vor = 0;
      for (const h of document.querySelectorAll('h1, h2, h3')) {
        const n = Number(h.tagName[1]);
        if (n > vor + 1) aus.push(`Sprung in den Überschriften bei „${h.textContent}“`);
        vor = n;
      }
      for (const e of document.querySelectorAll('a, button')) if (!(e.getAttribute('aria-label') || e.textContent).trim()) aus.push(`ohne Namen: ${e.outerHTML.slice(0, 60)}`);
      for (const i of document.querySelectorAll('img')) if (!i.hasAttribute('alt')) aus.push(`Bild ohne Beschreibung ${i.src}`);
      const ids = [...document.querySelectorAll('[id]')].map((e) => e.id);
      if (new Set(ids).size !== ids.length) aus.push('eine id kommt doppelt vor');
      if (!document.documentElement.lang) aus.push('keine Sprache angegeben');
      return aus;
    })) erwarte(false, `${weg}: ${m}`);
    for (const m of await p.evaluate(kontrast)) erwarte(false, `${weg}: zu wenig Kontrast: ${m}`);
    for (const w of [320, 390, 768, 1024, 1920]) {
      await p.setViewportSize({ width: w, height: 800 });
      erwarte(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${weg}: ragt bei ${w} px hinaus`);
    }
  }),
  // Nur mit der Tastatur
  (async () => {
    const p = await oeffne('/bogen/', { ruhig: true });
    await p.keyboard.press('Tab');
    erwarte(await p.evaluate(() => document.activeElement.matches('.sprung') && document.activeElement.getBoundingClientRect().top >= 0), 'Tastatur: „Zum Inhalt“ kommt nicht zuerst');
    await p.keyboard.press('Enter');
    erwarte(await p.evaluate(() => document.activeElement.id === 'inhalt'), 'Tastatur: „Zum Inhalt“ springt nicht');
    const ziele = await p.evaluate(() => [...document.querySelectorAll('main a[href], main button, footer a[href]')].filter((e) => e.getClientRects().length).length);
    const gesehen = new Set();
    for (let i = 0; i < ziele; i++) {
      await p.keyboard.press('Tab');
      const da = await p.evaluate(() => {
        const e = document.activeElement;
        const r = e.getBoundingClientRect();
        const s = getComputedStyle(e);
        return { wer: [...document.querySelectorAll('*')].indexOf(e), name: e.getAttribute('aria-label') || e.textContent.trim(), sichtbar: r.bottom > 0 && r.top < innerHeight && r.width > 0, rahmen: s.outlineStyle !== 'none' && Number.parseFloat(s.outlineWidth) >= 2, gross: Math.min(r.width, r.height) };
      });
      gesehen.add(da.wer);
      erwarte(da.sichtbar && da.rahmen, `Tastatur: „${da.name}“ ist beim Durchgehen nicht zu erkennen`);
      if (da.name.startsWith('Zieh den Bogen')) {
        await p.keyboard.press('Enter');
        erwarte(await p.evaluate(() => document.activeElement.getAttribute('aria-expanded') === 'true'), 'Tastatur: Der Bogen geht nicht auf');
      }
      if (da.name.startsWith('Unklar: Ein Magnet')) {
        await p.keyboard.press('Space');
        erwarte((await p.locator('.sammlung li').count()) === 3, 'Tastatur: Das Kästchen sammelt nicht');
        await p.keyboard.press('Space');
        erwarte((await p.locator('.sammlung li').count()) === 2, 'Tastatur: Das Kästchen geht nicht wieder weg');
      }
    }
    erwarte(gesehen.size === ziele, `Tastatur: ${gesehen.size} von ${ziele} Stellen erreicht`);
    await p.locator('.sammlung button').first().focus();
    for (let i = 0; i < 2; i++) {
      await p.keyboard.press('Enter');
      await p.waitForTimeout(80);
    }
    erwarte(await p.evaluate(() => !document.querySelector('.sammlung li') && document.activeElement.matches('.mitschrift button')), 'Tastatur: Nach dem Abhaken ist der Fokus weg');
    await p.locator('.buehne a').focus();
    await p.keyboard.press('Enter');
    erwarte(await p.frameLocator('.buehne iframe').locator('canvas').first().waitFor({ timeout: 8000 }).then(() => true, () => false), 'Der Versuch startet nicht');
  })(),
  // Ohne Bilder steht überall eine Beschreibung
  (async () => {
    const p = await oeffne('/bogen/', { vorher: (q) => q.route(/bilder\/.*\.webp/, (r) => r.abort()) });
    // Bilder laden erst, wenn sie in die Nähe kommen. Also zu jedem hin, bis keins mehr da ist
    const weg = () => {
      const b = document.querySelector('main img');
      b?.scrollIntoView();
      return !b;
    };
    await p.waitForFunction(weg, undefined, { timeout: 15000, polling: 60 }).catch(() => erwarte(false, 'Ohne Bilder bleiben Lücken'));
    erwarte((await p.locator('main .platzhalter').count()) >= 5, 'Ohne Bilder fehlen Platzhalter');
  })(),
  // Bilder laden beim Rollen wirklich
  (async () => {
    const p = await oeffne('/bogen/');
    for (const b of await p.locator('main img').all()) {
      await b.scrollIntoViewIfNeeded();
      erwarte(await b.evaluate((e) => new Promise((ok) => (e.naturalWidth ? ok(true) : (e.onload = () => ok(true), setTimeout(() => ok(false), 3000))))), `Bild lädt nicht: ${await b.getAttribute('src')}`);
    }
  })(),
  // Ohne JavaScript bleibt alles lesbar und jeder Knopf führt irgendwohin
  (async () => {
    const p = await oeffne('/bogen/', { js: false });
    await p.locator('.buehne a').click();
    erwarte(p.url().includes('/bogen/app/'), 'Ohne JavaScript führt der Versuch nicht in die App');
  })(),
  // Fehlerseite, auch tief in einem Ordner
  (async () => {
    const p = await oeffne('/bogen/gibt/es/nicht');
    erwarte(await p.getByRole('heading', { level: 1 }).textContent() === 'Diese Seite fehlt im Heft.', 'Die Fehlerseite fehlt');
    erwarte(await p.evaluate(() => getComputedStyle(document.body).fontFamily.includes('Plex')), 'Die Fehlerseite hat kein Aussehen');
    await p.getByRole('link', { name: 'Zur Startseite' }).click();
    erwarte(p.url() === START, 'Von der Fehlerseite geht es nicht zurück');
  })(),
  // Die Cookie-Seite sieht nach, was wirklich da ist
  (async () => {
    const p = await oeffne('/bogen/app/');
    await p.locator('.umschlag').first().waitFor();
    await p.goto(`${START}cookies/`);
    await p.waitForFunction(() => /bogen/.test(document.querySelector('[data-speicher]').textContent)).catch(() => erwarte(false, 'Die Cookie-Seite findet den Speicher nicht'));
    const steht = await p.locator('[data-speicher]').textContent();
    erwarte(steht.startsWith('Cookies: 0.'), `Es gibt Cookies: ${steht}`);
    const namen = await p.locator('tbody code').allTextContents();
    const da = await p.evaluate(() => Object.keys(localStorage));
    for (const k of da) erwarte(namen.includes(k), `Nicht auf der Cookie-Seite: ${k}`);
  })(),
]);
await browser.close();
server.close();
console.log(maengel.length ? [...new Set(maengel)].join('\n') : `Website geprüft: ${SEITEN.length + 1} Seiten, keine Mängel.`);
process.exit(maengel.length ? 1 : 0);
