import { hand, icon, knopf, mach, ueberschrift } from './dom';
import { handAbsatz } from './formelschrift';
import { type Ansicht, app, farben, gehe, lage, nacht, speicherFehler } from './lage';
import { malePapier } from './malen';
import { machSchreibbar, passeAn } from './schreiben';
import { BOEGEN, bogenHoehe, EINHEITEN, type Probe, probeAus, ZELLE_B, ZELLE_H, type Zelle, zellen } from './proben';
import { dieSchrift, inSchrift, nutzeProben, nutzeSchrift, type Proben, type Schriftart, SCHRIFT, tinte } from './schrift';
import { alleSachen, sichereSchrift } from './speicher';
import { BREITE, KARO, type Strich } from './typen';

/** Seite „Meine Schrift“: Feld für Feld vorschreiben, unten steht sofort, wie es klingt. */
export async function schriftprobe(): Promise<Ansicht> {
  const proben = (await alleSachen()).proben as Record<string, Probe[]>;
  let nr = 0;
  let striche = new Map<string, Strich[]>();
  let zuletzt: Array<[string, Probe | undefined]> = [];
  const key = (z: Zelle): string => `${z.zeichen}${z.zelle}`;
  if (lage.werkzeug !== 'radierer') lage.werkzeug = 'stift';
  let radiert = false;

  const seite = mach('div', 'thema schriftseite');
  const kopf = mach('header', 'thema-kopf');
  const zurueck = knopf('still nur-icon', '', 'caret-left', () => gehe('#/einstellungen'));
  zurueck.setAttribute('aria-label', 'Zurück zu den Einstellungen');
  zurueck.dataset.zurueck = '';
  const wahl = mach('div', 'reiter');
  wahl.setAttribute('role', 'tablist');
  const werk = mach('div', 'werkzeuge');
  const undo = mach('button', 'werkzeug');
  undo.setAttribute('aria-label', 'Rückgängig');
  undo.append(icon('arrow-u-up-left'));
  const gummi = mach('button', 'werkzeug');
  gummi.setAttribute('aria-label', 'Radierer');
  gummi.append(icon('eraser'), icon('eraser-fill'));
  werk.append(gummi, undo);
  kopf.append(zurueck, ueberschrift('h1', 'Meine Schrift', 36), wahl, werk);

  const rolle = mach('div', 'schrift-rolle');
  const papier = mach('div', 'papier');
  const grund = mach('canvas', 'grund');
  const frisch = mach('canvas', 'frisch');
  papier.append(grund, frisch);
  rolle.append(papier);
  const vorschau = mach('div', 'schrift-vorschau');
  const probe = mach('canvas');
  probe.setAttribute('role', 'img');
  probe.setAttribute('aria-label', 'So sieht deine Schrift aus');
  vorschau.append(probe);
  seite.append(kopf, rolle, vorschau);

  let k = 1;
  const male = (): void => {
    const f = farben();
    const c = grund.getContext('2d')!;
    malePapier(c, f, false, BREITE, bogenHoehe(nr));
    for (const z of zellen(nr)) {
      if (z.zelle === 0) {
        // Vorbild klein daneben, damit klar ist, welches Zeichen gemeint ist
        const g = SCHRIFT.get(z.zeichen)!;
        c.save();
        c.translate(z.x - 1.05 * KARO, z.y + 3 * KARO);
        c.fillStyle = f.neben;
        c.fill(tinte(g.zuege.map((q) => q.map((v, i) => (i % 2 ? v - 9 : v) / 21)), 17, 1.8));
        c.restore();
      }
      c.strokeStyle = f.rand;
      c.lineWidth = 1.2;
      c.strokeRect(z.x, z.y, ZELLE_B, ZELLE_H);
      c.beginPath();
      c.moveTo(z.x, z.y + 3 * KARO);
      c.lineTo(z.x + ZELLE_B, z.y + 3 * KARO);
      c.stroke();
      const p = proben[z.zeichen]?.find((q) => q.zelle === z.zelle);
      if (!p) continue;
      c.save();
      c.translate(z.x, z.y + 3 * KARO);
      c.fillStyle = f.stift;
      c.fill(tinte(p.zuege.map((q) => q.map((v, i) => (i % 2 ? v - 9 : v + p.dx))), 1 / EINHEITEN, 3.4));
      c.restore();
    }
  };
  const maleProbe = (): void => {
    const b = Math.min(BREITE, vorschau.clientWidth - 32);
    // Solange noch nichts da ist, steht hier, was zu tun ist
    const leer = !Object.keys(proben).length;
    const s = inSchrift('eigene', () => handAbsatz(leer ? 'Schreib jedes Zeichen einmal. Dreimal sieht echter aus.' : BOEGEN[nr].probe, { groesse: 28, zeile: 2 * KARO, breite: b - 8, dicke: 2.7 }));
    const c = passeAn(probe, b, Math.max(48, s.h + 8), 1);
    s.male(c, 0, 4, leer ? farben().text : farben().stift);
  };
  const setze = (z: Zelle, p: Probe | null): void => {
    const rest = (proben[z.zeichen] ?? []).filter((q) => q.zelle !== z.zelle);
    zuletzt.push([key(z), proben[z.zeichen]?.find((q) => q.zelle === z.zelle)]);
    if (p) rest.push(p);
    if (rest.length) proben[z.zeichen] = rest.sort((a, b) => a.zelle - b.zelle);
    else delete proben[z.zeichen];
    fertig();
  };
  const fertig = (): void => {
    nutzeProben(proben as Proben);
    // Wer gerade seine Buchstaben schreibt, möchte sie auch sehen
    if (dieSchrift() !== 'eigene') nutzeSchrift('eigene');
    void sichereSchrift(proben as Proben).catch(speicherFehler);
    undo.disabled = !zuletzt.length;
    male();
    maleProbe();
  };
  const finde = (x: number, y: number): Zelle | undefined => zellen(nr).find((z) => x >= z.x && x < z.x + ZELLE_B && y >= z.y - KARO / 2 && y < z.y + ZELLE_H + KARO / 2);
  machSchreibbar(frisch, {
    skala: () => k,
    werkzeug: () => lage.werkzeug,
    farben,
    fertig: (s) => {
      let [x1, y1, x2, y2] = [Infinity, Infinity, -Infinity, -Infinity];
      for (let i = 0; i < s.p.length; i += 3) [x1, y1, x2, y2] = [Math.min(x1, s.p[i]), Math.min(y1, s.p[i + 1]), Math.max(x2, s.p[i]), Math.max(y2, s.p[i + 1])];
      const z = finde((x1 + x2) / 2, (y1 + y2) / 2);
      if (!z) return;
      const da = striche.get(key(z)) ?? [];
      // Wer in ein altes Feld neu hineinschreibt, ersetzt den Buchstaben
      const alle = [...da, s];
      striche.set(key(z), alle);
      setze(z, probeAus(alle, z));
    },
    radiere: (x, y) => {
      const z = finde(x, y);
      if (!z || !proben[z.zeichen]?.some((q) => q.zelle === z.zelle)) return;
      striche.delete(key(z));
      radiert = true;
      setze(z, null);
    },
    radiert: () => {
      radiert = false;
    },
  });
  undo.onclick = () => {
    const alt = zuletzt.pop();
    if (!alt || radiert) return;
    const [zk, p] = alt;
    const [zeichen, zelle] = [zk.slice(0, -1), Number(zk.slice(-1))];
    striche.delete(zk);
    const rest = (proben[zeichen] ?? []).filter((q) => q.zelle !== zelle);
    if (p) rest.push(p);
    if (rest.length) proben[zeichen] = rest.sort((a, b) => a.zelle - b.zelle);
    else delete proben[zeichen];
    fertig();
  };
  undo.disabled = true;
  const zeigeGummi = (): void => gummi.setAttribute('aria-pressed', String(lage.werkzeug === 'radierer'));
  const wechsle = (): void => {
    lage.werkzeug = lage.werkzeug === 'radierer' ? 'stift' : 'radierer';
    zeigeGummi();
  };
  gummi.onclick = wechsle;
  window.addEventListener('bogen-stift', wechsle);

  const passe = (): void => {
    k = Math.min(1, (rolle.clientWidth - 24) / BREITE);
    const h = bogenHoehe(nr);
    papier.style.width = `${BREITE * k}px`;
    papier.style.height = `${h * k}px`;
    papier.style.setProperty('--k', String(k));
    passeAn(grund, BREITE, h, k);
    passeAn(frisch, BREITE, h, k);
    male();
    maleProbe();
  };
  BOEGEN.forEach((b, i) => {
    const t = mach('button', '', b.name);
    t.setAttribute('role', 'tab');
    t.onclick = () => {
      nr = i;
      striche = new Map();
      zuletzt = [];
      undo.disabled = true;
      for (const [j, q] of [...wahl.children].entries()) q.setAttribute('aria-selected', String(j === i));
      rolle.scrollTop = 0;
      passe();
    };
    t.setAttribute('aria-selected', String(i === 0));
    wahl.append(t);
  });
  zeigeGummi();
  app.replaceChildren(seite);
  document.title = 'Meine Schrift';
  passe();
  window.addEventListener('resize', passe);
  nacht.addEventListener('change', passe);
  return {
    hinweise: ['schrift', [{ an: '.schrift-vorschau', text: 'So schreibt dein Heft: alle Buchstaben gleich groß und gut lesbar. Deine Vorlage oben bleibt, wie sie ist.' }]],
    raeumeAuf: () => {
      window.removeEventListener('resize', passe);
      window.removeEventListener('bogen-stift', wechsle);
      nacht.removeEventListener('change', passe);
      lage.werkzeug = 'stift';
    },
  };
}
export const schriftBeispiel = (art: Schriftart): HTMLElement => inSchrift(art, () => hand('$v = g \\cdot t$, so fällt der Apfel.', 27, 1e5, true));
