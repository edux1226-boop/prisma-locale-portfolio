/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { readFileSync } from 'node:fs';

// Cartella in cui vive l'app: '/' da sola, una cartella nascosta dentro un altro sito.
const base = process.env.PASSO_BASE ?? '/';
if (!base.startsWith('/') || !base.endsWith('/')) throw new Error(`PASSO_BASE deve iniziare e finire con /: ${base}`);

const versione = (JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }).version;

export default defineConfig({
  base,
  define: { __VERSIONE__: JSON.stringify(versione) },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'favicon-32.png', 'apple-touch-icon.png', 'splash/*.png'],
      manifest: {
        id: base,
        name: 'Passo · un passo alla volta',
        short_name: 'Passo',
        description: 'La tua giornata, i tuoi progressi, un passo alla volta.',
        lang: 'it',
        dir: 'ltr',
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#f1f2ee',
        theme_color: '#f1f2ee',
        categories: ['productivity', 'lifestyle', 'health'],
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: 'Oggi', url: base, icons: [{ src: 'icon-192.png', sizes: '192x192' }] },
          { name: 'Timer di studio', url: `${base}curiosita/timer`, icons: [{ src: 'icon-192.png', sizes: '192x192' }] },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,webmanifest}'],
        navigateFallback: `${base}index.html`,
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  build: {
    target: 'es2022',
    rolldownOptions: {
      output: {
        // Librerie in pezzi separati: si scaricano in parallelo e restano in cache tra un aggiornamento e l'altro.
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            { name: 'motion', test: /node_modules[\\/](motion|motion-dom|motion-utils|framer-motion)[\\/]/ },
            { name: 'dexie', test: /node_modules[\\/]dexie[\\/]/ },
            { name: 'date-fns', test: /node_modules[\\/]date-fns[\\/]/ },
          ],
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    setupFiles: ['./src/test-setup.ts'],
    env: { TZ: 'Europe/Rome' },
  },
});
