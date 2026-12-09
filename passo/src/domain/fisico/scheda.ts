/**
 * La scheda di sei mesi: full body su tre giorni, palestra attrezzata, livello intermedio.
 * Prima tre mesi di massa pulita, poi tre di definizione, due settimane per arrivare
 * all'estate in forma. Ogni sei settimane una di scarico.
 */
import { aggiungiGiorni, differenzaGiorni, giornoSettimana, inizioSettimana, type GiornoKey } from '../giorno';
import { adessoIso, nuovoId } from '../id';
import type { Allenamento, Blocco, EsercizioScheda, FaseNutrizione, Scheda, SchemaSerie, SedutaScheda } from './tipi';

export const SETTIMANE_PIANO = 26;

const p = (chiave: string, recuperoSec: number): Omit<EsercizioScheda, 'id'> => ({ chiave, ruolo: 'principale', serie: 3, ripMin: 8, ripMax: 10, recuperoSec });
const a = (chiave: string, serie: number, ripMin: number, ripMax: number, recuperoSec: number): Omit<EsercizioScheda, 'id'> => ({
  chiave,
  ruolo: 'accessorio',
  serie,
  ripMin,
  ripMax,
  recuperoSec,
});

const SEDUTE: Array<{ sigla: string; titolo: string; esercizi: Array<Omit<EsercizioScheda, 'id'>> }> = [
  {
    sigla: 'A',
    titolo: 'Squat e spinta',
    esercizi: [
      p('squat', 180),
      p('panca', 150),
      a('rematore-manubrio', 3, 8, 12, 90),
      a('lento-manubri', 3, 8, 12, 90),
      a('leg-curl', 3, 10, 15, 75),
      a('alzate-laterali', 3, 12, 20, 60),
      a('crunch-cavi', 3, 10, 15, 60),
    ],
  },
  {
    sigla: 'B',
    titolo: 'Stacco e tirate',
    esercizi: [
      p('stacco-rumeno', 150),
      p('lat-machine', 120),
      a('panca-inclinata-manubri', 3, 8, 12, 90),
      a('leg-press', 3, 10, 15, 90),
      a('face-pull', 3, 12, 15, 60),
      a('curl-manubri', 3, 10, 15, 60),
      a('pushdown', 3, 10, 15, 60),
    ],
  },
  {
    sigla: 'C',
    titolo: 'Spalle, schiena e gambe',
    esercizi: [
      p('military', 150),
      p('rematore-bilanciere', 120),
      a('bulgaro', 3, 8, 12, 90),
      a('hip-thrust', 3, 8, 12, 90),
      a('croci-cavi', 3, 12, 15, 60),
      a('alzate-laterali', 3, 12, 20, 60),
      a('curl-martello', 3, 10, 15, 60),
    ],
  },
];

const s = (serie: number, ripMin: number, ripMax: number, rir: number): SchemaSerie => ({ serie, ripMin, ripMax, rir });

export const BLOCCHI: Blocco[] = [
  {
    da: 1, a: 5, tipo: 'base', nome: 'Base',
    descrizione: 'Tecnica e volume: pesi che controlli, ultime ripetizioni pulite.',
    principale: s(3, 8, 10, 2), serieAccessori: 3, rirAccessori: 2,
  },
  {
    da: 6, a: 6, tipo: 'scarico', nome: 'Scarico',
    descrizione: 'Metà delle serie e pesi un po\' più bassi: il corpo recupera e cresce.',
    principale: s(2, 8, 10, 4), serieAccessori: 2, rirAccessori: 4,
  },
  {
    da: 7, a: 11, tipo: 'ipertrofia', nome: 'Ipertrofia',
    descrizione: 'Una serie in più sui principali e carichi più alti: qui si costruisce.',
    principale: s(4, 6, 8, 2), serieAccessori: 3, rirAccessori: 1,
  },
  {
    da: 12, a: 12, tipo: 'scarico', nome: 'Scarico',
    descrizione: 'Metà delle serie e pesi un po\' più bassi: recuperi prima del blocco di forza.',
    principale: s(2, 6, 8, 4), serieAccessori: 2, rirAccessori: 4,
  },
  {
    da: 13, a: 17, tipo: 'forza', nome: 'Forza',
    descrizione: 'Poche ripetizioni e pesi alti: mentre cominci la definizione, il carico tiene i muscoli.',
    principale: s(4, 4, 6, 2), serieAccessori: 3, rirAccessori: 1,
  },
  {
    da: 18, a: 18, tipo: 'scarico', nome: 'Scarico',
    descrizione: 'Metà delle serie: in definizione il recupero conta il doppio.',
    principale: s(2, 4, 6, 4), serieAccessori: 2, rirAccessori: 4,
  },
  {
    da: 19, a: 24, tipo: 'definizione', nome: 'Definizione',
    descrizione: 'Intensità alta e volume medio: l\'obiettivo è non perdere un grammo di forza.',
    principale: s(3, 6, 8, 1), serieAccessori: 3, rirAccessori: 1,
  },
  {
    da: 25, a: 26, tipo: 'rifinitura', nome: 'Rifinitura',
    descrizione: 'Meno serie, stessa qualità: arrivi all\'estate con energia e in forma.',
    principale: s(3, 6, 8, 2), serieAccessori: 2, rirAccessori: 2,
  },
];

export const FASI: FaseNutrizione[] = [
  {
    da: 1, a: 12, tipo: 'massa', nome: 'Massa pulita', deltaKcal: 250, proteineGKg: 1.8,
    descrizione: 'Un piccolo surplus: cresci di muscolo senza accumulare grasso. Il peso sale piano.',
  },
  {
    da: 13, a: 24, tipo: 'definizione', nome: 'Definizione', deltaKcal: -400, proteineGKg: 2,
    descrizione: 'Un deficit moderato con tante proteine: perdi grasso e tieni il muscolo costruito.',
  },
  {
    da: 25, a: 26, tipo: 'mantenimento', nome: 'Mantenimento', deltaKcal: 0, proteineGKg: 1.8,
    descrizione: 'Mangi quanto consumi: il fisico si assesta e tiene il risultato.',
  },
];

/** Una scheda nuova, con id nuovi. `inizio` viene portato al lunedì della sua settimana. */
export function creaScheda(opz: { inizio: GiornoKey; giorni?: number[]; adesso?: string }): Scheda {
  const adesso = opz.adesso ?? adessoIso();
  const sedute: SedutaScheda[] = SEDUTE.map((sd) => ({
    id: nuovoId(),
    sigla: sd.sigla,
    titolo: sd.titolo,
    esercizi: sd.esercizi.map((e) => ({ ...e, id: nuovoId() })),
  }));
  return {
    id: nuovoId(),
    nome: 'Sei mesi per l\'estate',
    inizio: inizioSettimana(opz.inizio, 1),
    settimane: SETTIMANE_PIANO,
    giorni: opz.giorni ?? [1, 3, 5],
    sedute,
    blocchi: BLOCCHI,
    fasi: FASI,
    attiva: true,
    creatoIl: adesso,
    aggiornatoIl: adesso,
  };
}

/** Settimana del piano (da 1). Può essere < 1 se il piano non è ancora cominciato o > settimane se è finito. */
export function settimanaDi(sc: Pick<Scheda, 'inizio'>, giorno: GiornoKey): number {
  return Math.floor(differenzaGiorni(sc.inizio, giorno) / 7) + 1;
}

/** La settimana dentro i limiti del piano: prima dell'inizio vale la prima, dopo la fine l'ultima. */
export function settimanaNelPiano(sc: Pick<Scheda, 'inizio' | 'settimane'>, giorno: GiornoKey): number {
  return Math.min(sc.settimane, Math.max(1, settimanaDi(sc, giorno)));
}

export function bloccoDi(sc: Pick<Scheda, 'blocchi'>, settimana: number): Blocco {
  return sc.blocchi.find((b) => settimana >= b.da && settimana <= b.a) ?? sc.blocchi[sc.blocchi.length - 1]!;
}

export function faseDi(sc: Pick<Scheda, 'fasi'>, settimana: number): FaseNutrizione {
  return sc.fasi.find((f) => settimana >= f.da && settimana <= f.a) ?? sc.fasi[sc.fasi.length - 1]!;
}

/** Serie, ripetizioni e margine di un esercizio in un blocco. */
export function schemaPer(es: EsercizioScheda, blocco: Blocco): SchemaSerie {
  if (es.ruolo === 'principale') return blocco.principale;
  return { serie: blocco.serieAccessori, ripMin: es.ripMin, ripMax: es.ripMax, rir: blocco.rirAccessori };
}

/** Il giorno in cui finisce l'ultima settimana. */
export function fineScheda(sc: Pick<Scheda, 'inizio' | 'settimane'>): GiornoKey {
  return aggiungiGiorni(sc.inizio, sc.settimane * 7 - 1);
}

export function giornoDiAllenamento(sc: Pick<Scheda, 'giorni'>, giorno: GiornoKey): boolean {
  return sc.giorni.includes(giornoSettimana(giorno));
}

/** A → B → C → A: si riparte dopo l'ultima seduta chiusa, anche se hai saltato un giorno. */
export function prossimaSeduta(sc: Scheda, allenamenti: Allenamento[]): SedutaScheda {
  const chiusi = allenamenti
    .filter((x) => x.schedaId === sc.id && x.finitoIl)
    .sort((x, y) => (x.giorno === y.giorno ? x.iniziatoIl.localeCompare(y.iniziatoIl) : x.giorno.localeCompare(y.giorno)));
  const ultimo = chiusi[chiusi.length - 1];
  if (!ultimo) return sc.sedute[0]!;
  const i = sc.sedute.findIndex((x) => x.id === ultimo.sedutaId);
  return sc.sedute[(i + 1) % sc.sedute.length] ?? sc.sedute[0]!;
}

/** Quante sedute chiuse in una settimana del piano. */
export function seduteNellaSettimana(sc: Scheda, allenamenti: Allenamento[], settimana: number): number {
  return allenamenti.filter((x) => x.schedaId === sc.id && x.finitoIl && settimanaDi(sc, x.giorno) === settimana).length;
}
