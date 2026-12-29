// Aus den Vorlagen in formen.txt werden beliebig viele verschiedene, verwackelte Handschriften.
import { readFileSync } from 'node:fs';

/** Reproduzierbarer Zufall: Gleicher Keim, gleiches Training. */
export function zufall(keim) {
  let a = keim >>> 0;
  const r = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const n = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  return { r, n, zw: (a, b) => a + (b - a) * r(), aus: (l) => l[Math.floor(r() * l.length)] };
}

/** Zeichen → Liste von Fassungen, jede eine Liste von Strichen aus {x, y, ecke}. */
export function formen(ordner) {
  const aus = new Map();
  const dazu = (c, f) => aus.set(c, [...(aus.get(c) ?? []), f]);
  for (const z of readFileSync(`${ordner}/training/formen.txt`, 'utf8').split('\n')) {
    if (!z || z.startsWith('//')) continue;
    dazu(z[0], z.slice(2).split(z.slice(2).includes(' / ') ? ' / ' : '\0').map((s) => s.trim().split(' ').map((p) => ({ x: Number.parseFloat(p), y: Number.parseFloat(p.split(',')[1]), ecke: p.endsWith("'") }))));
  }
  const g = JSON.parse(readFileSync(`${ordner}/src/glyphen.json`, 'utf8'));
  for (const [c, [, ...zuege]] of Object.entries(g))
    if (aus.has(c)) dazu(c, zuege.map((q) => Array.from({ length: q.length / 2 }, (_, i) => ({ x: q[2 * i], y: q[2 * i + 1], ecke: q.length < 8 })))), (aus.get(c).at(-1).fein = true);
  return aus;
}

const spanne = (zuege) => {
  const k = [Infinity, -Infinity, Infinity, -Infinity];
  for (const q of zuege) for (let i = 0; i < q.length; i += 2) (k[0] = Math.min(k[0], q[i])), (k[1] = Math.max(k[1], q[i])), (k[2] = Math.min(k[2], q[i + 1])), (k[3] = Math.max(k[3], q[i + 1]));
  return k;
};

/** Weiche Linie durch die Punkte, an Ecken geknickt. */
function linie(p, rund) {
  if (p.length === 1) return [p[0].x, p[0].y, p[0].x + 0.4, p[0].y + 0.3];
  const aus = [p[0].x, p[0].y];
  for (let i = 0; i < p.length - 1; i++) {
    const [b, c] = [p[i], p[i + 1]];
    const a = i && !(b.ecke && !rund) ? p[i - 1] : { x: 2 * b.x - c.x, y: 2 * b.y - c.y };
    const d = i + 2 < p.length && !(c.ecke && !rund) ? p[i + 2] : { x: 2 * c.x - b.x, y: 2 * c.y - b.y };
    const n = Math.max(2, Math.min(9, Math.round(Math.hypot(c.x - b.x, c.y - b.y) / 1.6)));
    for (let j = 1; j <= n; j++) {
      const t = j / n;
      const w = (q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t);
      aus.push(w('x'), w('y'));
    }
  }
  return aus;
}

/** Eine zufällige Handschrift dieses Zeichens. `mut` sagt, wie wild. */
export function verwackle(form, z, mut = 1) {
  const { r, n, zw } = z;
  const alle = form.flat();
  const h = Math.max(6, Math.max(...alle.map((p) => p.y)) - Math.min(...alle.map((p) => p.y)));
  const b = Math.max(4, Math.max(...alle.map((p) => p.x)) - Math.min(...alle.map((p) => p.x)));
  const zitter = (form.fein ? 0.25 : 0.55) * mut * zw(0.2, 1.3);
  const rund = r() < 0.25;
  let zuege = form.map((q) => {
    const [dx, dy] = [n() * 0.05 * b * mut, n() * 0.04 * h * mut];
    return linie(q.map((p) => ({ x: p.x + dx + n() * zitter, y: p.y + dy + n() * zitter, ecke: p.ecke })), rund);
  });
  // Neigung, Drehung, Breite und eine sanfte Verbiegung des ganzen Zeichens
  const [sch, dreh, br] = [n() * 0.13 + (r() < 0.3 ? 0.18 : 0), n() * 0.06, Math.exp(n() * 0.17 * mut)];
  const [wa, wb, wc, wd] = [n() * 0.045 * mut, n() * 0.045 * mut, r() * 6.3, r() * 6.3];
  const [fa, fb] = [zw(0.6, 1.5), zw(0.6, 1.5)];
  zuege = zuege.map((q) => {
    const aus = [];
    for (let i = 0; i < q.length; i += 2) {
      let [x, y] = [q[i] * br, q[i + 1]];
      x += -y * sch + wa * h * Math.sin((fa * 6.3 * y) / h + wc);
      y += wb * h * Math.sin((fb * 6.3 * x) / Math.max(b, h) + wd);
      aus.push(x * Math.cos(dreh) - y * Math.sin(dreh), x * Math.sin(dreh) + y * Math.cos(dreh));
    }
    return aus;
  });
  // Ansätze und Ausläufer, manchmal bleibt ein Strich kürzer
  zuege = zuege.map((q) => {
    let a = q;
    if (a.length > 12 && r() < 0.25) a = a.slice(2 * Math.floor(zw(0, 2.4)));
    if (a.length > 12 && r() < 0.25) a = a.slice(0, a.length - 2 * Math.floor(zw(0, 2.4)));
    if (r() < 0.14) a = [a[0] + n() * 1.6, a[1] + n() * 1.6, ...a];
    if (r() < 0.14) a = [...a, a.at(-2) + n() * 1.8, a.at(-1) + n() * 1.8];
    if (r() < 0.2) {
      const u = [];
      for (let i = a.length - 2; i >= 0; i -= 2) u.push(a[i], a[i + 1]);
      a = u;
    }
    return a;
  });
  // Wer schnell schreibt, setzt den Stift nicht ab
  if (zuege.length > 1 && r() < 0.05 * mut) {
    const i = Math.floor(r() * (zuege.length - 1));
    const [p, q] = [zuege[i], zuege[i + 1]];
    if (Math.hypot(p.at(-2) - q[0], p.at(-1) - q[1]) < 0.7 * h) zuege.splice(i, 2, [...p, ...q]);
  }
  const f = 0.12 * mut;
  return zuege.map((q) => q.map((v) => v + n() * f));
}
export { spanne };
