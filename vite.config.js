import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import morsi from './scripts/vite-morsi.mjs';
import lordNelson from './scripts/vite-lordnelson.mjs';
import csp from './scripts/vite-csp.mjs';
import parti from './scripts/vite-parti.mjs';

const root = import.meta.dirname;

export default defineConfig({
  appType: 'mpa',
  plugins: [parti(), morsi(), lordNelson(), csp()],
  build: {
    target: 'es2022',
    // three.js (~146 kB gzip) vive in un chunk a parte, caricato solo su desktop.
    chunkSizeWarningLimit: 650,
    rolldownOptions: {
      input: {
        home: resolve(root, 'index.html'),
        privacy: resolve(root, 'privacy.html'),
        grazie: resolve(root, 'grazie.html'),
        inizia: resolve(root, 'inizia.html'),
        prezzi: resolve(root, 'prezzi.html'),
        automazioni: resolve(root, 'automazioni.html'),
        notFound: resolve(root, '404.html'),
        nagoya: resolve(root, 'anteprime/nagoya-sushi/index.html'),
        borgo: resolve(root, 'anteprime/borgo-spoltino/index.html'),
        morsi: resolve(root, 'anteprime/morsi/index.html'),
        lordNelson: resolve(root, 'anteprime/lord-nelson/index.html'),
        retroscena: resolve(root, 'anteprime/retroscena/index.html'),
        ludwig: resolve(root, 'anteprime/ludwig-risto-pub/index.html'),
      },
    },
  },
});
