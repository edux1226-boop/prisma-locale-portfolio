import Dexie, { type Table } from 'dexie';
import type { Allenamento, GiornoAlimentazione, MisuraCorpo, Scheda } from '../../domain/fisico/tipi';
import type {
  Area, Argomento, DiarioGiorno, Eccezione, FraseMia, FrasePreferita, Impostazioni, Log, Pausa,
  SessioneStudio, Task, Template, TraguardoSbloccato,
} from '../../domain/tipi';

/**
 * Schema versionato. REGOLA: non modificare mai una versione già pubblicata.
 * Per cambiare lo schema si aggiunge `this.version(n + 1).stores({...}).upgrade(...)`:
 * Dexie porta i dati vecchi alla versione nuova all'apertura.
 */
export const VERSIONE_SCHEMA = 2;

export class PassoDB extends Dexie {
  aree!: Table<Area, string>;
  task!: Table<Task, string>;
  log!: Table<Log, string>;
  eccezioni!: Table<Eccezione, string>;
  pause!: Table<Pausa, string>;
  template!: Table<Template, string>;
  diario!: Table<DiarioGiorno, string>;
  argomenti!: Table<Argomento, string>;
  sessioni!: Table<SessioneStudio, string>;
  frasi!: Table<FraseMia, string>;
  frasiPreferite!: Table<FrasePreferita, string>;
  traguardi!: Table<TraguardoSbloccato, string>;
  impostazioni!: Table<Impostazioni, string>;
  schede!: Table<Scheda, string>;
  allenamenti!: Table<Allenamento, string>;
  alimentazione!: Table<GiornoAlimentazione, string>;
  corpo!: Table<MisuraCorpo, string>;

  constructor(nome = 'passo') {
    super(nome);
    this.version(1).stores({
      aree: 'id, ordine',
      task: 'id, areaId, ordine',
      log: 'id, giorno, taskId, [taskId+giorno], timestamp',
      eccezioni: 'id, giorno, taskId, [taskId+giorno]',
      pause: 'id, dal, al',
      template: 'id, ordine',
      diario: 'giorno',
      argomenti: 'id, stato, ordine',
      sessioni: 'id, argomentoId, giorno',
      frasi: 'id',
      frasiPreferite: 'fraseId',
      traguardi: 'id',
      impostazioni: 'id',
    });
    // v2: allenamento e alimentazione. Tabelle nuove, nessun dato da spostare.
    this.version(2).stores({
      schede: 'id',
      allenamenti: 'id, giorno, schedaId',
      alimentazione: 'giorno',
      corpo: 'giorno',
    });
  }
}
