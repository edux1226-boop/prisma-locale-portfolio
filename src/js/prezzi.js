import { codice, wa } from './sito.js';

/* Il conto: somma pacchetto e canone e prepara il messaggio. Prezzi nell'HTML (data-euro, data-mese). */
const modulo = document.querySelector('[data-componi]');
const $ = (nome) => modulo.querySelector(`[data-c-${nome}]`);
const euro = (n) => `${n.toLocaleString('it-IT', { useGrouping: 'always' })}\u00a0€`;

function aggiorna() {
  const pacchetto = modulo.querySelector('[name="pacchetto"]:checked');
  const canone = modulo.querySelector('[name="canone"]:checked');
  const totale = Number(pacchetto.dataset.euro);
  $('nome').textContent = pacchetto.value;
  $('totale').textContent = euro(totale);
  modulo.querySelectorAll('[data-c-meta]').forEach((el) => { el.textContent = euro(totale / 2); });
  $('canone').textContent = canone.value ? `Canone ${canone.value}` : 'Hosting e dominio';
  $('mese').textContent = canone.value ? `${euro(Number(canone.dataset.mese))} al mese` : "40-50\u00a0€ all'anno";
  $('nota').textContent = canone.value ? 'Hosting e dominio sono compresi. Lo sospendi quando vuoi.' : 'Il dominio è incluso il primo anno.';
  const scelta = canone.value ? `${pacchetto.value} con canone ${canone.value}` : pacchetto.value;
  $('wa').href = wa(`Ciao, ho composto il preventivo sul vostro sito [${codice}]: ${scelta}. Il mio locale si chiama: `);
}
modulo.addEventListener('change', aggiorna);
modulo.addEventListener('submit', (e) => e.preventDefault());
aggiorna();
