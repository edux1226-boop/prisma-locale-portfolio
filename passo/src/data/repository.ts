/**
 * Il livello dati visto dall'app. La UI parla solo con questa interfaccia:
 * oggi c'è un'implementazione Dexie (IndexedDB, solo sul dispositivo); domani se ne può
 * aggiungere una con sincronizzazione cloud senza toccare schermate e logica.
 */
import type { GiornoKey } from '../domain/giorno';
import type { BackupDati } from '../domain/backup';
import type { Allenamento, GiornoAlimentazione, MisuraCorpo, Scheda } from '../domain/fisico/tipi';
import type {
  Area,
  Argomento,
  DiarioGiorno,
  Eccezione,
  FraseMia,
  FrasePreferita,
  Impostazioni,
  Log,
  Pausa,
  SessioneStudio,
  Task,
  Template,
  TraguardoSbloccato,
} from '../domain/tipi';

export interface Osservabile<T> {
  subscribe(
    onDato: (v: T) => void,
    onErrore?: (e: unknown) => void,
  ): { unsubscribe(): void };
}

export interface Lettura {
  impostazioni(): Promise<Impostazioni>;
  aree(): Promise<Area[]>;
  task(): Promise<Task[]>;
  /** Log (anche annullati) con giorno compreso tra `da` e `a`. Senza estremi: tutti. */
  log(da?: GiornoKey, a?: GiornoKey): Promise<Log[]>;
  logDelTask(taskId: string, giorno: GiornoKey): Promise<Log[]>;
  eccezioni(da?: GiornoKey, a?: GiornoKey): Promise<Eccezione[]>;
  pause(): Promise<Pausa[]>;
  template(): Promise<Template[]>;
  diario(da?: GiornoKey, a?: GiornoKey): Promise<DiarioGiorno[]>;
  diarioGiorno(giorno: GiornoKey): Promise<DiarioGiorno | undefined>;
  argomenti(): Promise<Argomento[]>;
  sessioni(argomentoId?: string): Promise<SessioneStudio[]>;
  frasiMie(): Promise<FraseMia[]>;
  frasiPreferite(): Promise<FrasePreferita[]>;
  traguardi(): Promise<TraguardoSbloccato[]>;
  schede(): Promise<Scheda[]>;
  allenamenti(da?: GiornoKey, a?: GiornoKey): Promise<Allenamento[]>;
  alimentazione(da?: GiornoKey, a?: GiornoKey): Promise<GiornoAlimentazione[]>;
  corpo(): Promise<MisuraCorpo[]>;
  contaDemo(): Promise<number>;
}

export interface Repository extends Lettura {
  /** Riesegue `query` a ogni modifica delle tabelle che legge. */
  osserva<T>(query: (r: Lettura) => Promise<T>): Osservabile<T>;

  salvaImpostazioni(patch: Partial<Omit<Impostazioni, 'id'>>): Promise<void>;

  salvaArea(a: Area): Promise<void>;
  salvaAree(a: Area[]): Promise<void>;

  salvaTask(t: Task): Promise<void>;
  salvaTasks(t: Task[]): Promise<void>;

  aggiungiLog(l: Log): Promise<void>;
  /** Marca come annullato (non cancella): resta nello storico. */
  annullaLog(id: string): Promise<void>;
  ripristinaLog(id: string): Promise<void>;

  aggiungiEccezioni(e: Eccezione[]): Promise<void>;
  rimuoviEccezioni(ids: string[]): Promise<void>;

  salvaPausa(p: Pausa): Promise<void>;
  eliminaPausa(id: string): Promise<void>;

  salvaTemplate(t: Template): Promise<void>;
  eliminaTemplate(id: string): Promise<void>;

  salvaDiario(d: DiarioGiorno): Promise<void>;

  salvaArgomento(a: Argomento): Promise<void>;
  eliminaArgomento(id: string): Promise<void>;
  aggiungiSessione(s: SessioneStudio): Promise<void>;
  eliminaSessione(id: string): Promise<void>;

  salvaFraseMia(f: FraseMia): Promise<void>;
  eliminaFraseMia(id: string): Promise<void>;
  impostaPreferita(fraseId: string, preferita: boolean): Promise<void>;

  sbloccaTraguardi(t: TraguardoSbloccato[]): Promise<void>;

  salvaScheda(s: Scheda): Promise<void>;
  salvaAllenamento(a: Allenamento): Promise<void>;
  eliminaAllenamento(id: string): Promise<void>;
  salvaAlimentazione(g: GiornoAlimentazione): Promise<void>;
  salvaCorpo(m: MisuraCorpo): Promise<void>;
  eliminaCorpo(giorno: GiornoKey): Promise<void>;

  esporta(): Promise<BackupDati>;
  /** Sostituisce TUTTI i dati con quelli del backup, in un'unica transazione. */
  importa(dati: BackupDati): Promise<void>;
  inserisciDemo(dati: Partial<BackupDati['tabelle']>): Promise<void>;
  eliminaDemo(): Promise<void>;
  resetTotale(): Promise<void>;

  /** Chiede al browser di non cancellare i dati in caso di poco spazio. */
  chiediPersistenza(): Promise<boolean>;
}

/** Errori di scrittura: la UI li mostra con l'invito a esportare un backup. */
type Ascoltatore = (e: unknown) => void;
const ascoltatori = new Set<Ascoltatore>();

export function suErroreDati(fn: Ascoltatore): () => void {
  ascoltatori.add(fn);
  return () => ascoltatori.delete(fn);
}

export function segnalaErroreDati(e: unknown): void {
  console.error('[Passo] errore del database', e);
  for (const fn of ascoltatori) fn(e);
}
