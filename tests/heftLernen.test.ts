import { beforeAll, describe, expect, it } from 'vitest';
import { ALLE_VERSUCHE, reglerVon } from '../heft/src/abitur';
import { UEBUNG } from '../heft/src/blaetter';
import { baueTeil } from '../heft/src/blattbau';
import { fehlende, setzeFormel } from '../heft/src/formelschrift';
import { KAPITEL, kapitelVon, kernfragen, ohneKapitel, TEIL, wegDurch } from '../heft/src/lernen';
import ROH from '../heft/src/lernen.txt?raw';
import { FAECHER, HOEHE, KARO } from '../heft/src/typen';
import { EXPERIMENT_BY_ID, getDefaultParams } from '../src/physics/curriculum/catalog';

const lesbar = (t: string): string[] => t.split(/\$([^$]*)\$/).flatMap((q, i) => (i % 2 ? (setzeFormel(q) ? [] : [`Formel ${q}`]) : fehlende(q)));

beforeAll(() => {
  (globalThis as { Path2D?: unknown }).Path2D ??= class {
    moveTo(): void {}
    lineTo(): void {}
    quadraticCurveTo(): void {}
    closePath(): void {}
  };
});

describe('Lernzettel', () => {
  it('bilden Kapitel mit zwei bis vier Teilen, in denen jeder Versuch und jedes Blatt genau einmal vorkommt', () => {
    expect(ohneKapitel()).toEqual([]);
    for (const k of KAPITEL) {
      expect(k.teile.length, k.id).toBeGreaterThanOrEqual(2);
      expect(k.teile.length, k.id).toBeLessThanOrEqual(4);
      expect(FAECHER).toContain(k.fach);
      for (const t of k.teile) {
        expect(t.id).toMatch(/^[\w.-]+$/);
        expect(kernfragen(t).length, t.id).toBeGreaterThanOrEqual(4);
        for (const s of t.schritte) {
          expect(s.frage.endsWith('?') || s.frage.endsWith('.'), s.frage).toBe(true);
          expect(s.stichworte.every(Boolean) && s.stichworte.length > 0, s.frage).toBe(true);
          expect(s.teile.length, s.frage).toBeGreaterThan(0);
        }
      }
    }
    const weg = KAPITEL.flatMap(wegDurch);
    expect(new Set(weg).size).toBe(weg.length);
    expect([...UEBUNG.keys()].filter((id) => !kapitelVon(id))).toEqual([]);
    const versuche = KAPITEL.flatMap((k) => k.teile.flatMap((t) => t.versuche));
    expect(new Set(versuche).size).toBe(ALLE_VERSUCHE.length);
  });
  it('lassen sich ganz in Handschrift setzen', () => {
    const schlecht = [...TEIL.values()].flatMap((t) => [
      ...lesbar(t.titel),
      ...t.schritte.flatMap((s) => [...lesbar(s.frage), ...s.stichworte.flatMap(lesbar), ...s.teile.flatMap((q) => [...(q.art === 'formel' ? (setzeFormel(q.inhalt) ? [] : [q.inhalt]) : lesbar(q.inhalt)), ...lesbar(q.bemerkung)])]),
    ]);
    expect(schlecht).toEqual([]);
  });
  it('passen auf ein Blatt', async () => {
    const zuLang: string[] = [];
    for (const t of TEIL.values()) {
      const s = await baueTeil(t);
      for (const y of [...s.plan!.stops, ...s.plan!.raster]) expect(y % KARO, t.id).toBe(0);
      expect(s.plan!.stops.length).toBe(t.schritte.length);
      if (s.plan!.ende > HOEHE - KARO) zuLang.push(`${t.id} ${(s.plan!.ende - HOEHE) / KARO}`);
    }
    expect(zuLang).toEqual([]);
  }, 30_000);
  it('stellen nur Regler ein, die es gibt, und nur auf erlaubte Werte', () => {
    for (const t of TEIL.values()) {
      const x = EXPERIMENT_BY_ID[t.versuche[0]];
      const defs = reglerVon(x.id, x.params, { ...getDefaultParams(x), ...t.regler });
      for (const [k, v] of Object.entries(t.regler)) {
        const d = defs.find((q) => q.key === k);
        expect(d, `${t.id} ${k}`).toBeTruthy();
        if (typeof v === 'number') expect(v >= d!.min! && v <= d!.max!, `${t.id} ${k}`).toBe(true);
      }
    }
  });
});

/** Jede Zahl aus dem Text, hier noch einmal aus Naturkonstanten gerechnet. */
describe('Zahlen in den Lernzetteln', () => {
  const [c, h, e, me, mp, u, G, g, eps, mu0, kB] = [299792458, 6.62607e-34, 1.602177e-19, 9.10938e-31, 1.672622e-27, 1.660539e-27, 6.6743e-11, 9.81, 8.854188e-12, 4e-7 * Math.PI, 8.98755e9];
  const [ME, RE, JAHR] = [5.972e24, 6.371e6, 1];
  const eV = e;
  const gamma = (b: number): number => 1 / Math.sqrt(1 - b * b);
  void kB;
  it.each<[string, number, number, number]>([
    // Textstelle, gerechnet, im Text, erlaubte relative Abweichung
    ['1 m/s sind 3,6 km/h', 3.6, 3.6, 0],
    ['Nach 1 s sind es 4,9 m, nach 2 s schon 19,6 m', (g * 4) / 2, 19.6, 0.002],
    ['Hier braucht man 0,4 N für jeden Zentimeter', 40 * 0.01, 0.4, 1e-9],
    ['\\approx 19{,}6\\,\\frac{\\text{N}}{\\text{m}}', (0.1 * g) / 0.05, 19.6, 0.002],
    ['mit 50 m Radius schon 8000 N', (1000 * 20 ** 2) / 50, 8000, 1e-9],
    ['g = 9,81 m/s²', (G * ME) / RE ** 2, 9.81, 0.003],
    ['In 400 km Höhe ist g noch 8,7 m/s²', (G * ME) / (RE + 4e5) ** 2, 8.7, 0.005],
    ['1{,}52^3} = 1{,}87$ Jahre', Math.sqrt(1.52 ** 3) * JAHR, 1.87, 0.004],
    ['Ab dem 1,41-Fachen davon kommt der Planet nicht mehr zurück', Math.SQRT2, 1.41, 0.004],
    ['ISS: 7,7 km/s', Math.sqrt((G * ME) / (RE + 4e5)) / 1000, 7.7, 0.005],
    ['Das geht nur in etwa 36 000 km Höhe', (((G * ME * 86164 ** 2) / (4 * Math.PI ** 2)) ** (1 / 3) - RE) / 1000, 36000, 0.01],
    ['Bei 60 % von c ist $\\gamma = 1{,}25$', gamma(0.6), 1.25, 1e-9],
    ['macht es nur ein halbes Prozent aus', (gamma(0.1) - 1) * 100, 0.5, 0.02],
    ['Bei 99,8 % von c ist $\\gamma \\approx 16$', gamma(0.998), 16, 0.02],
    ['Für uns leben sie etwa 35 µs', gamma(0.998) * 2.2, 35, 0.02],
    ['und schaffen damit rund 10 km', (gamma(0.998) * 2.2e-6 * 0.998 * c) / 1000, 10, 0.05],
    ['16-mal kürzer, nur gut 600 m', 10000 / gamma(0.998), 630, 0.02],
    ['Elektronen erreichen das schon bei rund 2,6 kV', (gamma(0.1) - 1) * me * c * c / e / 1000, 2.6, 0.02],
    ['mit 100 µF und 300 V speichert 4,5 J', 0.5 * 100e-6 * 300 ** 2, 4.5, 1e-9],
    ['sind nach $\\tau$ noch 37 % da', Math.exp(-1) * 100, 37, 0.01],
    ['Mit 100 Ω und 10 mF ist $\\tau = 1$ s', 100 * 0.01, 1, 1e-9],
    ['\\approx 9{,}1 \\cdot 10^{-31}\\,\\text{kg}', 1.602e-19 / 1.76e11, 9.1e-31, 0.002],
    ['sind es nur etwa 0,07 mm/s', 1000 / (8.49e28 * e * 1e-6), 0.07, 0.06],
    ['Proton bei 1,5 T: etwa 23 MHz', (e * 1.5) / (2 * Math.PI * mp) / 1e6, 23, 0.01],
    ['Die Spitze liegt bei 325 V', 230 * Math.SQRT2, 325, 0.002],
    ['Bei 110 kV fließen 909 A', 100e6 / 110e3, 909, 0.001],
    ['in der Leitung gehen 8,3 MW verloren', (10 * (100e6 / 110e3) ** 2) / 1e6, 8.3, 0.005],
    ['Bei 380 kV sind es nur 263 A und 0,7 MW', (10 * (100e6 / 380e3) ** 2) / 1e6, 0.7, 0.02],
    ['Ein Faden mit 1 m braucht etwa 2 s', 2 * Math.PI * Math.sqrt(1 / g), 2, 0.004],
    ['Mit 10 mH und 1 µF sind es rund 1,6 kHz', 1 / (2 * Math.PI * Math.sqrt(0.01 * 1e-6)) / 1000, 1.6, 0.006],
    ['eine Wellenlänge von 0,78 m', 343 / 440, 0.78, 0.002],
    ['\\Rightarrow \\alpha_1 = 18{,}5^\\circ', (Math.asin(633 / 2000) * 180) / Math.PI, 18.5, 0.003],
    ['sind nur 32 µm Spiegelweg', (100 * 0.633) / 2, 32, 0.012],
    ['Hier ist $\\lambda = 3$ m, also 1,5 m', c / 100e6 / 2, 1.5, 0.001],
    ['WLAN mit 2,4 GHz hat 12,5 cm', (c / 2.4e9) * 100, 12.5, 0.001],
    ['\\varepsilon_0 \\cdot \\mu_0}} = 3{,}0 \\cdot 10^8', 1 / Math.sqrt(eps * mu0), 3e8, 0.001],
    ['400\\,\\text{nm}} = 3{,}1$ eV', (h * c) / 400e-9 / eV, 3.1, 0.001],
    ['Bei 5000 V ist die Wellenlänge nur etwa 17 pm', (h / Math.sqrt(2 * me * e * 5000)) * 1e12, 17, 0.03],
    ['sind es rund $8 \\cdot 10^{-35}$ m', h / (0.43 * 20), 8e-35, 0.04],
    ['sind es 1,89 eV (rot, 656 nm)', 13.6 * (1 / 4 - 1 / 9), 1.89, 0.001],
    ['1,89 eV (rot, 656 nm)', (h * c) / (1.89 * eV) / 1e-9, 656, 0.001],
    ['schon 10,2 eV (ultraviolett, 122 nm)', (h * c) / (10.2 * eV) / 1e-9, 122, 0.005],
    ['Bei 1 nm Breite ist $E_1 = 0{,}38$ eV', h ** 2 / (8 * me * 1e-18) / eV, 0.38, 0.012],
    ['ist über 300 000-mal schwerer als ein Elektron', (200.6 * u) / me, 365_000, 0.01],
    ['Bei 35 kV: 35 pm', ((h * c) / (e * 35000)) * 1e12, 35, 0.013],
    ['Kupfer (Z = 29): 8,0 keV', (13.6 * 28 ** 2 * 0.75) / 1000, 8, 0.001],
    ['2 \\cdot 5730 = 11\\,460$ Jahre', 2 * 5730, 11460, 0],
    ['1 u entspricht 931,5 MeV', (u * c * c) / eV / 1e6, 931.5, 1e-4],
    ['macht das etwa 200 MeV pro Spaltung', 235 * (8.5 - 7.6), 200, 0.06],
    ['Vollständig gespalten rund $8 \\cdot 10^{13}$ J', (200e6 * eV * 6.02214e23) / 0.235, 8e13, 0.03],
    ['etwa 2800 Tonnen Steinkohle', (200e6 * eV * 6.02214e23) / 0.235 / 29.3e6 / 1000, 2800, 0.01],
    ['Von den 17,6 MeV bekommt das Neutron 14,1 MeV', (2.014102 + 3.016049 - 4.002602 - 1.008665) * 931.494, 17.6, 0.001],
    ['das Neutron 14,1 MeV und der Heliumkern 3,5 MeV', (17.6 * 4.0026) / 5.0113, 14.1, 0.005],
    ['bei der Spaltung nur etwa 0,85 MeV', 200 / 236, 0.85, 0.005],
    ['Das ist rund viermal so viel', 3.52 / 0.85, 4, 0.05],
    // Rechenbeispiele
    ['knapp 42 Minuten', 100000 / 40 / 60, 42, 0.01],
    ['x = v \\cdot t = 1{,}2', 3 * Math.sqrt((2 * 0.8) / g), 1.2, 0.02],
    ['= \\frac{240\\,\\text{N}}{60\\,\\text{kg}} = 4{,}0', (300 - 60) / 60, 4, 1e-09],
    ['\\mu_G \\cdot \\cos(\\alpha)) = 3{,}2', g * (Math.sin(Math.PI / 6) - 0.2 * Math.cos(Math.PI / 6)), 3.2, 0.01],
    ['s \\cdot \\sqrt{\\frac{D}{m}} = 6{,}3', 0.1 * Math.sqrt(200 / 0.05), 6.3, 0.005],
    ['\\sqrt{2 \\cdot g \\cdot h} = 7{,}7', Math.sqrt(2 * g * 3), 7.7, 0.005],
    ['= 4{,}8\\,\\text{kN}', (1000 * (50 / 3.6) ** 2) / 40 / 1000, 4.8, 0.01],
    ['G \\cdot \\frac{M}{R^2} = 1{,}6', (G * 7.35e22) / 1.737e6 ** 2, 1.6, 0.02],
    ['= \\frac{10\\,\\text{Jahre}}{1{,}67} = 6', 10 / gamma(0.8), 6, 0.001],
    ['= 0{,}90\\,\\text{N}', 1e-12 / (4 * Math.PI * eps * 0.01), 0.9, 0.002],
    ['= 1{,}3 \\cdot 10^7', Math.sqrt((2 * e * 500) / me) / 1e7, 1.3, 0.03],
    ['= 7{,}2\\,\\text{mJ}', 0.5 * 100e-6 * 144 * 1000, 7.2, 1e-09],
    ['\\ln(2) = 0{,}69', 1e4 * 1e-4 * Math.LN2, 0.69, 0.005],
    ['\\frac{m \\cdot v}{e \\cdot B} = 5{,}3', (100 * Math.sqrt((2 * 250 * me) / e)) / 1e-3, 5.3, 0.01],
    ['= 0{,}73\\,\\mu\\text{V}', 1e6 / (8.5e28 * e * 1e-4), 0.73, 0.01],
    ['Die Radien sind 12,44 cm und 13,48 cm', (100 * 12 * u * 1e5) / (e * 0.1), 12.44, 0.001],
    ['12,44 cm und 13,48 cm', (100 * 13.00335 * u * 1e5) / (e * 0.1), 13.48, 0.001],
    ['= 0{,}069', Math.LN2 / 10, 0.069, 0.006],
    ['= 5{,}0\\,\\text{kHz}', 1 / (2 * Math.PI * Math.sqrt(1e-2 * 1e-7)) / 1000, 5, 0.01],
    ['= 632\\,\\text{nm}', (2 * 31.6e-6) / 100 / 1e-9, 632, 1e-06],
    ['= 17\\,\\text{pm}', (h / Math.sqrt(2 * me * e * 5000)) * 1e12, 17, 0.03],
    ['= 253\\,\\text{nm}', 1239.84 / 4.9, 253, 0.002],
    ['\\frac{30}{8}} = 0{,}074', 0.5 ** (30 / 8), 0.074, 0.006],
    ['= 28{,}3\\,\\text{MeV}', 0.0304 * 931.494, 28.3, 0.002],
    ['Von der Quelle stammen 120 pro Minute', 140 - 20, 120, 0],
  ])('%s', (text, gerechnet, steht, toleranz) => {
    expect(ROH).toContain(text);
    expect(Math.abs(gerechnet - steht) / steht).toBeLessThanOrEqual(toleranz);
  });
});
