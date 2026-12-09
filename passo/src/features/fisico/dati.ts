import { useMemo } from 'react';
import { useDati, useOsserva } from '../../data/RepoProvider';
import { aggiungiGiorni, type GiornoKey } from '../../domain/giorno';
import { bloccoDi, faseDi, settimanaDi, settimanaNelPiano } from '../../domain/fisico/scheda';
import type { Allenamento, GiornoAlimentazione, MisuraCorpo, Scheda } from '../../domain/fisico/tipi';

export interface DatiFisico {
  scheda: Scheda | undefined;
  allenamenti: Allenamento[];
  /** Ultimi 60 giorni. */
  alimentazione: GiornoAlimentazione[];
  corpo: MisuraCorpo[];
}

/** Allenamento e alimentazione: caricati solo dove servono, non con il resto dell'app. */
export function useFisico(): DatiFisico | undefined {
  const { oggi } = useDati();
  const da = aggiungiGiorni(oggi, -60);
  return useOsserva<DatiFisico>(
    async (r) => {
      const [schede, allenamenti, alimentazione, corpo] = await Promise.all([r.schede(), r.allenamenti(), r.alimentazione(da), r.corpo()]);
      const scheda = schede.filter((s) => s.attiva).sort((a, b) => b.creatoIl.localeCompare(a.creatoIl))[0];
      return { scheda, allenamenti, alimentazione, corpo };
    },
    [da],
  );
}

/** Dove sei nel piano oggi. */
export function usePosizione(scheda: Scheda | undefined, oggi: GiornoKey) {
  return useMemo(() => {
    if (!scheda) return null;
    const vera = settimanaDi(scheda, oggi);
    const settimana = settimanaNelPiano(scheda, oggi);
    return {
      settimana,
      nonIniziata: vera < 1,
      finita: vera > scheda.settimane,
      blocco: bloccoDi(scheda, settimana),
      fase: faseDi(scheda, settimana),
    };
  }, [scheda, oggi]);
}

export const formatoKg = (kg: number) => kg.toLocaleString('it-IT', { maximumFractionDigits: 2 });
