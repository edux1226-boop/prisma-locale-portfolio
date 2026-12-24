import '../styles/tokens.css';
import '../styles/sito.css';
import { initForm } from './ui/form.js';

/* Comune a tutte le pagine. Niente librerie: poche righe, caricate subito. */
export const movimento = document.documentElement.classList.contains('motion');
export const wa = (testo) => `https://wa.me/393758350800?text=${encodeURIComponent(testo)}`;

/* Da dove arriva chi scrive: "[IG-bio]" nel testo WhatsApp e nel modulo.
   Solo lettere minuscole, numeri e trattino, al massimo 24 caratteri. */
const params = new URLSearchParams(location.search);
const pulisci = (v) => (v || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 24);
const sorgente = pulisci(params.get('utm_source'));
const mezzo = pulisci(params.get('utm_medium'));
export const codice = (sorgente === 'instagram' && mezzo ? `IG-${mezzo}` : [sorgente, mezzo].filter(Boolean).join('-')) || 'web';

for (const link of document.querySelectorAll('a[href*="%5Bweb%5D"]')) {
  link.href = link.href.replace('%5Bweb%5D', encodeURIComponent(`[${codice}]`));
}
const campoSorgente = document.querySelector('[data-sorgente]');
if (campoSorgente) campoSorgente.value = codice;
const campoUtm = document.querySelector('[data-utm]');
if (campoUtm) {
  campoUtm.value = ['utm_source', 'utm_medium', 'utm_campaign', 'v']
    .filter((k) => params.has(k)).map((k) => `${k}=${pulisci(params.get(k))}`).join('&');
}

document.querySelector(`.testata__nav [data-pagina="${document.body.dataset.qui}"]`)?.setAttribute('aria-current', 'page');

// Il menu a tutto schermo si chiude anche quando il link porta a un punto della stessa pagina.
const menu = document.getElementById('menu');
menu?.addEventListener('click', (e) => { if (e.target.closest('a')) menu.hidePopover?.(); });

// La barra fissa non copre né la serranda né il modulo.
const barra = document.querySelector('[data-barra]');
const zone = document.querySelectorAll('[data-scena], #contatti, .chiusura');
if (barra) {
  const inVista = new Set();
  const osserva = new IntersectionObserver((voci) => {
    for (const v of voci) inVista[v.isIntersecting ? 'add' : 'delete'](v.target);
    barra.classList.toggle('via-barra', inVista.size > 0);
  }, { rootMargin: '0px 0px -12% 0px' });
  zone.forEach((z) => osserva.observe(z));
}

initForm();
