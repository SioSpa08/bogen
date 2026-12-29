import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// Eigene kleine App neben dem Physik Lab: gleicher Quellcode für Versuche und Formeln, eigene Adresse
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  base: './',
  define: { __VERSION__: JSON.stringify('0.9 Beta') },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      // Angemeldet wird in netz.ts, denn in der Android-App und in der kleinen Vorschau auf der Website braucht es das nicht
      injectRegister: null,
      manifest: {
        name: 'Bogen',
        short_name: 'Bogen',
        id: 'bogen',
        description: 'Ein Heft zum Schreiben, Zudecken und Behalten.',
        categories: ['education', 'productivity'],
        lang: 'de',
        display: 'standalone',
        start_url: './',
        scope: './',
        theme_color: '#ECEEF1',
        background_color: '#ECEEF1',
        icons: [192, 512].map((n) => ({ src: `bogen-${n}.png`, sizes: `${n}x${n}`, type: 'image/png', purpose: 'any maskable' })),
      },
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2,json}'], maximumFileSizeToCacheInBytes: 5 * 1024 * 1024 },
    }),
  ],
  server: { port: 5176, strictPort: true, fs: { allow: ['..'] } },
  preview: { port: 5176, strictPort: true },
  build: { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 1500 },
});
