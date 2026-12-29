import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const NUR_EIGENES = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'";

// Eigene kleine App neben dem Physik Lab: gleicher Quellcode für Versuche und Formeln, eigene Adresse
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  base: './',
  define: { __VERSION__: JSON.stringify('0.9 Beta') },
  plugins: [
    {
      // Die fertige App lädt nur, was in ihr steckt. Auch eine fremde Sicherung kann so nichts aus dem Netz nachholen
      name: 'nur-eigenes',
      // Mit BOGEN_STRENG auch beim Entwickeln, so laufen alle Tests einmal unter denselben Regeln
      apply: (_, { command }) => command === 'build' || !!process.env.BOGEN_STRENG,
      transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: NUR_EIGENES }, injectTo: 'head-prepend' }],
    },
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
