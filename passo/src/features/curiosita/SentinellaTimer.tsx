import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'wouter';
import { useDati, useRepo } from '../../data/RepoProvider';
import { concludi, formatoTimer, rimanenteMs, scaduta, staCorrendo } from '../../domain/timer';
import { vibra } from '../../ui/feedback';
import { Icona } from '../../ui/Icona';
import { rintocco } from '../../ui/suono';
import { mostraToast } from '../../ui/toast';
import { registraLavoro } from './registraTimer';
import { leggiTimer, scriviTimer, useTimer } from './timerStore';

export const NOMI_FASE = { lavoro: 'Concentrazione', pausa: 'Pausa', pausaLunga: 'Pausa lunga' } as const;

/**
 * Sempre montata: quando una fase scade la chiude e la registra, ovunque tu sia nell'app
 * (o appena la riapri). Fuori dalla pagina del timer mostra una pillola per tornarci.
 */
export function SentinellaTimer() {
  const repo = useRepo();
  const { impostazioni, task, argomenti } = useDati();
  const timer = useTimer();
  const [loc, naviga] = useLocation();
  const [adesso, setAdesso] = useState(() => Date.now());
  const dati = useRef({ impostazioni, task, argomenti });
  const suTimer = useRef(false);
  useEffect(() => {
    dati.current = { impostazioni, task, argomenti };
    suTimer.current = loc.startsWith('/curiosita/timer');
  }, [impostazioni, task, argomenti, loc]);

  const attivo = !!timer && staCorrendo(timer);
  useEffect(() => {
    if (!attivo) return;
    const controlla = () => {
      const ora = Date.now();
      setAdesso(ora);
      const s = leggiTimer();
      if (!s || !scaduta(s, ora)) return;
      // Prima si chiude la fase (così non si registra due volte), poi si salva.
      scriviTimer(concludi(s));
      rintocco(s.fase === 'lavoro' ? [660, 880, 1100] : [880, 660]);
      vibra('successo');
      // Sulla pagina del timer lo dice già lo schermo: il messaggio serve solo altrove.
      if (s.fase !== 'lavoro') {
        if (!suTimer.current) mostraToast({ testo: 'Pausa finita: quando vuoi, si riparte', durata: 4000 });
        return;
      }
      const fine = s.fineIl ?? ora;
      void registraLavoro(repo, dati.current, s, fine, Math.round(s.durataMs / 60_000), true).then((e) => {
        if (!e || suTimer.current) return;
        mostraToast({ testo: `Pomodoro fatto: ${e.minuti} min${e.aggiunto ? ` · ${e.aggiunto}` : ''}`, durata: 4500 });
        avvisaSeNascosta(`Pomodoro fatto: ${e.minuti} minuti`);
      });
    };
    controlla();
    const id = window.setInterval(controlla, 1000);
    document.addEventListener('visibilitychange', controlla);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', controlla);
    };
  }, [attivo, repo]);

  // La pillola serve solo mentre il tempo scorre o è sospeso: a fase finita basta il messaggio.
  if (!timer || timer.conclusa || loc.startsWith('/curiosita/timer')) return null;
  const testo = `${NOMI_FASE[timer.fase]} · ${formatoTimer(rimanenteMs(timer, adesso))}`;
  return (
    <button
      type="button"
      onClick={() => naviga('/curiosita/timer')}
      className="fixed left-1/2 z-40 flex min-h-11 -translate-x-1/2 items-center gap-2 rounded-full bg-inchiostro px-4 text-[14.5px] font-semibold text-fondo shadow-lg active:opacity-85"
      style={{ bottom: 'calc(var(--altezza-tab) + var(--sicura-basso) + 14px)' }}
      aria-label={`Timer: ${testo}. Apri il timer`}
    >
      <Icona nome={staCorrendo(timer) ? 'timer' : 'pausa'} dimensione={17} />
      <span className="tabular-nums">{testo}</span>
    </button>
  );
}

/** Se l'app è in secondo piano e le notifiche sono permesse, un avviso di sistema. */
function avvisaSeNascosta(testo: string) {
  if (typeof document === 'undefined' || !document.hidden) return;
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  void navigator.serviceWorker?.getRegistration().then((r) => r?.showNotification('Passo', { body: testo, tag: 'passo-timer', icon: '/icon-192.png' }));
}
