import { readFileSync } from 'node:fs';
import { afterAll, describe, expect, it } from 'vitest';
import { generateAbiTask } from '../src/physics/trainer/abiGenerator';
import { TRIANGLES } from '../src/physics/curriculum/triangles';
import { grundaufgabe, THEMEN } from '../heft/src/aufgaben';
import { lies as liesBlaetter } from '../heft/src/blaetter';
import { liesLernen } from '../heft/src/lernen';
import { MATHE_AUFGABEN, matheAufgabe } from '../heft/src/matheaufgaben';
import { PHYSIK_AUFGABEN, physikAufgabe } from '../heft/src/physikaufgaben';
import { fehlt, nimmSprache, t, zahlen } from '../heft/src/sprache';

const lies = (n: string): string => readFileSync(`heft/src/${n}`, 'utf8');
const de = liesLernen(lies('lernen.txt'));
const en = liesLernen(lies('lernen.en.txt'));
const schritte = (alle: typeof de) => alle.flatMap((k) => k.teile.flatMap((q) => q.schritte));
/** Alle Zahlen eines Textes, egal ob mit Komma, Punkt oder Lücke bei den Tausendern. */
const ziffern = (s: string): string => (s.replace(/\\[a-z]+/g, ' ').match(/\d+/g) ?? []).sort().join(' ');
/** Formeln ohne die Wörter darin und ohne Dezimalzeichen. */
const kern = (s: string): string => s.replace(/ ?\\text\{[^}]*\}/g, '').replace(/_\{[A-Za-zä]{3,}\}/g, '_').replace(/(\d)(\{,\}|\.)(?=\d)/g, '$1,');

describe('Englisch', () => {
  afterAll(() => nimmSprache('de'));

  it('hat dieselben Lernzettel mit denselben Schritten, Formeln und Zahlen wie das Deutsche', () => {
    expect(en.map((k) => [k.id, k.stufe, k.teile.map((q) => [q.id, q.versuche, q.regler])])).toEqual(de.map((k) => [k.id, k.stufe, k.teile.map((q) => [q.id, q.versuche, q.regler])]));
    const [a, b] = [schritte(de), schritte(en)];
    expect(b.length).toBe(a.length);
    a.forEach((s, i) => {
      const e = b[i];
      expect([e.beispiel, e.teile.map((q) => q.art)], s.frage).toEqual([s.beispiel, s.teile.map((q) => q.art)]);
      expect(ziffern(e.frage), s.frage).toBe(ziffern(s.frage).replace(s.frage.includes('Fehler') ? /\d/g : /$^/, ''));
      s.teile.forEach((q, j) => {
        if (q.art === 'formel') expect(kern(e.teile[j].inhalt), s.frage).toBe(kern(q.inhalt));
        else expect(ziffern(e.teile[j].inhalt), q.inhalt).toBe(ziffern(q.inhalt));
        expect(ziffern(e.teile[j].bemerkung), q.bemerkung).toBe(ziffern(q.bemerkung));
      });
    });
  });

  it('lässt auf den Lernzetteln kein deutsches Wort und kein Dezimalkomma stehen', () => {
    for (const s of schritte(en)) {
      const alles = [s.frage, ...s.stichworte, ...s.teile.flatMap((q) => [q.inhalt, q.bemerkung])].join(' ');
      expect(alles.replace('Geiger-Müller', ''), s.frage).not.toMatch(/[äöüßÄÖÜ]|\b(und|der|das|ist|nicht|mit|oder|wird|eine?)\b|\d(\{,\}|,)\d/);
    }
  });

  it('hat dieselben Arbeitsblätter mit denselben Kennungen, Formeln und Zahlen', () => {
    const a = [...liesBlaetter(lies('blaetter.txt')).values()].flat();
    const b = [...liesBlaetter(lies('blaetter.txt'), lies('blaetter.en.txt')).values()].flat();
    expect(b.map((u) => [u.id, u.art, u.titel, u.zeilen.length])).toEqual(a.map((u) => [u.id, u.art, u.titel, u.zeilen.length]));
    a.forEach((u, i) => {
      expect(ziffern(b[i].frage), u.frage).toBe(ziffern(u.frage));
      u.zeilen.forEach((q, j) => {
        const e = b[i].zeilen[j];
        const satz = u.art === 'erklaeren';
        if (satz) expect(ziffern(e.inhalt), q.inhalt).toBe(q.inhalt.includes('Fehler 2. Art') ? '' : ziffern(q.inhalt));
        else expect(kern(e.inhalt), u.id).toBe(kern(q.inhalt));
        expect(ziffern(e.bemerkung), q.bemerkung).toBe(ziffern(q.bemerkung));
        expect([e.rand, e.inhalt, e.bemerkung].join(' ').replace('Geiger-Müller', ''), u.id).not.toMatch(/[äöüßÄÖÜ]|\b(und|der|das|ist|nicht|mit|oder|wird|eine?)\b|\d(\{,\}|,)\d/);
      });
    });
  });

  it('übersetzt Kapitel und Teile und macht aus dem Komma einen Punkt', () => {
    nimmSprache('en');
    for (const k of de) for (const n of [k.name, ...k.teile.map((q) => q.titel)]) t(n);
    for (const u of [...liesBlaetter(lies('blaetter.txt')).values()].flat()) t(u.titel);
    expect([...fehlt]).toEqual([]);
    expect(t('Gleichförmig')).not.toBe('Gleichförmig');
    expect(zahlen('3{,}5 und 9,81')).toBe('3.5 und 9.81');
  });

  it('übersetzt jede Rechenaufgabe, egal mit welchen Zahlen', () => {
    nimmSprache('en');
    fehlt.clear();
    let k = 20;
    const zufall = (): number => (k = (k * 16807) % 2147483647) / 2147483647;
    const themen = Object.values(THEMEN);
    const leicht = TRIANGLES.filter((q) => themen.some((x) => x.leicht.includes(q.id)));
    const schwer = new Set(themen.flatMap((x) => x.schwer));
    const alle = Array.from({ length: 60 }, () => [
      ...MATHE_AUFGABEN.flatMap((id) => matheAufgabe(id, zufall)),
      ...PHYSIK_AUFGABEN.flatMap((id) => physikAufgabe(id, zufall)),
      ...leicht.map((q) => grundaufgabe(q, zufall)),
      ...themen.flatMap((x) => x.bereiche).map((b) => generateAbiTask(b)).filter((a) => schwer.has(a.title)).map((a) => ({ titel: a.title, stufe: '', text: a.prompt, loesung: a.solutionSteps })),
    ]).flat();
    for (const a of alle) {
      const text = t(a.text);
      expect(text, a.text).not.toMatch(/[äöüß]|\b(und|der|die|das|ist|nicht|mit|oder|wird|eine?|von|nach)\b|\d(\{,\}|,)\d/);
      // Alle Zahlen der Aufgabe stehen auch in der Übersetzung
      expect(ziffern(text), a.text).toBe(ziffern(a.text.replace('1. Art', 'Art').replace('1. Haupt', 'Haupt')));
      for (const s of [a.titel, a.stufe, ...a.loesung.map((l) => l.label)]) t(s);
      for (const l of a.loesung) zahlen(l.latex);
    }
    expect([...fehlt]).toEqual([]);
  });
});
