import { describe, expect, it } from 'vitest';
import { Abgleich, type Basis, type Lager, mische, pruefzahl } from '../heft/src/abgleich';
import type { Seite } from '../heft/src/typen';

/** Zwei Geräte im Speicher, verbunden durch eine Leitung mit Laufzeit. */
class Geraet implements Lager {
  dinge = new Map<string, string>();
  basis: Basis = {};
  besetzt = new Set<string>();
  ab!: Abgleich;
  runden = 0;
  rest = false;
  verkehr = 0;
  liste = async (): Promise<Map<string, string>> => new Map([...this.dinge].map(([s, t]) => [s, pruefzahl(t)]));
  hole = async (s: string): Promise<string> => this.dinge.get(s) ?? '';
  frei = (s: string): boolean => !this.besetzt.has(s);
  leg = async (s: string, t: string): Promise<void> => {
    if (t) this.dinge.set(s, t);
    else this.dinge.delete(s);
  };
  seite(id: string, was: Partial<Seite> = {}): void {
    const alt = this.dinge.get(`seiten/${id}`);
    this.dinge.set(`seiten/${id}`, JSON.stringify({ id, titel: id, dinge: [], geaendert: 1, erstellt: 1, stufe: 0, faellig: '', ...(alt ? JSON.parse(alt) : {}), ...was }));
  }
  lies = (id: string): Seite => JSON.parse(this.dinge.get(`seiten/${id}`) ?? 'null');
}
const strich = (n: number): Seite['dinge'][number] => ({ t: 's', mit: 'stift', p: [n, n, 0.5], farbe: 0, dicke: 3 }) as never;

const verbinde = (a: Geraet, b: Geraet, reisst = Number.POSITIVE_INFINITY): (() => Promise<void>) => {
  let rest = reisst;
  const post: Array<() => Promise<void>> = [];
  for (const [ich, du] of [[a, b], [b, a]]) {
    ich.ab = new Abgleich(ich, ich.basis, async (t) => {
      if (rest-- <= 0) return;
      ich.verkehr++;
      post.push(() => du.ab.empfange(t));
    }, (_, __, r) => {
      ich.runden++;
      ich.rest = r;
    });
  }
  return async () => {
    for (let i = 0; i < 1e5 && post.length; i++) await post.shift()!();
    await new Promise((ok) => setTimeout(ok, 0));
    if (post.length) throw new Error('hängt');
  };
};
/** Gleicht ab, bis nichts mehr offen ist, wie die App es tut. */
async function gleiche(a: Geraet, b: Geraet, beide = false): Promise<number> {
  const laufe = verbinde(a, b);
  for (let i = 1; i <= 6; i++) {
    a.rest = b.rest = false;
    await Promise.all([a.ab.los(), beide ? b.ab.los() : undefined]);
    await laufe();
    if (!a.rest && !b.rest) return i;
  }
  throw new Error('kommt nicht zur Ruhe');
}
const gleich = (a: Geraet, b: Geraet): void => expect(Object.fromEntries([...a.dinge].sort())).toEqual(Object.fromEntries([...b.dinge].sort()));

describe('Abgleich', () => {
  it('bringt beide Geräte auf denselben Stand und schickt danach nichts mehr', async () => {
    const [a, b] = [new Geraet(), new Geraet()];
    a.seite('eins', { dinge: [strich(1)] });
    b.seite('zwei', { dinge: [strich(2)] });
    b.dinge.set('sachen/heft-physik', JSON.stringify({ id: 'heft-physik', art: 'heft', geaendert: 1 }));
    await gleiche(a, b);
    gleich(a, b);
    expect(a.dinge.size).toBe(3);
    a.verkehr = b.verkehr = 0;
    await gleiche(a, b);
    // Nur Liste und „fertig“ von beiden
    expect([a.verkehr, b.verkehr]).toEqual([2, 2]);
  });

  it('übernimmt Änderungen und Löschungen, aber wirft nichts Beschriebenes endgültig weg', async () => {
    const [a, b] = [new Geraet(), new Geraet()];
    for (const id of ['x', 'y', 'z']) a.seite(id, { dinge: [strich(1)] });
    a.dinge.set('sachen/halb.x', '{"id":"halb.x","zeit":1}');
    await gleiche(a, b);
    a.seite('x', { dinge: [strich(1), strich(2)], geaendert: 5 });
    b.seite('y', { geloescht: 9 });
    b.dinge.delete('seiten/z');
    b.dinge.delete('sachen/halb.x');
    await gleiche(a, b);
    gleich(a, b);
    expect(b.lies('x').dinge).toHaveLength(2);
    expect(a.lies('y').geloescht).toBe(9);
    expect(a.lies('z').geloescht).toBeGreaterThan(0);
    expect(a.lies('z').dinge).toHaveLength(1);
    expect(a.dinge.has('sachen/halb.x')).toBe(false);
    // Liegt es im Papierkorb, darf es wirklich weg
    a.dinge.delete('seiten/z');
    await gleiche(a, b);
    expect(b.dinge.has('seiten/z')).toBe(false);
  });

  it('behält beide Fassungen, wenn auf beiden Geräten geschrieben wurde', async () => {
    const [a, b] = [new Geraet(), new Geraet()];
    a.seite('x', { dinge: [strich(1)] });
    await gleiche(a, b);
    a.seite('x', { dinge: [strich(1), strich(2)], geaendert: 5 });
    b.seite('x', { dinge: [strich(1), strich(3)], geaendert: 6 });
    await gleiche(a, b, true);
    gleich(a, b);
    expect(a.dinge.size).toBe(2);
    expect(a.lies('x').dinge).toEqual([strich(1), strich(3)]);
    const kopie = [...a.dinge.values()].map((t) => JSON.parse(t) as Seite).find((s) => s.id !== 'x')!;
    expect(kopie.titel).toBe('x (2)');
    expect(kopie.dinge).toEqual([strich(1), strich(2)]);
    expect(kopie.id).toMatch(/^[\w-]{1,40}$/);
  });

  it('macht keine zweite Fassung, wenn nichts verloren geht', async () => {
    const [a, b] = [new Geraet(), new Geraet()];
    // Per Sicherung übertragen, danach nur auf einem Gerät weitergeschrieben
    a.seite('x', { dinge: [strich(1)], geaendert: 3 });
    b.seite('x', { dinge: [strich(1), strich(2)], geaendert: 7 });
    // Hier geschrieben, dort geübt
    a.seite('u', { dinge: [strich(1), strich(4)], geaendert: 9, stufe: 0 });
    b.seite('u', { dinge: [strich(1)], geaendert: 2, stufe: 3, geuebt: 8, faellig: '2027-01-01' });
    await gleiche(a, b);
    gleich(a, b);
    expect(a.dinge.size).toBe(2);
    expect(a.lies('x').dinge).toHaveLength(2);
    expect(a.lies('u')).toMatchObject({ stufe: 3, geuebt: 8, faellig: '2027-01-01', dinge: [strich(1), strich(4)] });
  });

  it('lässt eine Seite in Ruhe, solange man darauf schreibt', async () => {
    const [a, b] = [new Geraet(), new Geraet()];
    a.seite('x', { dinge: [strich(1)] });
    await gleiche(a, b);
    a.seite('x', { dinge: [strich(1), strich(2)], geaendert: 5 });
    b.besetzt.add('seiten/x');
    await expect(gleiche(a, b)).rejects.toThrow('kommt nicht zur Ruhe');
    expect(b.lies('x').dinge).toHaveLength(1);
    b.seite('x', { dinge: [strich(1), strich(7)], geaendert: 8 });
    await expect(gleiche(a, b)).rejects.toThrow();
    expect(b.dinge.size).toBe(1);
    b.besetzt.clear();
    await gleiche(a, b);
    gleich(a, b);
    expect(a.lies('x').dinge).toEqual([strich(1), strich(7)]);
    expect(a.dinge.size).toBe(2);
  });

  it('legt von der eigenen Schrift alle Buchstaben zusammen', () => {
    const [a, b] = [JSON.stringify({ id: 'schrift', proben: { a: [1], b: [2] } }), JSON.stringify({ id: 'schrift', proben: { b: [3], c: [4] } })];
    const [x, y] = [mische('sachen/schrift', a, b).text, mische('sachen/schrift', b, a).text];
    expect(x).toBe(y);
    expect(Object.keys(JSON.parse(x).proben).sort()).toEqual(['a', 'b', 'c']);
  });

  it('verliert auch bei tausend zufälligen Änderungen und abgerissener Leitung keinen Strich', async () => {
    let keim = 7;
    const w = (n: number): number => {
      keim = (Math.imul(keim, 1103515245) + 12345) & 0x7fffffff;
      return (keim >> 8) % n;
    };
    for (let lauf = 0; lauf < Number(process.env.LAEUFE ?? 40); lauf++) {
      const [a, b] = [new Geraet(), new Geraet()];
      const geschrieben = new Set<number>();
      let zeit = 10;
      let nr = 0;
      for (let schritt = 0; schritt < 12; schritt++) {
        for (let k = w(6); k > 0; k--) {
          const g = w(2) ? a : b;
          const id = `s${w(5)}`;
          const da = g.dinge.has(`seiten/${id}`) ? g.lies(id) : undefined;
          zeit += w(3);
          const was = w(11);
          if (was < 6 || !da) {
            g.seite(id, { dinge: [...(da?.dinge ?? []), strich(++nr)], geaendert: zeit, geloescht: undefined });
            geschrieben.add(nr);
          } else if (was < 8) g.seite(id, { stufe: w(5), geuebt: zeit });
          else if (was < 9) g.seite(id, { titel: `t${w(4)}`, geaendert: zeit });
          else if (was < 10) g.seite(id, { geloescht: zeit });
          else g.dinge.set(`sachen/st.${w(3)}`, JSON.stringify({ id: 'st', stufe: w(5), geuebt: zeit }));
        }
        if (w(4) === 0) {
          // Mittendrin ist das WLAN weg
          const laufe = verbinde(a, b, w(9));
          await a.ab.los();
          await laufe();
        } else {
          expect(await gleiche(a, b, w(2) === 0)).toBeLessThan(5);
          gleich(a, b);
        }
      }
      await gleiche(a, b);
      gleich(a, b);
      const da = new Set([...a.dinge].filter(([s]) => s.startsWith('seiten/')).flatMap(([, t]) => (JSON.parse(t) as Seite).dinge.map((d) => (d as unknown as { p: number[] }).p[0])));
      expect([...geschrieben].filter((n) => !da.has(n)), `Lauf ${lauf}`).toEqual([]);
    }
  });
});
