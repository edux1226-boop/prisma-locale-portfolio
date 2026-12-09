/**
 * Formato del backup JSON e sua validazione. Il file porta la versione dello schema:
 * un backup di oggi si potrà importare anche tra anni, passando per `migraBackup`.
 */
import type { Allenamento, GiornoAlimentazione, MisuraCorpo, Scheda } from './fisico/tipi';
import { isGiornoKey } from './giorno';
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
} from './tipi';

export const FORMATO_BACKUP = 1;

export interface Tabelle {
  aree: Area[];
  task: Task[];
  log: Log[];
  eccezioni: Eccezione[];
  pause: Pausa[];
  template: Template[];
  diario: DiarioGiorno[];
  argomenti: Argomento[];
  sessioni: SessioneStudio[];
  frasi: FraseMia[];
  frasiPreferite: FrasePreferita[];
  traguardi: TraguardoSbloccato[];
  impostazioni: Impostazioni[];
  schede: Scheda[];
  allenamenti: Allenamento[];
  alimentazione: GiornoAlimentazione[];
  corpo: MisuraCorpo[];
}

export const NOMI_TABELLE: Array<keyof Tabelle> = [
  'aree',
  'task',
  'log',
  'eccezioni',
  'pause',
  'template',
  'diario',
  'argomenti',
  'sessioni',
  'frasi',
  'frasiPreferite',
  'traguardi',
  'impostazioni',
  'schede',
  'allenamenti',
  'alimentazione',
  'corpo',
];

export interface BackupDati {
  app: 'passo';
  formato: number;
  schema: number;
  esportatoIl: string;
  tabelle: Tabelle;
}

export function tabelleVuote(): Tabelle {
  return Object.fromEntries(NOMI_TABELLE.map((n) => [n, []])) as unknown as Tabelle;
}

export function nomeFileBackup(adesso: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `passo-backup-${adesso.getFullYear()}-${p(adesso.getMonth() + 1)}-${p(adesso.getDate())}-${p(adesso.getHours())}${p(adesso.getMinutes())}.json`;
}

export interface Anteprima {
  esportatoIl: string;
  conteggi: Record<keyof Tabelle, number>;
  primoGiorno: string | null;
  ultimoGiorno: string | null;
  completamenti: number;
}

export type EsitoValidazione =
  | { ok: true; dati: BackupDati; anteprima: Anteprima; avvisi: string[] }
  | { ok: false; errore: string };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string';

/** Migra un backup di un formato precedente al formato attuale. */
export function migraBackup(b: BackupDati): BackupDati {
  // Formato 1 è il primo: qui si aggiungeranno i passaggi 1 → 2, 2 → 3, …
  return b;
}

/**
 * Controlla un file di backup prima dell'import. Non si fida di niente: un file rovinato
 * non deve mai poter sostituire dati buoni.
 */
export function validaBackup(testo: string): EsitoValidazione {
  let json: unknown;
  try {
    json = JSON.parse(testo);
  } catch {
    return { ok: false, errore: 'Il file non è un JSON valido.' };
  }
  if (!isObj(json) || json.app !== 'passo') {
    return { ok: false, errore: 'Questo file non è un backup di Passo.' };
  }
  if (typeof json.formato !== 'number' || json.formato > FORMATO_BACKUP) {
    return {
      ok: false,
      errore: 'Il backup viene da una versione più nuova di Passo: aggiorna l\'app e riprova.',
    };
  }
  if (!isObj(json.tabelle)) return { ok: false, errore: 'Il backup non contiene dati.' };

  const avvisi: string[] = [];
  const tabelle = tabelleVuote();
  for (const nome of NOMI_TABELLE) {
    const v = (json.tabelle as Record<string, unknown>)[nome];
    if (v === undefined) continue;
    if (!Array.isArray(v)) return { ok: false, errore: `La tabella "${nome}" non è valida.` };
    (tabelle as unknown as Record<string, unknown[]>)[nome] = v;
  }

  // Controlli essenziali sulle righe che contano davvero.
  for (const t of tabelle.task) {
    if (!isObj(t) || !isStr(t.id) || !isStr(t.titolo) || !Array.isArray(t.revisioni) || t.revisioni.length === 0) {
      return { ok: false, errore: 'Un task nel backup è incompleto.' };
    }
  }
  for (const l of tabelle.log) {
    if (!isObj(l) || !isStr(l.id) || !isStr(l.taskId) || !isGiornoKey(l.giorno) || typeof l.quantita !== 'number') {
      return { ok: false, errore: 'Un completamento nel backup è incompleto.' };
    }
  }
  for (const a of tabelle.aree) {
    if (!isObj(a) || !isStr(a.id) || !isStr(a.nome)) return { ok: false, errore: 'Un\'area nel backup è incompleta.' };
  }
  for (const x of tabelle.schede) {
    if (!isObj(x) || !isStr(x.id) || !isGiornoKey(x.inizio) || !Array.isArray(x.sedute)) return { ok: false, errore: 'Una scheda di allenamento nel backup è incompleta.' };
  }
  for (const x of tabelle.allenamenti) {
    if (!isObj(x) || !isStr(x.id) || !isGiornoKey(x.giorno) || !Array.isArray(x.esercizi)) return { ok: false, errore: 'Un allenamento nel backup è incompleto.' };
  }
  for (const x of tabelle.alimentazione) {
    if (!isObj(x) || !isGiornoKey(x.giorno) || !Array.isArray(x.voci)) return { ok: false, errore: 'Un giorno di alimentazione nel backup è incompleto.' };
  }
  for (const x of tabelle.corpo) {
    if (!isObj(x) || !isGiornoKey(x.giorno)) return { ok: false, errore: 'Una pesata nel backup è incompleta.' };
  }
  const idTask = new Set(tabelle.task.map((t) => t.id));
  const orfani = tabelle.log.filter((l) => !idTask.has(l.taskId)).length;
  if (orfani > 0) avvisi.push(`${orfani} completamenti si riferiscono a task che non ci sono: verranno importati comunque.`);

  const dati = migraBackup({
    app: 'passo',
    formato: json.formato,
    schema: typeof json.schema === 'number' ? json.schema : 1,
    esportatoIl: isStr(json.esportatoIl) ? json.esportatoIl : '',
    tabelle,
  });

  const giorni = dati.tabelle.log.map((l) => l.giorno).sort();
  return {
    ok: true,
    dati,
    avvisi,
    anteprima: {
      esportatoIl: dati.esportatoIl,
      conteggi: Object.fromEntries(NOMI_TABELLE.map((n) => [n, dati.tabelle[n].length])) as Record<keyof Tabelle, number>,
      primoGiorno: giorni[0] ?? null,
      ultimoGiorno: giorni[giorni.length - 1] ?? null,
      completamenti: dati.tabelle.log.filter((l) => !l.annullatoIl).length,
    },
  };
}
