import { type Basis, type Lager, pruefzahl } from './abgleich';
import { ohneDoppelte } from './messpunkte';
import { beruhige } from './stifte';
import { type Gebiet, GEBIETE, gebietVon, type Halb, type Heft, KARO, type Ordner, type Seite, type SeitenFach, type Stand } from './typen';
import { gelernteProben, type Proben } from './schrift';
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

const roh: Tresor = huelle ? dateien : datenbank;

/* ---------- Für den Abgleich mit einem zweiten Gerät ---------- */

/** Prüfzahl zu jedem Ding. `null` heißt: seitdem geändert, muss neu gerechnet werden. */
let pruefzahlen: Map<string, string | null> | null = null;
/** Wird nach jeder eigenen Änderung gerufen. */
let geaendert: () => void = () => undefined;
export const beiAenderung = (tu: () => void): void => void (geaendert = tu);
/** Der letzte gemeinsame Stand. Er gilt nur für dieses Gerät und kommt in keine Sicherung. */
const ABGLEICH = 'abgleich';
export interface Gemeinsam {
  id: typeof ABGLEICH;
  mit: string;
  basis: Basis;
  zuletzt?: number;
}
const merke = (ort: Ort, id: string, da: boolean): void => {
  if (id === ABGLEICH) return;
  if (da) pruefzahlen?.set(`${ort}/${id}`, null);
  else pruefzahlen?.delete(`${ort}/${id}`);
};

const tresor: Tresor = {
  alle: roh.alle,
  hole: roh.hole,
  leg: async (ort, dinge) => {
    const lief = roh.leg(ort, dinge);
    for (const d of dinge) merke(ort, d.id, true);
    await lief;
    geaendert();
  },
  weg: async (ort, id) => {
    const lief = roh.weg(ort, id);
    merke(ort, id, false);
    await lief;
    geaendert();
  },
};

const zerlege = (s: string): [Ort, string] => [s.startsWith('seiten/') ? 'seiten' : 'sachen', s.slice(s.indexOf('/') + 1)];
const holeText = async (s: string): Promise<string> => {
  const d = await roh.hole(...zerlege(s));
  return d ? JSON.stringify(d) : '';
};
/** Der Speicher, wie ihn der Abgleich sieht. Was von dort kommt, löst keine neue Runde aus. */
export const lager = (frei: Lager['frei']): Lager => ({
  frei,
  hole: holeText,
  liste: async () => {
    if (!pruefzahlen) {
      const neu = new Map<string, string | null>();
      pruefzahlen = neu;
      for (const ort of ['sachen', 'seiten'] as const) for (const d of await roh.alle<{ id: string }>(ort)) if (d.id !== ABGLEICH && !neu.has(`${ort}/${d.id}`)) neu.set(`${ort}/${d.id}`, pruefzahl(JSON.stringify(d)));
    }
    for (const s of [...pruefzahlen.keys()])
      while (pruefzahlen.get(s) === null) {
        pruefzahlen.set(s, '');
        const p = pruefzahl(await holeText(s));
        // Kam in der Zwischenzeit ein Strich dazu, steht hier wieder `null`
        if (pruefzahlen.get(s) === '') pruefzahlen.set(s, p);
      }
    return new Map([...pruefzahlen].map(([s, p]) => [s, p ?? '']));
  },
  leg: async (s, text) => {
    const [ort, id] = zerlege(s);
    if (text) await roh.leg(ort, [JSON.parse(text) as Seite]);
    else await roh.weg(ort, id);
    merke(ort, id, Boolean(text));
  },
});
export const holeGemeinsam = (): Promise<Gemeinsam | undefined> => roh.hole<Gemeinsam>('sachen', ABGLEICH);
export const sichereGemeinsam = (g: Gemeinsam): Promise<unknown> => roh.leg('sachen', [g as unknown as Sache]);
export const vergissGemeinsam = (): Promise<unknown> => roh.weg('sachen', ABGLEICH);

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
  /** Aus Verbesserungen beim Lesen gemerkt. */
  gelernt?: Proben;
}
/** Der Tag der nächsten Klausur und ihre Kapitel. */
export interface Klausur {
  id: 'klausur';
  tag: string;
  kapitel: string[];
}
type Sache = SchriftSache | Klausur | Halb | Stand | Heft | Ordner;
const HALB = 'halb.';
const istHalb = (s: Sache): s is Halb => s.id.startsWith(HALB);
const istSchrift = (s: Sache): s is SchriftSache => s.id === 'schrift';
const istKlausur = (s: Sache): s is Klausur => s.id === 'klausur';
const istHeft = (s: Sache): s is Heft => 'art' in s && s.art === 'heft';
const istOrdner = (s: Sache): s is Ordner => 'art' in s && s.art === 'ordner';

export async function alleSachen(): Promise<{ proben: Proben; gelernt: Proben; staende: Stand[]; halbe: Halb[]; klausur?: Klausur; hefte: Heft[]; ordner: Ordner[] }> {
  const alle = (await tresor.alle<Sache>('sachen')).filter((s) => s.id !== ABGLEICH);
  const klausur = alle.find(istKlausur);
  const schrift = alle.find(istSchrift);
  return { proben: schrift?.proben ?? {}, gelernt: schrift?.gelernt ?? {}, staende: alle.filter((s): s is Stand => !istSchrift(s) && !istKlausur(s) && !istHalb(s) && !istHeft(s) && !istOrdner(s)), hefte: alle.filter(istHeft), ordner: alle.filter(istOrdner), halbe: alle.filter(istHalb).map((h) => ({ ...h, id: h.id.slice(HALB.length) })), ...(klausur ? { klausur } : {}) };
}
export const sichereStand = (s: Stand): Promise<unknown> => tresor.leg('sachen', [s]);
export const entferneStand = (id: string): Promise<unknown> => tresor.weg('sachen', id);
export const sichereSchrift = (proben: Proben, gelernt = gelernteProben()): Promise<unknown> => tresor.leg('sachen', [{ id: 'schrift', proben, ...(Object.keys(gelernt).length ? { gelernt } : {}) }]);

export const sichereHalb = (h: Halb): Promise<unknown> => tresor.leg('sachen', [{ ...h, id: HALB + h.id }]);
export const entferneHalb = (id: string): Promise<unknown> => tresor.weg('sachen', HALB + id);
export const sichereKlausur = (k: Klausur | undefined): Promise<unknown> => (k ? tresor.leg('sachen', [k]) : tresor.weg('sachen', 'klausur'));

/* ---------- Hefte und Ordner ---------- */

export const sichereRegal = (was: Array<Heft | Ordner>): Promise<unknown> => tresor.leg('sachen', was);
/** Drei Hefte liegen von Anfang an da. Die Kennung ist auf jedem Gerät dieselbe, so finden sie beim Abgleich zusammen. */
const ERSTE: Record<Gebiet, [kennung: string, name: string, farbe: number]> = { Physik: ['heft-physik', 'Physik', 3], Mathe: ['heft-mathe', 'Mathe', 2], '': ['heft-notizen', 'Notizen', 0] };
export function erstesHeft(g: Gebiet): Heft {
  const [id, name, farbe] = ERSTE[g];
  return { id, art: 'heft', name, fach: g, farbe, erstellt: GEBIETE.indexOf(g) + 1, geaendert: 1 };
}
/** Jede Seite bekommt ihr Heft. An den Seiten selbst ändert sich dabei nichts, auch nicht der Tag der letzten Änderung. */
export async function raeumeEin(): Promise<void> {
  const { hefte } = await alleSachen();
  const da = new Map(hefte.map((h) => [h.id, h]));
  const neu = new Map<string, Heft>();
  const hole = (g: Gebiet): Heft => {
    const e = erstesHeft(g);
    const h = da.get(e.id) ?? e;
    if (!da.has(e.id)) neu.set(h.id, h);
    da.set(h.id, h);
    return h;
  };
  if (!hefte.length) for (const g of GEBIETE) hole(g);
  const seiten = await alleSeiten();
  const lose = seiten.filter((s) => !s.heft || !da.has(s.heft));
  for (const s of lose) s.heft = hole(gebietVon(s.fach)).id;
  // Ein gelöschtes Heft kommt zurück, sobald darin wieder etwas liegt
  for (const s of seiten) {
    const h = da.get(s.heft!)!;
    if (!s.geloescht && h.geloescht) neu.set(h.id, Object.assign(h, { geloescht: undefined, geaendert: Date.now() }));
  }
  if (neu.size) await sichereRegal([...neu.values()]);
  if (lose.length) await sichereAlle(lose);
}

/** Löscht wirklich alles, auch die eigene Schrift. */
export async function loescheAlles(): Promise<void> {
  for (const ort of ['seiten', 'sachen'] as const) for (const { id } of await tresor.alle<{ id: string }>(ort)) await tresor.weg(ort, id);
}

/** Nach 30 Tagen ist der Papierkorb wirklich leer. */
export async function leerePapierkorb(jetzt = Date.now()): Promise<void> {
  const alt = (s: { geloescht?: number }): boolean => Boolean(s.geloescht && jetzt - s.geloescht > 30 * 864e5);
  for (const s of await alleSeiten()) if (alt(s)) await entferne(s.id);
  const { hefte, ordner } = await alleSachen();
  for (const h of [...hefte, ...ordner]) if (alt(h)) await tresor.weg('sachen', h.id);
}

/** Legt die beiden alten Beispielseiten in den Papierkorb, aber nur, wenn darauf nichts verändert wurde. */
export async function legeBeispieleWeg(jetzt = Date.now()): Promise<void> {
  for (const s of await alleSeiten()) {
    const unberuehrt = s.dinge.length > 0 && (s.geaendert === s.erstellt || s.geaendert === s.erstellt - 1);
    if (!s.geloescht && unberuehrt && ['Stehende Wellen', 'Schiefe Ebene'].includes(s.titel)) await sichere({ ...s, geloescht: jetzt });
  }
}

export const neueId = (): string => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export function neueSeite(fach: SeitenFach, art: Seite['art'], titel = ''): Seite {
  const jetzt = Date.now();
  return { id: neueId(), fach, art, titel, erstellt: jetzt, geaendert: jetzt, dinge: [], heil: true, kopf: 4 * KARO, stufe: 0, faellig: tagIn(1) };
}

/* ---------- Sicherung ---------- */

export interface Sicherung {
  seiten: Seite[];
  staende: Stand[];
  proben: Proben;
  gelernt?: Proben;
  klausur?: Klausur;
  hefte: Heft[];
  ordner: Ordner[];
}
export async function packe(): Promise<string> {
  return JSON.stringify({ app: 'bogen', stand: new Date().toISOString(), seiten: await alleSeiten(), ...(await alleSachen()) });
}

const zahlen = (q: unknown): boolean => Array.isArray(q) && q.every(Number.isFinite);
/** Prüft eine Sicherungsdatei, bevor irgendetwas überschrieben wird. */
export function liesSicherung(text: string): Sicherung {
  const daten = JSON.parse(text) as { app?: string; seiten?: unknown; staende?: unknown; proben?: unknown; gelernt?: unknown; klausur?: unknown; hefte?: unknown; ordner?: unknown };
  if (daten.app !== 'bogen' || !Array.isArray(daten.seiten)) throw new Error('Keine Bogen-Sicherung');
  for (const s of daten.seiten as Seite[]) {
    // Aus der Kennung wird in der iPad-App ein Dateiname
    const heil = typeof s?.id === 'string' && /^[\w-]{1,40}$/.test(s.id) && typeof s.titel === 'string' && Array.isArray(s.dinge) && Number.isFinite(s.kopf) && Number.isFinite(s.geaendert) && typeof s.faellig === 'string';
    if (!heil || !s.dinge.every((d) => (d.t === 's' ? zahlen(d.p) : Number.isFinite(d.x + d.y + d.w + d.h)))) throw new Error('Beschädigte Seite');
  }
  const staende = (Array.isArray(daten.staende) ? daten.staende : []) as Stand[];
  if (!staende.every((s) => typeof s?.id === 'string' && Number.isInteger(s.stufe) && typeof s.faellig === 'string')) throw new Error('Beschädigter Übungsstand');
  const [proben, gelernt] = [daten.proben, daten.gelernt].map((q) => (q && typeof q === 'object' ? q : {}) as Proben);
  for (const alle of [proben, gelernt]) if (!Object.values(alle).every((g) => Array.isArray(g) && g.every((q) => Number.isFinite(q?.w) && Array.isArray(q.zuege) && q.zuege.every(zahlen)))) throw new Error('Beschädigte Schrift');
  const k = daten.klausur as Klausur | undefined;
  const klausur = k && /^\d{4}-\d\d-\d\d$/.test(k.tag) && Array.isArray(k.kapitel) && k.kapitel.every((q) => typeof q === 'string') ? { id: 'klausur' as const, tag: k.tag, kapitel: k.kapitel } : undefined;
  const regal = <T extends Heft | Ordner>(q: unknown): T[] => {
    const l = (Array.isArray(q) ? q : []) as T[];
    if (!l.every((h) => typeof h?.id === 'string' && /^[\w-]{1,40}$/.test(h.id) && typeof h.name === 'string' && (GEBIETE as readonly string[]).includes(h.fach) && Number.isFinite(h.geaendert))) throw new Error('Beschädigtes Heft');
    return l;
  };
  return { seiten: daten.seiten as Seite[], staende, proben, hefte: regal<Heft>(daten.hefte), ordner: regal<Ordner>(daten.ordner), ...(Object.keys(gelernt).length ? { gelernt } : {}), ...(klausur ? { klausur } : {}) };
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
  const regal = new Map([...da.hefte, ...da.ordner].map((h) => [h.id, h.geaendert]));
  await sichereRegal([...s.hefte, ...s.ordner].filter((h) => (regal.get(h.id) ?? -1) < h.geaendert));
  await raeumeEin();
  const [ohne, mit] = [!Object.keys(da.proben).length && Object.keys(s.proben).length, !Object.keys(da.gelernt).length && Object.keys(s.gelernt ?? {}).length];
  if (ohne || mit) await sichereSchrift(ohne ? s.proben : da.proben, mit ? s.gelernt : da.gelernt);
  if (!da.klausur && s.klausur) await sichereKlausur(s.klausur);
  return neu.length + staende.length;
}
