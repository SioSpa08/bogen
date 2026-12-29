/** Schreibt alles, was auf der Website in Handschrift steht, mit der Schrift der App. Vorher: npm run heft. */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { FORMELN, ZEILEN } from './geschrieben.mjs';

const APP = process.env.BOGEN_ADRESSE || 'http://localhost:5176';
const datei = fileURLToPath(new URL('./handschrift.json', import.meta.url));
const browser = await chromium.launch({ executablePath: process.env.BOGEN_BROWSER || undefined });
const alle = JSON.parse(readFileSync(datei, 'utf8'));
for (const sprache of ['de', 'en']) {
  const p = await (await browser.newContext()).newPage();
  await p.addInitScript((s) => localStorage.setItem('bogen-sprache', s), sprache);
  await p.goto(APP);
  Object.assign(alle.schrift[sprache], await p.evaluate(async ([formeln, zeilen]) => {
    const [{ setzeFormel }, { schreibe }] = await Promise.all([import('/src/formelschrift.ts'), import('/src/schrift.ts')]);
    /** Lässt Punkte weg, die weniger als `eng` neben der geraden Verbindung liegen. */
    const duenne = (p, eng) => {
      if (p.length < 3) return p;
      const [[ax, ay], [bx, by]] = [p[0], p[p.length - 1]];
      const l = Math.hypot(bx - ax, by - ay);
      let [weit, wo] = [0, 0];
      for (let i = 1; i < p.length - 1; i++) {
        const d = l ? Math.abs((bx - ax) * (ay - p[i][1]) - (ax - p[i][0]) * (by - ay)) / l : Math.hypot(p[i][0] - ax, p[i][1] - ay);
        if (d > weit) [weit, wo] = [d, i];
      }
      return weit < eng ? [p[0], p[p.length - 1]] : [...duenne(p.slice(0, wo + 1), eng).slice(0, -1), ...duenne(p.slice(wo), eng)];
    };
    const linien = (zuege, k) => {
      const d = zuege.map((z) => duenne(Array.from({ length: z.length / 2 }, (_, i) => [z[2 * i] * k, z[2 * i + 1] * k]), 0.7).map((q) => q.map(Math.round)));
      const [xs, ys] = [d.flat().map((q) => q[0]), d.flat().map((q) => q[1])];
      return { d: d.map((z) => `M${z.map((q) => q.join(' ')).join('L')}`), kasten: [Math.min(0, ...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
    };
    return {
      formeln: Object.fromEntries(Object.entries(formeln).map(([name, tex]) => [name, linien(setzeFormel(tex).zuege, 100)])),
      zeilen: zeilen.map((z) => linien(schreibe(z).zuege, 100)),
    };
  }, [FORMELN, ZEILEN[sprache]]));
}
writeFileSync(datei, JSON.stringify(alle));
await browser.close();
