import { duenne } from './proben';
import type { Glyphe } from './schrift';

/**
 * Macht aus der vorgeschriebenen Schrift eine gleichmäßige: Jeder Buchstabe bekommt dieselbe Größe und steht auf derselben
 * Linie, egal wie groß er ins Feld geschrieben wurde. Zittern wird geglättet, Ecken und Formen bleiben die eigenen.
 * Die Vorlage selbst wird dabei nie verändert, sie bleibt gespeichert, wie sie geschrieben wurde.
 */
const LINIE = 9;
const MIT_PUNKTEN = 'ijäöüÄÖÜ';
const MIT_UNTERLAENGE = 'gjpqyβημρφψγ';
const OHNE_UNTERLAENGE = 'abcdehiklmnorstuvwxäöüABCDEFGHIKLMNOPRSTUVWXYZÄÖÜ023456789';

interface Kiste {
  l: number;
  r: number;
  o: number;
  u: number;
}
function kiste(zuege: readonly number[][]): Kiste {
  const k = { l: Infinity, r: -Infinity, o: Infinity, u: -Infinity };
  for (const q of zuege)
    for (let i = 0; i < q.length; i += 2) {
      k.l = Math.min(k.l, q[i]);
      k.r = Math.max(k.r, q[i]);
      k.o = Math.min(k.o, q[i + 1]);
      k.u = Math.max(k.u, q[i + 1]);
    }
  return k;
}
const hoch = (k: Kiste): number => k.u - k.o;
const breit = (k: Kiste): number => k.r - k.l;
const mitte = (zahlen: number[]): number => [...zahlen].sort((a, b) => a - b)[Math.floor(zahlen.length / 2)];
const klemme = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

/** Trennt die Punkte über i, j und den Umlauten vom Buchstaben darunter. */
function teile(zeichen: string, zuege: readonly number[][]): { rumpf: number[][]; punkte: number[][] } {
  if (!MIT_PUNKTEN.includes(zeichen) || zuege.length < 2) return { rumpf: [...zuege], punkte: [] };
  const haupt = [...zuege].sort((a, b) => hoch(kiste([b])) - hoch(kiste([a])))[0];
  const oben = kiste([haupt]);
  const punkte = zuege.filter((q) => q !== haupt && kiste([q]).u < oben.o + 0.12 * hoch(oben));
  return { rumpf: zuege.filter((q) => !punkte.includes(q)), punkte };
}

/** Verteilt die Punkte gleichmäßig auf den Strich. */
function gleichmaessig(q: readonly number[], abstand: number): Array<[number, number]> {
  const P: Array<[number, number]> = [];
  for (let i = 0; i < q.length; i += 2) if (!P.length || Math.hypot(q[i] - P[P.length - 1][0], q[i + 1] - P[P.length - 1][1]) > 1e-6) P.push([q[i], q[i + 1]]);
  const aus: Array<[number, number]> = [P[0]];
  for (let i = 1; i < P.length; i++) {
    const [[ax, ay], [bx, by]] = [P[i - 1], P[i]];
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / abstand));
    for (let j = 1; j <= n; j++) aus.push([ax + ((bx - ax) * j) / n, ay + ((by - ay) * j) / n]);
  }
  return aus;
}

/** Mittelt jeden Punkt mit seinen Nachbarn. Anfang, Ende und scharfe Ecken bleiben stehen. */
export function glaette(q: readonly number[], abstand = 0.5, weite = 1.7): number[] {
  const P = gleichmaessig(q, abstand);
  if (P.length < 4) return P.flat();
  // Eine Ecke ist, wo der Strich als Ganzes abknickt. Verglichen wird mit der Mitte der nächsten Punkte, sonst zählt Zittern mit
  const weit = Math.round(4 / abstand);
  const richtung = (i: number, s: 1 | -1): [number, number] => {
    let [x, y] = [0, 0];
    for (let d = 1; d <= weit && P[i + s * d]; d++) {
      x += P[i + s * d][0] - P[i][0];
      y += P[i + s * d][1] - P[i][1];
    }
    const l = Math.hypot(x, y) || 1;
    return [x / l, y / l];
  };
  const knick = P.map((_, i) => {
    const [a, b] = [richtung(i, -1), richtung(i, 1)];
    return a[0] * b[0] + a[1] * b[1];
  });
  const grenzen = [0];
  for (let i = 3; i < P.length - 3; i++) {
    if (knick[i] > -0.25 && knick.slice(Math.max(0, i - weit), i + weit + 1).every((k) => k <= knick[i])) grenzen.push(i);
  }
  grenzen.push(P.length - 1);
  const aus: number[] = [...P[0]];
  for (let g = 1; g < grenzen.length; g++) {
    const [von, bis] = [grenzen[g - 1], grenzen[g]];
    for (let j = von + 1; j <= bis; j++) {
      // Zu den Enden hin wird das Fenster schmaler, sonst schrumpft der Strich
      const r = Math.min(Math.ceil((2.2 * weite) / abstand), j - von, bis - j);
      let [x, y, summe] = [0, 0, 0];
      for (let d = -r; d <= r; d++) {
        const w = Math.exp(-0.5 * ((d * abstand) / weite) ** 2);
        x += w * P[j + d][0];
        y += w * P[j + d][1];
        summe += w;
      }
      aus.push(x / summe, y / summe);
    }
  }
  return aus;
}

export function verfeinere(proben: Readonly<Record<string, readonly Glyphe[]>>, vorlage: ReadonlyMap<string, Glyphe>): Map<string, Glyphe[]> {
  // Nicht jeder setzt die Buchstaben genau auf die gedruckte Linie
  const unten = Object.entries(proben).flatMap(([c, alle]) => (OHNE_UNTERLAENGE.includes(c) ? alle.map((g) => kiste(g.zuege).u) : []));
  const linie = unten.length > 4 ? klemme(mitte(unten), LINIE - 4, LINIE + 4) : LINIE;
  const aus = new Map<string, Glyphe[]>();
  for (const [c, alle] of Object.entries(proben)) {
    const muster = vorlage.get(c);
    if (alle.length) aus.set(c, muster ? lesbare(alle.map((g) => passeAn(c, g, muster, linie)), muster) : [...alle]);
  }
  // Alle Buchstaben neigen sich gleich, so wie die meisten es von Hand tun
  const neigungen = [...aus].flatMap(([c, alle]) => (AUFRECHT.includes(c) ? alle.map((g) => neigung(g)).filter((n) => n !== null) : []));
  if (neigungen.length > 8) {
    const soll = klemme(mitte(neigungen), -0.3, 0.3);
    for (const [c, alle] of aus)
      if (AUFRECHT.includes(c))
        aus.set(c, alle.map((g) => {
          const n = neigung(g);
          return n === null ? g : schere(g, klemme(0.8 * (soll - n), -0.22, 0.22));
        }));
  }
  return aus;
}

/** Buchstaben mit einem senkrechten Strich, an dem man die Neigung ablesen kann. */
const AUFRECHT = 'bdfhiklmnprtuBDEFHIKLNPRT';
/** Wie weit die senkrechten Striche je Höhe zur Seite laufen. `null`, wenn keiner da ist. */
function neigung(g: Glyphe): number | null {
  let [quer, laengs] = [0, 0];
  for (const q of g.zuege) {
    const p = gleichmaessig(q, 1.5);
    for (let i = 1; i < p.length; i++) {
      const [dx, dy] = [p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]];
      if (Math.abs(dx) > 0.7 * Math.abs(dy)) continue;
      quer += dx * Math.sign(dy);
      laengs += Math.abs(dy);
    }
  }
  return laengs > 9 ? quer / laengs : null;
}
function schere(g: Glyphe, s: number): Glyphe {
  const zuege = g.zuege.map((q) => q.map((v, i) => (i % 2 ? v : v + s * (q[i + 1] - LINIE))));
  const b = kiste(zuege);
  const r = (v: number): number => Math.round(v * 100) / 100;
  return { w: r(Math.max(1, breit(b))), zuege: zuege.map((q) => q.map((v, i) => r(i % 2 ? v : v - b.l))) };
}

/** Wie weit ein Buchstabe im Mittel neben der Vorlage liegt, in beide Richtungen gemessen. */
export function abweichung(g: Glyphe, muster: Glyphe): number {
  const punkte = (q: Glyphe): Array<[number, number]> => q.zuege.flatMap((z) => gleichmaessig(z, 1)).map(([x, y]) => [x - q.w / 2, y]);
  const [a, b] = [punkte(g), punkte(muster)];
  const weg = (von: Array<[number, number]>, zu: Array<[number, number]>): number => von.reduce((n, [x, y]) => n + Math.min(...zu.map(([u, v]) => Math.hypot(u - x, v - y))), 0) / von.length;
  return (weg(a, b) + weg(b, a)) / 2;
}
/** Ist eine Fassung deutlich schlechter zu lesen als die beste, zum Beispiel ein i mit Haken wie beim j, bleibt sie draußen. */
function lesbare(alle: Glyphe[], muster: Glyphe): Glyphe[] {
  if (alle.length < 2) return alle;
  const weit = alle.map((g) => abweichung(g, muster));
  const beste = Math.min(...weit);
  return alle.filter((_, i) => weit[i] < beste * 1.4 + 0.25);
}

function passeAn(c: string, g: Glyphe, muster: Glyphe, linie: number): Glyphe {
  const wir = teile(c, g.zuege);
  const soll = teile(c, muster.zuege);
  const [k, z] = [kiste(wir.rumpf), kiste(soll.rumpf)];
  let mass: number;
  // y wird so verschoben, dass `von` auf `nach` liegt
  let von = (k.o + k.u) / 2;
  let nach = (z.o + z.u) / 2;
  if (hoch(z) >= 10) {
    mass = hoch(z) / Math.max(hoch(k), 1);
    const unterDerLinie = k.u - linie > 3.5;
    const ueber = linie - k.o;
    // Was sich unter die Linie zieht, wird darüber gemessen. So sind „g“ und „a“ oben gleich hoch
    if (unterDerLinie && ueber > 4 && (MIT_UNTERLAENGE.includes(c) || (/[a-zß]/i.test(c) && z.u < LINIE + 2))) {
      mass = (LINIE - z.o) / ueber;
      von = linie;
      nach = LINIE;
    }
  } else mass = Math.max(hoch(z), breit(z)) > 4 ? Math.max(hoch(z), breit(z)) / Math.max(hoch(k), breit(k), 1) : 1;
  mass = klemme(mass, 0.35, 3.5);
  // Sehr schmale und sehr breite Buchstaben rücken ein Stück an die Vorlage heran
  const verhaeltnis = breit(z) > 3 && breit(k) > 1 ? (breit(k) * mass) / breit(z) : 1;
  const quer = mass * (verhaeltnis > 1.15 ? Math.sqrt(1.15 / verhaeltnis) : verhaeltnis < 0.8 ? Math.sqrt(0.8 / verhaeltnis) : 1);
  const xm = (k.l + k.r) / 2;
  const rumpf = wir.rumpf.map((q) => q.map((v, i) => (i % 2 ? nach + (v - von) * mass : (v - xm) * quer)));
  // Unterlängen sind alle ungefähr gleich lang
  if (MIT_UNTERLAENGE.includes(c) && hoch(z) >= 10) {
    const tief = Math.max(...rumpf.flatMap((q) => q.filter((_, i) => i % 2))) - LINIE;
    if (tief > 9.5) for (const q of rumpf) for (let i = 1; i < q.length; i += 2) if (q[i] > LINIE) q[i] = LINIE + ((q[i] - LINIE) * 9.5) / tief;
  }
  // Punkte: gleiche Höhe wie in der Vorlage, seitlich dort, wo man sie hingesetzt hat
  let punkte: number[][] = [];
  if ('äöüÄÖÜ'.includes(c) && soll.punkte.length === 2) {
    // Schnell geschrieben werden die zwei Punkte leicht zu einem Balken, deshalb stehen hier immer zwei
    punkte = soll.punkte.map((q) => q.map((v, i) => (i % 2 ? v : v - (z.l + z.r) / 2)));
  } else if (wir.punkte.length) {
    const [p, q] = [kiste(wir.punkte), kiste(soll.punkte.length ? soll.punkte : wir.punkte)];
    const m = Math.min(mass, 1.6);
    punkte = wir.punkte.map((s) => s.map((v, i) => (i % 2 ? (q.o + q.u) / 2 + (v - (p.o + p.u) / 2) * m : (v - xm) * quer)));
  }
  const alle = [...rumpf, ...punkte].map((q) => (q.length > 4 ? duenne(glaette(q), 0.06) : q));
  const b = kiste(alle);
  const r = (v: number): number => Math.round(v * 100) / 100;
  return { w: r(Math.max(1, breit(b))), zuege: alle.map((q) => q.map((v, i) => r(i % 2 ? v : v - b.l))) };
}
