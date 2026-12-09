/**
 * Statistiche: sempre calcolate dai log attraverso il motore del giorno.
 * Nessun numero salvato, nessun contatore sovrascritto.
 */
import {
  aggiungiGiorni,
  differenzaGiorni,
  giornoSettimana,
  inizioMese,
  inizioSettimana,
  intervalloGiorni,
  maxGiorno,
  minGiorno,
  oraOrologio,
  type GiornoKey,
  type GiornoSettimana,
} from './giorno';
import { calcolaGiorno, type GiornoCalcolato, type Indice, type Voce } from './piano';

export interface Periodo {
  da: GiornoKey;
  a: GiornoKey;
}

export interface Filtro {
  areaId?: string;
  taskId?: string;
}

export const nessunFiltro: Filtro = {};

export function filtraVoci(voci: Voce[], f: Filtro): Voce[] {
  if (f.taskId) return voci.filter((v) => v.task.id === f.taskId);
  if (f.areaId) return voci.filter((v) => v.areaId === f.areaId);
  return voci;
}

export function percentualeVoci(voci: Voce[]): number | null {
  const c = voci.filter((v) => v.conta);
  if (c.length === 0) return null;
  return (c.reduce((s, v) => s + v.frazione, 0) / c.length) * 100;
}

const RE_MINUTI = /^(min|minuti|minuto|m)$/i;
const RE_ORE = /^(h|ore|ora)$/i;

/** Minuti stimati di una voce: durata a completamento (check) o a unità (contatore). */
export function minutiVoce(v: Voce): number {
  if (v.task.tipo === 'contatore') {
    const u = v.task.unita?.trim() ?? '';
    if (RE_MINUTI.test(u)) return v.quantita;
    if (RE_ORE.test(u)) return v.quantita * 60;
    return (v.rev.durataStimataMin ?? 0) * v.quantita;
  }
  return v.completato ? (v.rev.durataStimataMin ?? 0) : 0;
}

/** Minuti stimati se la voce venisse completata (per pianificare). */
export function minutiPrevisti(v: Voce): number {
  return minutiVoce({ ...v, quantita: v.obiettivo, completato: true });
}

export interface GiornoStat {
  giorno: GiornoKey;
  percentuale: number | null;
  completati: number;
  contati: number;
  saltati: number;
  /** Intensità per la heatmap: task completati (o quantità se si filtra un contatore). */
  valore: number;
  pausa: boolean;
  minimo: boolean;
  minuti: number;
}

export function statGiorno(gc: GiornoCalcolato, f: Filtro, ix?: Indice): GiornoStat {
  const voci = filtraVoci(gc.voci, f);
  const singoloContatore = !!f.taskId && ix?.taskPerId.get(f.taskId)?.tipo === 'contatore';
  return {
    giorno: gc.giorno,
    percentuale: gc.pausa ? null : percentualeVoci(voci),
    completati: voci.filter((v) => v.completato).length,
    contati: voci.filter((v) => v.conta).length,
    saltati: voci.filter((v) => v.saltato).length,
    valore: singoloContatore ? voci.reduce((s, v) => s + v.quantita, 0) : voci.filter((v) => v.completato).length,
    pausa: gc.pausa,
    minimo: gc.minimo,
    minuti: voci.reduce((s, v) => s + minutiVoce(v), 0),
  };
}

/** Limita un periodo ai giorni che hanno senso: dal primo dato a oggi. */
export function periodoEffettivo(ix: Indice, p: Periodo, oggi: GiornoKey): Periodo | null {
  const a = minGiorno(p.a, oggi);
  const da = ix.primoGiorno ? maxGiorno(p.da, ix.primoGiorno) : p.da;
  if (a < da) return null;
  return { da, a };
}

export function giorniStat(ix: Indice, p: Periodo, f: Filtro, oggi: GiornoKey): GiornoStat[] {
  const eff = periodoEffettivo(ix, p, oggi);
  if (!eff) return [];
  return intervalloGiorni(eff.da, eff.a).map((g) => statGiorno(calcolaGiorno(ix, g), f, ix));
}

/* ------------------------------------------------------------------ */
/* Riepilogo del periodo                                               */
/* ------------------------------------------------------------------ */

export interface StatArea {
  areaId: string;
  completati: number;
  contati: number;
  percentuale: number | null;
  minuti: number;
  giorniAttivi: number;
  /** Giorni in cui l'area aveva qualcosa di richiesto. */
  giorniPrevisti: number;
}

export interface TotaleContatore {
  taskId: string;
  titolo: string;
  unita: string;
  areaId: string;
  totale: number;
  giorni: number;
}

export interface StatGiornoSettimana {
  giorno: GiornoSettimana;
  media: number | null;
  giorni: number;
}

export interface Correlazione {
  /** Coefficiente di Pearson tra il valore (1–5) e la % del giorno. */
  r: number;
  n: number;
  /** % media nei giorni con valore 4–5 e 1–2. */
  mediaAlta: number | null;
  mediaBassa: number | null;
}

export interface StatPeriodo {
  periodo: Periodo | null;
  giorni: GiornoStat[];
  completati: number;
  saltati: number;
  percentualeMedia: number | null;
  giorniAttivi: number;
  giorniConDati: number;
  giorniPausa: number;
  giorniMinimi: number;
  minuti: number;
  perArea: StatArea[];
  contatori: TotaleContatore[];
  perGiornoSettimana: StatGiornoSettimana[];
  migliore: StatGiornoSettimana | null;
  peggiore: StatGiornoSettimana | null;
  perOra: number[];
  oraMigliore: number | null;
  umore: Correlazione | null;
  energia: Correlazione | null;
}

export const MIN_GIORNI_CORRELAZIONE = 14;

export function media(xs: number[]): number | null {
  if (xs.length === 0) return null;
  return xs.reduce((s, x) => s + x, 0) / xs.length;
}

export function pearson(xs: number[], ys: number[]): number {
  const n = Math.min(xs.length, ys.length);
  if (n < 2) return 0;
  const mx = xs.reduce((s, x) => s + x, 0) / n;
  const my = ys.reduce((s, y) => s + y, 0) / n;
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i++) {
    const a = xs[i]! - mx;
    const b = ys[i]! - my;
    num += a * b;
    dx += a * a;
    dy += b * b;
  }
  if (dx === 0 || dy === 0) return 0;
  return num / Math.sqrt(dx * dy);
}

function correlazione(coppie: Array<[number, number]>): Correlazione | null {
  if (coppie.length < MIN_GIORNI_CORRELAZIONE) return null;
  const alta = coppie.filter(([v]) => v >= 4).map(([, p]) => p);
  const bassa = coppie.filter(([v]) => v <= 2).map(([, p]) => p);
  return {
    r: pearson(
      coppie.map(([v]) => v),
      coppie.map(([, p]) => p),
    ),
    n: coppie.length,
    mediaAlta: alta.length >= 3 ? media(alta) : null,
    mediaBassa: bassa.length >= 3 ? media(bassa) : null,
  };
}

export function statistichePeriodo(ix: Indice, p: Periodo, f: Filtro, oggi: GiornoKey): StatPeriodo {
  const eff = periodoEffettivo(ix, p, oggi);
  const giorniCalc = eff ? intervalloGiorni(eff.da, eff.a).map((g) => calcolaGiorno(ix, g)) : [];
  const giorni = giorniCalc.map((gc) => statGiorno(gc, f, ix));

  // Per area
  const aree = new Map<string, StatArea & { frazioni: number }>();
  const contatori = new Map<string, TotaleContatore>();
  for (const gc of giorniCalc) {
    const voci = filtraVoci(gc.voci, f);
    const areeOggi = new Set<string>();
    const areePreviste = new Set<string>();
    for (const v of voci) {
      let a = aree.get(v.areaId);
      if (!a) {
        a = { areaId: v.areaId, completati: 0, contati: 0, percentuale: null, minuti: 0, giorniAttivi: 0, giorniPrevisti: 0, frazioni: 0 };
        aree.set(v.areaId, a);
      }
      if (v.completato) a.completati++;
      if (v.conta) {
        a.contati++;
        a.frazioni += v.frazione;
      }
      a.minuti += minutiVoce(v);
      if (v.quantita > 0) areeOggi.add(v.areaId);
      if (v.conta && v.modo === 'richiesto') areePreviste.add(v.areaId);
      if (v.task.tipo === 'contatore' && v.quantita > 0) {
        const c = contatori.get(v.task.id) ?? {
          taskId: v.task.id,
          titolo: v.task.titolo,
          unita: v.task.unita ?? '',
          areaId: v.areaId,
          totale: 0,
          giorni: 0,
        };
        c.totale += v.quantita;
        c.giorni++;
        contatori.set(v.task.id, c);
      }
    }
    for (const id of areeOggi) aree.get(id)!.giorniAttivi++;
    for (const id of areePreviste) aree.get(id)!.giorniPrevisti++;
  }
  const perArea = [...aree.values()].map(({ frazioni, ...a }) => ({
    ...a,
    percentuale: a.contati > 0 ? (frazioni / a.contati) * 100 : null,
  }));

  // Giorni della settimana
  const perDow = new Map<GiornoSettimana, number[]>();
  for (const g of giorni) {
    if (g.percentuale === null) continue;
    const dow = giornoSettimana(g.giorno);
    const arr = perDow.get(dow) ?? [];
    arr.push(g.percentuale);
    perDow.set(dow, arr);
  }
  const perGiornoSettimana: StatGiornoSettimana[] = ([1, 2, 3, 4, 5, 6, 7] as GiornoSettimana[]).map((d) => ({
    giorno: d,
    media: media(perDow.get(d) ?? []),
    giorni: perDow.get(d)?.length ?? 0,
  }));
  const validi = perGiornoSettimana.filter((d) => d.media !== null && d.giorni >= 2);
  const migliore = validi.length >= 2 ? validi.reduce((a, b) => (b.media! > a.media! ? b : a)) : null;
  const peggiore = validi.length >= 2 ? validi.reduce((a, b) => (b.media! < a.media! ? b : a)) : null;

  // Fasce orarie: eventi registrati in diretta (non a posteriori, non annullati)
  const perOra = new Array<number>(24).fill(0);
  if (eff) {
    const taskOk = (taskId: string) => {
      if (f.taskId) return taskId === f.taskId;
      if (f.areaId) return ix.taskPerId.get(taskId)?.areaId === f.areaId;
      return true;
    };
    for (const l of ix.dati.log) {
      if (l.annullatoIl || l.aPosteriori || l.quantita <= 0) continue;
      if (l.giorno < eff.da || l.giorno > eff.a || !taskOk(l.taskId)) continue;
      perOra[oraOrologio(new Date(l.timestamp), ix.dati.opzioni.fuso)]!++;
    }
  }
  const totOra = perOra.reduce((s, x) => s + x, 0);
  const oraMigliore = totOra >= 5 ? perOra.indexOf(Math.max(...perOra)) : null;

  // Umore ed energia
  const coppieUmore: Array<[number, number]> = [];
  const coppieEnergia: Array<[number, number]> = [];
  for (const g of giorni) {
    if (g.percentuale === null) continue;
    const d = ix.diario.get(g.giorno);
    if (d?.umore) coppieUmore.push([d.umore, g.percentuale]);
    if (d?.energia) coppieEnergia.push([d.energia, g.percentuale]);
  }

  const conDati = giorni.filter((g) => g.percentuale !== null);
  return {
    periodo: eff,
    giorni,
    completati: giorni.reduce((s, g) => s + g.completati, 0),
    saltati: giorni.reduce((s, g) => s + g.saltati, 0),
    percentualeMedia: media(conDati.map((g) => g.percentuale!)),
    giorniAttivi: giorni.filter((g) => g.valore > 0 || g.completati > 0).length,
    giorniConDati: conDati.length,
    giorniPausa: giorni.filter((g) => g.pausa).length,
    giorniMinimi: giorni.filter((g) => g.minimo).length,
    minuti: giorni.reduce((s, g) => s + g.minuti, 0),
    perArea,
    contatori: [...contatori.values()].sort((a, b) => b.totale - a.totale),
    perGiornoSettimana,
    migliore,
    peggiore,
    perOra,
    oraMigliore,
    umore: correlazione(coppieUmore),
    energia: correlazione(coppieEnergia),
  };
}

/* ------------------------------------------------------------------ */
/* Confronto con il periodo precedente                                 */
/* ------------------------------------------------------------------ */

export function periodoPrecedente(p: Periodo): Periodo {
  const lunghezza = differenzaGiorni(p.da, p.a) + 1;
  // Mesi interi: si confronta con il mese precedente intero.
  if (p.da === inizioMese(p.da) && aggiungiGiorni(p.a, 1) === inizioMese(aggiungiGiorni(p.a, 1))) {
    const fine = aggiungiGiorni(p.da, -1);
    const mesi = Math.round(lunghezza / 30.4);
    let da = inizioMese(fine);
    for (let i = 1; i < mesi; i++) da = inizioMese(aggiungiGiorni(da, -1));
    return { da, a: fine };
  }
  return { da: aggiungiGiorni(p.da, -lunghezza), a: aggiungiGiorni(p.da, -1) };
}

export interface Variazione {
  attuale: number | null;
  precedente: number | null;
  /** Differenza assoluta (punti percentuali per le %). */
  delta: number | null;
  /** Variazione relativa in %. */
  relativa: number | null;
}

export function variazione(attuale: number | null, precedente: number | null): Variazione {
  if (attuale === null || precedente === null) return { attuale, precedente, delta: null, relativa: null };
  return {
    attuale,
    precedente,
    delta: attuale - precedente,
    relativa: precedente === 0 ? null : ((attuale - precedente) / precedente) * 100,
  };
}

/**
 * Per un periodo ancora in corso si confronta solo la stessa porzione del periodo precedente
 * (es. i primi 9 giorni di dicembre con i primi 9 di novembre), altrimenti si confronterebbe
 * un mese a metà con uno intero.
 */
export function periodoPrecedenteComparabile(p: Periodo, oggi: GiornoKey): Periodo {
  const prec = periodoPrecedente(p);
  if (p.a <= oggi) return prec;
  const trascorsi = differenzaGiorni(p.da, oggi);
  return { da: prec.da, a: minGiorno(prec.a, aggiungiGiorni(prec.da, trascorsi)) };
}

/* ------------------------------------------------------------------ */
/* Trend                                                               */
/* ------------------------------------------------------------------ */

export type Granularita = 'giorno' | 'settimana' | 'mese';

export interface PuntoTrend {
  da: GiornoKey;
  valore: number | null;
  completati: number;
}

export function granularitaPer(p: Periodo): Granularita {
  const n = differenzaGiorni(p.da, p.a) + 1;
  if (n <= 45) return 'giorno';
  if (n <= 200) return 'settimana';
  return 'mese';
}

export function trend(giorni: GiornoStat[], gran: Granularita, primoGiorno: GiornoSettimana = 1): PuntoTrend[] {
  const gruppi = new Map<GiornoKey, GiornoStat[]>();
  for (const g of giorni) {
    const chiave = gran === 'giorno' ? g.giorno : gran === 'settimana' ? inizioSettimana(g.giorno, primoGiorno) : inizioMese(g.giorno);
    const arr = gruppi.get(chiave) ?? [];
    arr.push(g);
    gruppi.set(chiave, arr);
  }
  return [...gruppi.entries()].map(([da, gs]) => ({
    da,
    valore: media(gs.filter((g) => g.percentuale !== null).map((g) => g.percentuale!)),
    completati: gs.reduce((s, g) => s + g.completati, 0),
  }));
}

/** Media mobile su `n` punti (ignora i null). */
export function mediaMobile(valori: Array<number | null>, n = 7): Array<number | null> {
  return valori.map((_, i) => {
    const finestra = valori.slice(Math.max(0, i - n + 1), i + 1).filter((v): v is number => v !== null);
    return finestra.length >= Math.ceil(n / 2) ? media(finestra) : null;
  });
}

/* ------------------------------------------------------------------ */
/* Heatmap                                                             */
/* ------------------------------------------------------------------ */

export interface CellaHeatmap {
  giorno: GiornoKey;
  valore: number;
  percentuale: number | null;
  /** 0 = nessuna attività … 4 = massima. */
  livello: 0 | 1 | 2 | 3 | 4;
  futuro: boolean;
}

export function heatmapAnno(ix: Indice, anno: number, f: Filtro, oggi: GiornoKey): CellaHeatmap[] {
  const da = `${anno}-01-01`;
  const a = `${anno}-12-31`;
  const giorni = intervalloGiorni(da, a);
  const valori = giorni.map((g) => {
    if (g > oggi || !ix.primoGiorno || g < ix.primoGiorno) return { g, s: null as GiornoStat | null };
    return { g, s: statGiorno(calcolaGiorno(ix, g), f, ix) };
  });
  const max = Math.max(1, ...valori.map((v) => v.s?.valore ?? 0));
  return valori.map(({ g, s }) => {
    const valore = s?.valore ?? 0;
    const livello = valore <= 0 ? 0 : (Math.min(4, Math.max(1, Math.ceil((valore / max) * 4))) as 1 | 2 | 3 | 4);
    return { giorno: g, valore, percentuale: s?.percentuale ?? null, livello, futuro: g > oggi };
  });
}

/* ------------------------------------------------------------------ */
/* Per task                                                            */
/* ------------------------------------------------------------------ */

export interface StatTask {
  taskId: string;
  /** Giorni in cui è stato completato. */
  completati: number;
  /** Giorni in cui contava (richiesto e non saltato, o fatto in più). */
  contati: number;
  saltati: number;
  percentuale: number | null;
  /** Somma delle quantità (per i contatori). */
  quantita: number;
}

/** Come è andato ogni task nel periodo, dal più costante al meno. */
export function statistichePerTask(ix: Indice, p: Periodo, f: Filtro, oggi: GiornoKey): StatTask[] {
  const eff = periodoEffettivo(ix, p, oggi);
  if (!eff) return [];
  const mappa = new Map<string, StatTask & { somma: number }>();
  for (const g of intervalloGiorni(eff.da, eff.a)) {
    const gc = calcolaGiorno(ix, g);
    for (const v of filtraVoci(gc.voci, f)) {
      const s = mappa.get(v.task.id) ?? { taskId: v.task.id, completati: 0, contati: 0, saltati: 0, percentuale: null, quantita: 0, somma: 0 };
      if (v.completato) s.completati++;
      if (v.saltato) s.saltati++;
      if (v.conta) {
        s.contati++;
        s.somma += v.frazione;
      }
      s.quantita += v.quantita;
      mappa.set(v.task.id, s);
    }
  }
  return [...mappa.values()]
    .map(({ somma, ...s }) => ({ ...s, percentuale: s.contati > 0 ? (somma / s.contati) * 100 : null }))
    .filter((s) => s.contati > 0 || s.saltati > 0 || s.quantita > 0)
    .sort((a, b) => (b.percentuale ?? -1) - (a.percentuale ?? -1) || b.completati - a.completati);
}
