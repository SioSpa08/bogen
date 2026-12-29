import { expect, test } from '@playwright/test';

const REPRESENTATIVE_EXPERIMENTS = [
  'ef-fall',
  'ef-lightclock',
  'em-braun',
  'em-fadenstrahl',
  'em-millikan',
  'wave-ripple',
  'q-photo',
  'nuc-cloud-chamber',
  'th-greenhouse',
  'cap-ligo',
  'aero-airfoil',
  'fluid-archimedes',
] as const;

let errors: string[] = [];

test.describe('Physik Lab', () => {
  test.describe.configure({ mode: 'parallel' });
  test.beforeEach(({ page }) => {
    test.setTimeout(60_000);
    errors = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      // Hinweise des Software-Renderers sind harmlos
      if (msg.type() === 'error' && !msg.text().includes('SwiftShader')) errors.push(`console.error: ${msg.text()}`);
    });
  });
  test.afterEach(() => {
    expect(errors, `Fehler auf der Seite:\n${errors.join('\n')}`).toEqual([]);
  });

  test('Übersichtsseiten und Farbmodi', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.brand-title')).toHaveText('Physik Lab');
    await expect(page.locator('#home-panel')).toBeVisible();

    // Verify Dark, Light, and Beamer modes switch cleanly via custom dropdown and set data-theme attribute
    for (const theme of ['daylight', 'projector', 'obsidian'] as const) {
      await page.click('#theme-dropdown-btn');
      await page.click(`[data-theme-option="${theme}"]`);
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    }

    // Visit Themen, Formeln, Mindmap, Klausur-Trainer
    await page.click('[data-nav="topics"]');
    await expect(page.locator('#topics-panel')).toBeVisible();

    await page.click('[data-nav="formula"]');
    await expect(page.locator('#formula-panel')).toBeVisible();
    await expect(page.locator('#formula-panel')).not.toContainText('wird geladen');

    for (const [nav, panel, text] of [
      ['merkhilfen', '#merkhilfen-panel', 'Formeldreiecke'],
      ['zusammenhang', '#zusammenhang-panel', 'Energie geht nie verloren'],
      ['unterricht', '#unterricht-panel', 'Unterrichtsreihen'],
    ] as const) {
      await page.click(`[data-nav="${nav}"]`);
      await expect(page.locator(panel)).toContainText(text);
    }

    // Formeldreieck: verdeckte Größe wechseln und rechnen
    await page.click('[data-nav="merkhilfen"]');
    await expect(page.locator('#merkhilfen-panel .tri-result').first()).toContainText('100 m');

    await page.click('#nav-more-btn');
    await page.click('[data-nav="notes"]');
    await expect(page.locator('#notes-panel')).toBeVisible();
    await expect(page.locator('#notes-panel')).toContainText('Lernzettel');

    await page.click('#nav-more-btn');
    await page.click('[data-nav="mindmap"]');
    await expect(page.locator('#mindmap-panel')).toBeVisible();
    await expect(page.locator('#mm-svg')).toBeVisible();

    await page.click('[data-nav="abi"]');
    await expect(page.locator('#abi-panel')).toBeVisible();
    await expect(page.locator('.abi-task-sheet')).toBeVisible();
  });

  for (const [part, ids] of [['erste', REPRESENTATIVE_EXPERIMENTS.slice(0, 6)], ['zweite', REPRESENTATIVE_EXPERIMENTS.slice(6)]] as const) {
    test(`Versuche öffnen, ${part} Hälfte`, async ({ page }) => {
      for (const expId of ids) {
        await page.goto(`/#mode=lab&exp=${expId}`);
        await expect(page.locator('#lab-split')).toBeVisible();
        await expect(page.locator('#telemetry-strip .telemetry-cell').first()).toBeVisible({ timeout: 8000 });
        // Ensure active canvas (2D or 3D) has positive rendered dimensions
        await expect
          .poll(
            () =>
              page.evaluate(() =>
                Array.from(document.querySelectorAll('#viewport-wrap canvas')).some((c) => {
                  const r = c.getBoundingClientRect();
                  return r.width > 80 && r.height > 80 && !c.classList.contains('hidden');
                })
              ),
            { message: `Blank/missing stage canvas on ${expId}`, timeout: 8000 }
          )
          .toBe(true);
      }
    });
  }

  test('Einstellungen bleiben nach Neuladen, QR-Code', async ({ page }) => {
    await page.goto('/#mode=lab&exp=em-braun');
    await expect(page.locator('#telemetry-strip .telemetry-cell').first()).toBeVisible({ timeout: 8000 });
    await page.click('#tool-more-btn');
    await page.click('#btn-stage-more');
    await page.click('[data-fidelity="real"]');
    await expect(page.locator('#fidelity-indicator')).toBeVisible();
    await page.click('[data-unit-sys="si"]');
    await page.click('#btn-ghost-capture');
    await expect(page.locator('.ghost-banner')).toBeVisible();

    // Wait briefly for debounced URL hash commit, then reload page and confirm persistence!
    await page.waitForTimeout(260);
    await page.reload();
    await expect(page.locator('#lab-split')).toBeVisible();
    await expect(page.locator('[data-fidelity="real"]')).toHaveClass(/active/);
    await expect(page.locator('[data-unit-sys="si"]')).toHaveClass(/active/);

    // Open offline QR share modal & verify SVG generated cleanly
    await page.click('#tool-more-btn');
    await page.click('#btn-share-qr');
    await expect(page.locator('#qr-svg-host svg')).toBeVisible();
    await page.keyboard.press('Escape');
  });

  test('Lernmodus und Tafel', async ({ page }) => {
    // Lernmodus: Vermutung abgeben, alle sieben Schritte öffnen
    await page.goto('/#mode=teach&exp=ef-fall');
    await expect(page.locator('#scene-canvas')).toBeVisible();
    await page.click('[data-teach-stage="1"]');
    await page.click('[data-predict="0"]');
    for (let step = 2; step < 7; step++) {
      await page.click(`[data-teach-stage="${step}"]`);
      await expect(page.locator(`[data-teach-stage="${step}"]`)).toHaveClass(/active/);
    }

    // Tafelansicht blendet die Navigation aus, Esc führt zurück
    await page.click('#btn-board');
    await expect(page.locator('.topbar')).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(page.locator('.topbar')).toBeVisible();
  });

  test('Werkbank', async ({ page }) => {
    await page.goto('/#mode=lab&exp=em-braun');
    await page.click('#tool-more-btn');
    await page.click('[data-subtab="sandbox"]');
    await expect(page.locator('#sb-meter-rack')).toBeVisible({ timeout: 8000 });
    await expect(page.locator('#sb-vnode-a')).toBeVisible();
  });
});
