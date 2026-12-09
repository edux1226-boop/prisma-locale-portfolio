/**
 * Serie (streak): giorni consecutivi "riusciti".
 * Regole comuni: i giorni neutri (vuoti, in pausa, task non previsto) non contano e non
 * rompono; oggi non rompe mai la serie finché non è finito.
 */
import { aggiungiGiorni, inizioSettimana, type GiornoKey } from './giorno';
import { calcolaGiorno, infoSettimana, type Indice } from './piano';

export interface Serie {
  attuale: number;
  record: number;
  /** Ultimo giorno della serie record. */
  recordFine: GiornoKey | null;
  /** Per le serie settimanali. */
  unita: 'giorni' | 'settimane';
}

type Esito = 'ok' | 'ko' | 'neutro';

function accumula(esiti: Iterable<{ esito: Esito; g: GiornoKey }>, unita: Serie['unita']): Serie {
  let attuale = 0;
  let record = 0;
  let recordFine: GiornoKey | null = null;
  for (const { esito, g } of esiti) {
    if (esito === 'neutro') continue;
    if (esito === 'ok') {
      attuale++;
      if (attuale > record) {
        record = attuale;
        recordFine = g;
      }
    } else attuale = 0;
  }
  return { attuale, record, recordFine, unita };
}

function* giorni(ix: Indice, oggi: GiornoKey): Generator<GiornoKey> {
  if (!ix.primoGiorno || ix.primoGiorno > oggi) return;
  for (let g = ix.primoGiorno; g <= oggi; g = aggiungiGiorni(g, 1)) yield g;
}

/** Serie globale: % del giorno (registrata in tempo) ≥ soglia. */
export function serieGlobale(ix: Indice, oggi: GiornoKey): Serie {
  const soglia = ix.dati.opzioni.sogliaSerie;
  function* esiti() {
    for (const g of giorni(ix, oggi)) {
      const gc = calcolaGiorno(ix, g);
      let esito: Esito;
      if (gc.percentualeSerie === null) esito = 'neutro';
      else if (gc.percentualeSerie >= soglia - 1e-9) esito = 'ok';
      else esito = g === oggi ? 'neutro' : 'ko';
      yield { esito, g };
    }
  }
  return accumula(esiti(), 'giorni');
}

/** Il giorno conta per la serie globale? (null = neutro) */
export function giornoRiuscito(ix: Indice, g: GiornoKey): boolean | null {
  const gc = calcolaGiorno(ix, g);
  if (gc.percentualeSerie === null) return null;
  return gc.percentualeSerie >= ix.dati.opzioni.sogliaSerie - 1e-9;
}

/** Serie di un task: occorrenze richieste consecutive completate. Flessibili: settimane. */
export function serieTask(ix: Indice, taskId: string, oggi: GiornoKey): Serie {
  const t = ix.taskPerId.get(taskId);
  if (!t) return { attuale: 0, record: 0, recordFine: null, unita: 'giorni' };
  const flessibile = t.revisioni.some((r) => r.ricorrenza.tipo === 'volte-settimana');

  if (flessibile) {
    const primo = ix.dati.opzioni.primoGiornoSettimana;
    function* esiti() {
      if (!ix.primoGiorno) return;
      const settimanaOggi = inizioSettimana(oggi, primo);
      for (let s = inizioSettimana(ix.primoGiorno, primo); s <= settimanaOggi; s = aggiungiGiorni(s, 7)) {
        const ultimo = s === settimanaOggi ? oggi : aggiungiGiorni(s, 6);
        // Valuta l'ultimo giorno utile della settimana (o oggi per quella in corso).
        let info = infoSettimana(ix, t!, ultimo, true);
        for (let d = ultimo; !info && d >= s; d = aggiungiGiorni(d, -1)) info = infoSettimana(ix, t!, d, true);
        let esito: Esito = 'neutro';
        if (info && info.quota > 0) {
          if (info.raggiunta) esito = 'ok';
          else esito = s === settimanaOggi ? 'neutro' : 'ko';
        }
        yield { esito, g: ultimo };
      }
    }
    return accumula(esiti(), 'settimane');
  }

  function* esiti() {
    for (const g of giorni(ix, oggi)) {
      const v = calcolaGiorno(ix, g).voci.find((x) => x.task.id === taskId);
      let esito: Esito = 'neutro';
      if (v && v.conta && v.modo === 'richiesto') {
        if (v.quantitaSerie >= v.obiettivo) esito = 'ok';
        else esito = g === oggi ? 'neutro' : 'ko';
      } else if (v && v.conta && v.quantitaSerie >= v.obiettivo) {
        esito = 'ok';
      }
      yield { esito, g };
    }
  }
  return accumula(esiti(), 'giorni');
}

/** Serie di un'area: giorni (con qualcosa di previsto nell'area) con almeno un completamento. */
export function serieArea(ix: Indice, areaId: string, oggi: GiornoKey): Serie {
  function* esiti() {
    for (const g of giorni(ix, oggi)) {
      const gc = calcolaGiorno(ix, g);
      const voci = gc.voci.filter((v) => v.areaId === areaId);
      const richieste = voci.filter((v) => v.conta && v.modo === 'richiesto');
      const fatto = voci.some((v) => v.quantitaSerie > 0 && v.quantitaSerie >= v.obiettivo);
      let esito: Esito = 'neutro';
      if (fatto) esito = 'ok';
      else if (richieste.length > 0 && !gc.pausa) esito = g === oggi ? 'neutro' : 'ko';
      yield { esito, g };
    }
  }
  return accumula(esiti(), 'giorni');
}
