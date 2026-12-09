/**
 * Genera icone e schermate di avvio dell'app dal segno di Passo (un anello a cinque archi
 * nei colori delle aree). Usa il Chromium di Playwright: nessuna dipendenza in più.
 *
 *   npm run icons
 *
 * Scrive in public/: icon-192.png, icon-512.png, icon-maskable-512.png, apple-touch-icon.png,
 * favicon-32.png e splash/*.png (schermate di avvio per iPhone).
 */
import { mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const radice = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const FONDO_SCURO = '#16171b';
const FONDO_CHIARO = '#f1f2ee';

/** L'anello: cinque archi separati, su una griglia 64×64. */
const ARCHI = `<g fill="none" stroke-width="7" stroke-linecap="round">
  <path d="M32 12a20 20 0 0 1 17.3 10" stroke="#8c95ff"/>
  <path d="M51.5 28a20 20 0 0 1-3.4 16" stroke="#ff8a73"/>
  <path d="M43 49.5a20 20 0 0 1-17 2" stroke="#f5b640"/>
  <path d="M20 48a20 20 0 0 1-7.8-14.5" stroke="#ff8db5"/>
  <path d="M12.6 27A20 20 0 0 1 24 13.6" stroke="#3cc9bf"/>
</g>`;

/** Icona quadrata. `scala` < 1 lascia margine (per le maschere di Android). */
function icona({ raggio = 0, scala = 1 } = {}) {
  const t = 32 - 32 * scala;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="100%" height="100%">
    <rect width="64" height="64" rx="${raggio}" fill="${FONDO_SCURO}"/>
    <g transform="translate(${t} ${t}) scale(${scala})">${ARCHI}</g>
  </svg>`;
}

function avvio(l, a) {
  const lato = Math.round(Math.min(l, a) * 0.26);
  return `<div style="width:${l}px;height:${a}px;background:${FONDO_CHIARO};display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${Math.round(lato * 0.18)}px">
    <div style="width:${lato}px;height:${lato}px">${icona({ raggio: 14 })}</div>
    <div style="font:700 ${Math.round(lato * 0.3)}px/1 system-ui,-apple-system,sans-serif;color:#16171b;letter-spacing:-0.02em">Passo</div>
  </div>`;
}

const ICONE = [
  ['icon-192.png', 192, icona({ raggio: 0 })],
  ['icon-512.png', 512, icona({ raggio: 0 })],
  ['icon-maskable-512.png', 512, icona({ scala: 0.72 })],
  ['apple-touch-icon.png', 180, icona({ raggio: 0 })],
  ['favicon-32.png', 32, icona({ raggio: 14 })],
];

/** Schermate di avvio per gli iPhone più diffusi: [larghezza, altezza, rapporto pixel]. */
export const SPLASH = [
  [1320, 2868, 3],
  [1206, 2622, 3],
  [1290, 2796, 3],
  [1179, 2556, 3],
  [1284, 2778, 3],
  [1170, 2532, 3],
  [1125, 2436, 3],
  [828, 1792, 2],
  [750, 1334, 2],
];

const browser = await chromium.launch();
const pagina = await browser.newPage();
await mkdir(join(radice, 'splash'), { recursive: true });

for (const [nome, lato, svg] of ICONE) {
  await pagina.setViewportSize({ width: lato, height: lato });
  await pagina.setContent(`<html><body style="margin:0;background:transparent">${svg}</body></html>`);
  await pagina.screenshot({ path: join(radice, nome), omitBackground: true });
  console.log('✓', nome);
}
for (const [l, a] of SPLASH) {
  const nome = `splash/avvio-${l}x${a}.png`;
  await pagina.setViewportSize({ width: l, height: a });
  await pagina.setContent(`<html><body style="margin:0">${avvio(l, a)}</body></html>`);
  await pagina.screenshot({ path: join(radice, nome) });
  console.log('✓', nome);
}
await browser.close();
