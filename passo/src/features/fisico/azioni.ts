import type { Repository } from '../../data/repository';
import { bloccoDi, creaScheda, schemaPer, settimanaNelPiano } from '../../domain/fisico/scheda';
import { suggerisci } from '../../domain/fisico/progressione';
import type { Allenamento, GiornoAlimentazione, Scheda, SedutaScheda } from '../../domain/fisico/tipi';
import type { GiornoKey } from '../../domain/giorno';
import { adessoIso, nuovoId } from '../../domain/id';
import type { Impostazioni, Task } from '../../domain/tipi';
import { mostraToast } from '../../ui/toast';
import { registra } from '../azioni';

/** Crea la scheda e la lega a un task di Allenamento (quello che c'è già, o uno nuovo). */
export async function creaLaScheda(repo: Repository, opz: { inizio: GiornoKey; giorni: number[]; oggi: GiornoKey; task: Task[] }): Promise<Scheda> {
  const scheda = creaScheda({ inizio: opz.inizio, giorni: opz.giorni });
  const adesso = adessoIso();
  const esistente = opz.task.find((t) => !t.archiviato && t.areaId === 'area-allenamento' && /allenament|palestra|pesi/i.test(t.titolo));
  if (esistente) {
    scheda.taskId = esistente.id;
  } else {
    const t: Task = {
      id: nuovoId(),
      titolo: 'Allenamento',
      areaId: 'area-allenamento',
      tipo: 'check',
      passo: 1,
      priorita: 1,
      essenziale: false,
      ordine: Math.max(0, ...opz.task.map((x) => x.ordine)) + 1,
      archiviato: false,
      creatoIl: adesso,
      aggiornatoIl: adesso,
      revisioni: [{ dal: opz.oggi, ricorrenza: { tipo: 'giorni', giorni: opz.giorni as Array<1 | 2 | 3 | 4 | 5 | 6 | 7> }, obiettivo: 1, durataStimataMin: 70 }],
    };
    await repo.salvaTask(t);
    scheda.taskId = t.id;
  }
  await repo.salvaScheda(scheda);
  return scheda;
}

/** Una seduta nuova con le serie già compilate con i pesi suggeriti. */
export function nuovaSeduta(scheda: Scheda, seduta: SedutaScheda, giorno: GiornoKey, storico: Allenamento[]): Allenamento {
  const settimana = settimanaNelPiano(scheda, giorno);
  const blocco = bloccoDi(scheda, settimana);
  const adesso = adessoIso();
  return {
    id: nuovoId(),
    giorno,
    schedaId: scheda.id,
    sedutaId: seduta.id,
    settimana,
    scarico: blocco.tipo === 'scarico' || undefined,
    iniziatoIl: adesso,
    esercizi: seduta.esercizi.map((e) => {
      const schema = schemaPer(e, blocco);
      const s = suggerisci({ chiave: e.chiave, schema, scarico: blocco.tipo === 'scarico', storico });
      return { id: e.id, chiave: e.chiave, serie: Array.from({ length: schema.serie }, () => ({ kg: s.kg, rip: s.rip, fatta: false })) };
    }),
    creatoIl: adesso,
    aggiornatoIl: adesso,
  };
}

/** Chiude la seduta e spunta il task Allenamento di quel giorno, se non è già fatto. */
export async function chiudiSeduta(repo: Repository, opz: { allenamento: Allenamento; scheda: Scheda; imp: Impostazioni; task: Task[]; giaFatto: boolean }) {
  const chiuso = { ...opz.allenamento, finitoIl: adessoIso(), aggiornatoIl: adessoIso() };
  await repo.salvaAllenamento(chiuso);
  const t = opz.task.find((x) => x.id === opz.scheda.taskId && !x.archiviato);
  if (t && !opz.giaFatto) await registra(repo, opz.imp, t, chiuso.giorno, 1, { silenzioso: true });
  return chiuso;
}

/** Legge o crea il giorno di alimentazione, applica una modifica e lo salva. */
export async function modificaGiorno(repo: Repository, attuale: GiornoAlimentazione | undefined, giorno: GiornoKey, fn: (g: GiornoAlimentazione) => GiornoAlimentazione) {
  const base: GiornoAlimentazione = attuale ?? { giorno, voci: [], acqua: 0, verdure: 0, aggiornatoIl: adessoIso() };
  await repo.salvaAlimentazione({ ...fn(base), aggiornatoIl: adessoIso() });
}

export function toastAnnulla(testo: string, annulla: () => Promise<unknown>) {
  mostraToast({ testo, annulla: () => void annulla() });
}
