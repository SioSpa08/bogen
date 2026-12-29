import { beruhige } from './stifte';
import { type Ding, KARO, RAND, type Strich } from './typen';
import { spanne } from './wiederholen';

type Kiste = readonly [number, number, number, number];
/** Ein Buchstabe: seine Striche und der Platz, den er ohne i-Punkte einnimmt. */
interface Zeichen {
  i: number[];
  b: Kiste;
}
const mitte = (z: readonly number[]): number => [...z].sort((a, b) => a - b)[Math.floor(z.length / 2)] ?? 0;
const hoch = (b: Kiste): number => b[3] - b[1];
const breit = (b: Kiste): number => b[2] - b[0];
const xm = (b: Kiste): number => (b[0] + b[2]) / 2;
const um = (a: Kiste, b: Kiste): Kiste => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
const klemme = (v: number, max: number): number => Math.max(-max, Math.min(max, v));

/** Der kleinste Abstand zweier Striche, grob genug, um schnell zu sein. */
function naehe(a: readonly number[], b: readonly number[]): number {
  let d = Infinity;
  for (let i = 0; i < a.length; i += 6) for (let j = 0; j < b.length; j += 6) d = Math.min(d, Math.hypot(a[i] - b[j], a[i + 1] - b[j + 1]));
  return d;
}

/** Fasst die Striche einer Zeile zu Buchstaben zusammen. */
function buchstaben(z: readonly number[], k: readonly Kiste[], striche: readonly Strich[], h: number): Zeichen[] {
  const klein = (b: Kiste): boolean => hoch(b) < 0.3 * h && breit(b) < 0.3 * h;
  const aus: Zeichen[] = [];
  const punkte: number[] = [];
  for (const i of z) {
    if (klein(k[i])) {
      punkte.push(i);
      continue;
    }
    const l = aus[aus.length - 1];
    const ueber = l && k[i][0] < l.b[2] - 0.25 * Math.min(breit(k[i]), breit(l.b));
    // Zwei Striche, die sich berühren, sind ein Buchstabe, zum Beispiel beim v
    const dran = l && !ueber && k[i][0] - l.b[2] < 0.1 * h && breit(um(l.b, k[i])) < 1.3 * h && l.i.some((j) => naehe(striche[j].p, striche[i].p) < 0.09 * h);
    if (ueber || dran) {
      l.i.push(i);
      l.b = um(l.b, k[i]);
    } else aus.push({ i: [i], b: k[i] });
  }
  for (const i of punkte) {
    // Ein i-Punkt gehört zum Buchstaben darunter, ein Punkt am Satzende ist sein eigenes Zeichen
    const [x, y] = [xm(k[i]), k[i][3]];
    const wem = aus.filter((q) => x > q.b[0] - 0.4 * h && x < q.b[2] + 0.4 * h && y < q.b[1] + 0.25 * hoch(q.b) && q.b[1] - y < h).sort((a, b) => Math.abs(xm(a.b) - x) - Math.abs(xm(b.b) - x))[0];
    if (wem) wem.i.push(i);
    else aus.push({ i: [i], b: k[i] });
  }
  return aus.sort((a, b) => a.b[0] - b.b[0]);
}

/** Was mit einer Zeile passiert: gerade drehen um ihren Anfang, dann auf die Linie schieben. */
interface Zeile {
  zeichen: Zeichen[];
  x0: number;
  m: number;
  grund: number;
  schub: number;
}

/**
 * Verfeinert Geschriebenes, ohne die Schrift zu ändern: Jede Zeile liegt danach gerade auf der Linie, Buchstaben stehen
 * nicht mehr mal höher, mal tiefer, sind gleichmäßig groß, und das Zittern ist weg. Die Form bleibt die eigene.
 */
export function begradige(striche: readonly Strich[]): Strich[] {
  const k = striche.map((s) => spanne(s) as Kiste);
  const h = mitte(k.map(hoch).filter((v) => v > 6)) || 20;
  const flach = (b: Kiste): boolean => hoch(b) < 0.3 * h;

  // Was über oder unter einem Bruchstrich steht, liegt auf keiner Zeile. Es wandert nur mit dem Strich mit
  const spalt = (q: Kiste, b: Kiste): number => (q[3] + q[1] < b[1] + b[3] ? b[1] - q[3] : q[1] - b[3]);
  const imBereich = (q: Kiste, b: Kiste): boolean => xm(q) > b[0] - 0.1 * h && xm(q) < b[2] + 0.1 * h && spalt(q, b) > -0.2 * h && spalt(q, b) < 0.9 * h;
  const brueche = k.map((_, i) => i).filter((i) => flach(k[i]) && breit(k[i]) > 0.6 * h && [-1, 1].every((s) => k.some((q) => !flach(q) && imBereich(q, k[i]) && Math.sign(q[1] + q[3] - k[i][1] - k[i][3]) === s)));
  const bruchVon = new Map<number, number>();
  for (const b of [...brueche].sort((a, c) => breit(k[c]) - breit(k[a]))) 
    for (const [i, q] of k.entries()) if (i !== b && breit(q) < breit(k[b]) + 0.2 * h && imBereich(q, k[b]) && bruchVon.get(b) !== i) bruchVon.set(i, b);

  // Was daran hängt, gehört dazu, zum Beispiel der obere Strich vom F
  for (let mal = 0; mal < 2; mal++)
    k.forEach((q, i) => {
      if (bruchVon.has(i) || brueche.includes(i)) return;
      const j = [...bruchVon.keys()].find((o) => xm(q) > k[bruchVon.get(o)!][0] - 0.2 * h && xm(q) < k[bruchVon.get(o)!][2] + 0.2 * h && naehe(striche[o].p, striche[i].p) < 0.22 * h);
      if (j !== undefined) bruchVon.set(i, bruchVon.get(j)!);
    });

  // Zeilen: was sich in der Höhe weit genug überdeckt. Punkte kommen danach zu der Zeile, über der sie schweben
  const punkt = (b: Kiste): boolean => hoch(b) < 0.3 * h && breit(b) < 0.3 * h;
  const reihen: number[][] = [];
  for (const i of k.map((_, i) => i).filter((i) => !bruchVon.has(i) && !brueche.includes(i) && !punkt(k[i])).sort((a, b) => k[a][0] - k[b][0])) {
    const z = reihen.find((q) => {
      const nah = q.slice(-6).map((j) => k[j]);
      const [o, u] = [Math.min(...nah.map((b) => b[1])), Math.max(...nah.map((b) => b[3]))];
      return Math.min(u, k[i][3]) - Math.max(o, k[i][1]) > 0.3 * Math.min(hoch(k[i]), h) - 0.1 * h && k[i][0] - Math.max(...nah.map((b) => b[2])) < 6 * h;
    });
    if (z) z.push(i);
    else reihen.push([i]);
  }

  k.forEach((q, i) => {
    if (!punkt(q) || bruchVon.has(i)) return;
    const weit = (z: number[]): number => Math.min(...z.map((j) => Math.max(k[j][0] - xm(q), xm(q) - k[j][2], 0) + Math.max(k[j][1] - q[3], q[1] - k[j][3], 0)));
    const z = [...reihen].sort((a, b) => weit(a) - weit(b))[0];
    if (z && weit(z) < 1.2 * h) z.push(i);
  });

  const aus = [...striche];
  const setze = (i: number, x: number, y: number, mal: number, dy: (x: number) => number): void => {
    const p = beruhige(striche[i].p, 2);
    for (let j = 0; j < p.length; j += 3) {
      const alt = p[j];
      p[j] = Math.round((x + (alt - x) * mal) * 100) / 100;
      p[j + 1] = Math.round((y + (p[j + 1] - y) * mal + dy(alt)) * 100) / 100;
    }
    aus[i] = { ...striche[i], p, glatt: true };
  };

  const zeilen: Zeile[] = reihen.map((z) => {
    const zeichen = buchstaben(z, k, striche, h);
    const steht = zeichen.filter((q) => hoch(q.b) > 0.45 * h && hoch(q.b) < 1.9 * h && !q.i.every((i) => flach(k[i])));
    const x0 = zeichen[0].b[0];
    if (!steht.length) return { zeichen, x0, m: 0, grund: Number.NaN, schub: 0 };
    // Steigung: der mittlere Wert aus allen Paaren, damit ein g nichts verzieht
    const steig = steht.flatMap((a, i) => steht.slice(i + 1).flatMap((b) => (xm(b.b) - xm(a.b) > 2 * h ? [(b.b[3] - a.b[3]) / (xm(b.b) - xm(a.b))] : [])));
    const grundBei = (m: number): number => mitte(steht.map((q) => q.b[3] - m * (xm(q.b) - x0)));
    const daneben = (m: number): number => mitte(steht.map((q) => Math.abs(q.b[3] - m * (xm(q.b) - x0) - grundBei(m))));
    // Schief ist eine Zeile nur, wenn die Buchstaben auf der schiefen Linie wirklich besser stehen
    const wahl = mitte(steig);
    const laenge = zeichen[zeichen.length - 1].b[2] - x0;
    const m = steht.length > 3 && Math.abs(wahl) < 0.25 && Math.abs(wahl) * laenge > 0.2 * h && daneben(wahl) < (steht.length > 6 ? 0.8 : 0.5) * daneben(0) ? wahl : 0;
    return { zeichen, x0, m, grund: grundBei(m), schub: 0 };
  });

  // Auf die Linie, aber nur, wenn die Zeilen dabei so weit auseinander bleiben, wie sie waren
  const sortiert = zeilen.filter((z) => Number.isFinite(z.grund)).sort((a, b) => a.grund - b.grund);
  for (const z of sortiert) {
    const d = Math.round(z.grund / KARO) * KARO - 1.5 - z.grund;
    z.schub = Math.abs(d) < 0.45 * KARO ? d : 0;
  }
  sortiert.forEach((z, i) => {
    const vor = sortiert[i - 1];
    if (vor && z.grund - vor.grund > 0.5 * h && z.schub - vor.schub < -0.35 * h) z.schub = vor.schub;
  });

  for (const { zeichen, x0, m, grund, schub } of zeilen) {
    if (!Number.isFinite(grund)) continue;
    const steht = zeichen.filter((q) => hoch(q.b) > 0.45 * h && hoch(q.b) < 1.9 * h && !q.i.every((i) => flach(k[i])));
    const rest = (q: Zeichen): number => q.b[3] - m * (xm(q.b) - x0) - grund;
    // Lange Zeilen schwanken: Verglichen wird mit den Nachbarn, geschoben auf die gemeinsame Linie
    const lokal = (q: Zeichen): number => (steht.length < 9 ? 0 : klemme(mitte([...steht].sort((a, b) => Math.abs(xm(a.b) - xm(q.b)) - Math.abs(xm(b.b) - xm(q.b))).slice(0, 7).map(rest)), 0.5 * h));
    const ueblich = mitte(steht.map((q) => hoch(q.b)));
    // Kleines, das tiefer oder höher sitzt, ist ein Index oder eine Hochzahl und bleibt so
    const auf = steht.filter((q) => Math.abs(rest(q) - lokal(q)) < (hoch(q.b) < 0.75 * ueblich ? (steht.length < 9 ? 0.15 : 0.3) : steht.length < 9 ? 0.32 : 0.45) * h);
    const hoehen = auf.map((q) => hoch(q.b)).sort((a, b) => a - b);
    const [unten, oben] = [hoehen[Math.floor(hoehen.length * 0.15)], hoehen[Math.floor(hoehen.length * 0.85)]];
    // Kleine und große Buchstaben für sich
    const gruppe = (v: number): number[] => (oben > 1.32 * unten ? hoehen.filter((q) => q > Math.sqrt(unten * oben) === v > Math.sqrt(unten * oben)) : hoehen);
    let letzte = 0;
    for (const q of zeichen) {
      const drauf = auf.includes(q) || (hoch(q.b) < 0.3 * h && breit(q.b) < 0.3 * h && Math.abs(rest(q) - lokal(q)) < 0.25 * h);
      const eigen = drauf ? -lokal(q) - 0.85 * (rest(q) - lokal(q)) : hoch(q.b) < 0.75 * ueblich ? letzte : -lokal(q);
      if (drauf) letzte = eigen;
      const soll = hoehen.length > 3 && auf.includes(q) ? mitte(gruppe(hoch(q.b))) / hoch(q.b) : 1;
      // Mehr als ein Drittel daneben war Absicht
      const mal = soll > 0.68 && soll < 1.45 ? 1 + 0.8 * (soll - 1) : 1;
      for (const i of q.i) setze(i, xm(q.b), q.b[3], mal, (x) => eigen + schub - m * (x - x0));
    }
  }

  // Brüche rücken als Ganzes mit der Zeile, in der ihr Strich steht
  const zeileZu = (b: number, tiefe = 0): Zeile | undefined => {
    const aussen = bruchVon.get(b);
    if (aussen !== undefined && tiefe < 4) return zeileZu(aussen, tiefe + 1);
    const y = (k[b][1] + k[b][3]) / 2;
    const weit = (z: Zeile): number => Math.min(...z.zeichen.filter((q) => q.b[1] - 0.4 * h < y && q.b[3] + 0.4 * h > y).map((q) => Math.max(q.b[0] - k[b][2], k[b][0] - q.b[2], 0)));
    return zeilen.filter((z) => Number.isFinite(z.grund) && weit(z) < 4 * h).sort((a, c) => weit(a) - weit(c))[0];
  };
  for (const i of new Set([...brueche, ...bruchVon.keys()])) {
    const z = zeileZu(brueche.includes(i) && !bruchVon.has(i) ? i : bruchVon.get(i)!);
    setze(i, 0, 0, 1, (x) => (z ? z.schub - z.m * (x - z.x0) : 0));
  }
  return aus;
}

/** Verfeinert alles Geschriebene einer Seite, Rand und Notizen für sich. Zeichnungen und ihre Beschriftung bleiben, wie sie sind. */
export function verfeinereSeite(dinge: readonly Ding[]): Ding[] {
  const alle = dinge.filter((d): d is Strich => d.t === 's' && d.mit !== 'marker' && !d.frage).map((d) => ({ d, k: spanne(d) as Kiste }));
  const h = mitte(alle.map((q) => hoch(q.k)).filter((v) => v > 6)) || 20;
  const gross = alle.filter((q) => hoch(q.k) > 3.4 * h || (breit(q.k) > 9 * h && hoch(q.k) > 0.8 * h)).map((q) => q.k);
  const text = alle.filter(({ k }) => !gross.some((g) => xm(k) > g[0] - h && xm(k) < g[2] + h && (k[1] + k[3]) / 2 > g[1] - h && (k[1] + k[3]) / 2 < g[3] + h));
  const neu = new Map<Ding, Ding>();
  for (const links of [true, false]) {
    const teil = text.filter((q) => xm(q.k) < RAND === links).map((q) => q.d);
    if (teil.length) for (const [i, s] of begradige(teil).entries()) neu.set(teil[i], s);
  }
  return dinge.map((d) => neu.get(d) ?? d);
}
