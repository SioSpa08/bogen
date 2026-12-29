import { ohneDoppelte } from './messpunkte';
import { beruhige } from './stifte';
import { type Halb, type Fach, KARO, type Seite, type Stand } from './typen';
import type { Proben } from './schrift';
import { huelle, rufe } from './huelle';
import { tagIn } from './wiederholen';

/** Seiten liegen einzeln, alles Übrige (eigene Schrift, Übungsstand) in „sachen“. */
type Ort = 'seiten' | 'sachen';
interface Tresor {
  alle<T>(ort: Ort): Promise<T[]>;
  hole<T>(ort: Ort, id: string): Promise<T | undefined>;
  leg(ort: Ort, dinge: readonly (Seite | Sache)[]): Promise<unknown>;
  weg(ort: Ort, id: string): Promise<unknown>;
}

let oeffnet: Promise<IDBDatabase> | null = null;
let offen: IDBDatabase | null = null;

function oeffne(): Promise<IDBDatabase> {
  oeffnet ??= new Promise((ok, nein) => {
    const r = indexedDB.open('bogen', 2);
    r.onupgradeneeded = () => {
      for (const o of ['seiten', 'sachen']) if (!r.result.objectStoreNames.contains(o)) r.result.createObjectStore(o, { keyPath: 'id' });
    };
    r.onsuccess = () => {
      offen = r.result;
      const zu = (): void => {
        offen = null;
        oeffnet = null;
      };
      // Safari schließt die Verbindung manchmal im Hintergrund, dann beim nächsten Mal neu öffnen
      offen.onclose = zu;
      // Ein anderer Tab hat eine neuere Fassung: Platz machen, sonst hängt er
      offen.onversionchange = () => {
        offen?.close();
        zu();
      };
      ok(offen);
    };
    r.onerror = () => {
      oeffnet = null;
      nein(r.error);
    };
  });
  return oeffnet;
}

function fuehreAus<T>(d: IDBDatabase, ort: Ort, modus: IDBTransactionMode, was: (s: IDBObjectStore) => IDBRequest<T> | null): Promise<T | undefined> {
  return new Promise((ok, nein) => {
    const tx = d.transaction(ort, modus);
    const r = was(tx.objectStore(ort));
    // Erst wenn die ganze Transaktion fertig ist, liegt die Seite wirklich auf dem Gerät
    tx.oncomplete = () => ok(r?.result);
    tx.onerror = () => nein(tx.error);
    tx.onabort = () => nein(tx.error);
    if (modus === 'readwrite') tx.commit();
  });
}

/** Ist die Datenbank schon offen, beginnt das Schreiben sofort. So geht auch beim Schließen kein Strich verloren. */
async function tu<T>(ort: Ort, modus: IDBTransactionMode, was: (s: IDBObjectStore) => IDBRequest<T> | null): Promise<T | undefined> {
  if (offen) {
    try {
      return await fuehreAus(offen, ort, modus, was);
    } catch (e) {
      if ((e as DOMException)?.name !== 'InvalidStateError') throw e;
      offen = null;
      oeffnet = null;
    }
  }
  return fuehreAus(await oeffne(), ort, modus, was);
}

const datenbank: Tresor = {
  alle: async <T>(ort: Ort) => ((await tu(ort, 'readonly', (s) => s.getAll())) ?? []) as T[],
  hole: async <T>(ort: Ort, id: string) => (await tu(ort, 'readonly', (s) => s.get(id))) as T | undefined,
  leg: (ort, dinge) =>
    tu(ort, 'readwrite', (o) => {
      for (const d of dinge) o.put(d);
      return null;
    }),
  weg: (ort, id) => tu(ort, 'readwrite', (o) => o.delete(id)),
};

/** In der iPad-App ist jede Seite eine eigene Datei. Die sieht man in „Dateien“, und sie landet im normalen Geräte-Backup. */
const dateien: Tresor = {
  alle: async <T>(ort: Ort) => ((await rufe<string[]>('alle', { ort })) ?? []).flatMap((t) => {
    try {
      return [JSON.parse(t) as T];
    } catch {
      return [];
    }
  }),
  hole: async <T>(ort: Ort, id: string) => {
    const t = await rufe<string | null>('hole', { ort, id });
    return t ? (JSON.parse(t) as T) : undefined;
  },
  leg: (ort, dinge) => Promise.all(dinge.map((d) => rufe('leg', { ort, id: d.id, text: JSON.stringify(d) }))),
  weg: (ort, id) => rufe('weg', { ort, id }),
};

const tresor: Tresor = huelle ? dateien : datenbank;

/** Eine frühere Fassung hat Messpunkte des Stifts doppelt eingetragen. Beim Öffnen werden solche Striche einmal geheilt. */
export function heile(s: Seite): Seite {
  if (s.heil) return s;
  s.heil = true;
  s.dinge = s.dinge.map((d) => {
    if (d.t !== 's' || !d.glatt) return d;
    const p = ohneDoppelte(d.p);
    return p.length === d.p.length ? d : { ...d, p: beruhige(p, 1) };
  });
  return s;
}
export const alleSeiten = async (): Promise<Seite[]> => (await tresor.alle<Seite>('seiten')).map(heile).sort((a, b) => b.geaendert - a.geaendert);
export const holeSeite = async (id: string): Promise<Seite | undefined> => {
  const s = await tresor.hole<Seite>('seiten', id);
  return s && heile(s);
};
export const sichere = (s: Seite): Promise<unknown> => tresor.leg('seiten', [s]);
export const sichereAlle = (seiten: Seite[]): Promise<unknown> => tresor.leg('seiten', seiten);
export const entferne = (id: string): Promise<unknown> => tresor.weg('seiten', id);

/* ---------- Übungsstand und eigene Schrift ---------- */

export interface SchriftSache {
  id: 'schrift';
  proben: Proben;
}
/** Der Tag der nächsten Klausur und ihre Kapitel. */
export interface Klausur {
  id: 'klausur';
  tag: string;
  kapitel: string[];
}
type Sache = SchriftSache | Klausur | Halb | Stand;
const HALB = 'halb.';
const istHalb = (s: Sache): s is Halb => s.id.startsWith(HALB);
const istSchrift = (s: Sache): s is SchriftSache => s.id === 'schrift';
const istKlausur = (s: Sache): s is Klausur => s.id === 'klausur';

export async function alleSachen(): Promise<{ proben: Proben; staende: Stand[]; halbe: Halb[]; klausur?: Klausur }> {
  const alle = await tresor.alle<Sache>('sachen');
  const klausur = alle.find(istKlausur);
  return { proben: alle.find(istSchrift)?.proben ?? {}, staende: alle.filter((s): s is Stand => !istSchrift(s) && !istKlausur(s) && !istHalb(s)), halbe: alle.filter(istHalb).map((h) => ({ ...h, id: h.id.slice(HALB.length) })), ...(klausur ? { klausur } : {}) };
}
export const sichereStand = (s: Stand): Promise<unknown> => tresor.leg('sachen', [s]);
export const entferneStand = (id: string): Promise<unknown> => tresor.weg('sachen', id);
export const sichereSchrift = (proben: Proben): Promise<unknown> => tresor.leg('sachen', [{ id: 'schrift', proben }]);

export const sichereHalb = (h: Halb): Promise<unknown> => tresor.leg('sachen', [{ ...h, id: HALB + h.id }]);
export const entferneHalb = (id: string): Promise<unknown> => tresor.weg('sachen', HALB + id);
export const sichereKlausur = (k: Klausur | undefined): Promise<unknown> => (k ? tresor.leg('sachen', [k]) : tresor.weg('sachen', 'klausur'));

/** Löscht wirklich alles, auch die eigene Schrift. */
export async function loescheAlles(): Promise<void> {
  for (const ort of ['seiten', 'sachen'] as const) for (const { id } of await tresor.alle<{ id: string }>(ort)) await tresor.weg(ort, id);
}

/** Nach 30 Tagen ist der Papierkorb wirklich leer. */
export async function leerePapierkorb(jetzt = Date.now()): Promise<void> {
  for (const s of await alleSeiten()) if (s.geloescht && jetzt - s.geloescht > 30 * 864e5) await entferne(s.id);
}

/** Legt die beiden alten Beispielseiten in den Papierkorb, aber nur, wenn darauf nichts verändert wurde. */
export async function legeBeispieleWeg(jetzt = Date.now()): Promise<void> {
  for (const s of await alleSeiten()) {
    const unberuehrt = s.dinge.length > 0 && (s.geaendert === s.erstellt || s.geaendert === s.erstellt - 1);
    if (!s.geloescht && unberuehrt && ['Stehende Wellen', 'Schiefe Ebene'].includes(s.titel)) await sichere({ ...s, geloescht: jetzt });
  }
}

export const neueId = (): string => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export function neueSeite(fach: Fach, art: Seite['art'], titel = ''): Seite {
  const jetzt = Date.now();
  return { id: neueId(), fach, art, titel, erstellt: jetzt, geaendert: jetzt, dinge: [], heil: true, kopf: 4 * KARO, stufe: 0, faellig: tagIn(1) };
}

/* ---------- Sicherung ---------- */

export interface Sicherung {
  seiten: Seite[];
  staende: Stand[];
  proben: Proben;
  klausur?: Klausur;
}
export async function packe(): Promise<string> {
  return JSON.stringify({ app: 'bogen', stand: new Date().toISOString(), seiten: await alleSeiten(), ...(await alleSachen()) });
}

const zahlen = (q: unknown): boolean => Array.isArray(q) && q.every(Number.isFinite);
/** Prüft eine Sicherungsdatei, bevor irgendetwas überschrieben wird. */
export function liesSicherung(text: string): Sicherung {
  const daten = JSON.parse(text) as { app?: string; seiten?: unknown; staende?: unknown; proben?: unknown; klausur?: unknown };
  if (daten.app !== 'bogen' || !Array.isArray(daten.seiten)) throw new Error('Keine Bogen-Sicherung');
  for (const s of daten.seiten as Seite[]) {
    // Aus der Kennung wird in der iPad-App ein Dateiname
    const heil = typeof s?.id === 'string' && /^[\w-]{1,40}$/.test(s.id) && typeof s.titel === 'string' && Array.isArray(s.dinge) && Number.isFinite(s.kopf) && Number.isFinite(s.geaendert) && typeof s.faellig === 'string';
    if (!heil || !s.dinge.every((d) => (d.t === 's' ? zahlen(d.p) : Number.isFinite(d.x + d.y + d.w + d.h)))) throw new Error('Beschädigte Seite');
  }
  const staende = (Array.isArray(daten.staende) ? daten.staende : []) as Stand[];
  if (!staende.every((s) => typeof s?.id === 'string' && Number.isInteger(s.stufe) && typeof s.faellig === 'string')) throw new Error('Beschädigter Übungsstand');
  const proben = (daten.proben && typeof daten.proben === 'object' ? daten.proben : {}) as Proben;
  if (!Object.values(proben).every((g) => Array.isArray(g) && g.every((q) => Number.isFinite(q?.w) && Array.isArray(q.zuege) && q.zuege.every(zahlen)))) throw new Error('Beschädigte Schrift');
  const k = daten.klausur as Klausur | undefined;
  const klausur = k && /^\d{4}-\d\d-\d\d$/.test(k.tag) && Array.isArray(k.kapitel) && k.kapitel.every((q) => typeof q === 'string') ? { id: 'klausur' as const, tag: k.tag, kapitel: k.kapitel } : undefined;
  return { seiten: daten.seiten as Seite[], staende, proben, ...(klausur ? { klausur } : {}) };
}

/** Holt zurück, was fehlt oder älter ist. Was hier neuer ist, bleibt stehen. */
export async function spieleEin(s: Sicherung): Promise<number> {
  const hier = new Map((await alleSeiten()).map((q) => [q.id, q.geaendert]));
  const neu = s.seiten.filter((q) => (hier.get(q.id) ?? -1) < q.geaendert);
  await sichereAlle(neu);
  const da = await alleSachen();
  const geuebt = new Map(da.staende.map((q) => [q.id, q.geuebt ?? 0]));
  const staende = s.staende.filter((q) => (geuebt.get(q.id) ?? -1) < (q.geuebt ?? 0));
  await tresor.leg('sachen', staende);
  if (!Object.keys(da.proben).length && Object.keys(s.proben).length) await sichereSchrift(s.proben);
  if (!da.klausur && s.klausur) await sichereKlausur(s.klausur);
  return neu.length + staende.length;
}
