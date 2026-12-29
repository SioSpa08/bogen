/**
 * Baut die Vorstellungsseite nach seite/dist: Deutsch unter /, Englisch unter /en/, die Web-App unter /app/.
 * Vorher: npm run heft:build. Die Zahlen und Kapitelnamen kommen aus der App selbst, siehe inhalt.json.
 */
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { TEXTE } from './texte.mjs';
import { seite } from './vorlage.mjs';

const hier = (p) => fileURLToPath(new URL(p, import.meta.url));
const { zahlen, kapitel, englisch } = JSON.parse(readFileSync(hier('inhalt.json'), 'utf8'));
rmSync(hier('dist'), { recursive: true, force: true });
mkdirSync(hier('dist/en'), { recursive: true });
for (const t of Object.values(TEXTE)) writeFileSync(hier(t.lang === 'de' ? 'dist/index.html' : 'dist/en/index.html'), seite(t, zahlen, kapitel, (n, s) => (s === 'en' ? (englisch[n] ?? n) : n)));
for (const d of ['stil.css', 'skript.js', 'bilder', 'schrift']) cpSync(hier(d), hier(`dist/${d}`), { recursive: true });
if (existsSync(hier('../heft/dist/index.html'))) cpSync(hier('../heft/dist'), hier('dist/app'), { recursive: true });
else console.warn('Ohne Web-App gebaut. Erst: npm run heft:build');
