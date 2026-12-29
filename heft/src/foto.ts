import { mach } from './dom';
import { huelle, rufe } from './huelle';
import { BREITE, type Foto, HOEHE, KARO, RAND } from './typen';

const KANTE = 1800;

/** Kamera, Fotos oder Dateien. Auf dem iPad fragt das System selbst, woher das Bild kommen soll. */
export const holeFoto = async (): Promise<Foto | null> => {
  const [d] = await waehleDateien('image/*', false);
  return d ? fotoAus(d) : null;
};
export const fotoAus = async (d: Blob): Promise<Foto> => {
  const c = await verkleinere(d);
  const s = c.height / c.width;
  const w = Math.min(BREITE - RAND - 2 * KARO, (HOEHE * 0.55) / s);
  return alsFoto(c, 0, 0, w, w * s);
};
const alsFoto = (c: HTMLCanvasElement, x: number, y: number, w: number, h: number): Foto => ({ t: 'b', x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h), bild: c.toDataURL('image/jpeg', 0.84) });

const SEITEN = 12;
/** Ein eigener Lernzettel als Foto, Scan oder PDF: ein Bild je Blatt, so groß wie das Papier, dazu der Name der Datei. */
export async function holeLernzettel(): Promise<{ titel: string; blaetter: Foto[] } | null> {
  const dateien = await waehleDateien(huelle ? 'image/*,application/pdf' : 'image/*', true);
  if (!dateien.length) return null;
  const blaetter: Foto[] = [];
  for (const d of dateien) {
    const bilder: Blob[] = d.type === 'application/pdf' ? await ausPdf(d) : [d];
    for (const b of bilder) {
      if (blaetter.length >= SEITEN) break;
      const c = await verkleinere(b);
      const zettel = reinige(c);
      const [oben, platz] = [4 * KARO, [BREITE - 2 * KARO, HOEHE - 5 * KARO]];
      const k = Math.min(platz[0] / c.width, platz[1] / c.height);
      blaetter.push({ ...alsFoto(c, (BREITE - c.width * k) / 2, oben, c.width * k, c.height * k), ...(zettel ? { zettel } : {}) });
    }
  }
  return { titel: nameAus(dateien[0].name), blaetter };
}
/** „stehende_wellen.pdf“ sagt, worum es geht, „IMG_2041.jpg“ nicht. */
export function nameAus(datei: string): string {
  const name = datei.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  return /^(img|image|photo|foto|bild|scan|dsc|pxl|screenshot|bildschirmfoto|dokument|document|unbenannt|untitled)?[\s\d.:()uhrvm]*$/i.test(name) || /^[0-9a-f ]{20,}$/i.test(name) ? '' : name.slice(0, 60);
}
/** Das iPad macht aus jedem Blatt einer PDF ein Bild. */
async function ausPdf(d: File): Promise<Blob[]> {
  const b = new Uint8Array(await d.arrayBuffer());
  let roh = '';
  for (let i = 0; i < b.length; i += 0x8000) roh += String.fromCharCode(...b.subarray(i, i + 0x8000));
  const bilder = await rufe<string[]>('pdf', { daten: btoa(roh), breite: KANTE, seiten: SEITEN });
  return bilder.map((q) => new Blob([Uint8Array.from(atob(q), (z) => z.charCodeAt(0))], { type: 'image/jpeg' }));
}

/**
 * Macht aus dem Foto eines Zettels wieder weißes Papier: Schatten und Gelbstich kommen vom Licht und ändern sich langsam,
 * Schrift ändert sich schnell. Geteilt wird deshalb durch die Helligkeit des Papiers ringsum. `false`, wenn das kein Zettel ist.
 */
export function reinige(c: HTMLCanvasElement): boolean {
  const N = 24;
  const x = c.getContext('2d')!;
  const [w, h] = [Math.ceil(c.width / N), Math.ceil(c.height / N)];
  const bild = x.getImageData(0, 0, c.width, c.height);
  const d = bild.data;
  // Papier ist in jedem Feld das Helle: nahe am hellsten Wert, aber ohne einzelne Ausreißer
  const papier = new Float32Array(w * h * 3);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++)
      for (let f = 0; f < 3; f++) {
        const werte: number[] = [];
        for (let b = j * N; b < Math.min(c.height, (j + 1) * N); b += 3) for (let a = i * N; a < Math.min(c.width, (i + 1) * N); a += 3) werte.push(d[(b * c.width + a) * 4 + f]);
        werte.sort((p, q) => p - q);
        papier[(j * w + i) * 3 + f] = werte[Math.floor(werte.length * 0.85)];
      }
  const mitte = [...papier].sort((p, q) => p - q)[papier.length >> 1];
  // Dunkle Bilder sind keine Zettel, zum Beispiel Bildschirmfotos im Dunkelmodus
  if (mitte < 105) return false;
  // Wo ein Feld ganz unter Schrift oder einer Zeichnung liegt, zählt das Papier daneben
  const glatt = new Float32Array(papier.length);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++)
      for (let f = 0; f < 3; f++) {
        const um: number[] = [];
        for (let b = Math.max(0, j - 2); b <= Math.min(h - 1, j + 2); b++) for (let a = Math.max(0, i - 2); a <= Math.min(w - 1, i + 2); a++) um.push(papier[(b * w + a) * 3 + f]);
        um.sort((p, q) => p - q);
        glatt[(j * w + i) * 3 + f] = Math.max(60, um[Math.floor(um.length * 0.7)]);
      }
  const bei = (i: number, j: number, f: number): number => glatt[(Math.max(0, Math.min(h - 1, j)) * w + Math.max(0, Math.min(w - 1, i))) * 3 + f];
  for (let b = 0; b < c.height; b++) {
    const v = (b - N / 2) / N;
    const j = Math.floor(v);
    const q = v - j;
    for (let a = 0; a < c.width; a++) {
      const u = (a - N / 2) / N;
      const i = Math.floor(u);
      const p = u - i;
      const o = (b * c.width + a) * 4;
      for (let f = 0; f < 3; f++) {
        const hell = (bei(i, j, f) * (1 - p) + bei(i + 1, j, f) * p) * (1 - q) + (bei(i, j + 1, f) * (1 - p) + bei(i + 1, j + 1, f) * p) * q;
        // Fast weiß wird weiß, Tinte etwas kräftiger
        const n = Math.min(1, d[o + f] / hell);
        d[o + f] = 255 * Math.max(0, Math.min(1, (n - 0.12) / 0.8));
      }
    }
  }
  x.putImageData(bild, 0, 0);
  return true;
}

function waehleDateien(art: string, mehrere: boolean): Promise<File[]> {
  return new Promise((ok) => {
    const ein = mach('input');
    ein.type = 'file';
    ein.accept = art;
    ein.multiple = mehrere;
    ein.className = 'foto-wahl';
    ein.hidden = true;
    ein.addEventListener('cancel', () => {
      ein.remove();
      ok([]);
    });
    ein.addEventListener('change', () => {
      const da = [...(ein.files ?? [])];
      ein.remove();
      ok(da);
    });
    // Manche Browser melden sich nur, wenn das Feld wirklich auf der Seite ist
    document.body.append(ein);
    ein.click();
  });
}

/** Ein Handyfoto hat 12 Megapixel, fürs Heft reicht ein Bruchteil. */
async function verkleinere(datei: Blob): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(datei);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = Math.min(1, KANTE / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k);
    c.height = Math.round(img.naturalHeight * k);
    const x = c.getContext('2d')!;
    x.fillStyle = '#fff';
    x.fillRect(0, 0, c.width, c.height);
    x.drawImage(img, 0, 0, c.width, c.height);
    return c;
  } finally {
    URL.revokeObjectURL(url);
  }
}
