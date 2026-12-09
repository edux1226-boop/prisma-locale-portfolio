import { useEffect } from 'react';

type Sentinella = { release: () => Promise<void> };
type ConWakeLock = Navigator & { wakeLock?: { request: (t: 'screen') => Promise<Sentinella> } };

/** Tiene lo schermo acceso mentre serve (timer, allenamento), se il browser lo permette. */
export function useSchermoAcceso(attivo: boolean) {
  useEffect(() => {
    const wl = (navigator as ConWakeLock).wakeLock;
    if (!attivo || !wl) return;
    let sentinella: Sentinella | null = null;
    let finito = false;
    const chiedi = () => {
      if (document.visibilityState !== 'visible') return;
      wl.request('screen')
        .then((s) => {
          if (finito) void s.release();
          else sentinella = s;
        })
        .catch(() => {
          /* batteria scarica o permesso negato: si va avanti senza */
        });
    };
    chiedi();
    document.addEventListener('visibilitychange', chiedi);
    return () => {
      finito = true;
      document.removeEventListener('visibilitychange', chiedi);
      void sentinella?.release();
    };
  }, [attivo]);
}
