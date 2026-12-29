import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LIZENZEN } from '../heft/src/lizenzen';

describe('Lizenzen', () => {
  it('nennen jeden fremden Baustein mit vollständigem Text', () => {
    for (const l of LIZENZEN) {
      expect(l.text.length, l.name).toBeGreaterThan(l.name === 'Hershey Fonts' ? 200 : 900);
      if (l.art === 'MIT') expect(l.text, l.name).toMatch(/Permission is hereby granted, free of charge/);
    }
    expect(LIZENZEN.find((l) => l.name === 'IBM Plex Sans')!.text).toContain('SIL OPEN FONT LICENSE');
  });
  it('fehlen für kein Paket, das im gebauten Heft steckt', () => {
    // Was neu hinzukommt, muss hier und in der App stehen
    const quellen = readFileSync('heft/src/lizenzen.ts', 'utf8');
    for (const paket of ['katex', 'planck', 'perfect-freehand', '@fontsource/ibm-plex-sans', 'workbox-window']) {
      expect(quellen).toContain(`${paket}/LICENSE`);
      expect(existsSync(`node_modules/${paket}`)).toBe(true);
    }
  });
});
