/**
 * Il motore del giorno: cosa era previsto, cosa è stato fatto, quanto vale.
 * Funzioni pure: ricevono i dati, non leggono mai il database.
 */
import {
  aggiungiGiorni,
  differenzaGiorni,
  giornoLogico,
  inizioSettimana,
  intervalloGiorni,
  type GiornoKey,
  type GiornoSettimana,
} from './giorno';
import { attivoIn, isFlessibile, previstoFisso } from './ricorrenza';
import type { Area, DiarioGiorno, Eccezione, Log, Pausa, Revisione, Task } from './tipi';

/** Oltre questi giorni un log a posteriori conta nei totali ma non ripara la serie. */
export const GIORNI_RECUPERO_SERIE = 2;
/** Una pausa senza fine copre al massimo questi giorni (poi va chiusa o rinnovata). */
export const PAUSA_APERTA_MAX_GIORNI = 365;

export interface DatiCalcolo {
  task: Task[];
  aree: Area[];
  log: Log[];
  eccezioni: Eccezione[];
  pause: Pausa[];
  diario: DiarioGiorno[];
  opzioni: OpzioniCalcolo;
}

export interface OpzioniCalcolo {
  primoGiornoSettimana: GiornoSettimana;
  sogliaSerie: number;
  giorniMinimi: GiornoKey[];
  fineGiornataMin: number;
  fuso: string;
}

export interface InfoSettimana {
  /** Quota della settimana (scalata per settimane parziali o con pause). */
  quota: number;
  /** Giorni completati nella settimana, oggi incluso. */
  fatte: number;
  /** Quanti ne mancavano all'inizio del giorno. */
  mancanti: number;
  /** Giorni disponibili da oggi a fine settimana, oggi incluso. */
  rimanenti: number;
  raggiunta: boolean;
  impossibile: boolean;
}

export type Modo = 'richiesto' | 'facoltativo' | 'extra';

export interface Voce {
  task: Task;
  rev: Revisione;
  areaId: string;
  /** Obiettivo del giorno (nel Giorno minimo un essenziale basta a 1). */
  obiettivo: number;
  quantita: number;
  /** Quantità registrata in tempo per la serie. */
  quantitaSerie: number;
  frazione: number;
  completato: boolean;
  modo: Modo;
  saltato: boolean;
  motivoSalto?: string;
  aggiunta: boolean;
  /** Conta nella percentuale del giorno. */
  conta: boolean;
  settimana?: InfoSettimana;
}

export interface GiornoCalcolato {
  giorno: GiornoKey;
  voci: Voce[];
  pausa: boolean;
  minimo: boolean;
  /** null = giorno vuoto o di pausa: neutro. */
  percentuale: number | null;
  percentualeSerie: number | null;
  completati: number;
  contati: number;
  saltati: number;
  /** Somma delle quantità registrate (eventi positivi non annullati). */
  attivita: number;
}

/* ------------------------------------------------------------------ */
/* Indice                                                              */
/* ------------------------------------------------------------------ */

export interface Indice {
  dati: DatiCalcolo;
  taskPerId: Map<string, Task>;
  areaPerId: Map<string, Area>;
  qta: Map<string, { tot: number; serie: number }>;
  salti: Map<string, Eccezione>;
  aggiunte: Set<string>;
  giorniPausa: Set<GiornoKey>;
  giorniMinimi: Set<GiornoKey>;
  diario: Map<GiornoKey, DiarioGiorno>;
  /** Primo giorno con dati (task, log o diario). */
  primoGiorno: GiornoKey | null;
  cacheGiorni: Map<GiornoKey, GiornoCalcolato>;
}

const k = (taskId: string, g: GiornoKey) => `${taskId}|${g}`;

export function creaIndice(dati: DatiCalcolo): Indice {
  const qta = new Map<string, { tot: number; serie: number }>();
  let primo: GiornoKey | null = null;
  const segna = (g: GiornoKey) => {
    if (primo === null || g < primo) primo = g;
  };

  for (const l of dati.log) {
    if (l.annullatoIl || l.quantita <= 0) continue;
    const chiave = k(l.taskId, l.giorno);
    const v = qta.get(chiave) ?? { tot: 0, serie: 0 };
    v.tot += l.quantita;
    if (!l.aPosteriori || inTempoPerSerie(l, dati.opzioni)) v.serie += l.quantita;
    qta.set(chiave, v);
    segna(l.giorno);
  }

  const salti = new Map<string, Eccezione>();
  const aggiunte = new Set<string>();
  for (const e of dati.eccezioni) {
    if (e.tipo === 'salto') salti.set(k(e.taskId, e.giorno), e);
    else aggiunte.add(k(e.taskId, e.giorno));
  }

  const giorniPausa = new Set<GiornoKey>();
  for (const p of dati.pause) {
    // Pausa aperta: copre fino a quando l'utente riparte (con un tetto per sicurezza).
    const al = p.al ?? aggiungiGiorni(p.dal, PAUSA_APERTA_MAX_GIORNI);
    if (al < p.dal) continue;
    for (const g of intervalloGiorni(p.dal, al)) giorniPausa.add(g);
  }

  for (const t of dati.task) {
    const r = t.revisioni[0];
    if (r) segna(r.dal);
  }
  const diario = new Map<GiornoKey, DiarioGiorno>();
  for (const d of dati.diario) {
    diario.set(d.giorno, d);
    segna(d.giorno);
  }

  return {
    dati,
    taskPerId: new Map(dati.task.map((t) => [t.id, t])),
    areaPerId: new Map(dati.aree.map((a) => [a.id, a])),
    qta,
    salti,
    aggiunte,
    giorniPausa,
    giorniMinimi: new Set(dati.opzioni.giorniMinimi),
    diario,
    primoGiorno: primo,
    cacheGiorni: new Map(),
  };
}

function inTempoPerSerie(l: Log, opz: OpzioniCalcolo): boolean {
  const registrato = giornoLogico(new Date(l.timestamp), opz);
  return differenzaGiorni(l.giorno, registrato) <= GIORNI_RECUPERO_SERIE;
}

export function quantitaIn(ix: Indice, taskId: string, g: GiornoKey): number {
  return ix.qta.get(k(taskId, g))?.tot ?? 0;
}

/* ------------------------------------------------------------------ */
/* "X volte a settimana"                                               */
/* ------------------------------------------------------------------ */

function revFlessibile(ix: Indice, t: Task, g: GiornoKey) {
  const rev = attivoIn(t, g, ix.areaPerId.get(t.areaId));
  return rev && isFlessibile(rev.ricorrenza) ? rev : undefined;
}

/** Giorno utile per un flessibile: attivo, flessibile, non in pausa. */
function giornoUtile(ix: Indice, t: Task, g: GiornoKey): boolean {
  return !!revFlessibile(ix, t, g) && !ix.giorniPausa.has(g);
}

function fattoIn(ix: Indice, t: Task, g: GiornoKey, rev: Revisione, serie = false): boolean {
  const q = ix.qta.get(k(t.id, g));
  return (serie ? q?.serie ?? 0 : q?.tot ?? 0) >= rev.obiettivo;
}

export function infoSettimana(ix: Indice, t: Task, g: GiornoKey, serie = false): InfoSettimana | undefined {
  const rev = revFlessibile(ix, t, g);
  if (!rev || rev.ricorrenza.tipo !== 'volte-settimana') return undefined;
  const volte = rev.ricorrenza.volte;
  const inizio = inizioSettimana(g, ix.dati.opzioni.primoGiornoSettimana);
  const giorni = intervalloGiorni(inizio, aggiungiGiorni(inizio, 6));

  let disponibili = 0;
  let fattePrima = 0;
  let fatte = 0;
  let rimanenti = 0;
  for (const d of giorni) {
    const utile = giornoUtile(ix, t, d);
    if (utile) disponibili++;
    const r = revFlessibile(ix, t, d) ?? rev;
    const fatto = fattoIn(ix, t, d, r, serie);
    if (d < g && fatto) fattePrima++;
    if (d <= g && fatto) fatte++;
    if (d >= g && utile) rimanenti++;
  }
  const quota = quotaScalata(volte, disponibili);
  const mancanti = Math.max(0, quota - fattePrima);
  return {
    quota,
    fatte,
    mancanti,
    rimanenti,
    raggiunta: fatte >= quota,
    impossibile: mancanti > rimanenti,
  };
}

/** Settimana parziale (nascita del task, pause): quota in proporzione, almeno 1. */
export function quotaScalata(volte: number, disponibili: number): number {
  if (disponibili <= 0) return 0;
  if (disponibili >= 7) return volte;
  return Math.min(volte, disponibili, Math.max(1, Math.round((volte * disponibili) / 7)));
}

/* ------------------------------------------------------------------ */
/* Il giorno                                                           */
/* ------------------------------------------------------------------ */

export function calcolaGiorno(ix: Indice, g: GiornoKey): GiornoCalcolato {
  const cache = ix.cacheGiorni.get(g);
  if (cache) return cache;

  const pausa = ix.giorniPausa.has(g);
  const minimo = ix.giorniMinimi.has(g);
  const voci: Voce[] = [];

  for (const t of ix.dati.task) {
    const area = ix.areaPerId.get(t.areaId);
    const rev = attivoIn(t, g, area);
    const chiave = k(t.id, g);
    const q = ix.qta.get(chiave);
    const quantita = q?.tot ?? 0;
    const quantitaSerie = q?.serie ?? 0;
    const aggiunta = ix.aggiunte.has(chiave);
    const salto = ix.salti.get(chiave);
    const essenzialeOggi = minimo && t.essenziale && (!!rev || !t.archiviato);

    // Revisione di riferimento anche per i giorni fuori dal periodo (log extra, aggiunte).
    const revRif = rev ?? ultimaRevisioneUtile(t, g);
    if (!revRif) continue;

    let modo: Modo | null = null;
    let settimana: InfoSettimana | undefined;

    if (rev && isFlessibile(rev.ricorrenza)) {
      settimana = infoSettimana(ix, t, g);
      if (settimana && settimana.quota > 0) {
        const richiesto = settimana.mancanti > 0 && settimana.mancanti >= settimana.rimanenti;
        modo = richiesto ? 'richiesto' : 'facoltativo';
      }
    } else if (rev && previstoFisso(rev.ricorrenza, g)) {
      modo = 'richiesto';
    }
    if (aggiunta && (rev || revRif)) modo = 'richiesto';
    if (essenzialeOggi) modo = 'richiesto';
    if (modo === null) {
      if (quantita > 0) modo = 'extra';
      else continue;
    }

    // Giorno minimo: contano solo gli essenziali. Pausa: niente è richiesto.
    if (modo === 'richiesto' && ((minimo && !t.essenziale) || pausa)) modo = 'facoltativo';

    const obiettivo = minimo && t.essenziale ? 1 : Math.max(1, revRif.obiettivo);
    const frazione = Math.min(1, quantita / obiettivo);
    const completato = quantita >= obiettivo;
    const saltato = !!salto && quantita === 0;

    const conta = pausa
      ? false
      : modo === 'richiesto'
        ? !saltato
        : completato; // facoltativi ed extra contano solo se fatti: non abbassano mai la %

    voci.push({
      task: t,
      rev: revRif,
      areaId: t.areaId,
      obiettivo,
      quantita,
      quantitaSerie,
      frazione,
      completato,
      modo,
      saltato,
      motivoSalto: salto?.motivo,
      aggiunta,
      conta,
      settimana,
    });
  }

  const contate = voci.filter((v) => v.conta);
  const percentuale =
    pausa || contate.length === 0
      ? null
      : (contate.reduce((s, v) => s + v.frazione, 0) / contate.length) * 100;
  const percentualeSerie =
    pausa || contate.length === 0
      ? null
      : (contate.reduce((s, v) => s + Math.min(1, v.quantitaSerie / v.obiettivo), 0) / contate.length) * 100;

  const risultato: GiornoCalcolato = {
    giorno: g,
    voci,
    pausa,
    minimo,
    percentuale,
    percentualeSerie,
    completati: voci.filter((v) => v.completato).length,
    contati: contate.length,
    saltati: voci.filter((v) => v.saltato).length,
    attivita: voci.reduce((s, v) => s + v.quantita, 0),
  };
  ix.cacheGiorni.set(g, risultato);
  return risultato;
}

function ultimaRevisioneUtile(t: Task, g: GiornoKey): Revisione | undefined {
  // Per un log in un giorno prima della nascita del task: si usa la prima revisione.
  let r: Revisione | undefined;
  for (const x of t.revisioni) {
    if (x.dal <= g) r = x;
  }
  return r ?? t.revisioni[0];
}

export function calcolaIntervallo(ix: Indice, da: GiornoKey, a: GiornoKey): GiornoCalcolato[] {
  return intervalloGiorni(da, a).map((g) => calcolaGiorno(ix, g));
}

/* ------------------------------------------------------------------ */
/* Ordinamento per la schermata Oggi                                   */
/* ------------------------------------------------------------------ */

export function ordinaVoci(voci: Voce[]): Voce[] {
  return [...voci].sort(
    (a, b) =>
      Number(a.saltato) - Number(b.saltato) ||
      a.task.priorita - b.task.priorita ||
      a.task.ordine - b.task.ordine ||
      a.task.titolo.localeCompare(b.task.titolo, 'it'),
  );
}

/** Le voci da mostrare nella lista principale (i flessibili facoltativi vanno in "Questa settimana"). */
export function vociPrincipali(gc: GiornoCalcolato): Voce[] {
  return gc.voci.filter((v) => !(v.settimana && v.modo === 'facoltativo' && v.quantita === 0));
}

export function vociSettimana(gc: GiornoCalcolato): Voce[] {
  return gc.voci.filter((v) => v.settimana && v.modo === 'facoltativo' && v.quantita === 0);
}

/* ------------------------------------------------------------------ */
/* Mai saltare due volte                                               */
/* ------------------------------------------------------------------ */

export interface Mancato {
  task: Task;
  /** Giorno dell'occorrenza mancata (o inizio della settimana mancata). */
  giorno: GiornoKey;
  tipo: 'occorrenza' | 'settimana';
}

const MAX_INDIETRO = 14;

/**
 * Task previsti oggi la cui occorrenza precedente (fuori pausa, non saltata di proposito)
 * non è stata completata. Ordinati per priorità.
 */
export function mancatiDaRecuperare(ix: Indice, oggi: GiornoKey): Mancato[] {
  const oggiCalc = calcolaGiorno(ix, oggi);
  if (oggiCalc.pausa) return [];
  const out: Mancato[] = [];

  for (const v of oggiCalc.voci) {
    if (v.completato || v.saltato) continue;
    const t = v.task;
    const rev = v.rev;
    if (rev.ricorrenza.tipo === 'una-volta') continue;

    if (rev.ricorrenza.tipo === 'volte-settimana') {
      // Settimana precedente con quota non raggiunta.
      const inizio = inizioSettimana(oggi, ix.dati.opzioni.primoGiornoSettimana);
      const ultimoScorsa = aggiungiGiorni(inizio, -1);
      const info = infoSettimana(ix, t, ultimoScorsa);
      if (info && info.quota > 0 && !info.raggiunta && !v.settimana?.raggiunta) {
        out.push({ task: t, giorno: inizioSettimana(ultimoScorsa, ix.dati.opzioni.primoGiornoSettimana), tipo: 'settimana' });
      }
      continue;
    }

    if (v.modo !== 'richiesto') continue;
    for (let i = 1; i <= MAX_INDIETRO; i++) {
      const g = aggiungiGiorni(oggi, -i);
      const gc = calcolaGiorno(ix, g);
      if (gc.pausa) continue; // le occorrenze in pausa non contano: si guarda più indietro
      const prec = gc.voci.find((x) => x.task.id === t.id);
      if (!prec) continue;
      if (prec.saltato) break; // saltato di proposito: niente rimprovero
      if (prec.modo !== 'richiesto') continue;
      if (!prec.completato) out.push({ task: t, giorno: g, tipo: 'occorrenza' });
      break;
    }
  }
  return out.sort((a, b) => a.task.priorita - b.task.priorita || a.task.ordine - b.task.ordine);
}

/** Vero se ieri (o l'ultimo giorno prima di oggi) era l'ultimo di una pausa. */
export function rientroDaPausa(ix: Indice, oggi: GiornoKey): boolean {
  return !ix.giorniPausa.has(oggi) && ix.giorniPausa.has(aggiungiGiorni(oggi, -1));
}
