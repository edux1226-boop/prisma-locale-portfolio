import { useEffect, useState } from 'react';
import { useLocation, useSearch } from 'wouter';
import { useDati, useRepo } from '../../data/RepoProvider';
import { calcolaGiorno } from '../../domain/piano';
import {
  avvia,
  faseSuccessiva,
  formatoTimer,
  istanteFine,
  minutiSvolti,
  rimanenteMs,
  riprendi,
  sospendi,
  staCorrendo,
  type FaseTimer,
} from '../../domain/timer';
import type { Task } from '../../domain/tipi';
import { Interruttore, Intestazione, Pulsante } from '../../ui/base';
import { vibra } from '../../ui/feedback';
import { mostraToast } from '../../ui/toast';
import { preparaSuono } from '../../ui/suono';
import { registraLavoro } from './registraTimer';
import { NOMI_FASE } from './SentinellaTimer';
import { leggiTimer, scriviTimer, useTimer } from './timerStore';

/** Task che il timer sa riempire: contatori in minuti o pomodori. */
export function taskDaTimer(t: Task): boolean {
  return !t.archiviato && t.tipo === 'contatore' && /^(min|minuti|pomodori|pomodoro)$/i.test(t.unita ?? '');
}

/** L'istante attuale: solo nei gestori degli eventi, mai durante il disegno. */
const ora_ = () => Date.now();

const CHIAVE_SCELTA = 'passo:timer-scelta';
const CHIAVE_SCHERMO = 'passo:timer-schermo';

function leggiLocale(k: string): string | null {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
}
function scriviLocale(k: string, v: string) {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* non essenziale */
  }
}

type Sentinella = { release: () => Promise<void> };
type ConWakeLock = Navigator & { wakeLock?: { request: (t: 'screen') => Promise<Sentinella> } };

/** Tiene lo schermo acceso mentre il timer corre (se il browser lo permette): così il suono di fine arriva. */
function useSchermoAcceso(attivo: boolean) {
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

export default function Timer() {
  const repo = useRepo();
  const { impostazioni, task, argomenti, indice, oggi } = useDati();
  const [, naviga] = useLocation();
  const cerca = new URLSearchParams(useSearch());
  const timer = useTimer();
  const conf = impostazioni.pomodoro;
  const [adesso, setAdesso] = useState(() => Date.now());
  const [chiediFerma, setChiediFerma] = useState(false);
  const [schermo, setSchermo] = useState(() => leggiLocale(CHIAVE_SCHERMO) !== 'no');

  const daTimer = task.filter(taskDaTimer);
  const previstiOggi = new Set(calcolaGiorno(indice, oggi).voci.map((v) => v.task.id));
  const taskOggi = daTimer.filter((t) => previstiOggi.has(t.id));
  const altriTask = daTimer.filter((t) => !previstiOggi.has(t.id));
  const aperti = argomenti.filter((a) => a.stato !== 'completato').sort((a, b) => a.ordine - b.ordine);
  const valida = (v: string | null) =>
    !!v && ((v.startsWith('t:') && daTimer.some((t) => `t:${t.id}` === v)) || (v.startsWith('a:') && aperti.some((a) => `a:${a.id}` === v)));

  // Per cosa: dal link (Oggi o un argomento), altrimenti l'ultima scelta, altrimenti il primo task di oggi.
  const [scelta, setScelta] = useState(() => {
    const t = cerca.get('task');
    const a = cerca.get('argomento');
    if (t) return `t:${t}`;
    if (a) return `a:${a}`;
    const ultima = leggiLocale(CHIAVE_SCELTA);
    if (valida(ultima)) return ultima!;
    return taskOggi[0] ? `t:${taskOggi[0].id}` : '';
  });

  const corre = !!timer && staCorrendo(timer);
  useSchermoAcceso(corre && schermo);
  // Una fase finita da più di un'ora non è più "in corso": si riparte dalla scelta.
  useEffect(() => {
    if (timer?.conclusa && (timer.fineIl ?? timer.avviataIl + timer.durataMs) < Date.now() - 60 * 60_000) scriviTimer(null);
  }, [timer]);
  useEffect(() => {
    if (!corre) return;
    const id = window.setInterval(() => setAdesso(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [corre]);

  const sceltaTask = scelta.startsWith('t:') ? task.find((t) => `t:${t.id}` === scelta) : undefined;
  const sceltaArg = scelta.startsWith('a:') ? argomenti.find((a) => `a:${a.id}` === scelta) : undefined;
  const argomento = argomenti.find((a) => a.id === (timer ? timer.argomentoId : (sceltaArg?.id ?? sceltaTask?.argomentoId)));
  const taskScelto = task.find((t) => t.id === (timer ? timer.taskId : sceltaTask?.id));

  const parti = (fase: FaseTimer) => {
    preparaSuono();
    vibra('tocco');
    const ora = ora_();
    setAdesso(ora);
    if (!timer) scriviLocale(CHIAVE_SCELTA, scelta);
    scriviTimer(avvia(fase, conf, ora, timer ?? { argomentoId: argomento?.id, taskId: taskScelto?.id }));
  };

  const basta = () => {
    scriviTimer(null);
    setChiediFerma(false);
  };

  const ferma = async (salva: boolean) => {
    const s = leggiTimer();
    if (!s) return;
    const ora = Date.now();
    if (salva && s.fase === 'lavoro') {
      const minuti = minutiSvolti(s, ora);
      const e = await registraLavoro(repo, { impostazioni, task, argomenti }, s, istanteFine(s, ora), minuti, false);
      if (e) mostraToast({ testo: `Salvati ${e.minuti} min${e.aggiunto ? ` · ${e.aggiunto}` : ''}` });
    }
    basta();
  };

  // Durante il lavoro, "Ferma" chiede cosa fare dei minuti già fatti; in pausa chiude e basta.
  const premiFerma = () => {
    if (timer?.fase === 'lavoro' && minutiSvolti(timer, adesso) >= 1) setChiediFerma(true);
    else basta();
  };

  const cambiaSchermo = (v: boolean) => {
    setSchermo(v);
    scriviLocale(CHIAVE_SCHERMO, v ? 'si' : 'no');
  };

  const indietro = () => (history.length > 1 ? history.back() : naviga('/curiosita'));
  const rigaSchermo = (
    <div className="flex items-center gap-3 rounded-2xl bg-superficie px-4 py-2">
      <span className="flex-1 text-[14.5px] leading-snug">
        Tieni lo schermo acceso
        <span className="block text-[12.5px] text-tenue">Così il suono di fine arriva anche se non tocchi il telefono</span>
      </span>
      <Interruttore attivo={schermo} onCambia={cambiaSchermo} etichetta="Tieni lo schermo acceso durante il timer" />
    </div>
  );

  if (!timer) {
    return (
      <div className="pb-8">
        <Intestazione titolo="Timer" indietro={indietro} />
        <div className="space-y-5 px-4">
          <label className="block">
            <span className="mb-1.5 block px-1 text-[14px] font-semibold text-tenue">Per cosa?</span>
            <select className="campo" value={scelta} onChange={(e) => setScelta(e.target.value)} aria-label="Per cosa">
              <option value="">Niente in particolare</option>
              {taskOggi.length > 0 && (
                <optgroup label="In programma oggi">
                  {taskOggi.map((t) => (
                    <option key={t.id} value={`t:${t.id}`}>
                      {t.titolo} ({t.unita})
                    </option>
                  ))}
                </optgroup>
              )}
              {aperti.length > 0 && (
                <optgroup label="Argomenti di Curiosità">
                  {aperti.map((a) => (
                    <option key={a.id} value={`a:${a.id}`}>
                      {a.titolo}
                    </option>
                  ))}
                </optgroup>
              )}
              {altriTask.length > 0 && (
                <optgroup label="Altri task in minuti o pomodori">
                  {altriTask.map((t) => (
                    <option key={t.id} value={`t:${t.id}`}>
                      {t.titolo} ({t.unita})
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
            <span className="mt-1.5 block px-1 text-[13px] leading-snug text-tenue">
              {taskScelto
                ? /^pomodor/i.test(taskScelto.unita ?? '')
                  ? `A pomodoro finito, +1 a «${taskScelto.titolo}».`
                  : `I minuti fatti vanno in «${taskScelto.titolo}».`
                : argomento
                  ? 'Il tempo va nell’argomento (e nel suo task di oggi, se c’è).'
                  : 'Il tempo resta nelle sessioni, senza toccare nessun task.'}
            </span>
          </label>
          <p className="px-1 text-[14.5px] leading-relaxed text-tenue">
            {conf.lavoro} minuti di concentrazione, poi {conf.pausa} di pausa. Ogni {conf.cicli} pomodori, una pausa di {conf.pausaLunga}.{' '}
            <a href="/altro/impostazioni" className="font-semibold text-inchiostro underline underline-offset-2">
              Cambia
            </a>
          </p>
          <Pulsante pieno icona="play" onClick={() => parti('lavoro')}>
            Inizia {conf.lavoro} minuti
          </Pulsante>
          {'wakeLock' in navigator && rigaSchermo}
          <p className="px-1 text-[13px] leading-snug text-tenue">Il tempo si conta anche con l'app chiusa: quando la riapri, il pomodoro viene registrato.</p>
        </div>
      </div>
    );
  }

  const rimanente = rimanenteMs(timer, adesso);
  const frazione = timer.durataMs > 0 ? 1 - rimanente / timer.durataMs : 1;
  const prossima = faseSuccessiva(timer, conf);
  const nelCiclo = timer.completati % conf.cicli;
  const pallini = timer.conclusa && timer.fase === 'lavoro' && nelCiclo === 0 ? conf.cicli : nelCiclo;
  const lavoroFatto = timer.conclusa && timer.fase === 'lavoro';
  const R = 118;
  const C = 2 * Math.PI * R;
  const dove = taskScelto ? `in «${taskScelto.titolo}»` : argomento ? `in «${argomento.titolo}»` : 'nelle sessioni';

  return (
    <div className="pb-8">
      <Intestazione titolo="Timer" indietro={indietro} />
      <div className="flex flex-col items-center px-4">
        <p className="text-[17px] font-semibold" aria-live="polite">
          {timer.conclusa ? (timer.fase === 'lavoro' ? 'Pomodoro fatto' : 'Pausa finita') : NOMI_FASE[timer.fase]}
        </p>
        <p className="mt-0.5 min-h-5 text-center text-[14px] text-tenue">{[argomento?.titolo, taskScelto?.titolo].filter(Boolean).join(' · ')}</p>
        <div className="relative mt-5 grid size-[264px] place-items-center">
          <svg viewBox="0 0 264 264" className="absolute inset-0 -rotate-90" aria-hidden="true">
            <circle cx="132" cy="132" r={R} fill="none" stroke="var(--superficie-2)" strokeWidth="10" />
            {!timer.conclusa && (
              <circle
                cx="132"
                cy="132"
                r={R}
                fill="none"
                stroke={timer.fase === 'lavoro' ? 'var(--inchiostro)' : 'var(--tenue)'}
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={C}
                strokeDashoffset={C * (1 - Math.min(1, Math.max(0, frazione)))}
                style={{ transition: corre ? 'stroke-dashoffset 250ms linear' : undefined }}
              />
            )}
          </svg>
          {lavoroFatto ? (
            <span className="text-center">
              <span className="titolo-display block text-[56px] leading-none tabular-nums">+{Math.round(timer.durataMs / 60_000)}</span>
              <span className="mt-1 block text-[15px] text-tenue">minuti {dove}</span>
            </span>
          ) : timer.conclusa ? (
            <span className="titolo-display px-8 text-center text-[30px] leading-tight">Si riparte?</span>
          ) : (
            <span className="titolo-display text-[64px] tabular-nums" role="timer" aria-label={`${formatoTimer(rimanente)} rimasti`}>
              {formatoTimer(rimanente)}
            </span>
          )}
        </div>
        <div className="mt-4 flex gap-2" aria-label={`${pallini} pomodori su ${conf.cicli} in questo giro`}>
          {Array.from({ length: conf.cicli }, (_, i) => (
            <span key={i} className={`size-2.5 rounded-full ${i < pallini ? 'bg-inchiostro' : 'bg-superficie-2'}`} />
          ))}
        </div>
        <p className="mt-2 text-[13.5px] text-tenue">
          {timer.completati === 0 ? 'Primo pomodoro' : `${timer.completati} ${timer.completati === 1 ? 'pomodoro fatto' : 'pomodori fatti'} in questa sessione`}
        </p>

        <div className="mt-8 w-full space-y-2.5">
          {chiediFerma ? (
            <div className="rounded-[var(--radius-gruppo)] bg-superficie p-4">
              <p className="text-[15.5px] font-semibold">{minutiSvolti(timer, adesso) === 1 ? 'Hai fatto 1 minuto. Lo salvo?' : `Hai fatto ${minutiSvolti(timer, adesso)} minuti. Li salvo?`}</p>
              <p className="mt-1 text-[13.5px] leading-snug text-tenue">
                {taskScelto && /^pomodor/i.test(taskScelto.unita ?? '') ? 'Il pomodoro non è finito: non conta come pomodoro, ma i minuti restano nelle sessioni.' : `Finiscono ${dove}.`}
              </p>
              <div className="mt-3 flex gap-2">
                <Pulsante variante="secondario" className="flex-1" onClick={() => void ferma(false)}>
                  No, butta via
                </Pulsante>
                <Pulsante className="flex-1" onClick={() => void ferma(true)}>
                  Salva
                </Pulsante>
              </div>
              <button type="button" onClick={() => setChiediFerma(false)} className="mt-2 min-h-11 w-full text-[14.5px] font-semibold text-tenue">
                Continua il timer
              </button>
            </div>
          ) : timer.conclusa ? (
            <>
              {lavoroFatto ? (
                <>
                  <Pulsante pieno onClick={() => parti(prossima)}>
                    {prossima === 'pausaLunga' ? `Pausa lunga, ${conf.pausaLunga} min` : `Pausa, ${conf.pausa} min`}
                  </Pulsante>
                  <Pulsante pieno variante="secondario" icona="play" onClick={() => parti('lavoro')}>
                    Salta la pausa
                  </Pulsante>
                </>
              ) : (
                <Pulsante pieno icona="play" onClick={() => parti('lavoro')}>
                  Un altro pomodoro
                </Pulsante>
              )}
              <Pulsante pieno variante="fantasma" onClick={basta}>
                Ho finito
              </Pulsante>
            </>
          ) : (
            <>
              <div className="flex gap-2.5">
                {corre ? (
                  <Pulsante className="flex-1" variante="secondario" icona="pausa" onClick={() => scriviTimer(sospendi(timer, Date.now()))}>
                    Sospendi
                  </Pulsante>
                ) : (
                  <Pulsante
                    className="flex-1"
                    icona="play"
                    onClick={() => {
                      preparaSuono();
                      const ora = Date.now();
                      setAdesso(ora);
                      scriviTimer(riprendi(timer, ora));
                    }}
                  >
                    Riprendi
                  </Pulsante>
                )}
                <Pulsante className="flex-1" variante="secondario" icona="chiudi" onClick={premiFerma}>
                  Ferma
                </Pulsante>
              </div>
              {timer.fase !== 'lavoro' && (
                <Pulsante pieno variante="fantasma" onClick={() => parti('lavoro')}>
                  Salta la pausa
                </Pulsante>
              )}
            </>
          )}
          {'wakeLock' in navigator && !chiediFerma && <div className="pt-3">{rigaSchermo}</div>}
        </div>
      </div>
    </div>
  );
}
