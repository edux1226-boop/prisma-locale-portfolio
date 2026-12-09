/**
 * Traguardi (badge). Funzioni pure: dato lo stato dei dati dicono cosa è sbloccato e
 * quanto manca. Lo sblocco vero (con la data) lo registra la sentinella nell'app.
 */
import { aggiungiGiorni, fineMese, inizioMese, intervalloGiorni, type GiornoKey } from './giorno';
import { calcolaGiorno, type Indice } from './piano';
import { giornoRiuscito, serieGlobale } from './serie';
import type { Area, Argomento, DiarioGiorno, Impostazioni, SessioneStudio } from './tipi';

export type GruppoTraguardo = 'inizio' | 'serie' | 'quantita' | 'aree' | 'abitudini';
export type SimboloTraguardo = 'calendario' | 'ritorno' | 'foglia' | 'nota' | 'timer' | 'curiosita' | 'scudo' | 'area';
export type SegnoTraguardo = { numero: string } | { simbolo: SimboloTraguardo };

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
  /** Segno tipografico della medaglia: un numero (3, 30, 100) o un simbolo. */
  segno: SegnoTraguardo;
  /** Solo per i traguardi d'area: l'area da cui prendere emoji e colore. */
  areaId?: string;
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
  [3, 'Tre di fila', 'Tre giorni di fila: la partenza è fatta.'],
  [7, 'Sette di fila', 'Sette giorni di fila. Adesso è un ritmo.'],
  [30, 'Trenta di fila', 'Trenta giorni di fila: questa ormai è un\'abitudine.'],
  [100, 'Cento di fila', 'Cento giorni di fila.'],
  [365, 'Un anno di fila', 'Un anno intero, giorno dopo giorno.'],
];

const QUANTITA: Array<[number, string]> = [
  [100, 'Cento cose fatte'],
  [500, 'Cinquecento cose fatte'],
  [1000, 'Mille cose fatte'],
];

const n = (numero: number | string): SegnoTraguardo => ({ numero: String(numero) });
const simb = (simbolo: SimboloTraguardo): SegnoTraguardo => ({ simbolo });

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
    t({ id: 'primo-passo', gruppo: 'inizio', segno: n(1), titolo: 'Primo passo', descrizione: 'Completa il tuo primo task.', festa: 'Il primo passo è fatto.' }, m.completamenti, 1),
    ...SERIE.map(([g, titolo, festa]) =>
      t({ id: `serie-${g}`, gruppo: 'serie' as const, segno: n(g), titolo, descrizione: `${g} giorni di fila sopra la tua soglia.`, festa }, m.record, g),
    ),
    t(
      {
        id: 'mese-pieno',
        gruppo: 'serie',
        segno: simb('calendario'),
        titolo: 'Un mese senza buchi',
        descrizione: 'Un mese del calendario, dal primo all\'ultimo giorno, senza giorni mancati. Saltati e pause non contano come mancati.',
        festa: 'Un mese intero senza buchi.',
      },
      m.mesePieno ? 1 : 0,
      1,
    ),
    ...QUANTITA.map(([q, titolo]) =>
      t({ id: `fatti-${q}`, gruppo: 'quantita' as const, segno: n(q), titolo, descrizione: `${q} task completati in tutto.`, festa: `${titolo}, una alla volta.` }, m.completamenti, q),
    ),
    t({ id: 'mai-due-volte', gruppo: 'abitudini', segno: simb('ritorno'), titolo: 'Mai due volte', descrizione: 'Dopo un giorno mancato, il giorno dopo ci sei.', festa: 'Un giorno storto è rimasto uno solo.' }, m.maiDueVolte ? 1 : 0, 1),
    t({ id: 'giorno-minimo', gruppo: 'abitudini', segno: simb('foglia'), titolo: 'Anche il minimo conta', descrizione: 'Completa un Giorno minimo.', festa: 'Giorno minimo completato: nei giorni pesanti conta esserci.' }, m.minimoRiuscito ? 1 : 0, 1),
    t({ id: 'diario-7', gruppo: 'abitudini', segno: n(7), titolo: 'Sette note', descrizione: 'Scrivi la nota della sera 7 volte.', festa: 'Sette note della sera.' }, m.note, 7),
    t({ id: 'diario-30', gruppo: 'abitudini', segno: n(30), titolo: 'Trenta note', descrizione: 'Scrivi la nota della sera 30 volte.', festa: 'Trenta note della sera: è un diario.' }, m.note, 30),
    t({ id: 'studio-10h', gruppo: 'abitudini', segno: simb('timer'), titolo: 'Dieci ore di timer', descrizione: '10 ore registrate con il timer.', festa: 'Dieci ore con il timer.' }, Math.floor(m.minutiStudio / 60), 10),
    t({ id: 'argomento-finito', gruppo: 'abitudini', segno: simb('curiosita'), titolo: 'Imparato', descrizione: 'Porta a termine un argomento in Curiosità.', festa: 'Un argomento portato a termine.' }, m.argomentiFiniti, 1),
    t({ id: 'backup', gruppo: 'abitudini', segno: simb('scudo'), titolo: 'Al sicuro', descrizione: 'Fai il primo backup.', festa: 'Primo backup fatto: i tuoi dati sono al sicuro.' }, m.backup ? 1 : 0, 1),
  ];
  // Uno per area: 25 giorni con almeno una cosa fatta nell'area. Testi neutri: l'area può chiamarsi come una persona.
  for (const a of c.aree.filter((x) => !x.archiviata)) {
    out.push(
      t(
        {
          id: `area-${a.id}`,
          gruppo: 'aree',
          segno: simb('area'),
          areaId: a.id,
          titolo: `25 giorni per «${a.nome}»`,
          descrizione: '25 giorni con almeno una cosa fatta in quest\'area.',
          festa: `«${a.nome}»: 25 giorni con almeno una cosa fatta.`,
        },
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
