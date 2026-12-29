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
  dunkel: boolean;
}
export const HELL: Farben = { papier: '#FFFFFF', karo: '#E1E5EB', punkt: '#B9C1CC', rand: '#BFC7D1', text: '#1B1D21', neben: '#5C616A', stift: '#1D3F94', bleistift: '#4A4F58', marker: '#F9D88F', korrektur: '#B45F06', dunkel: false };
export const DUNKEL: Farben = { papier: '#1C1E22', karo: '#2A2D33', punkt: '#4A4F59', rand: '#434852', text: '#ECEDEF', neben: '#A0A5AE', stift: '#9DB8FF', bleistift: '#C3C7CE', marker: '#6B5220', korrektur: '#F2B33D', dunkel: true };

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

export function zeichneStrich(c: CanvasRenderingContext2D, s: Strich, f: Farben, fertig = true): void {
  c.save();
  c.fillStyle = f[s.korrektur && s.mit !== 'marker' ? 'korrektur' : s.mit];
  // Marker liegt wie echte Farbe über der Schrift, ohne sie zu verdecken
  if (s.mit === 'marker') c.globalCompositeOperation = f.dunkel ? 'lighten' : 'multiply';
  c.fill(weg(s, fertig));
  c.restore();
}

/** Trifft der Radierer diesen Strich? Geprüft wird jedes Teilstück, nicht nur die Messpunkte. */
export function trifft(s: Strich, x: number, y: number, r: number): boolean {
  const rr = r + (SPITZE[s.mit].size * (s.dicke ?? 1)) / 2;
  const { p } = s;
  if (p.length === 3) return Math.hypot(p[0] - x, p[1] - y) <= rr;
  for (let i = 3; i < p.length; i += 3) {
    const [ax, ay, bx, by] = [p[i - 3], p[i - 2], p[i], p[i + 1]];
    const l = (bx - ax) ** 2 + (by - ay) ** 2;
    const k = l ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / l)) : 0;
    if (Math.hypot(ax + k * (bx - ax) - x, ay + k * (by - ay) - y) <= rr) return true;
  }
  return false;
}
