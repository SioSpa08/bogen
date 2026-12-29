import getStroke from 'perfect-freehand';
import type { Strich } from './typen';

export interface Farben {
  papier: string;
  karo: string;
  punkt: string;
  rand: string;
  text: string;
  neben: string;
  stift: string;
  bleistift: string;
  marker: string;
  korrektur: string;
  bernstein: string;
  dunkel: boolean;
}
export const HELL: Farben = { papier: '#FFFFFF', karo: '#E1E5EB', punkt: '#B9C1CC', rand: '#BFC7D1', text: '#1B1D21', neben: '#5C616A', stift: '#1D3F94', bleistift: '#4A4F58', marker: '#F9D88F', korrektur: '#B45F06', bernstein: '#F2B33D', dunkel: false };
export const DUNKEL: Farben = { papier: '#1C1E22', karo: '#2A2D33', punkt: '#4A4F59', rand: '#434852', text: '#ECEDEF', neben: '#A0A5AE', stift: '#9DB8FF', bleistift: '#C3C7CE', marker: '#6B5220', korrektur: '#F2B33D', bernstein: '#E5A83A', dunkel: true };

/** Tinten zum Wählen, für helles und dunkles Papier. Blau und Graphit sind der Normalfall und stehen in `Farben`. */
export const TINTEN: Record<string, readonly [hell: string, dunkel: string]> = { schwarz: ['#1B1D21', '#ECEDEF'], rot: ['#B3261E', '#FF9C93'], gruen: ['#1F6B3A', '#8FD6A3'], violett: ['#6A3AA0', '#CDB0F5'] };
export const LEUCHTER: Record<string, readonly [hell: string, dunkel: string]> = { gruen: ['#BFE6C1', '#2C5233'], rosa: ['#F7C3CF', '#6A3040'], blau: ['#BFD7F7', '#2B456B'] };

/** Eine eigene Farbe bleibt im Ton, wird aber so hell oder dunkel, dass man sie auf dem Papier noch lesen kann. */
function angepasst(hex: string, leuchtet: boolean, dunkel: boolean): string {
  if (!leuchtet && !dunkel) return hex;
  const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255);
  const [max, min] = [Math.max(r, g, b), Math.min(r, g, b)];
  const [l, d] = [(max + min) / 2, max - min];
  const ton = d ? 60 * (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4) : 0;
  const satt = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  const hell = leuchtet ? (dunkel ? 0.27 : Math.max(l, 0.8)) : 0.95 - 0.35 * l;
  return `hsl(${Math.round(ton)}, ${Math.round(satt * (leuchtet && dunkel ? 45 : 100))}%, ${Math.round(hell * 100)}%)`;
}
export function tinteVon({ mit, farbe }: Pick<Strich, 'mit' | 'farbe'>, f: Farben): string {
  if (!farbe) return f[mit];
  const leuchtet = mit === 'marker';
  const paar = (leuchtet ? LEUCHTER : TINTEN)[farbe];
  if (paar) return paar[f.dunkel ? 1 : 0];
  return /^#[\da-f]{6}$/i.test(farbe) ? angepasst(farbe, leuchtet, f.dunkel) : f[mit];
}

const SPITZE = {
  // Fein genug, dass auch in kleiner Schrift das Auge im e offen bleibt
  stift: { size: 2.8, thinning: 0.42, smoothing: 0.6, streamline: 0.32 },
  bleistift: { size: 2.3, thinning: 0.35, smoothing: 0.55, streamline: 0.32 },
  marker: { size: 20, thinning: 0, smoothing: 0.6, streamline: 0.5 },
} as const;

const wege = new WeakMap<Strich, Path2D>();

/** Umriss eines Strichs. Fertige Striche werden gemerkt, der laufende wird jedes Mal neu gerechnet. */
export function weg(s: Strich, fertig = true): Path2D {
  const da = fertig ? wege.get(s) : undefined;
  if (da) return da;
  const punkte: Array<[number, number, number]> = [];
  for (let i = 0; i < s.p.length; i += 3) punkte.push([s.p[i], s.p[i + 1], s.p[i + 2]]);
  const spitze = SPITZE[s.mit];
  const rand = getStroke(punkte, { ...spitze, size: spitze.size * (s.dicke ?? 1), ...(s.glatt ? { streamline: 0.2 } : {}), simulatePressure: Boolean(s.ohneDruck) && s.mit !== 'marker', last: fertig });
  const w = new Path2D();
  if (rand.length > 1) {
    w.moveTo((rand[0][0] + rand[rand.length - 1][0]) / 2, (rand[0][1] + rand[rand.length - 1][1]) / 2);
    rand.forEach(([x, y], i) => {
      const [nx, ny] = rand[(i + 1) % rand.length];
      w.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
    });
    w.closePath();
  }
  if (fertig) wege.set(s, w);
  return w;
}

/** Strich und Lücke in Strichbreiten. Die runden Enden machen jeden Strich um eine Breite länger. */
const MUSTER = { strich: [3, 3.2], punkt: [0.01, 2.6] } as const;
/** Gestrichelt und gepunktet ist die Linie überall gleich dick, sonst sähen die Punkte zufällig aus. */
function ziehe(c: CanvasRenderingContext2D, s: Strich, linie: keyof typeof MUSTER): void {
  const { p } = s;
  const breite = Math.max(1.4, SPITZE[s.mit].size * (s.dicke ?? 1) * 0.86);
  c.lineWidth = breite;
  c.lineCap = c.lineJoin = 'round';
  c.setLineDash(MUSTER[linie].map((v) => v * breite));
  c.beginPath();
  c.moveTo(p[0], p[1]);
  for (let i = 3; i < p.length - 3; i += 3) c.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 3]) / 2, (p[i + 1] + p[i + 4]) / 2);
  c.lineTo(p[p.length - 3], p[p.length - 2]);
  c.stroke();
}

/** Offen ist das Kästchen bernsteinfarben, geklärt hat es einen Haken. */
function zeichneFrage(c: CanvasRenderingContext2D, s: Strich, f: Farben): void {
  const { p } = s;
  const q = new Path2D();
  for (let i = 0; i < p.length; i += 3) q.lineTo(p[i], p[i + 1]);
  q.closePath();
  c.lineWidth = 1.7;
  c.lineJoin = c.lineCap = 'round';
  c.strokeStyle = s.frage === 'offen' ? (f.dunkel ? f.papier : f.text) : f.neben;
  c.fillStyle = s.frage === 'offen' ? f.bernstein : f.papier;
  c.fill(q);
  c.stroke(q);
  if (s.frage === 'offen') return;
  // Der Haken geht ein Stück über den Rand hinaus, wie von Hand
  const [x, y] = [Math.min(...p.filter((_, i) => i % 3 === 0)), Math.min(...p.filter((_, i) => i % 3 === 1))];
  c.beginPath();
  c.moveTo(x + 3.6, y + 9.6);
  c.quadraticCurveTo(x + 6.6, y + 12.4, x + 8.2, y + 15.6);
  c.quadraticCurveTo(x + 12.6, y + 6, x + 21.4, y - 1.8);
  c.lineWidth = 2.6;
  c.strokeStyle = f.stift;
  c.stroke();
}

export function zeichneStrich(c: CanvasRenderingContext2D, s: Strich, f: Farben, fertig = true): void {
  c.save();
  if (s.frage) {
    zeichneFrage(c, s, f);
    c.restore();
    return;
  }
  c.fillStyle = c.strokeStyle = s.korrektur && s.mit !== 'marker' ? f.korrektur : tinteVon(s, f);
  // Marker liegt wie echte Farbe über der Schrift, ohne sie zu verdecken
  if (s.mit === 'marker') c.globalCompositeOperation = f.dunkel ? 'lighten' : 'multiply';
  if (s.linie && s.p.length > 3) ziehe(c, s, s.linie);
  else c.fill(weg(s, fertig));
  c.restore();
}

/** Trifft der Radierer diesen Strich? Geprüft wird jedes Teilstück, nicht nur die Messpunkte. */
export function trifft(s: Strich, x: number, y: number, r: number): boolean {
  const rr = r + (SPITZE[s.mit].size * (s.dicke ?? 1)) / 2;
  const { p } = s;
  if (s.frage) {
    // Ein Kästchen trifft man auch in der Mitte
    const [xs, ys] = [p.filter((_, i) => i % 3 === 0), p.filter((_, i) => i % 3 === 1)];
    return x > Math.min(...xs) - rr && x < Math.max(...xs) + rr && y > Math.min(...ys) - rr && y < Math.max(...ys) + rr;
  }
  if (p.length === 3) return Math.hypot(p[0] - x, p[1] - y) <= rr;
  for (let i = 3; i < p.length; i += 3) {
    const [ax, ay, bx, by] = [p[i - 3], p[i - 2], p[i], p[i + 1]];
    const l = (bx - ax) ** 2 + (by - ay) ** 2;
    const k = l ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / l)) : 0;
    if (Math.hypot(ax + k * (bx - ax) - x, ay + k * (by - ay) - y) <= rr) return true;
  }
  return false;
}

/** Radiert nur, was unter dem Radierer liegt. Übrig bleiben die Stücke daneben, `null` heißt: nicht getroffen. */
export function schneide(s: Strich, x: number, y: number, r: number): Strich[] | null {
  if (!trifft(s, x, y, r)) return null;
  if (s.frage || s.p.length === 3) return [];
  const rr = r + (SPITZE[s.mit].size * (s.dicke ?? 1)) / 2;
  const { p } = s;
  const stuecke: number[][] = [];
  let jetzt: number[] | null = Math.hypot(p[0] - x, p[1] - y) > rr ? p.slice(0, 3) : null;
  for (let i = 3; i < p.length; i += 3) {
    const [ax, ay, ad] = [p[i - 3], p[i - 2], p[i - 1]];
    const [dx, dy, dd] = [p[i] - ax, p[i + 1] - ay, p[i + 2] - ad];
    const bei = (t: number): number[] => [ax + t * dx, ay + t * dy, ad + t * dd].map((v) => Math.round(v * 100) / 100);
    // Wo geht dieses Teilstück in den Kreis hinein und wo wieder heraus?
    const [a, b, c] = [dx * dx + dy * dy, dx * (ax - x) + dy * (ay - y), (ax - x) ** 2 + (ay - y) ** 2 - rr * rr];
    const w = b * b - a * c;
    const [rein, raus] = a && w > 0 ? [(-b - Math.sqrt(w)) / a, (-b + Math.sqrt(w)) / a] : [2, 2];
    if (rein > 1 || raus < 0) {
      if (jetzt) jetzt.push(...p.slice(i, i + 3));
      else jetzt = p.slice(i - 3, i + 3);
      continue;
    }
    if (jetzt) {
      if (rein > 0) jetzt.push(...bei(rein));
      stuecke.push(jetzt);
      jetzt = null;
    }
    if (raus < 1) jetzt = [...bei(raus), ...p.slice(i, i + 3)];
  }
  if (jetzt) stuecke.push(jetzt);
  // Krümel, die man nicht mehr als Strich erkennt, sind auch weg
  const lang = (q: number[]): number => q.reduce((l, _, i) => (i >= 3 && i % 3 === 0 ? l + Math.hypot(q[i] - q[i - 3], q[i + 1] - q[i - 2]) : l), 0);
  return stuecke.filter((q) => lang(q) > 1.2).map((q) => ({ ...s, p: q }));
}
