import { expect, test } from '@playwright/test';

test('Im Browser: Hinweis auf den Home-Bildschirm, einmal ausblenden reicht', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('bogen-einfuehrung', '["alle"]'));
  await page.goto('/');
  await page.getByRole('button', { name: 'So geht es' }).click();
  await expect(page.locator('.schritte li')).toHaveCount(3);
  await page.getByRole('button', { name: 'Verstanden' }).click();
  await page.getByRole('button', { name: 'Ausblenden' }).click();
  await page.reload();
  await expect(page.locator('.umschlag').first()).toBeVisible();
  await expect(page.locator('.app-hinweis')).toHaveCount(0);
  // In den Einstellungen bleibt es stehen
  await page.goto('/#/einstellungen');
  await expect(page.getByRole('button', { name: 'Auf den Home-Bildschirm legen' })).toBeVisible();
});

test('Auf Android: Dateien gehen an die App, die Zurück-Taste führt eine Ebene hoch', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('bogen-einfuehrung', '["alle"]');
    const w = window as unknown as { raus: unknown[]; bogenAndroid: unknown };
    w.raus = [];
    w.bogenAndroid = { gibAus: (...q: unknown[]) => w.raus.push(q), spuere: () => undefined };
  });
  const zurueck = (): Promise<boolean> => page.evaluate(() => (window as unknown as { bogenZurueck: () => boolean }).bogenZurueck());
  await page.goto('/');
  await expect(page.locator('.umschlag').first()).toBeVisible();
  await expect(page.locator('.app-hinweis')).toHaveCount(0);
  expect(await zurueck()).toBe(false);

  await page.goto('/#/einstellungen');
  await expect(page.getByText('Bogen als App')).toHaveCount(0);
  await page.getByRole('button', { name: 'Alles sichern' }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { raus: unknown[] }).raus.length)).toBe(1);
  const [name, art, daten] = await page.evaluate(() => (window as unknown as { raus: string[][] }).raus[0]);
  expect(name).toMatch(/^Bogen .*\.json$/);
  expect(art).toBe('application/json');
  expect(JSON.parse(Buffer.from(daten, 'base64').toString()).app).toBe('bogen');

  await page.goto('/#/heft/heft-physik');
  await page.getByRole('button', { name: 'Neue Seite' }).click();
  await page.locator('.menue').getByRole('button', { name: 'Mitschrift', exact: true }).click();
  await expect(page.locator('.papier')).toBeVisible();
  expect(await zurueck()).toBe(true);
  await expect(page).toHaveURL(/#\/heft\//);
  await expect(page.locator('.schreibblatt')).toBeVisible();
  expect(await zurueck()).toBe(true);
  await expect(page.locator('.umschlag').first()).toBeVisible();
  // Ein offenes Fenster geht zuerst zu
  await page.getByRole('button', { name: 'Neues Heft' }).click();
  await expect(page.locator('dialog[open]')).toBeVisible();
  expect(await zurueck()).toBe(true);
  await expect(page.locator('dialog')).toHaveCount(0);
});
