import { useEffect } from 'react';
import type { Tema } from '../domain/tipi';

/** Applica il tema (chiaro, scuro o automatico) e lo ricorda per il prossimo avvio. */
export function useTema(tema: Tema) {
  useEffect(() => {
    localStorage.setItem('passo:tema', tema);
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const applica = () => {
      const scuro = tema === 'scuro' || (tema === 'auto' && mq.matches);
      document.documentElement.dataset.tema = scuro ? 'scuro' : 'chiaro';
      document.querySelector('meta[name=theme-color]')?.setAttribute('content', scuro ? '#0e1014' : '#f1f2ee');
    };
    applica();
    mq.addEventListener('change', applica);
    return () => mq.removeEventListener('change', applica);
  }, [tema]);
}
