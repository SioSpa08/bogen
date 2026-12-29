import { clamp, lerp, mod, type Pen, RAD } from './pen';

/**
 * Himmelskörper als echte Kugeln: Jeder Bildpunkt wird auf die Kugel gerechnet, beleuchtet und
 * aus einer Karte eingefärbt. Die Karten entstehen einmal beim ersten Gebrauch, es wird nichts geladen.
 */
type Rgb = readonly [number, number, number];
export type World = 'erde' | 'mond' | 'mars' | 'jupiter' | 'fels' | 'eis' | 'stern';

const TW = 640;
const TH = 320;

/** Umrisse der Landmassen als Länge, Breite in Grad, stark vereinfacht. */
const LANDS: readonly string[] = [
  '-17,15 -16,21 -13,27 -9,32 -6,35.5 0,36 10,37 11,33.5 20,31 25,32 32,31 35,27 37,21 43,12 51,12 48,5 41,-2 40,-10 40,-16 35,-20 35,-25 32,-28 28,-33 20,-35 18,-33 15,-27 12,-17 13,-8 9,-1 9,4 4,6 -4,5 -8,4.5 -13,8',
  '44,-25 47,-25 50,-15 49,-12 44,-17 43,-22',
  '-9,37 -9,43 -2,43.5 -1,46 -4,48 2,51 8,54 8,57 11,56 12,54 20,54.5 24,58 29,60 22,60.5 22,63 25,65.5 21,64.5 17,61 18,59 14,55.5 11,59 5,59 5,62 13,66 20,70 28,71 40,67.5 44,68.5 55,68.5 68,69 73,72 82,73 95,76 105,78 113,74 130,71 140,73 160,70 180,69 190,66 178,62.5 163,60 162,56 157,51 155,58 143,59.5 136,54 141,52 140,47 131,43 128,40 129.5,36 126.5,34.5 126,38 121,39.5 118,39 122,37 119.5,35 122,31 120,26 114,22 108,21.5 106,18 109,13 105,9 102,13 100,13 99,9 104,1.5 101,3 98,9 98,16 94,16 91,22.5 87,21.5 80,15 80,11 77.5,8 74,14 72.5,20 70,21 67,25 57,26 54,27 50,30 48,30 51,25 56,24 60,22.5 55,17 45,13 43,13 42,17 39,21 35,28 34.5,31.5 36,36.5 30,36.5 27,37 26,40 30,41 36,41.5 41.5,41.5 38,45 39,47 35,46 33,45 31,46.5 28,43 29,41 24,40.5 24,38 22,36.5 19.5,41 13.5,45.5 13,43.5 18.5,40 16,38 15,41 10,44 6,43 3,42.5 0,40 -2,37 -5.5,36',
  '-5,50 1,51 1.5,53 -2,56 -2,58 -5,58.5 -6,56 -3,54 -5,52', '-10,52 -6,52 -6,55 -9,54.5', '-24,65.5 -18,66.5 -14,65 -19,63.4 -22,64',
  '130,31 131,34 136,35.5 140,39 141,43 145,44 143,42 141,38 140,35 135,33.5',
  '-168,66 -162,70 -156,71 -140,70 -125,70 -115,68 -100,68 -94,72 -82,69 -86,66.5 -94,61 -94,58.5 -85,55.5 -82,53 -79,51.5 -79,55 -77,60 -78,62.5 -70,61 -65,59 -61,56 -56,52 -60,50 -66,50 -65,47.5 -60,46 -66,44 -70,43 -70,41.5 -74,40 -76,36 -81,31.5 -80,26 -82,28 -84,30 -90,29.5 -94,29.5 -97.5,26 -97,21 -94,18 -90.5,21 -87,21 -88,16 -83.5,15 -83,10 -79,9 -77.5,8 -80,7.5 -85,10 -88,13 -95,16 -105,20 -107,24 -112,30 -114.5,31.5 -110,23.5 -115,29 -117,33 -121,35 -124,40 -124,47 -128,51 -134,58 -145,60.5 -152,59.5 -158,56.5 -164,55 -157,58.5 -165,61 -161,64.5',
  '-73,78 -60,82 -32,83.5 -18,80 -20,74 -25,70 -40,65 -44,60 -50,62 -54,68 -58,75', '-62,66 -66,62.5 -78,65 -73,68 -88,72 -80,73.7 -70,71', '-90,77 -78,76.5 -62,82.5 -90,82', '-117,73 -105,73 -102,69 -115,69',
  '-77,8 -72,12 -62,10.5 -52,5 -50,0 -44,-2.5 -35,-6 -35,-9 -39,-13 -39,-18 -41,-22 -48,-26 -49,-29 -53,-34 -57,-36 -57.5,-38 -62,-39 -65,-42 -67,-46 -66,-48 -69,-52 -66,-55 -71,-54 -75,-50 -74,-44 -73,-37 -71,-30 -70,-18.5 -76,-14 -81,-5 -80,0 -77.5,3',
  '114,-22 113.5,-26 115.5,-32 118,-35 124,-33.5 131,-31.5 136,-35 138,-34 141,-38.5 147,-38.5 150,-37 153,-30 153,-25 146,-19 142.5,-11 141,-16.5 136,-12 131,-12 126,-14 122,-18', '145,-41 148,-41 147,-43.5',
  '173,-35 178,-38 175,-41.5 173,-39', '172.5,-41 174,-42 169,-46.5 166.5,-45.5', '109,1 114,4 117,7 119,5 118,1 116,-4 110,-3', '95,5.5 99,3 104,-2 106,-6 102,-4 98,1', '105,-6.5 114,-7.5 114,-8.5 106,-7.5', '131,-1 141,-2.5 147,-6 150,-10.5 143,-8.5 138,-8 133,-4', '120,-5 121,-1 125,1 121,1 119,-3', '121,18 122,14 126,7 122,8 120,15', '-85,22 -77,20 -75,20 -80,23', '-74,18.5 -69,18.5 -70,20 -73,20',
  '-180,-78 -150,-77 -120,-74 -100,-72 -75,-73 -62,-65 -58,-64 -62,-74 -40,-78 -20,-73 0,-70 30,-69 50,-66.5 80,-68 110,-66 140,-66.5 165,-71 165,-78 180,-78 180,-90 -180,-90',
];
const CASPIAN = '47,45 52,46.5 53,42 54,37 49,37.5 49,41';

const hash = (x: number, y: number, z: number): number => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
function noise(x: number, y: number, z: number): number {
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const [u, v, w] = [x - i, y - j, z - k].map((t) => t * t * (3 - 2 * t));
  const e = (a: number, b: number) => lerp(hash(i, j + a, k + b), hash(i + 1, j + a, k + b), u);
  return lerp(lerp(e(0, 0), e(1, 0), v), lerp(e(0, 1), e(1, 1), v), w);
}
/** Mehrere Rauschschichten übereinander, 0..1. */
function fbm(x: number, y: number, z: number, oct = 5): number {
  let [s, a, n] = [0, 0.5, 0];
  for (let i = 0; i < oct; i++) {
    s += a * noise(x, y, z);
    n += a;
    a *= 0.52;
    x = x * 2.03 + 7.1;
    y = y * 2.03 + 3.7;
    z = z * 2.03 + 1.9;
  }
  return s / n;
}
const mixc = (a: Rgb, b: Rgb, t: number): Rgb => {
  const q = clamp(t, 0, 1);
  return [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q];
};
const step = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

function landMask(): Uint8ClampedArray {
  const c = document.createElement('canvas');
  c.width = TW;
  c.height = TH;
  const x = c.getContext('2d');
  if (!x) return new Uint8ClampedArray(TW * TH * 4);
  const poly = (src: string, shift: number) => {
    x.beginPath();
    for (const p of src.split(' ')) {
      const [lon, lat] = p.split(',').map(Number);
      x.lineTo(((lon + 180 + shift) / 360) * TW, ((90 - lat) / 180) * TH);
    }
    x.closePath();
    x.fill();
  };
  x.filter = 'blur(1.1px)';
  x.fillStyle = '#fff';
  for (const l of LANDS) for (const s of [0, -360]) poly(l, s);
  x.fillStyle = '#000';
  poly(CASPIAN, 0);
  return x.getImageData(0, 0, TW, TH).data;
}

const maps = new Map<World, Uint8ClampedArray>();
function mapOf(w: World): Uint8ClampedArray {
  const hit = maps.get(w);
  if (hit) return hit;
  const out = new Uint8ClampedArray(TW * TH * 4);
  const land = w === 'erde' ? landMask() : null;
  const craters = w === 'mond' || w === 'fels' ? Array.from({ length: 190 }, (_, i) => {
    const z = 2 * hash(i, 5, 1) - 1;
    const a = hash(i, 9, 2) * Math.PI * 2;
    const q = Math.sqrt(1 - z * z);
    return [q * Math.cos(a), z, q * Math.sin(a), 0.03 + 0.15 * hash(i, 3, 7) ** 5 + 0.03 * hash(i, 1, 4)] as const;
  }) : [];
  for (let j = 0; j < TH; j++) {
    const lat = (90 - ((j + 0.5) / TH) * 180) * RAD;
    const [cy, sy] = [Math.cos(lat), Math.sin(lat)];
    for (let i = 0; i < TW; i++) {
      const lon = ((i + 0.5) / TW) * Math.PI * 2 - Math.PI;
      const [X, Y, Z] = [cy * Math.cos(lon), sy, cy * Math.sin(lon)];
      const q = (j * TW + i) * 4;
      let c: Rgb;
      let a = 255;
      if (land) {
        const wob = 5;
        const di = Math.round((fbm(X * 7, Y * 7, Z * 7, 3) - 0.5) * wob * 2);
        const dj = Math.round((fbm(X * 7 + 9, Y * 7, Z * 7, 3) - 0.5) * wob * 2);
        const m = land[(clamp(j + dj, 0, TH - 1) * TW + mod(i + di, TW)) * 4] / 255;
        const t = fbm(X * 4, Y * 4, Z * 4);
        const L = Math.abs(lat / RAD);
        const sea = mixc([10, 42, 92], [26, 92, 146], t * 1.1 + 1.6 * step(0.02, 0.5, m));
        let ground = mixc([44, 92, 46], [104, 128, 66], t * 1.3 - 0.1);
        ground = mixc(ground, [203, 174, 120], step(9, 17, L) * (1 - step(29, 38, L)) * step(0.3, 0.52, t + (lon > -0.4 && lon < 1.3 && lat > 0 ? 0.24 : -0.02)));
        ground = mixc(ground, [122, 118, 92], step(50, 66, L) * 0.7);
        ground = mixc(ground, [240, 245, 249], step(62, 74, L + (t - 0.5) * 16 + (lon < -0.35 && lon > -1.25 && lat > 1 ? 12 : 0)));
        c = mixc(sea, ground, step(0.42, 0.56, m));
        c = mixc(c, [238, 244, 249], step(76, 82, L + (t - 0.5) * 10));
        // Wolken liegen im Alphakanal, damit sie weiß bleiben und Schatten werfen können
        const f = fbm(X * 2.6 + 3 * t, Y * 5.2, Z * 2.6 + 2 * t, 6);
        a = 255 - Math.round(230 * step(0.52, 0.72, f));
      } else if (w === 'mond' || w === 'fels') {
        const t = fbm(X * 5, Y * 5, Z * 5);
        const mare = step(0.5, 0.6, fbm(X * 1.6 + 4, Y * 1.6, Z * 1.6, 3));
        const base: Rgb = w === 'mond' ? [186, 184, 178] : [166, 138, 112];
        let v = 0.72 + 0.4 * (t - 0.3) - 0.3 * mare;
        for (const [a1, b1, c1, r] of craters) {
          const d = Math.sqrt((X - a1) ** 2 + (Y - b1) ** 2 + (Z - c1) ** 2) / r;
          if (d < 1.25) v += d < 0.8 ? -0.14 : 0.16 * (1 - Math.abs(d - 1) / 0.25);
        }
        c = [base[0] * v, base[1] * v, base[2] * v];
      } else if (w === 'mars') {
        const t = fbm(X * 3, Y * 3, Z * 3);
        c = mixc([206, 116, 68], [118, 66, 46], step(0.46, 0.66, t) * 0.85);
        c = mixc(c, [228, 158, 108], step(0.5, 0.7, fbm(X * 6 + 5, Y * 6, Z * 6)) * 0.6);
        c = mixc(c, [244, 240, 236], step(76, 82, Math.abs(lat / RAD) + (t - 0.5) * 9));
      } else if (w === 'jupiter') {
        const s = Y * 9.5 + 0.55 * (fbm(X * 3, Y * 14, Z * 3, 4) - 0.5) * 2;
        const t = 0.5 + 0.5 * Math.sin(s * 2.1) * Math.cos(s * 0.7);
        c = mixc([232, 214, 186], [172, 112, 74], step(0.45, 0.8, t));
        c = mixc(c, [248, 240, 226], step(0.6, 0.8, fbm(X * 4, Y * 26, Z * 4, 3)) * 0.5);
        const d = Math.hypot((lon - 0.6) * 1.0, (lat + 0.38) * 2.2);
        c = mixc(c, [186, 78, 52], 1 - step(0.12, 0.2, d));
      } else if (w === 'eis') {
        const t = fbm(X * 3, Y * 6, Z * 3);
        c = mixc([92, 156, 206], [196, 226, 242], t * 1.4 - 0.2);
      } else {
        // Sternoberfläche als Helligkeit, die Farbe kommt aus der Temperatur
        const t = fbm(X * 11, Y * 11, Z * 11, 4);
        const spot = step(0.73, 0.8, fbm(X * 5.2 + 2, Y * 7, Z * 5.2, 3)) * (Math.abs(lat) < 0.6 ? 1 : 0);
        const v = 255 * clamp(0.9 + 0.26 * (t - 0.5) - 0.24 * spot, 0, 1);
        c = [v, v, v];
      }
      out[q] = c[0];
      out[q + 1] = c[1];
      out[q + 2] = c[2];
      out[q + 3] = a;
    }
  }
  maps.set(w, out);
  return out;
}

const shots = new Map<string, HTMLCanvasElement>();
/** Fertige Bilder merken, damit ruhende Kugeln nichts kosten. */
export function remember(key: string, n: number, m: number, draw: (img: ImageData) => void): HTMLCanvasElement | null {
  // „live…“ wird bei jedem Bild neu gerechnet und benutzt immer dieselbe Fläche
  const live = key.startsWith('live');
  const hit = shots.get(key);
  if (hit && live) {
    const x = hit.getContext('2d');
    if (!x) return null;
    if (hit.width !== n) hit.width = n;
    if (hit.height !== m) hit.height = m;
    const img = x.createImageData(n, m);
    draw(img);
    x.putImageData(img, 0, 0);
    return hit;
  }
  if (hit) {
    shots.delete(key);
    shots.set(key, hit);
    return hit;
  }
  let c: HTMLCanvasElement | undefined;
  if (shots.size > 28) {
    const [k, old] = shots.entries().next().value as [string, HTMLCanvasElement];
    shots.delete(k);
    c = old;
  }
  c ??= document.createElement('canvas');
  c.width = n;
  c.height = m;
  const x = c.getContext('2d');
  if (!x) return null;
  const img = x.createImageData(n, m);
  draw(img);
  x.putImageData(img, 0, 0);
  shots.set(key, c);
  return c;
}

export interface GlobeOpts {
  /** Drehung um die eigene Achse in Grad */
  rot?: number;
  /** Richtung zum Licht in der Bildebene, Grad gegen den Uhrzeigersinn */
  lit?: number;
  /** Wie weit das Licht von vorn kommt: 0 = genau von der Seite, 1 = von vorn */
  front?: number;
  tilt?: number;
  /** Farbe des Sterns */
  tint?: `#${string}`;
  night?: number;
}

export function globe(g: Pen, x: number, y: number, r: number, w: World, o: GlobeOpts = {}): void {
  const n = Math.round(clamp(2 * r * g.k * Math.min(2, g.frame.dpr), 8, 460));
  const rot = Math.round((o.rot ?? 0) * 2) / 2;
  const lit = Math.round(o.lit ?? 140);
  const front = o.front ?? 0.45;
  const tilt = Math.round(o.tilt ?? 0);
  const key = `${w}|${n}|${mod(rot, 360)}|${lit}|${front.toFixed(2)}|${tilt}|${o.tint ?? ''}|${o.night ?? 0}`;
  const pic = remember(key, n, n, (img) => {
    const map = mapOf(w);
    const f = Math.sqrt(1 - Math.min(1, front) ** 2);
    const [lx, ly, lz] = [Math.cos(lit * RAD) * f, Math.sin(lit * RAD) * f, front];
    const [ct, st] = [Math.cos(tilt * RAD), Math.sin(tilt * RAD)];
    const tint: Rgb = o.tint ? [Number.parseInt(o.tint.slice(1, 3), 16), Number.parseInt(o.tint.slice(3, 5), 16), Number.parseInt(o.tint.slice(5, 7), 16)] : [255, 200, 90];
    const dark = o.night ?? 0.05;
    const d = img.data;
    for (let j = 0, q = 0; j < n; j++) {
      const ny = 1 - (2 * (j + 0.5)) / n;
      for (let i = 0; i < n; i++, q += 4) {
        const nx = (2 * (i + 0.5)) / n - 1;
        const rr = nx * nx + ny * ny;
        if (rr > 1) continue;
        const nz = Math.sqrt(1 - rr);
        const [X, Y] = [nx * ct + ny * st, -nx * st + ny * ct];
        const u = mod((Math.atan2(X, nz) / (Math.PI * 2) + 0.5 + rot / 360) * TW - 0.5, TW);
        const v = clamp((0.5 - Math.asin(clamp(Y, -1, 1)) / Math.PI) * TH - 0.5, 0, TH - 1.001);
        const [i0, j0] = [Math.floor(u), Math.floor(v)];
        const [fu, fv] = [u - i0, v - j0];
        const p0 = (j0 * TW + i0) * 4;
        const p1 = (j0 * TW + ((i0 + 1) % TW)) * 4;
        const s = (ch: number) => (map[p0 + ch] * (1 - fu) + map[p1 + ch] * fu) * (1 - fv) + (map[p0 + TW * 4 + ch] * (1 - fu) + map[p1 + TW * 4 + ch] * fu) * fv;
        let [R, G, B] = [s(0), s(1), s(2)];
        const edge = clamp((1 - Math.sqrt(rr)) * n * 0.5, 0, 1);
        if (w === 'stern') {
          // Randverdunkelung: am Rand schaut man in kühlere, höhere Schichten
          const mu = 0.4 + 0.6 * nz;
          const b = (R / 255) * mu;
          const white = clamp((b - 0.45) * 1.25, 0, 0.82);
          R = lerp(tint[0] * clamp(b * 1.25, 0, 1), 255, white);
          G = lerp(tint[1] * clamp(b * 1.15, 0, 1), 255, white);
          B = lerp(tint[2] * clamp(b * 1.05, 0, 1), 250, white);
        } else {
          const lam = nx * lx + ny * ly + nz * lz;
          const day = step(-0.08, 0.28, lam) * (0.35 + 0.72 * Math.max(0, lam));
          if (w === 'erde') {
            const cl = 1 - s(3) / 255;
            const wet = B > R * 1.35 ? 1 : 0;
            // Sonnenreflex auf dem Meer
            const h = Math.max(0, (nx * lx + ny * ly + nz * (lz + 1)) / Math.sqrt(lx * lx + ly * ly + (lz + 1) ** 2));
            const sp = wet * 150 * h ** 48 * (1 - cl);
            R = lerp(R, 250, cl) + sp;
            G = lerp(G, 251, cl) + sp;
            B = lerp(B, 253, cl) + sp * 0.9;
            const rim = (1 - nz) ** 2.6;
            const k = day + dark;
            R = R * k + 96 * rim * day;
            G = G * k + 158 * rim * day;
            B = B * k + 236 * rim * day + 10 * dark;
          } else {
            const k = day * 1.02 + dark;
            R *= k;
            G *= k;
            B *= k;
          }
        }
        d[q] = R;
        d[q + 1] = G;
        d[q + 2] = B;
        d[q + 3] = 255 * edge;
      }
    }
  });
  if (!pic) return;
  if (w === 'erde' && !g.print) g.glow(x, y, r * 1.16, '#5FB2FF', 0.5);
  g.ctx.imageSmoothingEnabled = true;
  g.ctx.drawImage(pic, g.X(x - r), g.Y(y + r), 2 * r * g.k, 2 * r * g.k);
}

/** Farbe, in der ein Körper dieser Temperatur glüht (Kelvin). */
export function glowColor(T: number): `#${string}` {
  const t = clamp(T, 1000, 40000) / 100;
  const R = t <= 66 ? 255 : 329.7 * (t - 60) ** -0.1332;
  const G = t <= 66 ? 99.47 * Math.log(t) - 161.1 : 288.1 * (t - 60) ** -0.0755;
  const B = t >= 66 ? 255 : t <= 19 ? 0 : 138.5 * Math.log(t - 10) - 305;
  return `#${[R, G, B].map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('')}`;
}
