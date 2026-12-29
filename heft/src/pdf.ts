import { android, huelle, rufe } from './huelle';
import { bereite, maleSeite } from './malen';
import { BREITE, HOEHE, type Seite } from './typen';

/** Kleinstes gültiges PDF: je Bild ein A4-Blatt. Braucht kein Internet und keine Bibliothek. */
export function pdfAusJpeg(bilder: Array<{ jpeg: Uint8Array; w: number; h: number }>): Blob {
  const text = new TextEncoder();
  const teile: Uint8Array[] = [];
  const orte: number[] = [];
  let n = 0;
  const schreib = (t: string | Uint8Array): void => {
    const b = typeof t === 'string' ? text.encode(t) : t;
    teile.push(b);
    n += b.length;
  };
  const objekt = (nr: number, kopf: string, daten?: Uint8Array): void => {
    orte[nr] = n;
    schreib(`${nr} 0 obj\n${kopf}\n`);
    if (daten) {
      schreib('stream\n');
      schreib(daten);
      schreib('\nendstream\n');
    }
    schreib('endobj\n');
  };
  schreib('%PDF-1.4\n');
  objekt(1, '<< /Type /Catalog /Pages 2 0 R >>');
  objekt(2, `<< /Type /Pages /Kids [${bilder.map((_, i) => `${4 + 2 * i} 0 R`).join(' ')}] /Count ${bilder.length} >>`);
  const bild = text.encode('q 595.28 0 0 841.89 0 0 cm /B Do Q');
  objekt(3, `<< /Length ${bild.length} >>`, bild);
  for (const [i, { jpeg, w, h }] of bilder.entries()) {
    const nr = 4 + 2 * i;
    objekt(nr, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /B ${nr + 1} 0 R >> >> /Contents 3 0 R >>`);
    objekt(nr + 1, `<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`, jpeg);
  }
  const tabelle = n;
  schreib(`xref\n0 ${orte.length}\n0000000000 65535 f \n${orte.slice(1).map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`);
  schreib(`trailer\n<< /Size ${orte.length} /Root 1 0 R >>\nstartxref\n${tabelle}\n%%EOF`);
  return new Blob(teile as BlobPart[], { type: 'application/pdf' });
}

export async function seitenAlsPdf(seiten: Seite[]): Promise<Blob> {
  const bilder: Parameters<typeof pdfAusJpeg>[0] = [];
  for (const s of seiten) bilder.push(await alsJpeg(s));
  return pdfAusJpeg(bilder);
}
async function alsJpeg(s: Seite): Promise<{ jpeg: Uint8Array; w: number; h: number }> {
  await bereite(s);
  const c = document.createElement('canvas');
  c.width = BREITE * 2;
  c.height = HOEHE * 2;
  const x = c.getContext('2d')!;
  x.scale(2, 2);
  maleSeite(x, s);
  const jpeg = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', 0.92));
  if (!jpeg) throw new Error('Bild ließ sich nicht erzeugen');
  return { jpeg: new Uint8Array(await jpeg.arrayBuffer()), w: c.width, h: c.height };
}

/** Öffnet auf dem iPad „Teilen“, sonst wird die Datei geladen. */
export async function gibAus(datei: Blob, name: string): Promise<void> {
  if (huelle || android) {
    const daten = await new Promise<string>((ok) => {
      const l = new FileReader();
      l.onload = () => ok(String(l.result).split(',')[1]);
      l.readAsDataURL(datei);
    });
    if (android) android.gibAus(name, datei.type, daten);
    else await rufe('teile', { name, daten }).catch(() => undefined);
    return;
  }
  const f = new File([datei], name, { type: datei.type });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) {
    try {
      await navigator.share({ files: [f] });
      return;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(f);
  a.download = name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

export const dateiName = (titel: string): string => titel.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'Heftseite';
