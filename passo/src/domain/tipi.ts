import type { GiornoKey, GiornoSettimana } from './giorno';
import type { ProfiloFisico } from './fisico/tipi';

export type { GiornoKey, GiornoSettimana };

/** Campi comuni a ogni riga: servono anche alla futura sincronizzazione. */
export interface Tracciato {
  creatoIl: string;
  aggiornatoIl: string;
  /** Riga generata da "Genera dati demo": si elimina in blocco. */
  demo?: boolean;
}

/* ------------------------------------------------------------------ */
/* Aree                                                                */
/* ------------------------------------------------------------------ */

export type ColoreArea =
  | 'indaco'
  | 'viola'
  | 'salvia'
  | 'corallo'
  | 'ambra'
  | 'rosa'
  | 'ottanio'
  | 'cielo'
  | 'oliva'
  | 'terracotta'
  | 'prugna'
  | 'ardesia';

export interface Area extends Tracciato {
  id: string;
  nome: string;
  emoji: string;
  colore: ColoreArea;
  ordine: number;
  archiviata: boolean;
  /** Primo giorno in cui l'area non è più attiva. */
  archiviataIl?: GiornoKey;
}

/* ------------------------------------------------------------------ */
/* Task e revisioni                                                    */
/* ------------------------------------------------------------------ */

export type Ricorrenza =
  | { tipo: 'una-volta'; data: GiornoKey }
  | { tipo: 'ogni-giorno' }
  | { tipo: 'giorni'; giorni: GiornoSettimana[] }
  | { tipo: 'volte-settimana'; volte: number };

/** Ciò che decide *quando* e *quanto*: cambia solo con una nuova revisione. */
export interface Revisione {
  /** Primo giorno di validità. */
  dal: GiornoKey;
  ricorrenza: Ricorrenza;
  /** Obiettivo giornaliero: 1 per i check. */
  obiettivo: number;
  /** Minuti stimati: per un check a completamento, per un contatore a unità. */
  durataStimataMin?: number;
  /** Ultimo giorno in cui il task è previsto (incluso). */
  dataFine?: GiornoKey;
}

export type TipoTask = 'check' | 'contatore';
export type Priorita = 1 | 2 | 3; // 1 alta, 2 normale, 3 bassa

export interface Task extends Tracciato {
  id: string;
  titolo: string;
  areaId: string;
  tipo: TipoTask;
  unita?: string;
  /** Quanto aggiunge un tocco su "+" (contatori). */
  passo: number;
  priorita: Priorita;
  /** Fa parte del Giorno minimo. */
  essenziale: boolean;
  /** Argomento di Curiosità collegato. */
  argomentoId?: string;
  nota?: string;
  ordine: number;
  archiviato: boolean;
  /** Primo giorno in cui il task non è più previsto. */
  archiviatoIl?: GiornoKey;
  /** Ordinate per `dal` crescente, almeno una. */
  revisioni: Revisione[];
}

/* ------------------------------------------------------------------ */
/* Eventi                                                              */
/* ------------------------------------------------------------------ */

export interface Log {
  id: string;
  taskId: string;
  giorno: GiornoKey;
  quantita: number;
  /** Istante reale della registrazione (ISO). */
  timestamp: string;
  /** Registrato in un giorno successivo a `giorno`. */
  aPosteriori: boolean;
  /** Se presente l'evento è stato annullato ("−" o "Annulla"): resta nello storico, non conta. */
  annullatoIl?: string;
  /** Da dove viene: tocco, quantità inserita, timer. */
  origine?: 'tocco' | 'quantita' | 'timer';
  demo?: boolean;
}

export interface Eccezione {
  id: string;
  giorno: GiornoKey;
  taskId: string;
  tipo: 'salto' | 'aggiunta';
  motivo?: string;
  creatoIl: string;
  demo?: boolean;
}

export interface Pausa extends Tracciato {
  id: string;
  dal: GiornoKey;
  /** Ultimo giorno incluso. Assente: "fino a quando riparto", la chiude "Riparto oggi". */
  al?: GiornoKey;
  motivo?: string;
}

export interface Template extends Tracciato {
  id: string;
  nome: string;
  emoji: string;
  taskIds: string[];
  ordine: number;
}

export interface DiarioGiorno {
  giorno: GiornoKey;
  nota: string;
  umore?: number;
  energia?: number;
  aggiornatoIl: string;
  demo?: boolean;
}

/* ------------------------------------------------------------------ */
/* Curiosità                                                           */
/* ------------------------------------------------------------------ */

export type StatoArgomento = 'da-iniziare' | 'in-corso' | 'completato' | 'in-pausa';

export interface Risorsa {
  titolo?: string;
  url: string;
}

export interface Argomento extends Tracciato {
  id: string;
  titolo: string;
  perche: string;
  stato: StatoArgomento;
  note: string;
  risorse: Risorsa[];
  cosaHoImparato: string;
  taskId?: string;
  dataInizio?: GiornoKey;
  dataFine?: GiornoKey;
  ordine: number;
}

export interface SessioneStudio {
  id: string;
  argomentoId?: string;
  taskId?: string;
  giorno: GiornoKey;
  inizio: string;
  minuti: number;
  origine: 'timer' | 'manuale';
  demo?: boolean;
}

/* ------------------------------------------------------------------ */
/* Motivazione                                                         */
/* ------------------------------------------------------------------ */

export type TemaFrase =
  | 'disciplina'
  | 'costanza'
  | 'studio'
  | 'ripartenza'
  | 'lavoro'
  | 'corpo-mente'
  | 'relazioni';

export interface Frase {
  id: string;
  testo: string;
  autore?: string;
  /** Opera e passo, per poterla verificare. */
  fonte?: string;
  tema: TemaFrase;
}

export interface FraseMia extends Tracciato {
  id: string;
  testo: string;
  autore?: string;
  tema: TemaFrase;
}

export interface FrasePreferita {
  fraseId: string;
  creatoIl: string;
}

export interface TraguardoSbloccato {
  id: string;
  sbloccatoIl: string;
  giorno: GiornoKey;
  demo?: boolean;
}

/* ------------------------------------------------------------------ */
/* Impostazioni                                                        */
/* ------------------------------------------------------------------ */

export type Tema = 'auto' | 'chiaro' | 'scuro';

export interface Promemoria {
  attivo: boolean;
  /** Minuti dopo la mezzanotte. */
  ora: number;
}

export interface Impostazioni {
  id: 'app';
  nome?: string;
  tema: Tema;
  fineGiornataMin: number;
  fuso: string;
  primoGiornoSettimana: GiornoSettimana;
  /** Percentuale minima perché un giorno conti per la serie. */
  sogliaSerie: number;
  pomodoro: { lavoro: number; pausa: number; pausaLunga: number; cicli: number };
  promemoria: { mattina: Promemoria; sera: Promemoria };
  mostraFrase: boolean;
  vibrazione: boolean;
  ultimoBackup?: string;
  onboardingFatto: boolean;
  /** Giorni in cui è stato attivato il Giorno minimo. */
  giorniMinimi: GiornoKey[];
  riepiloghiVisti: string[];
  bannerChiusi: string[];
  fraseCambiata?: { giorno: GiornoKey; indice: number };
  persistenzaChiesta?: boolean;
  /** Profilo per calorie e proteine: resta solo sul telefono. */
  fisico?: ProfiloFisico;
  aggiornatoIl: string;
}

export const IMPOSTAZIONI_PREDEFINITE: Impostazioni = {
  id: 'app',
  tema: 'auto',
  fineGiornataMin: 240,
  fuso: 'Europe/Rome',
  primoGiornoSettimana: 1,
  sogliaSerie: 60,
  pomodoro: { lavoro: 25, pausa: 5, pausaLunga: 15, cicli: 4 },
  promemoria: { mattina: { attivo: false, ora: 8 * 60 }, sera: { attivo: false, ora: 21 * 60 + 30 } },
  mostraFrase: true,
  vibrazione: true,
  onboardingFatto: false,
  giorniMinimi: [],
  riepiloghiVisti: [],
  bannerChiusi: [],
  aggiornatoIl: '1970-01-01T00:00:00.000Z',
};
