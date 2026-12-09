/**
 * Timer Pomodoro basato su istanti, non su tick: lo stato salva *quando* la fase finisce,
 * così il conteggio resta giusto anche con l'app in background o il telefono bloccato.
 * Funzioni pure: l'interfaccia passa `adesso` (ms) e salva lo stato dove vuole.
 */

export type FaseTimer = 'lavoro' | 'pausa' | 'pausaLunga';

export interface ConfigPomodoro {
  lavoro: number;
  pausa: number;
  pausaLunga: number;
  cicli: number;
}

export interface StatoTimer {
  fase: FaseTimer;
  durataMs: number;
  /** Istante (ms) di fine fase mentre il timer corre. */
  fineIl?: number;
  /** Tempo rimasto mentre è in pausa (fermato dall'utente). */
  restanteMs?: number;
  /** Istante reale in cui la fase è partita la prima volta. */
  avviataIl: number;
  /** Pomodori di lavoro completati in questa sessione. */
  completati: number;
  /** La fase corrente è finita ed è già stata registrata: si aspetta la prossima. */
  conclusa?: boolean;
  argomentoId?: string;
  taskId?: string;
}

const MIN = 60_000;

export function durataFase(fase: FaseTimer, c: ConfigPomodoro): number {
  return (fase === 'lavoro' ? c.lavoro : fase === 'pausa' ? c.pausa : c.pausaLunga) * MIN;
}

export function avvia(fase: FaseTimer, c: ConfigPomodoro, adesso: number, base: Partial<StatoTimer> = {}): StatoTimer {
  const durataMs = durataFase(fase, c);
  return {
    completati: base.completati ?? 0,
    argomentoId: base.argomentoId,
    taskId: base.taskId,
    fase,
    durataMs,
    fineIl: adesso + durataMs,
    avviataIl: adesso,
  };
}

export function staCorrendo(s: StatoTimer): boolean {
  return s.fineIl !== undefined && !s.conclusa;
}

export function rimanenteMs(s: StatoTimer, adesso: number): number {
  if (s.conclusa) return 0;
  if (s.fineIl !== undefined) return Math.max(0, s.fineIl - adesso);
  return Math.max(0, s.restanteMs ?? s.durataMs);
}

export function scaduta(s: StatoTimer, adesso: number): boolean {
  return !s.conclusa && s.fineIl !== undefined && adesso >= s.fineIl;
}

export function sospendi(s: StatoTimer, adesso: number): StatoTimer {
  if (s.fineIl === undefined || s.conclusa) return s;
  return { ...s, fineIl: undefined, restanteMs: Math.max(0, s.fineIl - adesso) };
}

export function riprendi(s: StatoTimer, adesso: number): StatoTimer {
  if (s.fineIl !== undefined || s.conclusa) return s;
  return { ...s, fineIl: adesso + (s.restanteMs ?? s.durataMs), restanteMs: undefined };
}

/** Minuti di lavoro effettivi della fase corrente (per salvare una sessione interrotta). */
export function minutiSvolti(s: StatoTimer, adesso: number): number {
  if (s.fase !== 'lavoro') return 0;
  return Math.floor((s.durataMs - rimanenteMs(s, adesso)) / MIN);
}

/** Istante in cui la fase è davvero finita (per registrarla nel giorno giusto). */
export function istanteFine(s: StatoTimer, adesso: number): number {
  return s.fineIl !== undefined ? Math.min(s.fineIl, adesso) : adesso;
}

/** Segna la fase come conclusa; se era lavoro conta un pomodoro in più. */
export function concludi(s: StatoTimer): StatoTimer {
  if (s.conclusa) return s;
  return { ...s, conclusa: true, restanteMs: 0, completati: s.fase === 'lavoro' ? s.completati + 1 : s.completati };
}

/** Cosa viene dopo la fase corrente: dopo il lavoro una pausa (lunga ogni `cicli`), dopo una pausa il lavoro. */
export function faseSuccessiva(s: StatoTimer, c: ConfigPomodoro): FaseTimer {
  if (s.fase !== 'lavoro') return 'lavoro';
  const completati = s.conclusa ? s.completati : s.completati + 1;
  return completati > 0 && completati % c.cicli === 0 ? 'pausaLunga' : 'pausa';
}

/** Quanto aggiungere a un task contatore per una fase di lavoro: 1 se conta pomodori, altrimenti minuti. */
export function quantitaPerTask(unita: string | undefined, minuti: number, completa: boolean): number {
  if (/^pomodor/i.test(unita ?? '')) return completa ? 1 : 0;
  return minuti;
}

export function formatoTimer(ms: number): string {
  const totale = Math.ceil(ms / 1000);
  const m = Math.floor(totale / 60);
  const s = totale % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
