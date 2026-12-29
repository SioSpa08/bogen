import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { expect, type Locator, type Page, test } from '@playwright/test';

/** Schreibt wie mit dem Apple Pencil: Zeigerart „pen“ mit Druck, in Papierpunkten gemessen. */
async function stift(page: Page, punkte: Array<[number, number]>, art: 'pen' | 'touch' = 'pen', wo = '.frisch'): Promise<void> {
  await page.evaluate(
    ([pts, typ, sel]) => {
      const c = [...document.querySelectorAll(sel)].pop() as HTMLCanvasElement;
      const k = Number(getComputedStyle(document.querySelector('.papier')!).getPropertyValue('--k'));
      const r = c.getBoundingClientRect();
      const los = (name: string, [x, y]: [number, number], druck: number) =>
        c.dispatchEvent(new PointerEvent(name, { bubbles: true, cancelable: true, pointerId: 7, pointerType: typ, isPrimary: true, clientX: r.left + x * k, clientY: r.top + y * k, pressure: druck, button: name === 'pointermove' ? -1 : 0, buttons: druck ? 1 : 0 }));
      los('pointerdown', pts[0], 0.4);
      for (const p of pts.slice(1)) los('pointermove', p, 0.6);
      los('pointerup', pts[pts.length - 1], 0);
    },
    [punkte, art, wo] as const
  );
}
const welle = (x: number, y: number, n = 30): Array<[number, number]> => Array.from({ length: n }, (_, i) => [x + i * 5, y + Math.sin(i / 2) * 8]);
const gespeichert = (page: Page, id: string): Promise<{ dinge: Array<{ t: string; x: number; y: number; w: number; h: number; id?: string; bild?: string; bildDunkel?: string; zeit?: number; params?: Record<string, unknown> }>; titel: string; stufe: number; faellig: string; geloescht?: number } | undefined> =>
  page.evaluate(
    (key) =>
      new Promise((ok) => {
        const r = indexedDB.open('bogen');
        r.onsuccess = () => {
          const q = r.result.transaction('seiten').objectStore('seiten').get(key);
          q.onsuccess = () => ok(q.result);
        };
      }),
    id
  ) as never;
/** Namen stehen in Handschrift, vorgelesen werden sie als Text. */
const karte = (page: Page, name: string) => page.locator('.karte', { has: page.getByLabel(name, { exact: true }) });
const mini = (page: Page, name: string) => page.locator('.mini', { has: page.getByText(name, { exact: true }) });
/** Wischt mit dem Finger oder zieht mit dem Stift quer über das Papier. */
const wische = (page: Page, dx: number, art: 'direct' | 'stylus'): Promise<void> =>
  page.evaluate(
    ([weit, typ]) => {
      const c = [...document.querySelectorAll('.frisch')].pop()!;
      const los = (name: string, x: number): void => {
        const t = new Touch({ identifier: 1, target: c, clientX: x, clientY: 400 });
        Object.defineProperty(t, 'touchType', { value: typ });
        c.dispatchEvent(new TouchEvent(name, { bubbles: true, cancelable: true, touches: name === 'touchend' ? [] : [t], changedTouches: [t] }));
      };
      los('touchstart', 500);
      los('touchmove', 500 + weit / 2);
      los('touchend', 500 + weit);
    },
    [dx, art] as const
  );
const idVon = (page: Page): string => page.url().split('/seite/')[1].split('/')[0];
/** Farbige Bildpunkte in einem Ausschnitt des Papiers: Steht dort Tinte? */
const tinte = (page: Page, x: number, y: number, w: number, h: number): Promise<number> =>
  page.evaluate(
    ([px, py, pw, ph]) => {
      const c = document.querySelector('.grund') as HTMLCanvasElement;
      // Stark vergrößert deckt die Fläche nur den sichtbaren Teil des Papiers ab
      const [r, q] = [c.getBoundingClientRect(), c.closest('.papier')!.getBoundingClientRect()];
      const [k, fein] = [q.width / 1092, c.width / r.width];
      const d = c.getContext('2d')!.getImageData((px * k + q.left - r.left) * fein, (py * k + q.top - r.top) * fein, pw * k * fein, ph * k * fein).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] < 110) n++;
      return n;
    },
    [x, y, w, h] as const
  );
async function neueSeite(page: Page, art: 'Mitschrift' | 'Aufgabe'): Promise<string> {
  await page.getByRole('button', { name: 'Neue Seite' }).click();
  await page.locator('.menue').getByRole('button', { name: art, exact: true }).click();
  await expect(page.locator('.papier')).toBeVisible();
  await page.locator('.titel').click();
  return idVon(page);
}

const HEFT = '/#/heft/heft-physik';
const kapitelKarte = (page: Page, name: string) => page.locator('.thema-karte', { has: page.getByText(name, { exact: true }) });
test.beforeEach(async ({ page }) => {
  const fehler: string[] = [];
  page.on('pageerror', (e) => fehler.push(e.message));
  page.on('console', (m) => m.type() === 'error' && fehler.push(m.text()));
  (page as unknown as { fehler: string[] }).fehler = fehler;
  // Die Einführung hat ihren eigenen Test
  await page.addInitScript(() => localStorage.getItem('mit-einfuehrung') || localStorage.setItem('bogen-einfuehrung', '["alle"]'));
  await page.goto('/');
  // Ein neues Heft ist leer
  await expect(page.locator('.umschlag')).toHaveCount(4);
  await page.evaluate(async () => {
    const [b, s] = await Promise.all([import('/tests/beispiel.ts' as string), import('/src/speicher.ts' as string)]);
    await s.sichereAlle(await b.beispiele());
  });
  // Alte Seiten kennen noch kein Heft. Beim nächsten Start liegen sie im richtigen
  await page.goto(HEFT);
  await page.reload();
  await expect(karte(page, 'Stehende Wellen')).toBeVisible();
});
test.afterEach(async ({ page }) => {
  expect((page as unknown as { fehler: string[] }).fehler).toEqual([]);
});

test('Schreiben, rückgängig, radieren und neu laden', async ({ page }) => {
  const id = await neueSeite(page, 'Mitschrift');
  await page.keyboard.type('Reibung & Haftung');
  await stift(page, welle(300, 250));
  await stift(page, welle(300, 330));
  await expect.poll(() => tinte(page, 290, 235, 170, 30)).toBeGreaterThan(200);
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect.poll(() => tinte(page, 290, 315, 170, 30)).toBe(0);
  await stift(page, welle(300, 410));
  // Sofort neu laden, ohne auf das verzögerte Sichern zu warten
  await page.reload();
  await expect(page.locator('.titel')).toHaveValue('Reibung & Haftung');
  await expect.poll(() => tinte(page, 290, 395, 170, 30)).toBeGreaterThan(200);
  expect((await gespeichert(page, id))?.dinge).toHaveLength(2);
  await page.getByRole('button', { name: 'Radierer' }).click();
  await stift(page, [[350, 230], [350, 275]]);
  await expect.poll(async () => (await gespeichert(page, id))?.dinge.length).toBe(1);
  await expect.poll(() => tinte(page, 290, 235, 170, 30)).toBe(0);
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect.poll(async () => (await gespeichert(page, id))?.dinge.length).toBe(2);
});

test('Finger und Handballen schreiben nicht', async ({ page }) => {
  const id = await neueSeite(page, 'Mitschrift');
  await stift(page, welle(300, 250), 'touch');
  await stift(page, [[500, 400]], 'touch');
  await page.waitForTimeout(400);
  expect((await gespeichert(page, id))?.dinge).toHaveLength(0);
});

test('Zudecken, auf dem Bogen antworten, aufdecken und einplanen', async ({ page }) => {
  await page.goto('/#/lernen');
  await page.getByRole('button', { name: 'Üben' }).click();
  const bogen = page.getByRole('region', { name: 'Abdeckbogen' });
  await expect(bogen).toBeVisible();
  const id = idVon(page);
  const vorher = await gespeichert(page, id);
  await stift(page, welle(40, 60), 'pen', '.bogen canvas');
  for (const [i, wahl] of ['Wusste ich', 'Nochmal', 'Wusste ich'].entries()) {
    await expect(bogen.getByText(`Frage ${i + 1} von 3`)).toBeVisible();
    await page.waitForTimeout(450);
    const oben = (await bogen.boundingBox())!.y;
    const griff = (await page.locator('.griff').boundingBox())!;
    await page.mouse.move(griff.x + 200, griff.y + 30);
    await page.mouse.down();
    await page.mouse.move(griff.x + 200, griff.y + 90, { steps: 4 });
    await page.mouse.up();
    // Ein kurzer Zug deckt nur ein paar Kästchen auf, noch nicht die ganze Antwort
    if (i === 0) await expect(page.getByRole('button', { name: 'Wusste ich' })).toHaveCount(0);
    await page.locator('.griff').focus();
    if (!(await page.getByRole('button', { name: 'Wusste ich' }).count())) await page.keyboard.press('Enter');
    await page.waitForTimeout(400);
    if (i < 2) expect((await bogen.boundingBox())!.y).toBeGreaterThan(oben + 40);
    await page.getByRole('button', { name: wahl }).click();
  }
  await expect(page.getByRole('status').getByLabel('Morgen')).toBeVisible();
  await expect(bogen).toHaveCount(0);
  const nachher = await gespeichert(page, id);
  // Die Schrift auf dem Bogen gehört nicht zur Seite
  expect(nachher?.dinge).toHaveLength(vorher!.dinge.length);
  expect(nachher?.stufe).toBe(0);
  await page.goto('/#/lernen');
  await expect(page.locator('.weiter-karte').getByRole('button', { name: 'Lernen' })).toBeVisible();
  await expect(page.locator('.kaestchen.dran')).toHaveCount(0);
});

/** Öffnet das Physik Lab und setzt den Versuch auf die Seite. */
async function versuch(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: 'Physik Lab', exact: true }).click();
  await mini(page, name).first().click();
  await expect(page.locator('.fenster')).toBeVisible();
}
const derVersuch = async (page: Page, id: string) => (await gespeichert(page, id))?.dinge.find((d) => d.t === 'v');

test('Versuch auf der Seite ausprobieren, festhalten und wieder öffnen', async ({ page }) => {
  await karte(page, 'Schiefe Ebene').click();
  const id = idVon(page);
  await page.getByRole('button', { name: 'Physik Lab', exact: true }).click();
  // Passend zum Titel steht die schiefe Ebene ganz oben, und ihr Bild ist gezeichnet
  await expect(page.locator('.mini').first().getByText('Schiefe Ebene')).toBeVisible();
  await expect(page.locator('.mini').first().locator('canvas')).toBeVisible();
  await page.locator('.mini').first().click();
  const fenster = page.getByRole('group', { name: 'Versuch Schiefe Ebene' });
  await expect(fenster).toBeVisible();
  // Die Auswahl macht Platz, Zeichnung und Regler sind beide zu sehen
  await expect(page.getByRole('complementary', { name: 'Physik Lab' })).toHaveCount(0);
  await expect(fenster.getByRole('button', { name: 'Fertig' })).toBeInViewport();
  await fenster.getByRole('slider').first().fill('40');
  await fenster.getByRole('button', { name: 'Fertig' }).click();
  await expect(fenster).toHaveCount(0);
  await expect.poll(async () => (await derVersuch(page, id))?.params?.angle).toBe(40);
  const d = (await derVersuch(page, id))!;
  expect(d.bild).toMatch(/^data:image\/png/);
  expect(d.bildDunkel).toMatch(/^data:image\/png/);
  expect(d.bild!.length + d.bildDunkel!.length).toBeLessThan(900_000);
  // Die Zeichnung steht auf dem Papier und übersteht das Neuladen
  await expect.poll(() => tinte(page, d.x, d.y, d.w, d.h)).toBeGreaterThan(1500);
  await page.reload();
  await expect(page.locator('.grund')).toBeVisible();
  await expect.poll(() => tinte(page, d.x, d.y, d.w, d.h)).toBeGreaterThan(1500);
  // Antippen lässt ihn mit denselben Werten weiterlaufen
  await stift(page, [[d.x + 300, d.y + 60]], 'touch');
  await expect(fenster).toBeVisible();
  await expect(fenster.getByRole('slider').first()).toHaveValue('40');
  await fenster.getByRole('slider').first().fill('15');
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(fenster).toHaveCount(0);
  await expect.poll(async () => (await derVersuch(page, id))?.params?.angle).toBe(40);
});

test('Am Versuch ziehen ändert Werte, daneben ziehen verschiebt ihn, Entfernen räumt auf', async ({ page }) => {
  const id = await neueSeite(page, 'Mitschrift');
  await versuch(page, 'Schiefe Ebene');
  const fenster = page.locator('.fenster');
  const winkel = fenster.getByRole('slider').first();
  await expect(winkel).not.toHaveValue('');
  await page.waitForTimeout(700);
  const vorher = Number(await winkel.inputValue());
  const c = (await fenster.locator('canvas').boundingBox())!;
  // Leere Ecke oben links: verschiebt die ganze Zeichnung
  await page.mouse.move(c.x + 12, c.y + 12);
  await page.mouse.down();
  await page.mouse.move(c.x + 72, c.y + 52, { steps: 6 });
  await page.mouse.up();
  const n = (await fenster.locator('canvas').boundingBox())!;
  expect(n.x - c.x).toBeGreaterThan(30);
  expect(Number(await winkel.inputValue())).toBe(vorher);
  // Den Griff suchen: Über ihm wechselt der Mauszeiger
  const griff = await page.evaluate(async ([x, y, w, h]) => {
    const el = document.querySelector('.fenster canvas') as HTMLCanvasElement;
    for (let j = 0.05; j < 1; j += 0.03)
      for (let i = 0.03; i < 1; i += 0.02) {
        el.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 1, pointerType: 'mouse', clientX: x + w * i, clientY: y + h * j }));
        if (/grab|pointer/.test(el.style.cursor)) return [x + w * i, y + h * j];
      }
    return null;
  }, [n.x, n.y, n.width, n.height] as const);
  expect(griff).not.toBeNull();
  await page.mouse.move(griff![0], griff![1] + 4);
  await page.mouse.down();
  await page.mouse.move(griff![0] + 5, griff![1] + 45, { steps: 6 });
  await page.mouse.up();
  await expect.poll(async () => Number(await winkel.inputValue())).not.toBe(vorher);
  expect((await fenster.locator('canvas').boundingBox())!.x).toBe(n.x);
  await fenster.getByRole('button', { name: 'Entfernen' }).click();
  await expect(fenster).toHaveCount(0);
  await expect.poll(async () => (await gespeichert(page, id))?.dinge.length).toBe(0);
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect.poll(async () => (await gespeichert(page, id))?.dinge.length).toBe(1);
});

test('Die Auswahl zeigt alle Versuche und lässt sich durchsuchen', async ({ page }) => {
  await neueSeite(page, 'Mitschrift');
  await page.getByRole('button', { name: 'Physik Lab', exact: true }).click();
  await expect(page.locator('.mini')).toHaveCount(62);
  await page.getByPlaceholder('Versuch suchen').fill('millikan');
  await expect(page.locator('.mini').first().getByText('Millikan-Versuch')).toBeVisible();
  await page.getByPlaceholder('Versuch suchen').fill('Chladni');
  await expect(page.getByText('gibt es nichts')).toBeVisible();
});

test('Formel und Aufgabe aus dem Physik Lab', async ({ page }) => {
  await karte(page, 'Schiefe Ebene').click();
  const id = idVon(page);
  await page.getByRole('button', { name: 'Physik Lab', exact: true }).click();
  const labor = page.getByRole('complementary', { name: 'Physik Lab' });
  await labor.getByRole('tab', { name: 'Formeln' }).click();
  await labor.locator('.zeile').first().click();
  await expect.poll(async () => (await gespeichert(page, id))?.dinge.filter((d) => d.t !== 's').map((d) => d.t)).toEqual(['f']);
  // Kasten verschieben und mit Rückgängig zurückholen
  const vor = (await gespeichert(page, id))!.dinge.find((d) => d.t === 'f')!;
  // Erst rollt das Papier weich zum neuen Kasten
  await page.waitForTimeout(700);
  const r = (await page.locator('.rahmen > canvas').boundingBox())!;
  await page.mouse.move(r.x + 20, r.y + 20);
  await page.mouse.down();
  await page.mouse.move(r.x + 120, r.y - 60, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => (await gespeichert(page, id))!.dinge.find((d) => d.t === 'f')!.x).toBeGreaterThan(vor.x + 50);
  await labor.getByRole('tab', { name: 'Aufgaben' }).click();
  await labor.getByRole('button', { name: 'Aufdecken' }).click();
  await expect(labor.locator('.schritt')).toHaveCount(3);
  await labor.locator('.zeile.aufgabe').first().click();
  await expect.poll(() => idVon(page)).not.toBe(id);
  await expect(page.locator('.titel')).not.toHaveValue('');
});

test('PDF, Papierkorb und Sicherung', async ({ page }) => {
  await karte(page, 'Schiefe Ebene').click();
  const id = idVon(page);
  await page.getByRole('button', { name: 'Mehr' }).click();
  const [pdf] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Als PDF sichern' }).click()]);
  expect(pdf.suggestedFilename()).toBe('Schiefe Ebene.pdf');
  const bytes = await readFile(await pdf.path());
  expect(bytes.subarray(0, 8).toString()).toBe('%PDF-1.4');
  expect(bytes.length).toBeGreaterThan(50_000);

  await page.getByRole('button', { name: 'Zurück zu Physik' }).click();
  await page.getByRole('button', { name: 'Zurück zu Start' }).click();
  await page.getByRole('button', { name: 'Einstellungen' }).click();
  const [sicherung] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Alles sichern' }).click()]);
  const datei = await sicherung.path();
  await page.goto(HEFT);
  await karte(page, 'Schiefe Ebene').click();
  await page.getByRole('button', { name: 'Mehr' }).click();
  await page.getByRole('button', { name: 'Seite löschen' }).click();
  await expect(karte(page, 'Schiefe Ebene')).toHaveCount(0);
  await page.getByRole('button', { name: 'Zurückholen' }).click();
  await expect(karte(page, 'Schiefe Ebene')).toBeVisible();

  // Alles weg, dann aus der Datei zurück
  await page.evaluate(() => new Promise((ok) => {
    const r = indexedDB.open('bogen');
    r.onsuccess = () => {
      const t = r.result.transaction('seiten', 'readwrite');
      t.objectStore('seiten').clear();
      t.oncomplete = ok;
    };
  }));
  await page.reload();
  await expect(page.locator('.schreibblatt')).toBeVisible();
  await expect(page.locator('.karte')).toHaveCount(0);
  await page.goto('/#/einstellungen');
  await page.locator('input[type=file]').setInputFiles({ name: 'falsch.json', mimeType: 'application/json', buffer: Buffer.from('{"app":"anders"}') });
  await expect(page.getByRole('status')).toContainText('keine Sicherung');
  await page.locator('input[type=file]').setInputFiles({ name: 'bogen.json', mimeType: 'application/json', buffer: await readFile(datei) });
  await expect(page.locator('.umschlag').first()).toBeVisible();
  await page.goto(HEFT);
  await expect(page.locator('.karte')).toHaveCount(2);
  expect((await gespeichert(page, id))?.titel).toBe('Schiefe Ebene');
});

test('Nichts ragt über den Rand', async ({ page }) => {
  const breit = (): Promise<number> => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(await breit()).toBeLessThanOrEqual(0);
  await page.locator('.karte').first().click();
  await expect(page.locator('.papier')).toBeVisible();
  expect(await breit()).toBeLessThanOrEqual(0);
  const zuKlein = await page.locator('.leiste button:visible, .leiste select:visible').evaluateAll((e) => e.filter((q) => q.getBoundingClientRect().height < 44 || q.getBoundingClientRect().width < 44).map((q) => q.outerHTML.slice(0, 80)));
  expect(zuKlein).toEqual([]);
});

/** Übungsstand oder eigene Schrift aus dem Speicher. */
const sache = <T>(page: Page, id: string): Promise<T | undefined> =>
  page.evaluate(
    (key) =>
      new Promise((ok) => {
        const r = indexedDB.open('bogen');
        r.onsuccess = () => {
          const q = r.result.transaction('sachen').objectStore('sachen').get(key);
          q.onsuccess = () => ok(q.result);
        };
      }),
    id
  ) as never;

test('Vom Kapitel über den Versuch zum Blatt: aufdecken, einplanen und die eigene Lösung behalten', async ({ page }) => {
  await page.goto('/#/lernen');
  await expect(page.locator('.thema-karte')).toHaveCount(32);
  await kapitelKarte(page, 'Kräfte').click();
  await expect(page.getByRole('navigation', { name: 'Dafür brauchst du' }).getByRole('link', { name: 'Bewegung' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Reibung am Hang' })).toBeVisible();
  await page.locator('.teil-versuch', { hasText: 'Schiefe Ebene' }).click();
  // Der Versuch läuft und lässt sich verstellen
  await expect(page.locator('.thema-bild canvas')).toBeVisible();
  await page.getByRole('slider').first().fill('40');
  await page.locator('.blattzeile', { has: page.getByText('Beschleunigung am Hang') }).click();
  const bogen = page.getByRole('region', { name: 'Abdeckbogen' });
  await expect(bogen).toBeVisible();
  await stift(page, welle(40, 60), 'pen', '.bogen canvas');
  const oben = (await bogen.boundingBox())!.y;
  // Per Taste rastet der Bogen genau unter der ersten Zeile ein: ein Tipp
  await page.locator('.griff').focus();
  await page.keyboard.press('ArrowDown');
  await expect.poll(async () => (await bogen.boundingBox())!.y - oben).toBeGreaterThan(40);
  await expect(page.getByRole('button', { name: 'Wusste ich' })).toHaveCount(0);
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Wusste ich' }).click();
  await expect(bogen).toHaveCount(0);
  const id = 'ef-incline.h.beschleunigung-am-hang';
  await expect.poll(async () => (await sache<{ stufe: number }>(page, id))?.stufe).toBe(1);
  // Die eigene Rechnung kommt mit der Frage ins Heft, das Übungsblatt selbst nicht
  await page.getByRole('button', { name: 'Ins Heft' }).click();
  await expect(page.locator('.titel')).toHaveValue('Beschleunigung am Hang');
  expect((await gespeichert(page, idVon(page)))?.dinge).toHaveLength(1);
  // Der Stand übersteht das Neuladen
  await page.goto('/#/thema/ef-incline');
  await page.reload();
  await expect(page.locator('.blattzeile .kaestchen.s1')).toHaveCount(1);
});

test('Meine Schrift: vorschreiben, sehen, radieren und in Zeichnungen wiederfinden', async ({ page }) => {
  // „Mathe“ hat ein a, daran sieht man auf dem Umschlag die eigene Schrift
  const wort = async (): Promise<string | null> => {
    await page.goto('/#/');
    await page.reload();
    return page.locator('a[href="#/heft/heft-mathe"] .schild path').first().getAttribute('d');
  };
  const vorher = await wort();
  expect(await wort()).toBe(vorher);
  await page.goto('/#/schrift');
  await expect(page.getByRole('heading', { name: 'Meine Schrift' })).toBeVisible();
  // Feld eins von „a“ liegt bei x 32, y 52, die Grundlinie drei Kästchen tiefer
  await stift(page, [[50, 100], [60, 90], [80, 95], [80, 128], [55, 128], [50, 112]]);
  type Schrift = { proben: Record<string, Array<{ w: number; zelle: number }>> };
  await expect.poll(async () => (await sache<Schrift>(page, 'schrift'))?.proben.a?.length).toBe(1);
  await stift(page, [[130, 100], [160, 128]]);
  await expect.poll(async () => (await sache<Schrift>(page, 'schrift'))?.proben.a?.map((q) => q.zelle)).toEqual([0, 1]);
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect.poll(async () => (await sache<Schrift>(page, 'schrift'))?.proben.a?.length).toBe(1);
  // Ein Strich neben den Feldern zählt nicht
  await stift(page, [[4, 60], [20, 64]]);
  // Auf dem Schild steht der Name jetzt in der eigenen Schrift
  const roh = await sache<Schrift>(page, 'schrift');
  expect(await wort()).not.toBe(vorher);
  await page.goto('/#/schrift');
  await expect(page.getByRole('heading', { name: 'Meine Schrift' })).toBeVisible();
  // Verfeinert wird nur beim Zeigen, gespeichert bleibt genau, was man geschrieben hat
  expect(await sache<Schrift>(page, 'schrift')).toEqual(roh);
  await page.getByRole('button', { name: 'Radierer' }).click();
  await stift(page, [[60, 100], [70, 110]]);
  await expect.poll(async () => Object.keys((await sache<Schrift>(page, 'schrift'))?.proben ?? { x: 1 })).toEqual([]);
});

test('Lasso: auswählen, verschieben, kopieren, löschen, vor und zurück', async ({ page }) => {
  const id = await neueSeite(page, 'Mitschrift');
  await stift(page, welle(300, 250));
  await stift(page, welle(300, 500));
  const xs = async (): Promise<number[]> => ((await gespeichert(page, id))?.dinge ?? []).map((d) => (d as unknown as { p: number[] }).p[1]);
  await expect.poll(async () => (await xs()).length).toBe(2);
  await page.getByRole('button', { name: 'Lasso' }).click();
  await stift(page, [[280, 220], [480, 220], [480, 290], [280, 290], [280, 222]]);
  const rahmen = page.locator('.rahmen > canvas');
  await expect(rahmen).toBeVisible();
  const r = (await rahmen.boundingBox())!;
  await page.mouse.move(r.x + 30, r.y + 10);
  await page.mouse.down();
  await page.mouse.move(r.x + 30, r.y + 90, { steps: 4 });
  await page.mouse.up();
  await expect.poll(async () => (await xs())[0]).toBeGreaterThan(300);
  expect((await xs())[1]).toBe(500);
  await page.getByRole('button', { name: 'Kopieren' }).click();
  await page.getByRole('button', { name: 'Hier einfügen' }).click();
  await expect.poll(async () => (await xs()).length).toBe(3);
  await page.getByRole('button', { name: 'Entfernen' }).click();
  await expect.poll(async () => (await xs()).length).toBe(2);
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect.poll(async () => (await xs()).length).toBe(3);
  await page.getByRole('button', { name: 'Wiederholen' }).click();
  await expect.poll(async () => (await xs()).length).toBe(2);
});

test('Getippter Text steht in Handschrift auf den Linien und lässt sich ändern', async ({ page }) => {
  const id = await neueSeite(page, 'Mitschrift');
  const texte = async (): Promise<string[]> => (await gespeichert(page, id))!.dinge.flatMap((d) => (d.t === 'f' && d.text ? [d.text.inhalt] : []));
  // Mit einer Tastatur einfach lostippen, gleich nach dem Titel
  await page.locator('.titel').press('Enter');
  await page.keyboard.type('Es gilt $v = g t$');
  await page.keyboard.press('Enter');
  await page.keyboard.type('<b>und</b> mehr');
  // Daneben getippt heißt fertig, der Stift hinterlässt dabei keinen Punkt
  await stift(page, [[600, 700]]);
  await expect.poll(texte).toEqual(['Es gilt $v = g t$\n<b>und</b> mehr']);
  const s = await gespeichert(page, id);
  expect(s!.dinge.length).toBe(1);
  expect(s!.dinge[0]).toMatchObject({ x: 286, tex: '' });
  await stift(page, [[300, 120]], 'touch');
  await page.getByRole('button', { name: 'Ändern' }).click();
  await page.getByRole('textbox', { name: 'Text' }).fill('Kurz');
  // Auch wer sofort zurückgeht, verliert nichts
  await page.locator('[data-zurueck]').first().click();
  await expect.poll(texte).toEqual(['Kurz']);
});

test('Kopieren und auf einer anderen Seite einfügen, größer ziehen, mit der Tastatur löschen', async ({ page }) => {
  await beschrieben(page, 'Mechanik', [['F = m \\cdot a', 300, 335]]);
  await stift(page, [[305, 330]], 'touch');
  await page.keyboard.press('ControlOrMeta+c');
  await page.locator('[data-zurueck]').first().click();
  const id = await neueSeite(page, 'Mitschrift');
  await page.locator('.titel').press('Enter');
  await page.getByRole('button', { name: 'Mehr' }).click();
  await page.getByRole('button', { name: 'Einfügen', exact: true }).click();
  const breite = async (): Promise<number> => {
    const xs = (await gespeichert(page, id))!.dinge.flatMap((d) => (d.t === 's' ? d.p.filter((_, i) => i % 3 === 0) : []));
    return xs.length ? Math.max(...xs) - Math.min(...xs) : 0;
  };
  await expect.poll(breite).toBeGreaterThan(50);
  const vorher = await breite();
  const ecke = (await page.locator('.rahmen .ecke').boundingBox())!;
  await page.mouse.move(ecke.x + 22, ecke.y + 22);
  await page.mouse.down();
  await page.mouse.move(ecke.x + 102, ecke.y + 60, { steps: 4 });
  await page.mouse.up();
  await expect.poll(breite).toBeGreaterThan(vorher * 1.3);
  await page.keyboard.press('Backspace');
  await expect.poll(breite).toBe(0);
  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(breite).toBeGreaterThan(vorher * 1.3);
  // Mit dem Lasso ins Leere: Dort landet es genau an der Stelle
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Lasso' }).click();
  await stift(page, [[600, 800]]);
  await page.getByRole('group', { name: 'Hier einfügen' }).getByRole('button', { name: 'Einfügen' }).click();
  await expect.poll(async () => (await gespeichert(page, id))!.dinge.some((d) => d.t === 's' && Math.abs(d.p[1] - 800) < 40)).toBe(true);
});

test('Radieren: ganze Striche oder nur die Stelle', async ({ page }) => {
  const id = await neueSeite(page, 'Mitschrift');
  const linie = (y: number): Array<[number, number]> => Array.from({ length: 30 }, (_, i) => [300 + i * 12, y + 6 * Math.sin(i / 4)]);
  await stift(page, linie(300));
  await page.getByRole('button', { name: 'Radierer' }).click();
  await page.getByRole('button', { name: 'Radierer' }).click();
  await page.getByRole('radio', { name: 'Nur die Stelle' }).click();
  await stift(page, [[470, 270], [472, 300], [474, 330]]);
  const striche = async (): Promise<number> => (await gespeichert(page, id))!.dinge.length;
  await expect.poll(striche).toBe(2);
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect.poll(striche).toBe(1);
  await page.waitForTimeout(450);
  await page.getByRole('button', { name: 'Radierer' }).click();
  await page.getByRole('radio', { name: 'Ganze Striche' }).click();
  await stift(page, [[470, 270], [472, 300], [474, 330]]);
  await expect.poll(striche).toBe(0);
});

test('Vergrößern, dann schreibt der Stift noch an der richtigen Stelle', async ({ page }) => {
  const id = await neueSeite(page, 'Mitschrift');
  const breite = async (): Promise<number> => (await page.locator('.papier').boundingBox())!.width;
  const vorher = await breite();
  await page.evaluate(() => {
    const f = document.querySelector('.flaeche')!;
    for (let i = 0; i < 6; i++) f.dispatchEvent(new WheelEvent('wheel', { ctrlKey: true, deltaY: -12, clientX: 500, clientY: 400, bubbles: true, cancelable: true }));
  });
  await expect.poll(breite).toBeGreaterThan(vorher * 1.8);
  await page.waitForTimeout(300);
  // Die Zeichenfläche beginnt jetzt nicht mehr am Papierrand, der Stift trifft trotzdem genau
  const [ox, oy] = await page.evaluate(() => {
    const [f, q] = ['.frisch', '.papier'].map((w) => document.querySelector(w)!.getBoundingClientRect());
    return [f.left - q.left, f.top - q.top].map((d) => (d / q.width) * 1092);
  });
  await stift(page, welle(400 - ox, 300 - oy));
  await expect.poll(async () => ((await gespeichert(page, id))?.dinge[0] as unknown as { p: number[] } | undefined)?.p[0]).toBeCloseTo(400, 0);
  expect(await tinte(page, 390, 285, 170, 30)).toBeGreaterThan(200);
});

test('Foto einfügen, eigene Formel tippen, Seite duplizieren und suchen', async ({ page }) => {
  const id = await neueSeite(page, 'Mitschrift');
  await page.keyboard.type('Arbeitsblatt');
  await page.getByRole('button', { name: 'Mehr' }).click();
  const [wahl] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Foto einfügen' }).click()]);
  await wahl.setFiles('heft/public/bogen-512.png');
  await expect.poll(async () => (await gespeichert(page, id))?.dinge.map((d) => d.t)).toEqual(['b']);
  expect((await gespeichert(page, id))!.dinge[0].bild).toMatch(/^data:image\/jpeg/);
  await page.getByRole('button', { name: 'Physik Lab', exact: true }).click();
  await page.getByRole('tab', { name: 'Formeln' }).click();
  await page.getByRole('searchbox').fill('UB = m*v^2/(2*e)');
  await page.locator('.zeile', { hasText: 'Deine Formel' }).click();
  await expect.poll(async () => (await gespeichert(page, id))?.dinge.length).toBe(2);
  expect(((await gespeichert(page, id))!.dinge[1] as unknown as { tex: string }).tex).toBe('U_{B} = \\frac{m \\cdot v^{2}}{2 \\cdot e}');
  await page.getByRole('button', { name: 'Mehr' }).click();
  await page.getByRole('button', { name: 'Duplizieren' }).click();
  await expect(page.locator('.titel')).toHaveValue('Arbeitsblatt (Kopie)');
  await page.getByRole('button', { name: 'Zurück zu Physik' }).click();
  await page.getByRole('button', { name: 'Zurück zu Start' }).click();
  await page.getByRole('searchbox').fill('arbeitsbl');
  await expect(page.locator('.karte:visible')).toHaveCount(2);
  await page.getByRole('searchbox').fill('Fadenstrahl');
  await expect(page.locator('.blattzeile:visible').first()).toBeVisible();
});

test('Endgültig löschen geht nur durch Halten', async ({ page }) => {
  await karte(page, 'Schiefe Ebene').click();
  await page.getByRole('button', { name: 'Mehr' }).click();
  await page.getByRole('button', { name: 'Seite löschen' }).click();
  await expect(page.locator('.meldung')).toContainText('Papierkorb');
  await page.goto('/#/');
  await page.getByRole('link', { name: 'Papierkorb' }).click();
  await karte(page, 'Schiefe Ebene').click();
  await page.getByRole('button', { name: 'Mehr' }).click();
  const weg = page.locator('.halten');
  // Ein kurzer Tipp reicht nicht, der Knopf erklärt sich dann selbst
  await weg.click();
  await expect(weg).toHaveText('Gedrückt halten');
  await weg.click({ delay: 1200 });
  await expect(page.getByText('Der Papierkorb ist leer.')).toBeVisible();
  await expect(page.locator('.karte')).toHaveCount(0);
});

test('Alte Beispielseiten verschwinden, eigene Änderungen bleiben', async ({ page }) => {
  await karte(page, 'Stehende Wellen').click();
  await expect(page.locator('.papier')).toBeVisible();
  await stift(page, welle(300, 1200));
  const id = idVon(page);
  await expect.poll(async () => (await gespeichert(page, id))?.dinge.length).toBeGreaterThan(5);
  await page.waitForTimeout(400);
  await page.evaluate(() => localStorage.setItem('bogen-start', '1'));
  await page.goto(HEFT);
  await page.reload();
  await expect(karte(page, 'Stehende Wellen')).toBeVisible();
  await expect(karte(page, 'Schiefe Ebene')).toHaveCount(0);
  await page.goto('/#/');
  await page.getByRole('link', { name: 'Papierkorb' }).click();
  await expect(karte(page, 'Schiefe Ebene')).toBeVisible();
});

test('Im Heft losschreiben: Der erste Strich ist schon auf der neuen Seite', async ({ page }) => {
  const blatt = page.locator('.schreibblatt');
  const k = Math.min(1, (page.viewportSize()!.width - 24) / 1092);
  await blatt.evaluate(
    (el, [skala, a, b]) => {
      const c = el.querySelector('.frisch')!;
      const r = c.getBoundingClientRect();
      // Zwei Striche kurz hintereinander, beide müssen ankommen
      for (const zug of [a, b] as Array<Array<[number, number]>>) {
        const los = (n: string, [x, y]: [number, number], p: number) => c.dispatchEvent(new PointerEvent(n, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'pen', clientX: r.left + x * (skala as number), clientY: r.top + y * (skala as number), pressure: p, button: n === 'pointermove' ? -1 : 0, buttons: 1 }));
        los('pointerdown', zug[0], 0.5);
        for (const q of zug.slice(1)) los('pointermove', q, 0.5);
        los('pointerup', zug[zug.length - 1], 0);
      }
    },
    [k, welle(300, 120, 20), welle(300, 180, 20)] as const
  );
  await expect(page.locator('.papier .grund')).toBeVisible();
  const s = (await gespeichert(page, idVon(page)))!;
  expect(s.dinge).toHaveLength(2);
  const p = (s.dinge[0] as unknown as { p: number[] }).p;
  expect(Math.abs(p[0] - 300)).toBeLessThan(1);
  expect(Math.abs(p[1] - 120)).toBeLessThan(1);
  await expect.poll(() => tinte(page, 290, 105, 120, 30)).toBeGreaterThan(20);
});

const frage = async (page: Page, wahl: 'Wusste ich' | 'Nochmal'): Promise<void> => {
  await page.locator('.griff').focus();
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: wahl }).click();
};
test('Lernzettel: ausprobieren, Tipp, selbst erklären, unterbrechen, weitermachen und behalten', async ({ page }) => {
  const id = 'relativ.l.zeit-ist-nicht-fur-alle-gleich';
  await page.goto(`/#/lernen/${id}`);
  const bogen = page.getByRole('region', { name: 'Abdeckbogen' });
  await expect(bogen.getByText('Frage 1 von 6')).toBeVisible();
  // Der Versuch läuft auf dem Blatt und lässt sich verstellen
  await expect(page.locator('.papier .fenster canvas')).toBeVisible();
  await page.getByRole('slider').first().fill('0.8');
  await expect(page.locator('.lern-regler .wert').first()).toContainText('0,8');
  await expect(page.locator('.tipps')).toBeHidden();
  await page.getByRole('button', { name: 'Tipp' }).click();
  await expect(page.locator('.tipps').getByLabel('langsamer', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Wusste ich' })).toHaveCount(0);
  await stift(page, welle(40, 160), 'pen', '.bogen canvas');
  await frage(page, 'Wusste ich');
  await expect(bogen.getByText('Frage 2 von 6')).toBeVisible();
  await stift(page, welle(40, 120), 'pen', '.bogen canvas');
  // Mittendrin weg: In der Lernecke geht es genau dort weiter
  await expect.poll(async () => (await sache<{ jeFrage: unknown[][] }>(page, `halb.${id}`))?.jeFrage.map((f) => f.length)).toEqual([1, 1]);
  await page.goto('/#/lernen');
  await page.reload();
  await page.locator('.weiter-karte').getByRole('button', { name: 'Weiter' }).click();
  await expect(bogen.getByText('Frage 2 von 6')).toBeVisible();
  for (let i = 0; i < 5; i++) await frage(page, 'Wusste ich');
  await expect(bogen).toHaveCount(0);
  await expect.poll(async () => (await sache<{ stufe: number }>(page, id))?.stufe).toBe(1);
  await expect.poll(async () => sache(page, `halb.${id}`)).toBeUndefined();
  // Die eigene Erklärung wird eine Heftseite mit den Fragen im Rand, die man dort wieder üben kann
  await page.getByRole('button', { name: 'Ins Heft' }).click();
  await expect(page.locator('.titel')).toHaveValue('Zeit ist nicht für alle gleich');
  const s = (await gespeichert(page, idVon(page))) as unknown as { dinge: Array<{ t: string }>; rand: unknown[] };
  expect(s.dinge.map((d) => d.t).sort()).toEqual(['s', 's', 'v']);
  expect(s.rand).toHaveLength(6);
  await page.getByRole('button', { name: 'Zudecken' }).click();
  await expect(bogen.getByText('Frage 1 von 6')).toBeVisible();
});

test('Lernzettel ganz lesen und wieder zudecken', async ({ page }) => {
  await page.goto('/#/lernen/radioaktiv.l.zerfallsgesetz');
  const bogen = page.getByRole('region', { name: 'Abdeckbogen' });
  await expect(bogen).toBeVisible();
  await page.getByRole('button', { name: 'Lesen' }).click();
  await expect(bogen).toHaveCount(0);
  await expect.poll(() => tinte(page, 286, 900, 700, 250)).toBeGreaterThan(300);
  await page.getByRole('button', { name: 'Zudecken' }).click();
  await expect(bogen.getByText('Frage 1 von 7')).toBeVisible();
});

test('Klausur planen: Danach kommt zuerst, was drankommt', async ({ page }) => {
  await page.goto('/#/lernen');
  await page.getByRole('button', { name: 'Klausur' }).click();
  // Ohne Kapitel geht es nicht weiter
  await page.getByRole('button', { name: 'Fertig' }).click();
  await expect(page.locator('.tagwahl')).toContainText('in 7 Tagen');
  await page.getByRole('button', { name: 'Einen Tag später' }).click();
  await expect(page.locator('.tagwahl')).toContainText('in 8 Tagen');
  await page.getByRole('button', { name: 'Einen Tag früher' }).click();
  await kapitelKarte(page, 'Induktion').click();
  await kapitelKarte(page, 'Quanten').click();
  await page.getByRole('button', { name: 'Fertig' }).click();
  await expect(page.locator('.klausur-knopf')).toHaveText('Klausur in 7 Tagen');
  // Erst die eigene Seite, die heute dran ist, dann die Kapitel der Klausur im Wechsel
  const naechstes = page.locator('.weiter-karte').getByRole('heading');
  await expect(naechstes.getByText('Stehende Wellen')).toBeVisible();
  const lege = (ort: string, was: Record<string, unknown>): Promise<unknown> =>
    page.evaluate(
      ([o, w]) =>
        new Promise((ok) => {
          const q = indexedDB.open('bogen');
          q.onsuccess = () => {
            const t = q.result.transaction(o as string, 'readwrite');
            const st = t.objectStore(o as string);
            const alle = st.getAll();
            alle.onsuccess = () => (o === 'seiten' ? alle.result.map((s) => ({ ...s, ...(w as object) })) : [w]).forEach((s) => void st.put(s));
            t.oncomplete = ok;
          };
        }),
      [ort, was] as const
    );
  await lege('seiten', { faellig: '2999-01-01' });
  await page.reload();
  await expect(naechstes.getByText('Fluss und Spannung')).toBeVisible();
  await lege('sachen', { id: 'induktion.l.fluss-und-spannung', stufe: 1, faellig: '2999-01-01' });
  await page.reload();
  await expect(naechstes.getByText('Photoeffekt')).toBeVisible();
  await page.reload();
  await page.locator('.klausur-knopf').click();
  await expect(page.locator('.thema-karte[aria-pressed=true]')).toHaveCount(2);
  await page.getByRole('button', { name: 'Löschen' }).click();
  await expect(page.locator('.klausur-knopf')).toHaveText('Klausur');
});

test('Angestrichenes wird zur Lücke', async ({ page }) => {
  const id = await neueSeite(page, 'Mitschrift');
  await stift(page, welle(400, 400));
  await stift(page, welle(400, 600));
  await page.getByRole('button', { name: 'Marker' }).click();
  await stift(page, welle(400, 402));
  await stift(page, welle(400, 602));
  await page.getByRole('button', { name: 'Zudecken' }).click();
  await expect(page.locator('.luecke')).toHaveCount(2);
  await expect(page.getByRole('region', { name: 'Abdeckbogen' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Lücke 1 aufdecken' }).click();
  await expect(page.getByRole('button', { name: 'Wusste ich' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Lücke 2 aufdecken' }).click();
  await page.getByRole('button', { name: 'Wusste ich' }).click();
  await expect(page.locator('.luecke')).toHaveCount(0);
  await expect.poll(async () => (await gespeichert(page, id))?.stufe).toBe(1);
});

test('Die Einführung kommt einmal und lässt sich wieder holen', async ({ page }) => {
  await page.evaluate(() => {
    localStorage.setItem('mit-einfuehrung', '1');
    localStorage.removeItem('bogen-einfuehrung');
    location.hash = '#/';
  });
  await page.reload();
  const zettel = page.locator('.hinweis');
  for (const wort of ['Schlag ein Heft auf', 'Hier lernst du']) {
    await expect(zettel).toContainText(wort);
    const k = (await zettel.boundingBox())!;
    const v = page.viewportSize()!;
    expect(k.x >= 0 && k.y >= 0 && k.x + k.width <= v.width && k.y + k.height <= v.height).toBe(true);
    await zettel.getByRole('button').click();
  }
  await expect(zettel).toHaveCount(0);
  await page.reload();
  await expect(page.locator('.umschlag').first()).toBeVisible();
  await page.waitForTimeout(1000);
  await expect(zettel).toHaveCount(0);
  await page.getByRole('button', { name: 'Einstellungen' }).click();
  await page.getByRole('button', { name: 'Einführung noch einmal zeigen' }).click();
  await expect(zettel).toBeVisible();
});

/** Legt eine Seite mit Geschriebenem an, so als hätte man es mit dem Stift hineingeschrieben. */
async function beschrieben(page: Page, fach: string, zeilen: Array<[string, number, number]>): Promise<string> {
  const id = await page.evaluate(
    async ([f, z]) => {
      const [sp, fs] = await Promise.all([import('/src/speicher.ts' as string), import('/src/formelschrift.ts' as string)]);
      const dinge = (z as Array<[string, number, number]>).flatMap(([tex, x, y]) => fs.setzeFormel(tex).zuege.map((q: number[]) => ({ t: 's', mit: 'stift', p: Array.from({ length: q.length / 2 }, (_, i) => [x + q[2 * i] * 34, y + q[2 * i + 1] * 34, 0.5]).flat() })));
      const neu = { ...sp.neueSeite(f, 'mitschrift', 'Beschleunigung'), dinge, heft: f === 'Mathe' ? 'heft-mathe' : 'heft-physik' };
      await sp.sichere(neu);
      location.hash = `#/seite/${neu.id}`;
      return neu.id;
    },
    [fach, zeilen] as const
  );
  await expect(page.locator('.papier')).toBeVisible();
  await page.waitForTimeout(500);
  return id;
}

test('Formel antippen, sauber einsetzen und als Diagramm zeichnen', async ({ page }) => {
  const id = await beschrieben(page, 'Mechanik', [['v_0 = 20', 300, 170], ['v_0 = 35', 300, 240], ['s = v_0 \\cdot t + \\frac{1}{2} \\cdot a \\cdot t^2', 300, 330]]);
  await stift(page, [[305, 325]], 'touch');
  await page.getByRole('button', { name: 'Übernehmen' }).click();
  await page.getByRole('button', { name: 'Graph' }).click();
  // Zwei Werte stehen auf der Seite, der nähere ist vorgewählt
  await expect(page.locator('.frage [aria-pressed=true]')).toHaveText('35 m/s');
  await page.getByRole('button', { name: '20 m/s' }).click();
  await page.getByRole('button', { name: 'Zeichnen' }).click();
  await page.getByRole('button', { name: 'Fertig' }).click();
  const s = await gespeichert(page, id);
  const d = s!.dinge.find((q) => q.t === 'v')!;
  expect(d.params).toMatchObject({ x: 't', 'w_v_{0}': 20 });
  expect(s!.dinge.some((q) => q.t === 'f')).toBe(true);
});

test('Ein falsch gelesenes Zeichen antippen, tauschen, und das Heft merkt es sich', async ({ page }) => {
  const id = await beschrieben(page, 'Mathe', [['f(x) = 2x^2', 300, 170]]);
  await stift(page, [[305, 165]], 'touch');
  const karte = page.getByRole('group', { name: 'Erkannt' });
  await expect(karte.locator('.zeichenfeld')).toHaveCount(8);
  // Getroffen wird das nächste Zeichen, hier die Hochzahl ganz rechts
  const bild = (await karte.locator('.tafel svg').boundingBox())!;
  await page.mouse.click(bild.x + bild.width - 8, bild.y + 10);
  await expect(karte.locator('.zeichenfeld').last()).toHaveAttribute('aria-expanded', 'true');
  await karte.getByRole('button', { name: '3', exact: true }).click();
  await expect(karte.locator('.tasten')).toBeHidden();
  // Dasselbe nur mit der Tastatur
  await karte.getByRole('button', { name: '6. Zeichen ändern' }).focus();
  await page.keyboard.press('Enter');
  await karte.getByRole('textbox', { name: 'Anderes Zeichen' }).fill('5');
  await karte.getByRole('button', { name: 'Übernehmen' }).click();
  await expect.poll(async () => (await gespeichert(page, id))!.dinge.map((d) => (d as unknown as { tex?: string }).tex?.replace(/\s/g, '')).join()).toBe('f(x)=5x^{3}');
  // Nur zum Lesen gemerkt, die eigene Schrift im Heft bleibt unberührt
  await expect.poll(async () => Object.keys((await sache<{ gelernt?: object }>(page, 'schrift'))?.gelernt ?? {}).sort().join('')).toBe('35');
  expect(Object.keys((await sache<{ proben: object }>(page, 'schrift'))!.proben)).toEqual([]);
});

test('Aus einer Funktion wird sofort ein Graph, jede Zahl ist ein Regler', async ({ page }) => {
  const id = await beschrieben(page, 'Mechanik', [['f(x) = 2x^2 - 3', 300, 170]]);
  await stift(page, [[305, 165]], 'touch');
  await page.getByRole('button', { name: 'Graph' }).click();
  await expect(page.getByRole('slider', { name: 'a', exact: true })).toHaveValue('2');
  await expect(page.getByRole('slider', { name: 'b', exact: true })).toHaveValue('-3');
  await page.getByRole('slider', { name: 'a', exact: true }).fill('-1.5');
  await page.getByRole('button', { name: 'Fertig' }).click();
  const s = await gespeichert(page, id);
  // Die Handschrift bleibt stehen, darunter liegt der Graph
  expect(s!.dinge.filter((q) => q.t === 's').length).toBeGreaterThan(8);
  expect(s!.dinge.find((q) => q.t === 'v')!.params).toMatchObject({ w_a: -1.5, w_b: -3, x: 'x' });
});

test('Jedes Heft hat sein Fach: Mathe Lab nur in Mathe, ohne Fach kein Lab', async ({ page }) => {
  await beschrieben(page, 'Mathe', [['f(x) = x^2', 300, 170]]);
  await expect(page.getByRole('button', { name: 'Physik Lab' })).toBeHidden();
  await expect(page.getByRole('button', { name: 'Mathe Lab' })).toBeVisible();
  await page.getByRole('button', { name: 'Zurück zu Mathe' }).click();
  await expect(karte(page, 'Beschleunigung')).toBeVisible();
  await page.goto(HEFT);
  await expect(karte(page, 'Beschleunigung')).toHaveCount(0);
  await page.goto('/#/heft/heft-notizen');
  await neueSeite(page, 'Mitschrift');
  await expect(page.getByRole('button', { name: /Lab$/ })).toHaveCount(0);
});

test('Ordner und Hefte: anlegen, Fach vorschlagen, Seite verschieben, löschen und zurückholen', async ({ page }) => {
  await page.goto('/#/');
  await page.getByRole('button', { name: 'Neues Heft' }).click();
  const fenster = page.locator('.dialog');
  await fenster.getByRole('radio', { name: 'Ordner', exact: true }).click();
  // Ohne Namen geht es nicht weiter
  await fenster.getByRole('button', { name: 'Anlegen' }).click();
  await fenster.getByRole('textbox', { name: 'Name' }).fill('Klasse 12');
  await fenster.getByRole('button', { name: 'Anlegen' }).click();
  await expect(page.getByRole('heading', { name: 'Klasse 12' })).toBeVisible();
  // Im Ordner ein Heft: Aus dem Namen wird das Fach vorgeschlagen
  await page.getByRole('button', { name: 'Neues Heft' }).click();
  await fenster.getByRole('textbox', { name: 'Name' }).fill('Mathe LK');
  await expect(fenster.getByRole('radio', { name: 'Mathe', exact: true })).toHaveAttribute('aria-checked', 'true');
  await fenster.getByRole('radio', { name: 'Tinte' }).click();
  await fenster.getByRole('radio', { name: 'Lose Blätter' }).click();
  await fenster.getByRole('button', { name: 'Anlegen' }).click();
  await expect(page.getByRole('heading', { name: 'Mathe LK' })).toBeVisible();
  await page.getByRole('button', { name: 'Zurück zu Klasse 12' }).click();
  await expect(page.locator('.umschlag [data-farbe="3"]')).toHaveCount(1);

  // Eine Seite wandert in das neue Heft und bekommt dessen Fach
  await page.goto(HEFT);
  await karte(page, 'Schiefe Ebene').click();
  const id = idVon(page);
  await page.getByRole('button', { name: 'Mehr' }).click();
  await page.getByRole('button', { name: 'In anderes Heft' }).click();
  await fenster.getByRole('button', { name: 'Mathe LK' }).click();
  await expect(page.getByRole('button', { name: 'Zurück zu Mathe LK' })).toBeVisible();
  await expect.poll(async () => ((await gespeichert(page, id)) as unknown as { fach: string })?.fach).toBe('Mathe');

  // Das ganze Heft in den Papierkorb und wieder zurück
  await page.getByRole('button', { name: 'Zurück zu Mathe LK' }).click();
  await page.getByRole('button', { name: 'Heft ändern' }).click();
  await fenster.locator('.halten').click({ delay: 1200 });
  await expect.poll(async () => Boolean((await gespeichert(page, id))?.geloescht)).toBe(true);
  await page.getByRole('button', { name: 'Zurückholen' }).click();
  await expect.poll(async () => Boolean((await gespeichert(page, id))?.geloescht)).toBe(false);
  // Beim nächsten Öffnen ist alles noch da, und Bogen macht auf der offenen Seite weiter
  await page.goto(`/#/seite/${id}`);
  await expect(page.locator('.papier')).toBeVisible();
  await page.waitForTimeout(500);
  await page.goto('/');
  await expect(page).toHaveURL(new RegExp(`#/seite/${id}`));
});

test('Stift einstellen und Geschriebenes verfeinern', async ({ page }) => {
  const id = await beschrieben(page, 'Mechanik', [['F = m \\cdot a', 300, 335]]);
  const knopf = page.getByRole('button', { name: 'Stift', exact: true });
  await knopf.click();
  await page.getByRole('slider', { name: 'Dicke' }).fill('0.4');
  await page.getByRole('radio', { name: 'Rot' }).click();
  await page.getByRole('radio', { name: 'Gestrichelt' }).click();
  await stift(page, welle(300, 600));
  await expect(page.locator('.stiftwahl')).toHaveCount(0);
  await expect.poll(async () => (await gespeichert(page, id))!.dinge.at(-1)).toMatchObject({ dicke: 1.55, farbe: 'rot', linie: 'strich' });
  // Der Bleistift hat seine eigenen Einstellungen, und nach dem Neuladen ist alles noch da
  await page.reload();
  await page.getByRole('button', { name: 'Bleistift' }).click();
  await stift(page, welle(300, 700));
  await expect.poll(async () => (await gespeichert(page, id))!.dinge.at(-1)).not.toHaveProperty('farbe');
  await page.getByRole('button', { name: 'Stift', exact: true }).click();
  await stift(page, welle(300, 800));
  await expect.poll(async () => (await gespeichert(page, id))!.dinge.at(-1)).toMatchObject({ farbe: 'rot', linie: 'strich' });
  await stift(page, [[305, 330]], 'touch');
  await page.getByRole('button', { name: 'Verfeinern' }).click();
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect.poll(async () => (await gespeichert(page, id))!.dinge.length).toBeGreaterThan(4);
});

test('Geschriebenes umfärben, und die Formel daraus behält die Farbe', async ({ page }) => {
  const id = await beschrieben(page, 'Mechanik', [['F = m \\cdot a', 300, 335]]);
  await stift(page, [[305, 330]], 'touch');
  await page.getByRole('button', { name: 'Farbe' }).click();
  await page.getByRole('radio', { name: 'Grün' }).click();
  await expect.poll(async () => new Set((await gespeichert(page, id))!.dinge.map((d) => (d as { farbe?: string }).farbe)).size).toBe(1);
  await page.getByRole('button', { name: 'Übernehmen' }).click();
  await expect.poll(async () => (await gespeichert(page, id))!.dinge).toMatchObject([{ t: 'f', farbe: 'gruen' }]);
});

test('Papier wählen, und das nächste Blatt im Heft sieht genauso aus', async ({ page }) => {
  const id = await beschrieben(page, 'Mathe', [['x', 300, 335]]);
  const mehr = page.getByRole('button', { name: 'Mehr' });
  await mehr.click();
  await expect(page.getByRole('radio', { name: 'Gepunktet' })).toHaveAttribute('aria-checked', 'true');
  await page.getByRole('radio', { name: 'Liniert' }).click();
  await expect.poll(async () => (await gespeichert(page, id))!.papier).toBe('linien');
  await page.goto('/#/heft/heft-mathe');
  await page.getByRole('button', { name: 'Neue Seite' }).click();
  await page.getByRole('button', { name: 'Mitschrift' }).click();
  await expect(page.locator('.papier')).toBeVisible();
  await expect(page).toHaveURL(/#\/seite\//);
  await mehr.click();
  await expect(page.getByRole('radio', { name: 'Liniert' })).toHaveAttribute('aria-checked', 'true');
});

test('Eine angefangene Formel wird ergänzt', async ({ page }) => {
  const id = await beschrieben(page, 'Mechanik', [['s = v_0 \\cdot t', 300, 330]]);
  // Das Plus dahinter schreibt man selbst
  await stift(page, [[404, 326], [410, 326], [418, 326]]);
  await stift(page, [[411, 318], [411, 326], [411, 334]]);
  await page.locator('.tipp-karte.leise .vorschlag').first().click();
  await expect.poll(async () => (await gespeichert(page, id))!.dinge.map((d) => d.t).join('')).toBe('f');
});

test('Gerade halten, durchkritzeln, mit zwei Fingern zurück', async ({ page }) => {
  const id = await beschrieben(page, 'Mechanik', [['a', 300, 700]]);
  // Krumme Linie, am Ende still halten: Daraus wird eine gerade
  await page.evaluate(async () => {
    const c = document.querySelector('.frisch') as HTMLCanvasElement;
    const k = Number(getComputedStyle(document.querySelector('.papier')!).getPropertyValue('--k'));
    const r = c.getBoundingClientRect();
    const los = (n: string, x: number, y: number): boolean => c.dispatchEvent(new PointerEvent(n, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'pen', clientX: r.left + x * k, clientY: r.top + y * k, pressure: 0.5, button: n === 'pointermove' ? -1 : 0, buttons: 1 }));
    los('pointerdown', 300, 300);
    for (let i = 1; i <= 40; i++) los('pointermove', 300 + i * 6, 300 + Math.sin(i / 3) * 2);
    await new Promise((ok) => setTimeout(ok, 700));
    los('pointerup', 540, 300);
  });
  const punkte = async (): Promise<number[]> => (await gespeichert(page, id))!.dinge.filter((d) => d.t === 's').map((d) => (d as unknown as { p: number[] }).p).find((p) => p.length > 60)!;
  await expect.poll(async () => new Set((await punkte()).filter((_, i) => i % 3 === 1).map((y) => Math.round(y))).size).toBe(1);
  const zahl = async (): Promise<number> => (await gespeichert(page, id))!.dinge.length;
  const vorher = await zahl();
  await stift(page, Array.from({ length: 60 }, (_, i): [number, number] => [i % 12 < 6 ? 292 + (i % 6) * 6 : 328 - (i % 6) * 6, 680 + i * 0.4]));
  await expect.poll(zahl).toBeLessThan(vorher);
  await page.evaluate(() => {
    const f = document.querySelector('.flaeche')!;
    const t = (id: number, x: number): Touch => new Touch({ identifier: id, target: f, clientX: x, clientY: 400 });
    f.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [t(1, 300), t(2, 380)], changedTouches: [t(1, 300), t(2, 380)] }));
    f.dispatchEvent(new TouchEvent('touchend', { bubbles: true, touches: [], changedTouches: [t(1, 300), t(2, 380)] }));
  });
  await expect.poll(zahl).toBe(vorher);
});

test('Vergrößert bleibt die Schrift gestochen scharf', async ({ page }) => {
  await beschrieben(page, 'Mechanik', [['F = m \\cdot a', 300, 300]]);
  await page.evaluate(() => {
    const f = document.querySelector('.flaeche')!;
    const r = f.getBoundingClientRect();
    for (let i = 0; i < 12; i++) f.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, ctrlKey: true, deltaY: -10, clientX: r.left + 330, clientY: r.top + 300 }));
  });
  // So viele Bildpunkte, wie der Bildschirm hat, nicht weniger
  await expect.poll(() => page.evaluate(() => {
    const c = document.querySelector('.grund') as HTMLCanvasElement;
    return Number(getComputedStyle(document.querySelector('.papier')!).getPropertyValue('--k')) > 2 ? c.width / c.getBoundingClientRect().width : 0;
  })).toBeCloseTo(2, 1);
  await page.screenshot({ path: `${process.env.BOGEN_AUSGABE ?? 'heft/tests/ausgabe'}/zoom.png` });
});

test('Aus dem Kopf: ohne Hilfe aufschreiben, vergleichen, Lücken landen im Rand', async ({ page }) => {
  await page.goto('/#/kapitel/bewegung');
  const teil = page.locator('.teil').first();
  await expect(teil.getByRole('link', { name: 'Lernzettel' })).toBeVisible();
  await expect(teil.getByText('Herleiten')).toBeHidden();
  await teil.getByText('Arbeitsblätter').click();
  await expect(teil.getByText('Herleiten')).toBeVisible();
  await teil.getByRole('link', { name: 'Aus dem Kopf' }).click();
  await expect(page.locator('.titel')).toHaveValue('Gleichförmig');
  const id = idVon(page);
  // Kein Spicken: Es gibt nur Tipps, und die sind Fragen
  await expect(page.getByRole('button', { name: 'Physik Lab' })).toBeHidden();
  await expect(page.getByRole('button', { name: 'Vergleichen' })).toBeHidden();
  await page.getByRole('button', { name: 'Tipp' }).click();
  await expect.poll(async () => (await gespeichert(page, id))?.rand?.length).toBe(1);
  await stift(page, welle(400, 420));
  await page.getByRole('button', { name: 'Vergleichen' }).click();
  const zettel = page.getByRole('complementary', { name: 'Lernzettel' });
  await expect(zettel.locator('.urteil')).toHaveCount(4);
  await expect(zettel.getByRole('button', { name: 'Noch 4' })).toBeVisible();
  for (const [i, u] of ['Stimmt', 'Falsch', 'Stimmt', 'Fehlt'].entries()) await zettel.locator('.urteil').nth(i).getByRole('radio', { name: u }).click();
  await zettel.getByRole('button', { name: 'Fertig' }).click();
  await expect(page.locator('.ergebnis')).toBeVisible();
  // Zwei fehlten: Eine Frage stand schon als Tipp da, die beiden Lücken kommen dazu
  await expect.poll(async () => (await gespeichert(page, id))?.rand?.length).toBe(3);
  await expect.poll(async () => await sache<{ stufe: number; gewusst: number[] }>(page, 'bewegung.l.gleichformig.kopf')).toMatchObject({ stufe: 0, gewusst: [2, 4] });
  await expect(page.getByRole('button', { name: 'Zudecken' })).toBeVisible();
  // Wer nur hineinschaut, hinterlässt kein leeres Blatt
  await page.goto('/#/kopf/bewegung.l.wurf');
  await expect(page.locator('.titel')).toHaveValue('Wurf');
  await page.getByRole('button', { name: 'Zurück zu Bewegung' }).click();
  await expect(page.getByRole('heading', { name: 'Bewegung', exact: true })).toBeVisible();
  await page.goto(HEFT);
  // Zwei Beispielseiten liegen schon da, dazu kommt genau eine
  await expect(page.locator('.karte')).toHaveCount(3);
});

/** Foto eines Zettels: gelbliches Papier, rechts unten dunkler, darauf eine Zeile Schrift. */
const zettel = (page: Page): Promise<string> =>
  page.evaluate(() => {
    const c = document.createElement('canvas');
    [c.width, c.height] = [900, 1200];
    const x = c.getContext('2d')!;
    const g = x.createLinearGradient(0, 0, 900, 1200);
    g.addColorStop(0, '#efe6cf');
    g.addColorStop(1, '#a89f8b');
    x.fillStyle = g;
    x.fillRect(0, 0, 900, 1200);
    x.fillStyle = '#27408f';
    x.fillRect(100, 200, 400, 8);
    return c.toDataURL('image/png').split(',')[1];
  });
const urteile = async (page: Page, was: string[]): Promise<void> => {
  const felder = page.locator('.urteil');
  await expect(felder).toHaveCount(was.length);
  for (const [i, u] of was.entries()) await felder.nth(i).getByRole('radio', { name: u }).click();
  await page.locator('.vergleich').getByRole('button', { name: 'Fertig' }).click();
};

test('Eigener Lernzettel: importieren, prüfen, Fehler üben, bis sie sitzen', async ({ page }) => {
  const bild = await zettel(page);
  await page.getByRole('button', { name: 'Neue Seite' }).click();
  const [wahl] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Importieren' }).click()]);
  await wahl.setFiles({ name: 'Gleichförmig.png', mimeType: 'image/png', buffer: Buffer.from(bild, 'base64') });
  await expect(page.getByRole('button', { name: 'Aus dem Kopf, noch prüfen' })).toBeVisible();
  await expect(page.locator('.titel')).toHaveValue('Gleichförmig');
  const id = idVon(page);
  // Der Gelbstich ist weg, die Schrift noch da
  const punkte = await page.evaluate(async (url) => {
    const i = new Image();
    i.src = url;
    await i.decode();
    const c = document.createElement('canvas');
    [c.width, c.height] = [i.width, i.height];
    const x = c.getContext('2d')!;
    x.drawImage(i, 0, 0);
    return [[50, 50], [850, 1150], [300, 204]].map(([a, b]) => [...x.getImageData(a, b, 1, 1).data.slice(0, 3)]);
  }, (await gespeichert(page, id))!.dinge[0].bild!);
  for (const p of punkte.slice(0, 2)) for (const v of p) expect(v).toBeGreaterThan(246);
  expect(punkte[2][0]).toBeLessThan(90);

  await page.getByRole('button', { name: 'Prüfen', exact: true }).click();
  await expect(page.getByRole('complementary', { name: 'Lernzettel' }).getByRole('heading', { name: 'Gleichförmig' })).toBeVisible();
  // Nachtragen geht in der Korrekturfarbe
  await stift(page, welle(400, 600));
  await expect.poll(async () => (await gespeichert(page, id))?.dinge.some((d) => (d as { korrektur?: boolean }).korrektur)).toBe(true);
  await urteile(page, ['Stimmt', 'Falsch', 'Stimmt', 'Fehlt']);
  await expect(page.locator('.ergebnis')).toContainText('Fehler üben');
  await expect(page.getByRole('button', { name: 'Geprüft, 2 Fehler offen' })).toBeVisible();
  expect(await sache<{ fehler: Array<{ art: string }> }>(page, 'bewegung.l.gleichformig.fehler')).toMatchObject({ fehler: [{ art: 'falsch' }, { art: 'fehlt' }] });

  // Auf dem Fehlerzettel stehen nur die beiden
  await page.getByRole('button', { name: 'Fehler üben' }).click();
  await expect(page.getByText('Frage 1 von 2')).toBeVisible();
  for (const w of ['Wusste ich', 'Nochmal'] as const) await frage(page, w);
  await expect(page.locator('.ergebnis')).toBeVisible();
  await expect.poll(async () => (await sache<{ fehler: Array<{ gut: number }> }>(page, 'bewegung.l.gleichformig.fehler'))?.fehler.map((f) => f.gut)).toEqual([1, 0]);
  // Im Kapitel sind sie zu finden
  await page.goto('/#/kapitel/bewegung');
  await expect(page.locator('.teil').first()).toContainText('2 offen');
});

test('Eigener Lernzettel ohne Vorlage: selbst anstreichen', async ({ page }) => {
  await page.getByRole('button', { name: 'Neue Seite' }).click();
  await page.getByRole('button', { name: 'Lernzettel' }).click();
  await expect(page.getByRole('button', { name: 'Aus dem Kopf, noch prüfen' })).toBeVisible();
  await page.locator('.titel').fill('Kreiselpräzession');
  await page.keyboard.press('Enter');
  const id = idVon(page);
  await stift(page, welle(500, 420));
  await page.getByRole('button', { name: 'Prüfen', exact: true }).click();
  // Dazu gibt es nichts Passendes, also wird gefragt
  await expect(page.getByRole('heading', { name: 'Womit vergleichen?' })).toBeVisible();
  await page.getByRole('button', { name: 'Ohne Vorlage' }).click();
  await expect(page.getByRole('button', { name: 'Marker' })).toHaveAttribute('aria-pressed', 'true');
  await stift(page, Array.from({ length: 20 }, (_, i) => [480 + i * 6, 420]));
  await page.locator('.vergleich').getByRole('button', { name: 'Fertig' }).click();
  await expect(page.getByRole('button', { name: 'Geprüft' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Zudecken' })).toBeVisible();
  const s = (await gespeichert(page, id)) as unknown as { pruefen?: boolean; eigen?: boolean; dinge: Array<{ mit?: string }> };
  expect([s.pruefen, s.eigen]).toEqual([undefined, true]);
  expect(s.dinge.filter((d) => d.mit === 'marker')).toHaveLength(1);
});

test('Messen: Kreuz für Kreuz ein Diagramm, Größe ändern, Mathe in derselben Leiste', async ({ page }) => {
  const id = await neueSeite(page, 'Mitschrift');
  await versuch(page, 'Feder und Hooke');
  const karte = page.locator('.fenster-karte');
  const masse = karte.getByRole('slider').first();
  for (const m of [100, 200, 300]) {
    await masse.fill(String(m));
    await karte.getByRole('button', { name: /^Messen/ }).click();
  }
  await expect(karte.getByRole('button', { name: 'Messen 3' })).toBeVisible();
  // Zweimal derselbe Punkt bringt nichts
  await karte.getByRole('button', { name: 'Messen 3' }).click();
  await expect(page.getByText('Diesen Punkt gibt es schon')).toBeVisible();
  const ecke = (await page.locator('.fenster .ecke').boundingBox())!;
  await page.mouse.move(ecke.x + 20, ecke.y + 20);
  await page.mouse.down();
  await page.mouse.move(ecke.x - 100, ecke.y - 40, { steps: 5 });
  await page.mouse.up();
  await karte.getByRole('button', { name: 'Fertig' }).click();
  await expect.poll(async () => (await gespeichert(page, id))?.dinge.length).toBe(2);
  const [v, d] = (await gespeichert(page, id))!.dinge;
  expect(v.w).toBeLessThan(24 * 26);
  expect(v.w / v.h).toBeCloseTo(1.6, 1);
  expect(d).toMatchObject({ id: 'diagramm', params: { art: 'ursprung', xName: '$m$ in g', yName: '$s$ in cm' } });
  // s = m·g/D mit D = 40 N/m
  expect(d.params!.punkte).toBe('100:2.4525;200:4.905;300:7.3575');
  // Ein Schritt zurück nimmt beides zusammen weg
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect.poll(async () => (await gespeichert(page, id))?.dinge.length).toBe(1);

  await page.goto('/#/heft/heft-mathe');
  await neueSeite(page, 'Mitschrift');
  await page.getByRole('button', { name: 'Mathe Lab', exact: true }).click();
  const labor = page.getByRole('complementary', { name: 'Mathe Lab' });
  await expect(labor.locator('.mini')).toHaveCount(33);
  await labor.getByRole('tab', { name: 'Formeln' }).click();
  await expect(labor.locator('.zeile').first()).toBeVisible();
  await labor.getByRole('tab', { name: 'Aufgaben' }).click();
  await expect(labor.locator('.aufgabe')).toHaveCount(4);
});

test('Regler: genauen Wert eintippen und Möglichkeiten direkt wählen', async ({ page }) => {
  await page.goto('/#/thema/ef-incline');
  await page.getByRole('button', { name: /Neigungswinkel.* eingeben/ }).click();
  await page.keyboard.type('33');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('slider').first()).toHaveValue('33');
  await page.goto('/#/thema/em-fadenstrahl');
  await page.getByRole('radio', { name: 'Wien-Filter' }).click();
  await expect(page.getByRole('radio', { name: 'Wien-Filter' })).toHaveAttribute('aria-checked', 'true');
});

test('Beim ersten Mal: drei Hefte im Regal, in der Lernecke das erste Blatt', async ({ browser }) => {
  const c = await browser.newContext({ locale: 'de-DE', baseURL: 'http://localhost:5176' });
  await c.addInitScript(() => localStorage.setItem('bogen-einfuehrung', '["alle"]'));
  const p = await c.newPage();
  await p.goto('/');
  for (const name of ['Physik', 'Mathe', 'Notizen']) await expect(p.getByRole('link', { name, exact: true })).toBeVisible();
  await p.getByRole('button', { name: 'Lernen' }).click();
  await expect(p.locator('.weiter-karte').getByRole('heading', { name: 'Gleichförmig' })).toBeVisible();
  // Alle Themen auf einer Karte, was zuletzt dran war, steht oben
  await expect(p.locator('.themenreihe')).toHaveCount(9);
  await expect(p.locator('.fachteil > h2').first()).toHaveText('Physik');
  await p.locator('a[href="#/kapitel/integral"]').click();
  await p.getByRole('button', { name: 'Zurück zu Lernecke' }).click();
  await expect(p.locator('.fachteil > h2').first()).toHaveText('Mathe');
  await c.close();
});

test('Die ganze Seite verfeinern und wieder zurück', async ({ page }) => {
  const id = await beschrieben(page, 'Mechanik', [['v = s', 300, 300]]);
  const jetzt = async (): Promise<string> => JSON.stringify((await gespeichert(page, id))!.dinge);
  const vorher = await jetzt();
  await page.getByRole('button', { name: 'Mehr' }).click();
  await page.getByRole('button', { name: 'Schrift verfeinern' }).click();
  await expect.poll(jetzt).not.toBe(vorher);
  await page.locator('.meldung').getByRole('button', { name: 'Rückgängig' }).click();
  await expect.poll(jetzt).toBe(vorher);
});

test('Mathe: Kurve ziehen, Aufgabe mit neuen Zahlen, aus dem Kopf', async ({ page }) => {
  await page.goto('/#/kapitel/ableitung');
  // Das Rechenblatt des Kapitels hat jedes Mal neue Zahlen und liegt neben einer eigenen Seite
  await page.getByRole('link', { name: /Rechnen/ }).click();
  await expect(page).toHaveURL(/#\/seite\//);
  // Doppelte Aufgaben fallen weg und werden nachgezogen, darum sind es vier bis sechs
  await expect.poll(() => page.locator('.klausurblatt li').count()).toBeGreaterThanOrEqual(4);
  expect(await page.locator('.klausurblatt li').count()).toBeLessThanOrEqual(6);
  await expect(page.getByRole('button', { name: 'Physik Lab' })).toBeHidden();
  await page.goto('/#/thema/m-sekante');
  const regler = page.getByRole('slider', { name: /Abstand h/ });
  const vorher = await regler.inputValue();
  // Der zweite Punkt der Sekante lässt sich im Bild an den ersten heranschieben: Er liegt bei x = 3, y = 4,5
  await page.waitForTimeout(700); // bis die Seite hereingeschoben ist
  const c = (await page.locator('.fenster canvas').first().boundingBox())!;
  const [x, y] = [c.x + (c.width * (6 + (104 * 6) / 8)) / 160, c.y + (c.height * (100 - (7 + (84 * 6.5) / 10))) / 100];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - c.width * 0.12, y, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => Number(await regler.inputValue())).toBeLessThan(Number(vorher) - 0.5);
  await page.goto('/#/kopf/ableitung.l.von-der-sekante-zur-tangente');
  await page.getByRole('button', { name: 'Tipp' }).click();
  await expect(page.getByRole('button', { name: 'Physik Lab' })).toBeHidden();
});

test('Umzug: Seiten aus der ersten Fassung bekommen ihr Heft, sonst ändert sich nichts', async ({ page }) => {
  const vorher = await page.evaluate(async () => {
    const sp = await import('/src/speicher.ts' as string);
    const neu = ['Mechanik', 'Mathe', 'Physik'].map((f, i) => ({ ...sp.neueSeite(f, 'mitschrift', `Alt ${f}`), id: `alt-${i}`, heft: undefined, geaendert: 1000 + i, dinge: [{ t: 's', mit: 'stift', p: [300, 300, 0.5, 340, 310, 0.5] }] }));
    // Dieses Heft liegt im Papierkorb, aber darin liegt noch eine Seite
    const [h] = (await sp.alleSachen()).hefte.filter((q: { id: string }) => q.id === 'heft-mathe');
    await sp.sichereRegal([{ ...h, geloescht: Date.now() }]);
    await sp.sichereAlle(neu);
    return JSON.stringify(neu);
  });
  await page.reload();
  await expect(page.locator('.karte', { hasText: 'Alt Mechanik' }).or(karte(page, 'Alt Mechanik')).first()).toBeVisible();
  const nachher = await page.evaluate(async () => {
    const sp = await import('/src/speicher.ts' as string);
    const alle = (await sp.alleSeiten()).filter((q: { id: string }) => q.id.startsWith('alt-')).sort((a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id));
    const { hefte } = await sp.alleSachen();
    return { wo: alle.map((q: { heft: string }) => q.heft), rest: JSON.stringify(alle.map((q: object) => ({ ...q, heft: undefined }))), mathe: hefte.find((q: { id: string }) => q.id === 'heft-mathe').geloescht ?? null };
  });
  expect(nachher.wo).toEqual(['heft-physik', 'heft-mathe', 'heft-physik']);
  expect(nachher.rest).toBe(vorher);
  expect(nachher.mathe).toBeNull();
});

test('Klausuraufgabe: Aufgabenblatt daneben, Punkte vergeben, danach neue Zahlen', async ({ page }) => {
  await page.goto('/#/kapitel/kondensator');
  await page.getByRole('link', { name: /Das Standlicht am Fahrrad/ }).click();
  await expect(page).toHaveURL(/#\/seite\//);
  const blatt = page.locator('.klausurblatt');
  await expect(blatt.locator('li')).toHaveCount(7);
  await expect(page.getByRole('button', { name: 'Physik Lab' })).toBeHidden();
  // Zum Kontrollergebnis muss man erst tippen
  await expect(blatt.getByText('in Sekunden')).toBeHidden();
  await blatt.getByText('Kontrollergebnis').click();
  await expect(blatt.getByText('in Sekunden')).toBeVisible();
  const zahlen = await blatt.locator('table').textContent();
  await stift(page, welle(320, 240));
  await expect.poll(async () => (await gespeichert(page, idVon(page)))!.dinge.length).toBe(1);
  await page.reload();
  // Dieselben Zahlen, auch nach dem Neuladen, und kein zweites Blatt
  await expect(blatt.locator('table')).toHaveText(zahlen!);
  await page.getByRole('button', { name: 'Auswerten' }).click();
  const zeilen = blatt.locator('.erwartet');
  await expect(zeilen).toHaveCount(18);
  await zeilen.first().getByRole('radio', { name: '1' }).click();
  await blatt.getByRole('button', { name: 'Noch 17' }).click();
  await expect(blatt).toBeVisible();
  for (let i = 1; i < 18; i++) await zeilen.nth(i).getByRole('radio').last().click();
  await zeilen.nth(17).getByRole('radio', { name: '0' }).click();
  await blatt.getByRole('button', { name: 'Fertig' }).click();
  await expect(page.locator('.stempel')).toHaveAttribute('aria-label', /^29 \/ 31/);
  await expect(blatt.locator('.bilanz')).toContainText('Erklären4 / 6');
  await expect(page.getByRole('button', { name: 'Physik Lab' })).toBeVisible();
  // Noch einmal: dieselbe Aufgabe mit anderen Zahlen auf einer neuen Seite
  await page.locator('.ergebnis').getByRole('button', { name: 'Blatt noch einmal' }).click();
  await expect(page.locator('.stempel')).toHaveCount(0);
  await expect(blatt.locator('.bilanz')).toHaveCount(0);
  await expect(blatt.locator('table')).not.toHaveText(zahlen!);
});

test('Vergrößern: Die Stifte bleiben immer an ihrem Platz', async ({ page }) => {
  const pruefe = async (): Promise<void> => {
    const vorher = await page.locator('.werkzeuge').boundingBox();
    const breit = (await page.locator('.papier').first().boundingBox())!.width;
    const { width, height } = page.viewportSize()!;
    await page.mouse.move(width / 2, height / 2);
    await page.keyboard.down('Control');
    for (let i = 0; i < 8; i++) await page.mouse.wheel(0, -25);
    await page.keyboard.up('Control');
    await expect.poll(async () => (await page.locator('.papier').first().boundingBox())!.width).toBeGreaterThan(breit * 2);
    await page.mouse.wheel(500, 500);
    expect(await page.locator('.werkzeuge').boundingBox()).toEqual(vorher);
    expect(await page.evaluate(() => [document.scrollingElement!.scrollWidth - innerWidth, scrollX, scrollY])).toEqual([0, 0, 0]);
  };
  await neueSeite(page, 'Mitschrift');
  await pruefe();
  await page.goto('/#/lernen/bewegung.l.wurf');
  await page.reload();
  await expect(page.locator('.papier').first()).toBeVisible();
  await page.waitForTimeout(600);
  await pruefe();
});

test('Mitschrift über mehrere Seiten: weiterschreiben, blättern, zusammen ausgeben', async ({ page }) => {
  const erste = await neueSeite(page, 'Mitschrift');
  await page.locator('.titel').fill('Feder');
  await stift(page, welle(300, 400));
  await page.getByRole('button', { name: 'Weiter auf neuer Seite' }).click();
  await expect(page.locator('.folge')).toContainText('2 von 2');
  const zweite = idVon(page);
  expect(zweite).not.toBe(erste);
  await expect(page.locator('.titel')).toHaveValue('Feder (2)');
  await stift(page, welle(300, 500));

  // Gleich nach dem Schreiben liegt noch die Hand auf dem Papier
  await wische(page, 200, 'direct');
  await page.waitForTimeout(1000);
  await wische(page, 200, 'stylus');
  await page.waitForTimeout(200);
  expect(idVon(page)).toBe(zweite);
  await wische(page, 200, 'direct');
  await expect.poll(() => idVon(page)).toBe(erste);
  await expect(page.locator('.folge')).toContainText('1 von 2');
  await page.getByRole('button', { name: 'Nächste Seite' }).click();
  await expect.poll(() => idVon(page)).toBe(zweite);
  await expect(page.locator('.folge')).toContainText('2 von 2');

  await page.getByRole('button', { name: 'Mehr' }).click();
  const [pdf] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Als PDF sichern' }).click()]);
  expect(pdf.suggestedFilename()).toBe('Feder.pdf');
  expect(readFileSync(await pdf.path(), 'latin1')).toContain('/Count 2');

  await page.goto(HEFT);
  await expect(karte(page, 'Feder')).toHaveCount(1);
  await expect(karte(page, 'Feder').locator('.seitenzahl')).toHaveText('2 Seiten');
  await expect(karte(page, 'Feder (2)')).toHaveCount(0);
});

test('Nichts erinnert an eine Website: kein Menü, kein Wegziehen, kein Markieren', async ({ page }) => {
  const verhindert = (wo: string): Promise<boolean[]> =>
    page.evaluate((q) => ['contextmenu', 'dragstart', 'gesturestart'].map((w) => !document.querySelector(q)!.dispatchEvent(new Event(w, { bubbles: true, cancelable: true }))), wo);
  expect(await verhindert('.karte')).toEqual([true, true, true]);
  await page.goto('/#/');
  await expect(page.locator('.suche input')).toBeVisible();
  expect(await verhindert('.umschlag')).toEqual([true, true, true]);
  // Im Suchfeld kann man weiterhin einfügen
  expect(await verhindert('.suche input')).toEqual([false, false, true]);
  const wahl = (wo: string): Promise<string> => page.locator(wo).first().evaluate((e) => getComputedStyle(e).userSelect);
  expect(await wahl('.umschlag')).not.toBe('text');
  expect(await wahl('.suche input')).toBe('text');
  await page.keyboard.press('ControlOrMeta+a');
  expect(await page.evaluate(() => getSelection()!.toString())).toBe('');
});

test('Der Stift schreibt jeden Messpunkt nur einmal, auch wenn das iPad ihn mehrmals schickt', async ({ page }) => {
  const id = await neueSeite(page, 'Mitschrift');
  await page.evaluate(() => {
    const c = [...document.querySelectorAll('.frisch')].pop()!;
    const r = c.getBoundingClientRect();
    const bahn = Array.from({ length: 65 }, (_, i) => [r.left + 320 + i * 2, r.top + 300 + 22 * Math.sin(i / 6)]);
    const e = (name: string, i: number, mit: number[] = []): PointerEvent => {
      const daten = (n: number): PointerEventInit => ({ bubbles: true, cancelable: true, pointerId: 7, pointerType: 'pen', isPrimary: true, pressure: 0.4, buttons: 1, button: name === 'pointermove' ? -1 : 0, clientX: bahn[n][0], clientY: bahn[n][1] });
      const q = new PointerEvent(name, daten(i));
      q.getCoalescedEvents = () => mit.map((n) => new PointerEvent('pointermove', daten(n)));
      return q;
    };
    c.dispatchEvent(e('pointerdown', 0));
    for (let i = 8; i < 65; i += 8) c.dispatchEvent(e('pointermove', i, Array.from({ length: 13 }, (_, k) => i - 12 + k).filter((n) => n >= 0)));
    c.dispatchEvent(e('pointerup', 64));
  });
  await expect.poll(async () => (await gespeichert(page, id))?.dinge.length).toBe(1);
  const { p } = (await gespeichert(page, id))!.dinge[0] as unknown as { p: number[] };
  expect(p.length / 3).toBe(65);
  for (let i = 3; i < p.length; i += 3) expect(p[i]).toBeGreaterThan(p[i - 3]);
});

test('Schrift wählen: sofort zu sehen und nach dem Neustart noch da', async ({ page }) => {
  await page.goto('/#/einstellungen');
  const wahl = page.getByRole('radiogroup', { name: 'Schrift' });
  await expect(wahl.getByRole('radio')).toHaveCount(4);
  await expect(wahl.getByRole('radio', { name: 'Klar' })).toBeChecked();
  await wahl.getByRole('radio', { name: 'Flott' }).click();
  await expect(wahl.getByRole('radio', { name: 'Flott' })).toBeChecked();
  await expect(wahl.getByRole('radio', { name: 'Klar' })).not.toBeChecked();
  await page.reload();
  await expect(wahl.getByRole('radio', { name: 'Flott' })).toBeChecked();
});

test('Sprache umschalten: alles auf Englisch, nichts Geschriebenes geht verloren, und wieder zurück', async ({ page }) => {
  const id = await neueSeite(page, 'Mitschrift');
  await page.goto('/#/einstellungen');
  const wahl = page.getByRole('radiogroup', { name: /Sprache|Language/ });
  await expect(wahl.getByRole('radio', { name: 'Deutsch' })).toBeChecked();
  await wahl.getByRole('radio', { name: 'English' }).click();
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.goto('/#/blatt/bewegung.l.gleichformig');
  await expect(page.locator('.blatt, .papier').first()).toBeVisible();
  await page.goto('/#/kapitel/bewegung');
  await expect(page.getByRole('heading', { name: 'Motion', exact: true })).toBeVisible();
  await expect(page.locator('body')).not.toContainText(/Lernzettel|Arbeitsblatt|Gleichförmig/);
  await page.goto(HEFT);
  await expect(page.locator(`a[href*="${id}"]`)).toHaveCount(1);
  await page.goto('/#/einstellungen');
  await wahl.getByRole('radio', { name: 'Deutsch' }).click();
  await expect(page.getByRole('heading', { name: 'Einstellungen' })).toBeVisible();
});

test('Hinein geht es immer oben los, zurück an dieselbe Stelle', async ({ page }) => {
  const rolle = (): Promise<number> => page.evaluate(() => Math.round(window.scrollY));
  await page.goto('/#/lernen');
  const karte = page.locator('a[href="#/kapitel/integral"]').first();
  await karte.scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, 40));
  const vorher = await rolle();
  expect(vorher).toBeGreaterThan(100);
  await page.evaluate(() => (location.hash = '#/kapitel/integral'));
  await expect(page.getByRole('heading', { name: 'Integral', exact: true })).toBeVisible();
  await expect.poll(rolle).toBe(0);
  await page.evaluate(() => (location.hash = '#/lernen'));
  await expect(karte).toBeVisible();
  await expect.poll(rolle).toBe(vorher);
});

test('Der allererste Start nimmt die Sprache des Geräts, danach zählt nur noch die eigene Wahl', async ({ browser }) => {
  for (const [locale, erwartet] of [['de-DE', 'de'], ['en-US', 'en'], ['fr-FR', 'en']] as const) {
    const c = await browser.newContext({ locale, baseURL: 'http://localhost:5176' });
    const p = await c.newPage();
    await p.goto('/');
    await expect(p.locator('html')).toHaveAttribute('lang', erwartet);
    await c.close();
  }
  // Wer Bogen schon benutzt, wird nicht umgestellt
  const c = await browser.newContext({ locale: 'en-US', baseURL: 'http://localhost:5176' });
  await c.addInitScript(() => localStorage.setItem('bogen-bereich', 'Mathe'));
  const p = await c.newPage();
  await p.goto('/');
  await expect(p.locator('html')).toHaveAttribute('lang', 'de');
  await c.close();
});

test('Diagramm aus einem Ablauf: ändert sich mit jedem Regler, läuft mit und landet auf der Seite', async ({ page }) => {
  const id = await neueSeite(page, 'Mitschrift');
  await page.getByRole('button', { name: 'Physik Lab', exact: true }).click();
  await page.getByRole('searchbox').fill('Spule schalten');
  await mini(page, 'Kondensator und Spule schalten').first().click();
  const karte = page.locator('.fenster-karte');
  await karte.getByRole('button', { name: 'Diagramm' }).click();
  await expect(karte.getByRole('button', { name: 'Diagramm' })).toHaveAttribute('aria-pressed', 'true');
  await expect(karte.locator('.laeufer')).toHaveCount(1);
  const bild = (): Promise<string> => karte.locator('.messbild canvas').evaluate((c) => (c as HTMLCanvasElement).toDataURL());
  // Der Punkt wandert mit dem Versuch
  const ort = (): Promise<string> => karte.locator('.laeufer').evaluate((e) => (e as HTMLElement).style.transform);
  const start = await ort();
  await expect.poll(ort).not.toBe(start);
  await page.waitForTimeout(900);
  const vorher = await bild();
  await karte.getByRole('slider', { name: /Widerstand/ }).fill('200');
  await expect.poll(bild).not.toBe(vorher);
  await karte.locator('.messbild').getByRole('radio').nth(1).click();
  await expect(karte.locator('.messbild').getByRole('radio').nth(1)).toHaveAttribute('aria-checked', 'true');
  await karte.getByRole('button', { name: 'Fertig' }).click();
  await expect.poll(async () => (await gespeichert(page, id))?.dinge.length).toBe(2);
  const d = (await gespeichert(page, id))!.dinge[1];
  expect(d).toMatchObject({ id: 'diagramm', params: { namen: 'I', xName: '$t$ in s', yName: '$I$ in mA' } });
  // Am Anfang fließt U durch R, nach fünf τ (hier 10 s) fast nichts mehr
  const punkte = d.params!.verlauf.split(';').map((q) => q.split(':').map(Number));
  expect(punkte[1][1]).toBeGreaterThan(55);
  expect(punkte[punkte.length - 1][0]).toBeCloseTo(10, 1);
  expect(punkte[punkte.length - 1][1]).toBeLessThan(1);
});

/** Ein Kästchen, wie man es an die Randlinie malt. */
const kasten = (x: number, y: number, g = 21): Array<[number, number]> => {
  const e: Array<[number, number]> = [[0, 0], [g, 1], [g - 1, g], [1, g - 1], [0, 1]];
  return [...e.slice(1).flatMap(([a, b], i) => Array.from({ length: 8 }, (_, j): [number, number] => [x + e[i][0] + ((a - e[i][0]) * j) / 8, y + e[i][1] + ((b - e[i][1]) * j) / 8])), [x, y + 1]];
};
const fragenVon = async (page: Page, id: string): Promise<string[]> => ((await gespeichert(page, id))!.dinge as unknown as Array<{ frage?: string }>).flatMap((d) => d.frage ?? []);

test('Offene Fragen: Kästchen malen, in der Lernecke wiederfinden und abhaken', async ({ page }) => {
  await karte(page, 'Stehende Wellen').click();
  await expect(page.locator('.papier')).toBeVisible();
  await page.waitForTimeout(500);
  const id = idVon(page);
  const davor = (await gespeichert(page, id))!.dinge.length;
  await stift(page, kasten(236, 445));
  await expect.poll(() => fragenVon(page, id)).toEqual(['offen']);
  // Einen Schritt zurück steht das Gemalte wieder da, zwei zurück ist es weg
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect.poll(async () => [(await fragenVon(page, id)).length, (await gespeichert(page, id))!.dinge.length]).toEqual([0, davor + 1]);
  await page.getByRole('button', { name: 'Wiederholen' }).click();
  await expect.poll(() => fragenVon(page, id)).toEqual(['offen']);
  await stift(page, kasten(234, 700));
  // Ein Kreis und ein Kästchen mitten in der Schrift bleiben, was sie sind
  await stift(page, Array.from({ length: 30 }, (_, i): [number, number] => [246 + 11 * Math.cos(i / 4.6), 900 + 11 * Math.sin(i / 4.6)]));
  await stift(page, kasten(600, 900));
  await expect.poll(() => fragenVon(page, id)).toEqual(['offen', 'offen']);
  // Ein Tipp mit dem Finger hakt ab, noch einer macht es wieder auf
  await stift(page, [[247, 455]], 'touch');
  await expect.poll(() => fragenVon(page, id)).toEqual(['klar', 'offen']);
  await stift(page, [[247, 455]], 'touch');
  await expect.poll(() => fragenVon(page, id)).toEqual(['offen', 'offen']);

  await page.goto('/#/lernen');
  const zeilen = page.locator('.offen-frage');
  await expect(zeilen).toHaveCount(2);
  const haken = page.getByRole('checkbox', { name: 'Geklärt: Stehende Wellen' });
  await haken.first().click();
  await expect(zeilen).toHaveCount(1);
  await expect.poll(async () => (await fragenVon(page, id)).sort()).toEqual(['klar', 'offen']);
  await page.locator('.meldung').getByRole('button', { name: 'Rückgängig' }).click();
  await expect(zeilen).toHaveCount(2);
  await expect.poll(() => fragenVon(page, id)).toEqual(['offen', 'offen']);
  // Auch ganz ohne Maus, und das zweite führt genau an seine Stelle
  await haken.first().focus();
  await page.keyboard.press('Space');
  await expect(zeilen).toHaveCount(1);
  await expect(haken).toBeFocused();
  await page.locator('.offen-stelle').click();
  await expect(page.locator('.papier')).toBeVisible();
  await expect.poll(() => page.locator('.flaeche').evaluate((f) => f.scrollTop)).toBeGreaterThan(60);
  await page.goto('/#/lernen');
  await haken.click();
  await expect(page.locator('.offen')).toBeHidden();
  await page.reload();
  await expect(page.locator('.themenkarte')).toBeVisible();
  await expect(page.locator('.offen')).toHaveCount(0);
});

test('Startseite: gleich losschreiben, letzte Seiten und Nachschlagen', async ({ page }) => {
  await page.goto('/#/');
  await expect(page.locator('.zuletzt .karte')).toHaveCount(2);
  // Der erste Strich auf dem Blatt ist der erste Strich der neuen Seite im Heft Notizen
  await page.evaluate(() => {
    const c = document.querySelector('.tisch .frisch')!;
    const r = c.getBoundingClientRect();
    const los = (n: string, i: number): boolean => c.dispatchEvent(new PointerEvent(n, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'pen', isPrimary: true, clientX: r.left + 320 + i * 5, clientY: r.top + 120 + Math.sin(i / 2) * 8, pressure: 0.5, buttons: 1 }));
    los('pointerdown', 0);
    for (let i = 1; i < 30; i++) los('pointermove', i);
    los('pointerup', 29);
  });
  await expect(page.locator('.papier')).toBeVisible();
  const neu = (await gespeichert(page, idVon(page))) as unknown as { dinge: unknown[]; heft: string; fach: string };
  expect([neu.dinge.length, neu.fach]).toEqual([1, 'Frei']);
  await page.goto('/#/');
  await expect(page.locator('.zuletzt .karte')).toHaveCount(3);

  await page.getByRole('button', { name: 'Formeln' }).click();
  await expect(page.getByRole('heading', { name: 'Formeln', level: 1 })).toBeVisible();
  await expect(page.locator('.formel')).not.toHaveCount(0);
  await page.getByRole('searchbox', { name: 'Suchen' }).fill('halbwertszeit');
  await expect(page.locator('.formel-thema:visible')).toHaveCount(1);
  await page.getByRole('searchbox', { name: 'Suchen' }).fill('gibtesnicht');
  await expect(page.getByText('Nichts gefunden.')).toBeVisible();
  await page.getByRole('searchbox', { name: 'Suchen' }).fill('reibung');
  await page.getByRole('link', { name: 'Reibung am Hang' }).click();
  await expect(page.locator('.papier')).toBeVisible();
  // Zurück geht es dorthin, wo man herkam
  await page.getByRole('button', { name: 'Zurück zu Formeln' }).click();
  await expect(page.locator('.formel').first()).toBeVisible();
  await page.getByRole('button', { name: 'Zurück zu Start' }).click();

  await page.getByRole('button', { name: 'Versuche' }).click();
  await expect(page.getByRole('heading', { name: 'Versuche', level: 1 })).toBeVisible();
  await page.getByRole('searchbox', { name: 'Suchen' }).fill('photo');
  await page.getByRole('link', { name: 'Photoeffekt' }).click();
  await page.getByRole('button', { name: 'Zurück zu Versuche' }).click();
  await expect(page.locator('.thema-karte').first()).toBeVisible();
});

test('Geht eine Ansicht nicht auf, steht da, wie es weitergeht', async ({ page }) => {
  await page.goto('/#/');
  await expect(page.locator('.umschlag').first()).toBeVisible();
  await page.waitForTimeout(600);
  await page.evaluate(() => {
    // Ein Lesefehler im Speicher, wie er bei vollem Gerät vorkommt
    const echt = IDBObjectStore.prototype.getAll;
    (window as unknown as { heile: () => void }).heile = () => void (IDBObjectStore.prototype.getAll = echt);
    IDBObjectStore.prototype.getAll = () => {
      throw new DOMException('kaputt', 'UnknownError');
    };
  });
  await page.getByRole('button', { name: 'Lernen' }).click();
  await expect(page.getByRole('heading', { name: 'Das hat nicht geklappt.' })).toBeVisible();
  // Danach geht es ganz normal weiter
  await page.evaluate(() => (window as unknown as { heile: () => void }).heile());
  await page.getByRole('button', { name: 'Zur Startseite' }).click();
  await expect(page.locator('.umschlag').first()).toBeVisible();
  await page.waitForTimeout(400);
  const fehler = (page as unknown as { fehler: string[] }).fehler;
  expect(fehler.splice(0).every((f) => f.includes('kaputt'))).toBe(true);
});

test('Ein ganzes Heft: anlegen, losschreiben, blättern und dort weitermachen, wo man war', async ({ page }) => {
  await page.goto('/#/');
  await page.getByRole('button', { name: 'Neues Heft' }).click();
  const fenster = page.locator('.dialog');
  await fenster.getByRole('textbox', { name: 'Name' }).fill('Physik Klausur');
  await fenster.getByRole('button', { name: 'Anlegen' }).click();
  // Es geht sofort auf der ersten Seite los
  await expect(page.getByRole('button', { name: 'Zurück zu Physik Klausur' })).toBeVisible();
  const erste = idVon(page);
  await page.waitForTimeout(400);
  await page.locator('.titel').fill('Kräfte');
  await stift(page, welle(300, 500));
  await expect.poll(async () => (await gespeichert(page, erste))?.dinge.length).toBe(1);
  // Zweimal schnell getippt ist trotzdem nur eine neue Seite
  await page.getByRole('button', { name: 'Weiter auf neuer Seite' }).evaluate((b: HTMLElement) => {
    b.click();
    b.click();
  });
  await expect(page.locator('.folge')).toContainText('2 von 2');
  await expect(page.locator('.titel')).toHaveValue('');
  const zweite = idVon(page);
  await page.getByRole('button', { name: 'Weiter auf neuer Seite' }).click();
  await expect(page.locator('.folge')).toContainText('3 von 3');
  await page.getByRole('button', { name: 'Vorige Seite' }).click();
  await expect(page).toHaveURL(new RegExp(zweite));

  await expect(page.locator('.folge')).toContainText('2 von 3');
  await page.waitForTimeout(500);

  // Hinter der letzten beschriebenen Seite liegt noch eine: hinwischen genügt. Hinter einer leeren kommt nichts mehr
  await wische(page, -200, 'direct');
  await expect(page.locator('.folge')).toContainText('3 von 3');
  await page.waitForTimeout(900);
  await stift(page, welle(300, 500));
  await expect.poll(async () => (await gespeichert(page, idVon(page)))?.dinge.length).toBe(1);
  await page.waitForTimeout(1000);
  await wische(page, -200, 'direct');
  await expect(page.locator('.folge')).toContainText('4 von 4');
  await page.waitForTimeout(900);
  await wische(page, -200, 'direct');
  await page.waitForTimeout(500);
  await expect(page.locator('.folge')).toContainText('4 von 4');
  await page.goto(`/#/seite/${zweite}`);
  await expect(page.locator('.folge')).toContainText('2 von 4');

  // Die Übersicht zeigt jede Seite einzeln und der Reihe nach
  await page.getByRole('button', { name: 'Zurück zu Physik Klausur' }).click();
  await expect(page.locator('.karte')).toHaveCount(4);
  await expect(page.locator('.karte').first()).toHaveAttribute('href', `#/seite/${erste}`);
  // Auf der Startseite liegt es nur einmal, und es geht dort auf, wo man zuletzt war
  await page.getByRole('button', { name: 'Zurück zu Start' }).click();
  await expect(page.locator('.zuletzt .seitenzahl')).toHaveText('4 Seiten');
  await page.locator('.umschlag', { has: page.locator('.durch') }).click();
  await expect(page).toHaveURL(new RegExp(zweite));
  // Lose Notizen von der Startseite landen nicht mitten im Heft
  const wohin = await page.evaluate(async () => {
    return (await import('/src/lage.ts' as string)).heftFuer('Physik').id;
  });
  expect(wohin).toBe('heft-physik');
});

test('Halten wählt aus: mehrere löschen, zurückholen und endgültig löschen', async ({ page }) => {
  const halte = async (wo: Locator): Promise<void> => {
    // Erst wenn die Ansicht fertig eingeblendet ist
    await page.waitForTimeout(500);
    const r = (await wo.boundingBox())!;
    await page.mouse.move(r.x + r.width / 2, r.y + 40);
    await page.mouse.down();
    await page.waitForTimeout(600);
    await page.mouse.up();
  };
  const leiste = page.getByRole('toolbar', { name: 'Auswahl' });
  const weg = (): Promise<number> => page.evaluate(async () => (await (await import('/src/speicher.ts' as string)).alleSeiten()).filter((s: { geloescht?: number }) => s.geloescht).length);
  await expect(karte(page, 'Schiefe Ebene')).toBeVisible();
  await halte(karte(page, 'Schiefe Ebene'));
  // Das Loslassen öffnet die Seite nicht, und Antippen wählt jetzt aus
  await expect(leiste).toContainText('1 ausgewählt');
  await expect(page).toHaveURL(/heft-physik$/);
  await page.locator('.karte').nth(1).click();
  await expect(leiste).toContainText('2 ausgewählt');
  await expect(page).toHaveURL(/heft-physik$/);
  // Abwählen, wieder dazu, mit Escape hinaus: nichts ist passiert
  await page.locator('.karte').nth(1).click();
  await expect(leiste).toContainText('1 ausgewählt');
  await page.keyboard.press('Escape');
  await expect(leiste).toHaveCount(0);
  await expect(page.getByRole('checkbox')).toHaveCount(0);
  expect(await weg()).toBe(0);

  // Nur mit der Tastatur: Auswählen, Leertaste, Löschen
  await page.getByRole('button', { name: 'Auswählen' }).focus();
  await page.keyboard.press('Enter');
  await expect(leiste.getByRole('button', { name: 'Löschen' })).toBeDisabled();
  await page.keyboard.press(' ');
  await expect(leiste).toContainText('1 ausgewählt');
  await leiste.getByRole('button', { name: 'Alle' }).click();
  await expect(leiste).toContainText('2 ausgewählt');
  await leiste.getByRole('button', { name: 'Löschen' }).click();
  await expect(page.locator('.karte')).toHaveCount(0);
  expect(await weg()).toBe(2);
  await page.getByRole('button', { name: 'Zurückholen' }).click();
  await expect(page.locator('.karte')).toHaveCount(2);
  expect(await weg()).toBe(0);

  // „Zurückholen“ in der Meldung spielt keinen alten Stand ein
  await halte(karte(page, 'Schiefe Ebene'));
  await leiste.getByRole('button', { name: 'Löschen' }).click();
  await expect(page.locator('.karte')).toHaveCount(1);
  await page.evaluate(async () => {
    const sp = await import('/src/speicher.ts' as string);
    const s = (await sp.alleSeiten()).find((q: { titel: string }) => q.titel === 'Schiefe Ebene');
    await sp.sichere({ ...s, titel: 'Schiefe Ebene, weiter' });
  });
  await page.getByRole('button', { name: 'Zurückholen' }).click();
  await expect(karte(page, 'Schiefe Ebene, weiter')).toBeVisible();

  // Auch Hefte im Regal: Ihre Seiten gehen mit
  await page.goto('/#/');
  await halte(page.locator('.umschlag').first());
  await page.locator('.umschlag').nth(1).click();
  await expect(leiste).toContainText('2 ausgewählt');
  await leiste.getByRole('button', { name: 'Löschen' }).click();
  await expect(page.locator('.umschlag:not(.neu-heft)')).toHaveCount(1);
  expect(await weg()).toBe(2);

  // Im Papierkorb: eine zurückholen, dann kommt ihr Heft mit. Die andere geht nur durch Halten ganz weg
  await page.getByRole('link', { name: 'Papierkorb' }).click();
  await halte(page.locator('.karte').first());
  await leiste.getByRole('button', { name: 'Zurückholen' }).click();
  await expect(page.locator('.karte')).toHaveCount(1);
  await halte(page.locator('.karte').first());
  await leiste.locator('.halten').click();
  expect(await weg()).toBe(1);
  await leiste.locator('.halten').click({ delay: 1200 });
  await expect(page.getByText('Der Papierkorb ist leer.')).toBeVisible();
  await page.goto('/#/');
  await expect(page.locator('.umschlag:not(.neu-heft)')).toHaveCount(2);
});

test('Rollen mit dem Finger wählt nichts aus', async ({ page }) => {
  const r = (await page.locator('.karte').first().boundingBox())!;
  await page.mouse.move(r.x + 40, r.y + 40);
  await page.mouse.down();
  await page.mouse.move(r.x + 40, r.y + 70, { steps: 4 });
  await page.waitForTimeout(600);
  await expect(page.getByRole('toolbar', { name: 'Auswahl' })).toHaveCount(0);
  await page.mouse.up();
});
