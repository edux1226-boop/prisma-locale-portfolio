import type { Repository } from '../../data/repository';
import { giornoLogico } from '../../domain/giorno';
import { adessoIso, nuovoId } from '../../domain/id';
import { quantitaPerTask, type StatoTimer } from '../../domain/timer';
import type { Argomento, Impostazioni, SessioneStudio, Task } from '../../domain/tipi';
import { registra } from '../azioni';

export interface EsitoRegistrazione {
  minuti: number;
  /** Cosa è stato aggiunto al task, per il messaggio: "+1 pomodori · Studio". */
  aggiunto?: string;
}

/**
 * Registra una fase di lavoro finita (o interrotta): una sessione di studio, e se c'è un task
 * contatore collegato anche i suoi minuti o il pomodoro. Il giorno è quello in cui la fase è finita.
 */
export async function registraLavoro(
  repo: Repository,
  d: { impostazioni: Impostazioni; task: Task[]; argomenti: Argomento[] },
  s: StatoTimer,
  fineMs: number,
  minuti: number,
  completa: boolean,
): Promise<EsitoRegistrazione | null> {
  if (s.fase !== 'lavoro' || minuti <= 0) return null;
  const giorno = giornoLogico(new Date(fineMs), d.impostazioni);
  const argomento = s.argomentoId ? d.argomenti.find((a) => a.id === s.argomentoId) : undefined;
  const task =
    (s.taskId ? d.task.find((t) => t.id === s.taskId) : undefined) ??
    (argomento?.taskId ? d.task.find((t) => t.id === argomento.taskId && !t.archiviato) : undefined) ??
    (argomento ? d.task.find((t) => t.argomentoId === argomento.id && !t.archiviato && t.tipo === 'contatore') : undefined);

  const sessione: SessioneStudio = {
    id: nuovoId(),
    argomentoId: argomento?.id,
    taskId: task?.id,
    giorno,
    inizio: new Date(fineMs - minuti * 60_000).toISOString(),
    minuti,
    origine: 'timer',
  };
  await repo.aggiungiSessione(sessione);

  // Primo tempo passato su un argomento "da iniziare": adesso è in corso.
  if (argomento && argomento.stato === 'da-iniziare') {
    await repo.salvaArgomento({ ...argomento, stato: 'in-corso', dataInizio: argomento.dataInizio ?? giorno, aggiornatoIl: adessoIso() });
  }

  let aggiunto: string | undefined;
  if (task?.tipo === 'contatore') {
    const q = quantitaPerTask(task.unita, minuti, completa);
    if (q > 0) {
      await registra(repo, d.impostazioni, task, giorno, q, { origine: 'timer', silenzioso: true });
      aggiunto = `+${q}${task.unita ? ` ${task.unita}` : ''} · ${task.titolo}`;
    }
  }
  return { minuti, aggiunto };
}
