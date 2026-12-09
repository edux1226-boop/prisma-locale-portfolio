/**
 * "Riepilogo del mese" e "Il tuo anno": testi scritti dai numeri, in italiano,
 * sinceri e incoraggianti. Mai una frase che giudica.
 */
import { alPerc, conArticolo, ilPerc } from './testo';
import { aggiungiGiorni, aggiungiMesi, differenzaGiorni, fineMese, giornoADate, inizioMese, maxGiorno, type GiornoKey } from './giorno';
import type { Indice } from './piano';
import { serieGlobale } from './serie';
import { statistichePeriodo, type StatPeriodo } from './statistiche';
import type { Area } from './tipi';

const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const GIORNI = ['', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato', 'domenica'];

export const nomeMese = (g: GiornoKey) => MESI[giornoADate(g).getMonth()]!;

/** "a novembre", "ad aprile", "ad agosto", "a ottobre"… */
export function aMese(g: GiornoKey): string {
  const n = nomeMese(g);
  return /^[aeiou]/.test(n) && n !== 'ottobre' ? `ad ${n}` : `a ${n}`;
}

function numero(n: number): string {
  return Math.round(n).toLocaleString('it-IT');
}

function decimale(n: number): string {
  return n.toLocaleString('it-IT', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
}

export interface Riepilogo {
  titolo: string;
  sottotitolo: string;
  righe: string[];
  numeri: { completati: number; giorniAttivi: number; giorniTotali: number; media: number | null };
  vuoto: boolean;
}

function areaPiuCostante(s: StatPeriodo, aree: Map<string, Area>) {
  return [...s.perArea]
    .filter((a) => aree.has(a.areaId) && a.giorniAttivi > 0)
    .sort((a, b) => b.giorniAttivi - a.giorniAttivi || (b.percentuale ?? 0) - (a.percentuale ?? 0))[0];
}

/** Riepilogo di un mese. `inizio` è il primo giorno del mese. */
export function riepilogoMese(ix: Indice, inizio: GiornoKey, oggi: GiornoKey, aree: Area[]): Riepilogo {
  const fine = fineMese(inizio);
  const mappa = new Map(aree.map((a) => [a.id, a]));
  const s = statistichePeriodo(ix, { da: inizio, a: fine }, {}, oggi);
  const precInizio = aggiungiMesi(inizio, -1);
  const prec = statistichePeriodo(ix, { da: precInizio, a: fineMese(precInizio) }, {}, oggi);
  const nome = nomeMese(inizio);
  const anno = giornoADate(inizio).getFullYear();
  const giorniTotali = s.periodo ? differenzaGiorni(s.periodo.da, s.periodo.a) + 1 : 0;
  const righe: string[] = [];
  const base = { titolo: `Il tuo ${nome}`, sottotitolo: `Riepilogo di ${nome} ${anno}` };

  if (!s.periodo || s.completati === 0) {
    return { ...base, righe: [`${maiuscola(aMese(inizio))} non hai registrato attività. Nessun problema: il mese nuovo è tutto da scrivere.`], numeri: { completati: 0, giorniAttivi: 0, giorniTotali, media: null }, vuoto: true };
  }

  righe.push(
    `${maiuscola(aMese(inizio))} hai completato ${numero(s.completati)} task, attivo ${s.giorniAttivi} ${s.giorniAttivi === 1 ? 'giorno' : 'giorni'} su ${giorniTotali}.`,
  );

  if (s.percentualeMedia !== null) {
    const media = Math.round(s.percentualeMedia);
    if (prec.percentualeMedia !== null && prec.completati > 0) {
      const delta = Math.round(s.percentualeMedia - prec.percentualeMedia);
      if (delta >= 3) righe.push(`Giornate completate in media ${alPerc(media)}: ${delta} punti in più rispetto a ${nomeMese(precInizio)}.`);
      else if (delta <= -3) righe.push(`Giornate completate in media ${alPerc(media)}, un po' sotto ${nomeMese(precInizio)} (${delta} punti).`);
      else righe.push(`Giornate completate in media ${alPerc(media)}, in linea con ${nomeMese(precInizio)}.`);
    } else righe.push(`Giornate completate in media ${alPerc(media)}.`);
  }

  // Area più costante, con confronto con i mesi precedenti per il record.
  const migliore = areaPiuCostante(s, mappa);
  if (migliore) {
    const a = mappa.get(migliore.areaId)!;
    let record = true;
    let m = precInizio;
    for (let i = 0; i < 24 && ix.primoGiorno && fineMese(m) >= ix.primoGiorno; i++) {
      const sm = statistichePeriodo(ix, { da: m, a: fineMese(m) }, { areaId: a.id }, oggi);
      if (sm.giorniAttivi >= migliore.giorniAttivi) {
        record = false;
        break;
      }
      m = aggiungiMesi(m, -1);
    }
    const haStoria = !!ix.primoGiorno && ix.primoGiorno < precInizio;
    righe.push(
      `${a.emoji} ${a.nome}: ${migliore.giorniAttivi} giorni su ${giorniTotali}${record && haStoria ? ', il tuo record' : ''}.`,
    );
  }

  // Area in calo (solo se il calo è netto e su tutto il mese: mai per un giorno storto).
  if (prec.completati > 0) {
    let calo: { a: Area; ora: number; prima: number } | null = null;
    for (const pa of prec.perArea) {
      const a = mappa.get(pa.areaId);
      if (!a) continue;
      const ora = s.perArea.find((x) => x.areaId === pa.areaId)?.giorniAttivi ?? 0;
      const prima = pa.giorniAttivi;
      if (prima >= 6 && ora <= prima * 0.75 && prima - ora >= 3 && (!calo || prima - ora > calo.prima - calo.ora)) calo = { a, ora, prima };
    }
    if (calo) {
      const settimanePrec = (differenzaGiorni(precInizio, fineMese(precInizio)) + 1) / 7;
      const volte = Math.max(1, Math.min(7, Math.round(calo.prima / settimanePrec)));
      righe.push(
        `${calo.a.emoji} ${calo.a.nome} in calo (${calo.ora} giorni contro ${calo.prima} ${aMese(precInizio)}): ripartiamo da ${volte} ${volte === 1 ? 'volta' : 'volte'} a settimana.`,
      );
    }
  }

  const contatori = s.contatori.filter((c) => c.unita).slice(0, 3);
  if (contatori.length) righe.push(`Totali: ${contatori.map((c) => `${numero(c.totale)} ${c.unita}`).join(', ')}.`);

  const serie = serieGlobale(ix, oggi);
  if (serie.recordFine && serie.recordFine >= inizio && serie.recordFine <= fine && serie.record >= 5) {
    righe.push(`Hai fissato il tuo record di serie: ${serie.record} giorni di fila.`);
  }

  if (s.migliore && s.peggiore && s.migliore.giorno !== s.peggiore.giorno) {
    righe.push(`Il tuo giorno più forte è stato ${conArticolo(GIORNI[s.migliore.giorno]!)}.`);
  }

  const umori = diarioNelPeriodo(ix, inizio, fine);
  if (umori.length >= 8) righe.push(`Umore medio ${decimale(umori.reduce((x, y) => x + y, 0) / umori.length)} su 5.`);

  const su = s.percentualeMedia !== null && prec.percentualeMedia !== null && s.percentualeMedia >= prec.percentualeMedia;
  righe.push(su || prec.completati === 0 ? 'Il mese nuovo parte da qui. Un passo alla volta.' : 'Un mese più lento capita a tutti. Il prossimo si riparte da un passo.');

  return {
    ...base,
    righe,
    numeri: { completati: s.completati, giorniAttivi: s.giorniAttivi, giorniTotali, media: s.percentualeMedia },
    vuoto: false,
  };
}

function diarioNelPeriodo(ix: Indice, da: GiornoKey, a: GiornoKey): number[] {
  const out: number[] = [];
  for (const [g, d] of ix.diario) if (g >= da && g <= a && d.umore) out.push(d.umore);
  return out;
}

/** "Il tuo anno". */
export function riepilogoAnno(ix: Indice, anno: number, oggi: GiornoKey, aree: Area[]): Riepilogo {
  const da = `${anno}-01-01`;
  const a = `${anno}-12-31`;
  const mappa = new Map(aree.map((x) => [x.id, x]));
  const s = statistichePeriodo(ix, { da, a }, {}, oggi);
  const giorniTotali = s.periodo ? differenzaGiorni(s.periodo.da, s.periodo.a) + 1 : 0;
  const base = { titolo: `Il tuo ${anno}`, sottotitolo: `Un anno di passi` };
  if (!s.periodo || s.completati === 0) {
    return { ...base, righe: [`Nel ${anno} non ci sono attività registrate.`], numeri: { completati: 0, giorniAttivi: 0, giorniTotali, media: null }, vuoto: true };
  }
  const righe: string[] = [];
  righe.push(`Nel ${anno} hai completato ${numero(s.completati)} task, in ${s.giorniAttivi} giorni attivi.`);
  if (s.percentualeMedia !== null) righe.push(`Hai portato a termine in media ${ilPerc(s.percentualeMedia)} di quello che avevi in programma.`);

  // Mese migliore
  let migliore: { inizio: GiornoKey; media: number } | null = null;
  for (let m = inizioMese(maxGiorno(da, s.periodo.da)); m <= s.periodo.a; m = aggiungiMesi(m, 1)) {
    const sm = statistichePeriodo(ix, { da: m, a: fineMese(m) }, {}, oggi);
    if (sm.percentualeMedia !== null && sm.giorniConDati >= 10 && (!migliore || sm.percentualeMedia > migliore.media)) migliore = { inizio: m, media: sm.percentualeMedia };
  }
  if (migliore) righe.push(`Il tuo mese migliore è stato ${nomeMese(migliore.inizio)}, ${alPerc(migliore.media)}.`);

  const area = areaPiuCostante(s, mappa);
  if (area) {
    const x = mappa.get(area.areaId)!;
    righe.push(`L'area più costante: ${x.emoji} ${x.nome}, presente in ${area.giorniAttivi} giorni.`);
  }
  const ore = Math.round(s.minuti / 60);
  if (ore >= 10) righe.push(`Circa ${numero(ore)} ore di impegno stimate in tutto.`);
  const contatori = s.contatori.filter((c) => c.unita).slice(0, 4);
  if (contatori.length) righe.push(`Totali dell'anno: ${contatori.map((c) => `${numero(c.totale)} ${c.unita}`).join(', ')}.`);
  const serie = serieGlobale(ix, oggi);
  if (serie.record >= 3) righe.push(`La tua serie più lunga: ${serie.record} giorni di fila.`);
  righe.push('Ogni giorno qui dentro è un voto per la persona che vuoi diventare. Avanti così.');

  return { ...base, righe, numeri: { completati: s.completati, giorniAttivi: s.giorniAttivi, giorniTotali, media: s.percentualeMedia }, vuoto: false };
}

function maiuscola(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Il mese appena concluso rispetto a oggi. */
export function mesePrecedente(oggi: GiornoKey): GiornoKey {
  return inizioMese(aggiungiGiorni(inizioMese(oggi), -1));
}
