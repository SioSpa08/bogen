/** Das zweite Gerät: koppeln, von selbst abgleichen, trennen. Gibt es nur in der App, der Browser kommt nicht ins WLAN. */
import { Abgleich } from './abgleich';
import { knopf, mach, melde, ueberschrift } from './dom';
import { huelle, rufe, spuere } from './huelle';
import { lage } from './lage';
import { kringel } from './regung';
import { beiAenderung, type Gemeinsam, holeGemeinsam, lager, packe, sichereGemeinsam, vergissGemeinsam } from './speicher';

export const verbund: { partner?: { id: string; name: string }; da: boolean; laeuft: boolean; zuletzt?: number } = { da: false, laeuft: false };
const hoerer = new Set<() => void>();
/** Ruft bei jeder Veränderung, bis man die Rückgabe aufruft. */
export function beiVerbund(tu: () => void): () => void {
  hoerer.add(tu);
  return () => void hoerer.delete(tu);
}
const sag = (): void => {
  for (const h of hoerer) h();
};

let ab: Promise<Abgleich> | null = null;
let gemeinsam: Gemeinsam | null = null;
let uhr = 0;
/** Was die Ansicht tut, wenn vom anderen Gerät etwas Neues da ist. */
let neues: () => Promise<unknown> = async () => undefined;

const bald = (nach: number): void => {
  window.clearTimeout(uhr);
  uhr = window.setTimeout(() => void ab?.then((a) => a.los()).catch(() => undefined), nach);
};

async function verbunden(): Promise<Abgleich> {
  const id = verbund.partner!.id;
  const alt = await holeGemeinsam();
  if (alt?.mit !== id) {
    // Vor dem allerersten Mal liegt alles noch einmal als Sicherung da
    await rufe('leg', { ort: 'sicherungen', id: `vor-dem-Abgleich-${new Date().toISOString().slice(0, 10)}-${id.slice(0, 4)}`, text: await packe() });
  }
  const g: Gemeinsam = alt?.mit === id ? alt : { id: 'abgleich', mit: id, basis: {} };
  gemeinsam = g;
  verbund.zuletzt = g.zuletzt;
  const istOffen = (s: string): boolean => s === `seiten/${lage.offen?.id}`;
  // Auf der offenen Seite wartet der Abgleich, bis der Stift ruht
  const l = lager((s) => !istOffen(s) || lage.offen!.ruht());
  return new Abgleich(
    {
      ...l,
      leg: async (s, text) => {
        const offen = istOffen(s) ? lage.offen : undefined;
        if (offen) offen.ersetzt = true;
        await l.leg(s, text);
        if (offen) await neues();
      },
    },
    g.basis,
    (text) => rufe('sende', { text }),
    async (basis, neu, rest) => {
      g.basis = basis;
      if (!rest) g.zuletzt = verbund.zuletzt = Date.now();
      await sichereGemeinsam(g);
      if (neu) await neues();
      verbund.laeuft = rest;
      sag();
      if (rest) bald(3000);
    },
    () => melde('Auf beiden Geräten muss dieselbe Version von Bogen laufen.', undefined, 0)
  );
}

type Meldung = 'verbunden' | 'getrennt' | 'post' | 'zahl' | 'gekoppelt' | 'koppeln-aus';
let kopplung: ((was: Meldung, wert: string) => void) | null = null;

/** Das andere Gerät war schneller und schreibt schon, bevor hier „verbunden“ angekommen ist. */
let zuFrueh: string[] = [];

function hoere(was: Meldung, wert: string): void {
  if (was === 'post') {
    if (ab) void ab.then((a) => a.empfange(wert)).catch(() => undefined);
    else if (zuFrueh.length < 20) zuFrueh.push(wert);
  } else if (was === 'verbunden') {
    verbund.da = verbund.laeuft = true;
    ab = verbunden();
    const post = zuFrueh;
    zuFrueh = [];
    void ab
      .then(async (a) => {
        await a.los();
        for (const q of post) await a.empfange(q);
      })
      .catch(() => undefined);
    sag();
  } else if (was === 'getrennt') {
    window.clearTimeout(uhr);
    ab = null;
    zuFrueh = [];
    verbund.da = verbund.laeuft = false;
    if (gemeinsam) void sichereGemeinsam(gemeinsam);
    sag();
  } else kopplung?.(was, wert);
}

export async function starteVerbund(beiNeuem: () => Promise<unknown>): Promise<void> {
  if (!huelle) return;
  neues = beiNeuem;
  (window as unknown as { bogenAbgleich: typeof hoere }).bogenAbgleich = hoere;
  beiAenderung(() => ab && bald(2500));
  verbund.partner = (await rufe<{ id: string; name: string } | null>('abgleich').catch(() => null)) ?? undefined;
  verbund.zuletzt = verbund.partner && (await holeGemeinsam())?.zuletzt;
}

export async function trenne(): Promise<void> {
  if (!huelle) return;
  ab = null;
  zuFrueh = [];
  gemeinsam = null;
  Object.assign(verbund, { partner: undefined, da: false, laeuft: false, zuletzt: undefined });
  await rufe('trenne').catch(() => undefined);
  await vergissGemeinsam();
  sag();
}

/** Beide Geräte zeigen dieselbe Zahl. Erst wenn man das auf beiden bestätigt, sind sie gekoppelt. */
export function koppeln(): void {
  const d = mach('dialog', 'dialog koppeln');
  const mitte = mach('div', 'koppeln-mitte');
  const unten = mach('div', 'dialog-knoepfe');
  const zu = (): void => {
    kopplung = null;
    d.close();
    d.remove();
  };
  const abbrechen = (): void => {
    zu();
    void rufe('koppeln-aus');
  };
  const zeige = (inhalt: Node[], ...knoepfe: Node[]): void => {
    mitte.replaceChildren(...inhalt);
    unten.replaceChildren(mach('i'), ...knoepfe);
  };
  const warte = (text: string): Node[] => [kringel().el, mach('p', '', text)];
  const suche = (): void => {
    zeige(warte('Öffne Bogen auf dem anderen Gerät und tippe dort in den Einstellungen auch auf „Gerät koppeln“. Beide müssen im selben WLAN sein.'), knopf('still', 'Abbrechen', null, abbrechen));
    void rufe('koppeln');
  };
  kopplung = (was, wert) => {
    if (was === 'zahl') {
      spuere('tick');
      zeige([mach('strong', 'koppeln-zahl', `${wert.slice(0, 3)} ${wert.slice(3)}`), mach('p', '', 'Steht auf dem anderen Gerät dieselbe Zahl?')], knopf('still', 'Nein', null, abbrechen), knopf('bernstein', 'Ja, koppeln', 'check', () => {
        zeige(warte('Bestätige die Zahl auch auf dem anderen Gerät.'), knopf('still', 'Abbrechen', null, abbrechen));
        void rufe('zahl-stimmt');
      }));
    } else if (was === 'gekoppelt') {
      zu();
      spuere('fertig');
      void rufe<{ id: string; name: string } | null>('partner').then((p) => {
        verbund.partner = p ?? undefined;
        sag();
        melde('Gekoppelt. Ab jetzt gleichen sich beide Geräte von selbst ab.');
      });
    } else if (was === 'koppeln-aus') {
      const text = wert === 'verboten' ? 'Bogen darf das WLAN nicht benutzen. Erlaube es in den Einstellungen des Geräts unter „Datenschutz“ bei „Lokales Netzwerk“.' : 'Das hat nicht geklappt. Versuch es auf beiden Geräten noch einmal.';
      zeige([mach('p', '', text)], knopf('still', 'Abbrechen', null, zu), knopf('', 'Noch einmal', 'arrow-counter-clockwise', suche));
    }
  };
  d.addEventListener('cancel', (e) => {
    e.preventDefault();
    abbrechen();
  });
  d.append(ueberschrift('h2', 'Gerät koppeln', 24), mitte, unten);
  document.body.append(d);
  d.showModal();
  suche();
}
