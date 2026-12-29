import { readFileSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';

/** Alles, was man bedienen kann. */
const BEDIENBAR = 'a[href], button, input:not([type=hidden]), select, textarea, [tabindex]:not([tabindex="-1"]), [role=button], [role=radio], [role=tab]';

/**
 * Prüft die sichtbare Ansicht nach WCAG 2.2 AA: Jedes Bedienelement hat einen Namen und ist groß genug, jeder Text hebt sich
 * genug vom Hintergrund ab, und eine Kennung gibt es nur einmal.
 */
/** Was noch einblendet, ist noch blass. Gemessen wird erst, wenn alles steht. */
const steht = (page: Page): Promise<unknown> => page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Number.POSITIVE_INFINITY).map((a) => a.finished.catch(() => undefined))));
const pruefe = async (page: Page): Promise<string[]> => {
  await steht(page);
  // Ein Versuch schreibt seine Zahlen mit dem ersten Bild
  await page.waitForFunction(() => [...document.querySelectorAll('.wert')].every((w) => w.textContent));
  return miss(page);
};
const miss = (page: Page): Promise<string[]> =>
  page.evaluate((bedienbar) => {
    const aus: string[] = [];
    const wer = (e: Element): string => `${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : ''}${typeof e.className === 'string' && e.className ? `.${e.className.trim().split(/\s+/).join('.')}` : ''} „${(e.textContent ?? '').trim().slice(0, 30)}“`;
    const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    const farben = new Map<string, number[]>();
    const farbe = (f: string): number[] => {
      let q = farben.get(f);
      if (!q) {
        c.clearRect(0, 0, 1, 1);
        c.fillStyle = f;
        c.fillRect(0, 0, 1, 1);
        const [r, g, b, a] = c.getImageData(0, 0, 1, 1).data;
        farben.set(f, (q = [r, g, b, a / 255]));
      }
      return q;
    };
    const ueber = (o: number[], u: number[], a = o[3]): number[] => [0, 1, 2].map((i) => o[i] * a + u[i] * (1 - a)).concat(1);
    const grund = (e: Element | null): number[] => {
      if (!e) return farbe(getComputedStyle(document.body).backgroundColor)[3] ? farbe(getComputedStyle(document.body).backgroundColor) : [255, 255, 255, 1];
      const f = farbe(getComputedStyle(e).backgroundColor);
      return f[3] > 0.995 ? f : f[3] ? ueber(f, grund(e.parentElement)) : grund(e.parentElement);
    };
    const licht = (f: number[]): number => f.slice(0, 3).reduce((s, v, i) => s + (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4) * [0.2126, 0.7152, 0.0722][i], 0);
    const kontrast = (a: number[], b: number[]): number => {
      const [x, y] = [licht(a), licht(b)].sort((p, q) => q - p);
      return (x + 0.05) / (y + 0.05);
    };
    const sichtbar = (e: Element): boolean => (e as HTMLElement).checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true }) && e.getBoundingClientRect().width > 0 && !e.closest('[aria-hidden=true], [inert]');
    const ruht = (e: Element): boolean => Boolean(e.closest(':disabled, [aria-disabled=true]'));
    const pruefeFarbe = (e: Element, gross: boolean): void => {
      let deckt = 1;
      for (let q: Element | null = e; q; q = q.parentElement) deckt *= Number(getComputedStyle(q).opacity);
      const f = farbe(getComputedStyle(e).color);
      if (!f[3]) return;
      const g = grund(e);
      const k = kontrast(ueber(f, g, f[3] * deckt), g);
      if (k < (gross ? 3 : 4.5)) aus.push(`Kontrast ${k.toFixed(2)}: ${wer(e.closest('button, a, p, h1, h2, h3, label, span, div') ?? e)}`);
    };
    for (const e of document.querySelectorAll(bedienbar)) {
      if (!sichtbar(e)) continue;
      const von = (e.getAttribute('aria-labelledby') ?? '').split(/\s+/).map((id) => (id ? document.getElementById(id)?.textContent : '')).join('');
      const name = [e.getAttribute('aria-label'), von, (e as HTMLInputElement).labels?.[0]?.textContent, e.textContent, e.querySelector('[aria-label]')?.getAttribute('aria-label'), e.getAttribute('title'), e.getAttribute('placeholder')].some((q) => q?.trim());
      if (!name) aus.push(`ohne Namen: ${wer(e)}`);
      const r = (e.closest('label') ?? e).getBoundingClientRect();
      const imText = e.tagName === 'A' && getComputedStyle(e).display === 'inline';
      if (!imText && (r.width < 23.5 || r.height < 23.5)) aus.push(`zu klein (${Math.round(r.width)} × ${Math.round(r.height)}): ${wer(e)}`);
    }
    const lauf = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const gesehen = new Set<Element>();
    for (let n = lauf.nextNode(); n; n = lauf.nextNode()) {
      const e = n.parentElement!;
      if (!n.textContent?.trim() || gesehen.has(e) || e.closest('script, style, .katex-mathml') || !sichtbar(e) || ruht(e)) continue;
      gesehen.add(e);
      const s = getComputedStyle(e);
      const px = Number.parseFloat(s.fontSize);
      pruefeFarbe(e, px >= 24 || (px >= 18.66 && Number(s.fontWeight) >= 700));
    }
    // Schrift von Hand ist ein Bild, muss aber genauso lesbar sein
    for (const e of document.querySelectorAll('svg.hand')) if (sichtbar(e) && !ruht(e)) pruefeFarbe(e, e.getBoundingClientRect().height >= 30);
    const ids = [...document.querySelectorAll('[id]')].map((e) => e.id);
    for (const id of new Set(ids.filter((q, i) => ids.indexOf(q) !== i))) aus.push(`Kennung doppelt: ${id}`);
    if (!document.querySelector('h1, [role=heading]')) aus.push('keine Überschrift');
    return [...new Set(aus)];
  }, BEDIENBAR);

const ANSICHTEN = ['#/', '#/heft/heft-physik', '#/lernen', '#/kapitel/felder', '#/formeln', '#/versuche', '#/papierkorb', '#/schrift', '#/einstellungen'];

for (const licht of ['light', 'dark'] as const)
  test.describe(licht === 'light' ? 'hell' : 'dunkel', () => {
    test.use({ colorScheme: licht });
    test.beforeEach(async ({ page }) => {
      await page.addInitScript(() => localStorage.setItem('bogen-einfuehrung', '["alle"]'));
      await page.goto('/');
      await expect(page.locator('.umschlag')).toHaveCount(4);
      await page.evaluate(async () => {
        const [b, s] = await Promise.all([import('/tests/beispiel.ts' as string), import('/src/speicher.ts' as string)]);
        await s.sichereAlle(await b.beispiele());
      });
      await page.reload();
      await expect(page.locator('.umschlag')).toHaveCount(4);
    });
    test('der Prüfer selbst findet, was er finden soll', async ({ page }) => {
      await page.waitForTimeout(500);
      await page.evaluate((dunkel) => {
        document.querySelector('.suche')!.insertAdjacentHTML('afterend', `<button class="stumm" style="width:40px;height:40px"></button><button style="width:12px;height:12px;padding:0;min-height:0">x</button><p style="color:${dunkel ? '#555' : '#bbb'}">blass</p><p style="opacity:.3">halb</p>`);
      }, licht === 'dark');
      const da = (await pruefe(page)).join('\n');
      expect(da).toMatch(/ohne Namen: button\.stumm/);
      expect(da).toMatch(/zu klein \(12 × 12\)/);
      expect(da).toMatch(/Kontrast [\d.]+: p „blass“/);
      expect(da).toMatch(/Kontrast [\d.]+: p „halb“/);
    });
    test('jede Ansicht ist benannt, groß genug und gut zu lesen', async ({ page }) => {
      const alles: string[] = [];
      for (const wo of ANSICHTEN) {
        await page.goto(`/${wo}`);
        await page.waitForTimeout(700);
        alles.push(...(await pruefe(page)).map((q) => `${wo}  ${q}`));
      }
      expect(alles).toEqual([]);
    });
    test('Seite, Stift, Karte und Lernzettel auch', async ({ page }) => {
      const alles: string[] = [];
      const schau = async (wo: string): Promise<void> => {
        await page.waitForTimeout(500);
        alles.push(...(await pruefe(page)).map((q) => `${wo}  ${q}`));
      };
      await page.goto('/#/heft/heft-physik');
      await page.getByRole('button', { name: 'Auswählen' }).click();
      await page.locator('.karte').first().click();
      await expect(page.getByRole('toolbar', { name: 'Auswahl' })).toContainText('1 ausgewählt');
      await schau('Auswählen');
      await page.getByRole('button', { name: 'Auswahl beenden' }).click();
      await page.getByRole('button', { name: 'Neue Seite' }).click();
      await schau('Neue Seite');
      await page.getByRole('button', { name: 'Mitschrift' }).click();
      await expect(page.locator('.papier')).toBeVisible();
      await schau('Seite');
      await page.getByRole('button', { name: 'Stift', exact: true }).click();
      await schau('Stift');
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: 'Mehr' }).click();
      await schau('Mehr');
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: 'Physik Lab' }).click();
      await schau('Physik Lab');
      for (const wo of ['lernen/radioaktiv.l.zerfallsgesetz', 'blatt/bewegung.l.gleichformig', 'thema/ef-incline', 'thema/m-sekante', 'kopf/bewegung.l.wurf']) {
        await page.goto(`/#/${wo}`);
        await schau(wo);
      }
      expect(alles).toEqual([]);
    });
  });

test('ein Heft öffnen, schreiben, lernen: alles geht auch nur mit der Tastatur', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('bogen-einfuehrung', '["alle"]'));
  await page.goto('/');
  await expect(page.locator('.umschlag')).toHaveCount(4);
  /** So lange weiter, bis der Fokus auf diesem Element liegt. Jede Station muss man sehen können. */
  const bis = async (name: string): Promise<void> => {
    for (let i = 0; i < 60; i++) {
      await page.keyboard.press('Tab');
      const da = await page.evaluate(() => {
        const e = document.activeElement as HTMLElement;
        // Nach dem Letzten geht es wieder von vorn los
        if (e === document.body) return { name: '', zeigt: true, drin: true };
        const r = e.getBoundingClientRect();
        const s = getComputedStyle(e);
        const w = getComputedStyle(e.closest('label') ?? e);
        return { name: e.getAttribute('aria-label') || e.textContent?.trim() || (e as HTMLInputElement).placeholder || '', zeigt: [s.boxShadow, w.boxShadow].some((q) => q !== 'none') || [s.outlineStyle, w.outlineStyle].some((q) => q !== 'none') || e.matches('[type=range]'), drin: r.width > 0 && r.bottom > 0 && r.top < innerHeight };
      });
      expect(da.zeigt && da.drin, `Fokus ist zu sehen: ${da.name}`).toBe(true);
      if (da.name === name) return;
    }
    throw new Error(`Mit der Tabulatortaste nicht zu erreichen: ${name}`);
  };
  await bis('Physik');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#\/heft\//);
  await expect(page.getByRole('button', { name: 'Neue Seite' })).toBeVisible();
  await bis('Neue Seite');
  await page.keyboard.press('Enter');
  await bis('Mitschrift');
  await page.keyboard.press('Enter');
  await expect(page.locator('.papier')).toBeVisible();
  await bis('Titel der Seite');
  await page.keyboard.type('Wellen');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Eine Welle trägt Energie weiter, aber keinen Stoff.');
  await page.keyboard.press('Escape');
  await expect.poll(async () => page.evaluate(async () => (await (await import('/src/speicher.ts' as string)).alleSeiten()).map((s: { titel: string; dinge: Array<{ text?: { inhalt: string } }> }) => `${s.titel}: ${s.dinge[0]?.text?.inhalt}`))).toEqual(['Wellen: Eine Welle trägt Energie weiter, aber keinen Stoff.']);
  // Das Menü schließt sich mit Escape, und der Fokus ist wieder auf seinem Knopf
  await bis('Mehr');
  await page.keyboard.press('Enter');
  await expect(page.locator('.menue')).toBeVisible();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Escape');
  await expect(page.locator('.menue')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Mehr' })).toBeFocused();
});

test('auf Englisch bleibt in keiner Ansicht und in keiner Tafel etwas auf Deutsch stehen', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('bogen-einfuehrung', '["alle"]');
    localStorage.setItem('bogen-sprache', 'en');
  });
  await page.goto('/');
  await expect(page.locator('.umschlag')).toHaveCount(4);
  const offen = new Set<string>();
  const schau = async (wo: string): Promise<void> => {
    await page.waitForTimeout(400);
    for (const q of await page.evaluate(() => [...(window as unknown as { bogenFehlt: Set<string> }).bogenFehlt])) offen.add(`${wo}  ${q}`);
  };
  for (const wo of [...ANSICHTEN, '#/lernen/radioaktiv.l.zerfallsgesetz', '#/blatt/bewegung.l.gleichformig', '#/thema/ef-incline', '#/thema/m-sekante', '#/kopf/bewegung.l.wurf', '#/klausur/scooter']) {
    await page.goto(`/${wo}`);
    await schau(wo);
  }
  await page.goto('/');
  await page.getByRole('button', { name: 'New notebook' }).click();
  await expect(page.locator('.dialog')).toBeVisible();
  await schau('New notebook');
  await page.keyboard.press('Escape');
  await page.goto('/#/heft/heft-physik');
  await page.getByRole('button', { name: 'Select' }).click();
  await schau('Select');
  await page.keyboard.press('Escape');
  await page.goto('/#/heft/heft-mathe');
  await page.getByRole('button', { name: 'New page' }).click();
  await schau('New page');
  await page.locator('.menue button').first().click();
  await expect(page.locator('.papier')).toBeVisible();
  for (const name of ['Pen', 'Pencil', 'Highlighter', 'Eraser']) {
    const b = page.getByRole('button', { name, exact: true });
    if ((await b.getAttribute('aria-pressed')) !== 'true') await b.click();
    await page.waitForTimeout(450);
    await b.click();
    await expect(page.locator('.stiftwahl')).toBeVisible();
    // Nichts wird abgeschnitten oder ragt aus der Tafel
    expect(await page.evaluate(() => [...document.querySelectorAll('.stiftwahl *')].filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0 && !e.closest('.keil, .klecks')).map((e) => e.className))).toEqual([]);
    await schau(name);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(450);
  }
  await page.getByRole('button', { name: 'More' }).click();
  await schau('More');
  await page.keyboard.press('Escape');
  // Eine geschriebene Funktion: Karte, Zeichenwahl und Graph
  await page.evaluate(async () => {
    const [sp, fs] = await Promise.all([import('/src/speicher.ts' as string), import('/src/formelschrift.ts' as string)]);
    const dinge = fs.setzeFormel('f(x) = x^3 - 3x').zuege.map((q: number[]) => ({ t: 's', mit: 'stift', p: Array.from({ length: q.length / 2 }, (_, i) => [300 + q[2 * i] * 34, 170 + q[2 * i + 1] * 34, 0.5]).flat() }));
    const neu = { ...sp.neueSeite('Mathe', 'mitschrift', 'x'), dinge, heft: 'heft-mathe' };
    await sp.sichere(neu);
    location.hash = `#/seite/${neu.id}`;
  });
  await page.waitForTimeout(900);
  await page.evaluate(() => {
    const c = document.querySelector('.frisch')!;
    const r = c.getBoundingClientRect();
    const k = r.width / 1092;
    for (const n of ['pointerdown', 'pointerup']) c.dispatchEvent(new PointerEvent(n, { bubbles: true, pointerId: 9, pointerType: 'touch', clientX: r.left + 305 * k, clientY: r.top + 165 * k }));
  });
  await page.locator('.zeichenfeld').nth(5).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.tasten')).toBeVisible();
  await schau('Card');
  await page.getByRole('button', { name: 'Graph' }).click();
  await schau('Graph');
  // Was schon englisch ist, taucht hier auch auf: Text neben Formeln, Datum, Versionsnummer
  const englisch = ['en.txt', 'lernen.en.txt', 'blaetter.en.txt', 'klausuren.en.txt'].map((n) => readFileSync(new URL(`../src/${n}`, import.meta.url), 'utf8')).join('\n').replace(/^.* => /gm, '');
  const echt = [...offen].filter((q) => {
    const text = q.slice(q.indexOf('  ') + 2);
    return !(/^\d|JavaScript/.test(text) || (text.length > 5 && englisch.includes(text)));
  });
  expect(echt).toEqual([]);
});

test('auf einem schmalen Handy ragt nirgends etwas über den Rand, auch nicht mit längeren englischen Wörtern', async ({ page }, info) => {
  test.skip(info.project.name !== 'ipad-hoch', 'Die Breite ist hier fest');
  await page.setViewportSize({ width: 375, height: 812 });
  await page.addInitScript(() => {
    localStorage.setItem('bogen-einfuehrung', '["alle"]');
    localStorage.setItem('bogen-sprache', 'en');
  });
  await page.goto('/');
  await expect(page.locator('.umschlag')).toHaveCount(4);
  const breit: string[] = [];
  for (const id of ['ef-fall', 'ef-track', 'ef-throw', 'ef-incline', 'found-uniform-motion', 'm-sekante']) {
    await page.evaluate((q) => (location.hash = `#/thema/${q}`), id);
    await expect(page.locator('.fenster-knoepfe')).toBeVisible();
    await page.waitForTimeout(350);
    const zuViel = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (zuViel > 0) breit.push(`${id} um ${zuViel}`);
  }
  for (const wo of [...ANSICHTEN, '#/klausur/scooter', '#/lernen/bewegung.l.wurf']) {
    await page.evaluate((q) => (location.hash = q), wo);
    await page.waitForTimeout(500);
    const zuViel = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (zuViel > 0) breit.push(`${wo} um ${zuViel}`);
  }
  expect(breit).toEqual([]);
});
