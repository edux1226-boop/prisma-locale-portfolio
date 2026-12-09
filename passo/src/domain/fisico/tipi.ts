/**
 * Allenamento e alimentazione. Tutto resta sul telefono come il resto di Passo:
 * peso, altezza ed età non escono mai dal dispositivo.
 */
import type { GiornoKey } from '../giorno';
import type { Tracciato } from '../tipi';

/* ------------------------------------------------------------------ */
/* Scheda                                                              */
/* ------------------------------------------------------------------ */

export type RuoloEsercizio = 'principale' | 'accessorio';

export interface EsercizioScheda {
  /** Unico dentro la scheda: resta lo stesso anche se sostituisci l'esercizio. */
  id: string;
  /** Chiave del catalogo: lo storico dei pesi segue la chiave. */
  chiave: string;
  ruolo: RuoloEsercizio;
  /** Per gli accessori: serie e ripetizioni base. I principali seguono il blocco. */
  serie: number;
  ripMin: number;
  ripMax: number;
  recuperoSec: number;
}

export interface SedutaScheda {
  id: string;
  /** "A", "B", "C". */
  sigla: string;
  titolo: string;
  esercizi: EsercizioScheda[];
}

export type TipoBlocco = 'base' | 'ipertrofia' | 'forza' | 'definizione' | 'scarico' | 'rifinitura';

export interface SchemaSerie {
  serie: number;
  ripMin: number;
  ripMax: number;
  /** Ripetizioni che restano "in tasca" a fine serie. */
  rir: number;
}

export interface Blocco {
  /** Settimane comprese, contate da 1. */
  da: number;
  a: number;
  tipo: TipoBlocco;
  nome: string;
  descrizione: string;
  principale: SchemaSerie;
  /** Serie degli accessori in questo blocco (le ripetizioni restano quelle dell'esercizio). */
  serieAccessori: number;
  rirAccessori: number;
}

export type TipoFase = 'massa' | 'definizione' | 'mantenimento';

export interface FaseNutrizione {
  da: number;
  a: number;
  tipo: TipoFase;
  nome: string;
  descrizione: string;
  /** Calorie rispetto al mantenimento. */
  deltaKcal: number;
  /** Grammi di proteine per kg di peso. */
  proteineGKg: number;
}

export interface Scheda extends Tracciato {
  id: string;
  nome: string;
  /** Lunedì della prima settimana. */
  inizio: GiornoKey;
  settimane: number;
  /** Giorni della settimana in cui ti alleni (1 = lunedì … 7 = domenica). */
  giorni: number[];
  sedute: SedutaScheda[];
  blocchi: Blocco[];
  fasi: FaseNutrizione[];
  /** Il task "Allenamento" che si spunta da solo quando chiudi una seduta. */
  taskId?: string;
  attiva: boolean;
}

/* ------------------------------------------------------------------ */
/* Sedute svolte                                                       */
/* ------------------------------------------------------------------ */

export interface SerieFatta {
  kg: number | null;
  rip: number | null;
  fatta: boolean;
}

export interface EsercizioFatto {
  /** Id dell'esercizio nella scheda. */
  id: string;
  chiave: string;
  serie: SerieFatta[];
}

export interface Allenamento extends Tracciato {
  id: string;
  giorno: GiornoKey;
  schedaId: string;
  sedutaId: string;
  settimana: number;
  iniziatoIl: string;
  /** Assente finché la seduta è in corso. */
  finitoIl?: string;
  esercizi: EsercizioFatto[];
  /** Seduta di una settimana di scarico: non fa da riferimento per i pesi. */
  scarico?: boolean;
  nota?: string;
}

/* ------------------------------------------------------------------ */
/* Alimentazione e corpo                                               */
/* ------------------------------------------------------------------ */

export interface VoceCibo {
  id: string;
  nome: string;
  proteine: number;
  kcal?: number;
  ora: string;
}

export interface GiornoAlimentazione {
  giorno: GiornoKey;
  voci: VoceCibo[];
  /** Bicchieri d'acqua da 250 ml. */
  acqua: number;
  /** Porzioni di frutta e verdura. */
  verdure: number;
  aggiornatoIl: string;
  demo?: boolean;
}

export interface MisuraCorpo {
  giorno: GiornoKey;
  pesoKg?: number;
  vitaCm?: number;
  aggiornatoIl: string;
  demo?: boolean;
}

export type LivelloAttivita = 'bassa' | 'media' | 'alta';

export interface ProfiloFisico {
  sesso: 'm' | 'f';
  anni: number;
  altezzaCm: number;
  /** Peso di partenza: poi conta la media delle pesate. */
  pesoKg: number;
  attivita: LivelloAttivita;
  /** Se vuoi contare anche le calorie, oltre alle proteine. */
  contaKcal: boolean;
  /** Correzione decisa guardando l'andamento del peso (±150 alla volta). */
  aggiustamentoKcal: number;
}
