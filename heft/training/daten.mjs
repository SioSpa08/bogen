// Schreibt Trainingsdaten: Merkmale und Klasse je Zeichen. Aufruf: node daten.mjs <Keim> <Anzahl> <Ziel>
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { EIN, eingabe, GRUPPEN, KLASSE } from '../src/zeichennetz.ts';
import { formen, spanne, verwackle, zufall } from './formen.mjs';

const [keim, anzahl, ziel] = [Number(process.argv[2]), Number(process.argv[3]), process.argv[4]];
const alle = formen(fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, ''));
const z = zufall(keim * 7919 + 13);
const x = new Float32Array(EIN * anzahl);
const y = new Uint8Array(anzahl);
const zeichen = [...alle.keys()];
for (let i = 0; i < anzahl; i++) {
  let zuege;
  if (z.r() < 0.18) {
    // Kein einzelnes Zeichen: zwei nebeneinander, eins mit Hochzahl oder Index, oder ein halbes mit Nachbar
    const [a, b] = [verwackle(z.aus(alle.get(z.aus(zeichen))), z), verwackle(z.aus(alle.get(z.aus(zeichen))), z)];
    const [ka, kb] = [spanne(a), spanne(b)];
    const art = z.r();
    const s = art < 0.55 ? z.zw(0.45, 0.8) : z.zw(0.85, 1.1);
    const [ha, hb] = [ka[3] - ka[2], (kb[3] - kb[2]) * s];
    // Hoch, tief oder auf derselben Zeile
    const y0 = art < 0.38 ? ka[2] + ha * z.zw(-0.25, 0.3) - hb * z.zw(0.2, 0.7) : art < 0.55 ? ka[3] - hb * z.zw(0.2, 0.7) : ka[3] - hb + z.n() * 1.5;
    const x0 = ka[1] + z.zw(-3, 6) - (z.r() < 0.12 ? 0.4 * (ka[1] - ka[0]) : 0);
    const rest = b.map((q) => q.map((v, j) => (j % 2 ? (v - kb[2]) * s + y0 : (v - kb[0]) * s + x0)));
    zuege = [...(z.r() < 0.25 && a.length > 1 ? a.slice(1) : a), ...(z.r() < 0.3 && b.length > 1 ? rest.slice(0, -1) : rest)];
    y[i] = GRUPPEN.length;
  } else {
    const g = Math.floor(z.r() * GRUPPEN.length);
    const c = z.aus([...GRUPPEN[g]]);
    zuege = verwackle(z.aus(alle.get(c)), z, z.zw(0.4, Number(process.argv[5] ?? 1.5)));
    y[i] = KLASSE.get(c);
  }
  eingabe(zuege, x.subarray(i * EIN, (i + 1) * EIN));
}
writeFileSync(`${ziel}.x`, x);
writeFileSync(`${ziel}.y`, y);
