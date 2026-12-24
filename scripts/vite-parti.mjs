/* Pezzi di pagina condivisi, risolti prima che Vite legga l'HTML.

   <!--#parte testata chiave="valore" -->  inserisce src/parti/testata.html
   {{chiave}}                              il valore passato alla parte
   {{wa:Testo del messaggio}}              link WhatsApp con il testo già scritto

   Nei link WhatsApp "[web]" è il codice sorgente: src/js/sito.js lo sostituisce
   con quello preso dai parametri UTM (es. "[IG-bio]"). */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const NUMERO = '393758350800';

export function risolvi(html, root) {
  let testo = html;
  for (let giro = 0; giro < 4 && testo.includes('<!--#parte'); giro += 1) {
    testo = testo.replace(/<!--#parte\s+([\w-]+)([\s\S]*?)-->/g, (_, nome, attributi) => {
      const valori = Object.fromEntries([...attributi.matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
      const parte = readFileSync(resolve(root, 'src/parti', `${nome}.html`), 'utf8');
      return parte.replace(/\{\{([\w-]+)\}\}/g, (_m, chiave) => valori[chiave] ?? '');
    });
  }
  return testo.replace(/\{\{wa:([^}]+)\}\}/g, (_, messaggio) =>
    `https://wa.me/${NUMERO}?text=${encodeURIComponent(messaggio.trim())}`);
}

export default function parti() {
  let root;
  return {
    name: 'parti-html',
    configResolved(config) { root = config.root; },
    transformIndexHtml: { order: 'pre', handler: (html) => risolvi(html, root) },
    configureServer(server) { server.watcher.add(resolve(server.config.root, 'src/parti')); },
    handleHotUpdate({ file, server }) {
      if (file.replaceAll('\\', '/').includes('/src/parti/')) server.ws.send({ type: 'full-reload' });
    },
  };
}
