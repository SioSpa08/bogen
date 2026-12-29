import { defineConfig } from '@playwright/test';

// BOGEN_BROWSER kann auf einen schon installierten Chromium zeigen
const executablePath = process.env.BOGEN_BROWSER || undefined;
export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  timeout: 30_000,
  outputDir: process.env.BOGEN_AUSGABE || './tests/ausgabe',
  use: { baseURL: 'http://localhost:5176', locale: 'de-DE', actionTimeout: 5_000, launchOptions: { executablePath } },
  projects: [
    { name: 'ipad-quer', use: { viewport: { width: 1180, height: 820 }, deviceScaleFactor: 2, hasTouch: true } },
    { name: 'ipad-hoch', use: { viewport: { width: 820, height: 1180 }, deviceScaleFactor: 2, hasTouch: true } },
  ],
  webServer: { command: 'npm run heft', url: 'http://localhost:5176', reuseExistingServer: true, cwd: '..' },
});
