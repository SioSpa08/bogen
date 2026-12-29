/**
 * Baut die Vorstellungsseite nach seite/dist: Deutsch unter /, Englisch unter /en/, die Web-App unter /app/.
 * Vorher: npm run heft:build. Die Zahlen und Kapitelnamen kommen aus der App selbst, siehe inhalt.json.
 */
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { fehlerseite, rechtsseiten } from './recht.mjs';
import { TEXTE } from './texte.mjs';
import { seite } from './vorlage.mjs';

const hier = (p) => fileURLToPath(new URL(p, import.meta.url));
const { zahlen, kapitel, englisch } = JSON.parse(readFileSync(hier('inhalt.json'), 'utf8'));
rmSync(hier('dist'), { recursive: true, force: true });
mkdirSync(hier('dist/en'), { recursive: true });
for (const t of Object.values(TEXTE)) writeFileSync(hier(t.lang === 'de' ? 'dist/index.html' : 'dist/en/index.html'), seite(t, zahlen, kapitel, (n, s) => (s === 'en' ? (englisch[n] ?? n) : n)));
const wer = existsSync(hier('anbieter.json')) ? JSON.parse(readFileSync(hier('anbieter.json'), 'utf8')) : null;
if (!wer) console.warn('Ohne seite/anbieter.json steht im Impressum nur der Weg über GitHub.');
for (const [weg, inhalt] of rechtsseiten(TEXTE, wer)) {
  mkdirSync(hier(`dist/${weg.replace('/index.html', '')}`), { recursive: true });
  writeFileSync(hier(`dist/${weg}`), inhalt);
}
writeFileSync(hier('dist/404.html'), fehlerseite(TEXTE));
// GitHub soll die Dateien so ausliefern, wie sie sind
writeFileSync(hier('dist/.nojekyll'), '');
for (const d of ['stil.css', 'skript.js', 'bilder', 'schrift']) cpSync(hier(d), hier(`dist/${d}`), { recursive: true });
if (existsSync(hier('../heft/dist/index.html'))) cpSync(hier('../heft/dist'), hier('dist/app'), { recursive: true });
else console.warn('Ohne Web-App gebaut. Erst: npm run heft:build');
