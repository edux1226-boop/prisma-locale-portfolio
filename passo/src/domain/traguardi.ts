/**
 * Traguardi (badge). Funzioni pure: dato lo stato dei dati dicono cosa è sbloccato e
 * quanto manca. Lo sblocco vero (con la data) lo registra la sentinella nell'app.
 */
import { aggiungiGiorni, fineMese, inizioMese, intervalloGiorni, type GiornoKey } from './giorno';
import { calcolaGiorno, type Indice } from './piano';
import { giornoRiuscito, serieGlobale } from './serie';
import type { Area, Argomento, DiarioGiorno, Impostazioni, SessioneStudio } from './tipi';

export type GruppoTraguardo = 'inizio' | 'serie' | 'quantita' | 'aree' | 'abitudini';

export interface ContestoTraguardi {
  ix: Indice;
  oggi: GiornoKey;
  aree: Area[];
  diario: DiarioGiorno[];
  sessioni: SessioneStudio[];
  argomenti: Argomento[];
  imp: Pick<Impostazioni, 'ultimoBackup'>;
}

export interface Traguardo {
  id: string;
  gruppo: GruppoTraguardo;
  icona: string;
  titolo: string;
  descrizione: string;
  /** Messaggio quando lo sblocchi. */
  festa: string;
}

export interface StatoTraguardo extends Traguardo {
  raggiunto: boolean;
  attuale: number;
  obiettivo: number;
}

/** Numeri calcolati una volta sola per tutti i traguardi. */
interface Misure {
  completamenti: number;
  record: number;
  giorniPerfettiDiFila: number;
  mesePieno: boolean;
  minimoRiuscito: boolean;
  maiDueVolte: boolean;
  giorniArea: Map<string, number>;
  note: number;
  minutiStudio: number;
  argomentiFiniti: number;
  backup: boolean;
}

function misura(c: ContestoTraguardi): Misure {
  const { ix, oggi } = c;
  const m: Misure = {
    completamenti: 0,
    record: 0,
    giorniPerfettiDiFila: 0,
    mesePieno: false,
    minimoRiuscito: false,
    maiDueVolte: false,
    giorniArea: new Map(),
    note: c.diario.filter((d) => d.nota.trim().length > 0).length,
    minutiStudio: c.sessioni.reduce((s, x) => s + x.minuti, 0),
    argomentiFiniti: c.argomenti.filter((a) => a.stato === 'completato').length,
    backup: !!c.imp.ultimoBackup,
  };
  if (!ix.primoGiorno || ix.primoGiorno > oggi) return m;

  m.record = serieGlobale(ix, oggi).record;
  let perfetti = 0;
  let mancatoIeri = false;
  for (const g of intervalloGiorni(ix.primoGiorno, oggi)) {
    const gc = calcolaGiorno(ix, g);
    const aree = new Set<string>();
    for (const v of gc.voci) {
      if (v.completato) {
        m.completamenti++;
        aree.add(v.areaId);
      }
    }
    for (const a of aree) m.giorniArea.set(a, (m.giorniArea.get(a) ?? 0) + 1);

    if (gc.percentuale === null) {
      // Giorno neutro: non interrompe una sequenza di giorni perfetti, non la allunga.
    } else if (gc.percentuale >= 99.5 && gc.contati > 0) {
      perfetti++;
      m.giorniPerfettiDiFila = Math.max(m.giorniPerfettiDiFila, perfetti);
    } else if (g !== oggi) perfetti = 0;

    if (gc.minimo && gc.percentuale !== null && gc.percentuale >= 99.5) m.minimoRiuscito = true;

    const riuscito = giornoRiuscito(ix, g);
    if (riuscito === false && g !== oggi) mancatoIeri = true;
    else if (riuscito === true) {
      if (mancatoIeri) m.maiDueVolte = true;
      mancatoIeri = false;
    }
  }

  // Primo mese intero (già finito) senza nessun giorno "mancato" e con almeno 20 giorni che contano.
  for (let mese = inizioMese(ix.primoGiorno); fineMese(mese) < oggi && !m.mesePieno; mese = inizioMese(aggiungiGiorni(fineMese(mese), 1))) {
    if (mese < ix.primoGiorno) continue;
    let contano = 0;
    let ok = true;
    for (const g of intervalloGiorni(mese, fineMese(mese))) {
      const r = giornoRiuscito(ix, g);
      if (r === false) {
        ok = false;
        break;
      }
      if (r === true) contano++;
    }
    if (ok && contano >= 20) m.mesePieno = true;
  }
  return m;
}

const SERIE: Array<[number, string, string]> = [
  [3, 'Tre di fila', 'Tre giorni: la parte più difficile è già fatta.'],
  [7, 'Una settimana', 'Sette giorni di fila. Adesso è un ritmo.'],
  [30, 'Un mese', 'Trenta giorni di fila: questa è un\'abitudine.'],
  [100, 'Cento', 'Cento giorni. Pochi ci arrivano.'],
  [365, 'Un anno intero', 'Un anno di fila. Non c\'è altro da dire.'],
];

/** Tutti i traguardi con il loro stato, nell'ordine in cui mostrarli. */
export function statoTraguardi(c: ContestoTraguardi): StatoTraguardo[] {
  const m = misura(c);
  const t = (base: Traguardo, attuale: number, obiettivo: number): StatoTraguardo => ({
    ...base,
    attuale: Math.min(attuale, obiettivo),
    obiettivo,
    raggiunto: attuale >= obiettivo,
  });
  const out: StatoTraguardo[] = [
    t({ id: 'primo-passo', gruppo: 'inizio', icona: '👣', titolo: 'Primo passo', descrizione: 'Completa il tuo primo task.', festa: 'Il primo passo è fatto.' }, m.completamenti, 1),
    ...SERIE.map(([n, titolo, festa]) =>
      t({ id: `serie-${n}`, gruppo: 'serie' as const, icona: n >= 100 ? '🔥' : '🔗', titolo, descrizione: `${n} giorni di fila sopra la tua soglia.`, festa }, m.record, n),
    ),
    t({ id: 'settimana-perfetta', gruppo: 'serie', icona: '✨', titolo: 'Settimana perfetta', descrizione: 'Sette giorni di fila al 100%.', festa: 'Sette giorni al 100%. Respira e goditela.' }, m.giorniPerfettiDiFila, 7),
    t({ id: 'mese-pieno', gruppo: 'serie', icona: '🗓️', titolo: 'Il primo mese pieno', descrizione: 'Un mese intero senza giorni mancati (saltati e pause non contano).', festa: 'Un mese intero, senza buchi.' }, m.mesePieno ? 1 : 0, 1),
    t({ id: 'fatti-100', gruppo: 'quantita', icona: '💯', titolo: 'Cento', descrizione: '100 task completati.', festa: 'Cento cose fatte, una alla volta.' }, m.completamenti, 100),
    t({ id: 'fatti-500', gruppo: 'quantita', icona: '🧱', titolo: 'Cinquecento', descrizione: '500 task completati.', festa: 'Cinquecento mattoni.' }, m.completamenti, 500),
    t({ id: 'fatti-1000', gruppo: 'quantita', icona: '🏔️', titolo: 'Mille', descrizione: '1000 task completati.', festa: 'Mille. Guarda quanta strada.' }, m.completamenti, 1000),
    t({ id: 'mai-due-volte', gruppo: 'abitudini', icona: '↩️', titolo: 'Mai due volte', descrizione: 'Il giorno dopo uno mancato, rimettiti in pari.', festa: 'Una giornata storta non ha fatto la seconda.' }, m.maiDueVolte ? 1 : 0, 1),
    t({ id: 'giorno-minimo', gruppo: 'abitudini', icona: '🌱', titolo: 'Anche il minimo conta', descrizione: 'Completa un Giorno minimo.', festa: 'Nei giorni pesanti, fare il minimo è vincere.' }, m.minimoRiuscito ? 1 : 0, 1),
    t({ id: 'diario-7', gruppo: 'abitudini', icona: '✍️', titolo: 'Sette righe', descrizione: 'Scrivi la nota della sera 7 volte.', festa: 'Sette sere a scrivere: stai costruendo un diario.' }, m.note, 7),
    t({ id: 'diario-30', gruppo: 'abitudini', icona: '📓', titolo: 'Un diario vero', descrizione: 'Trenta note della sera.', festa: 'Trenta pagine di te.' }, m.note, 30),
    t({ id: 'studio-10h', gruppo: 'abitudini', icona: '⏱️', titolo: 'Dieci ore di fuoco', descrizione: '10 ore con il timer di studio.', festa: 'Dieci ore di concentrazione vera.' }, Math.floor(m.minutiStudio / 60), 10),
    t({ id: 'argomento-finito', gruppo: 'abitudini', icona: '🧠', titolo: 'Imparato', descrizione: 'Porta a termine un argomento in Curiosità.', festa: 'Un argomento in più che sai davvero.' }, m.argomentiFiniti, 1),
    t({ id: 'backup', gruppo: 'abitudini', icona: '🛟', titolo: 'Al sicuro', descrizione: 'Fai il primo backup.', festa: 'I tuoi dati sono al sicuro.' }, m.backup ? 1 : 0, 1),
  ];
  // Uno per area: 25 giorni con almeno una cosa fatta nell'area.
  for (const a of c.aree.filter((x) => !x.archiviata)) {
    out.push(
      t(
        { id: `area-${a.id}`, gruppo: 'aree', icona: a.emoji, titolo: `${a.nome}, sul serio`, descrizione: `25 giorni con qualcosa fatto in ${a.nome}.`, festa: `${a.nome}: 25 giorni. È parte di te.` },
        m.giorniArea.get(a.id) ?? 0,
        25,
      ),
    );
  }
  return out;
}

export const NOMI_GRUPPI: Record<GruppoTraguardo, string> = {
  inizio: 'Inizio',
  serie: 'Costanza',
  quantita: 'Quantità',
  aree: 'Le tue aree',
  abitudini: 'Buone abitudini',
};
