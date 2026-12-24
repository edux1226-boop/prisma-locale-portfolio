/* La via: le serrande si alzano una alla volta quando arrivano sullo schermo, e
   restano su. In fila su desktop partono in sequenza; impilate, ognuna quando tocca a lei. */
import { movimento } from './sito.js';

export function initVia() {
  if (!movimento) return;
  const osserva = new IntersectionObserver((voci) => {
    voci.filter((v) => v.isIntersecting).forEach((v, i) => {
      v.target.style.setProperty('--ritardo', `${i * 0.16}s`);
      v.target.classList.add('su');
      osserva.unobserve(v.target);
    });
  }, { threshold: 0.35 });
  document.querySelectorAll('[data-bottega]').forEach((b) => osserva.observe(b));
}
