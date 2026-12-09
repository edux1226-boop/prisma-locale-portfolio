import { useEffect, useRef, useState } from 'react';
import { useRepo } from '../../data/RepoProvider';
import type { DiarioGiorno } from '../../domain/tipi';
import { Scala } from '../../ui/base';

export const UMORE = ['😣', '😕', '😐', '🙂', '😄'];
export const UMORE_DESCR = ['molto giù', 'giù', 'così così', 'bene', 'benissimo'];
export const ENERGIA = ['🪫', '🥱', '😌', '💪', '⚡'];
export const ENERGIA_DESCR = ['a terra', 'bassa', 'normale', 'buona', 'altissima'];

/** Umore, energia e una nota. Si salva da sola. Montala con `key={giorno}`. */
export function Riflessione({
  giorno,
  diario,
  titolo = "Com'è andata oggi?",
  segnaposto = 'Una riga sulla giornata: cosa è andato bene, cosa ti porti a domani',
}: {
  giorno: string;
  diario?: DiarioGiorno;
  titolo?: string;
  segnaposto?: string;
}) {
  const repo = useRepo();
  const [nota, setNota] = useState(diario?.nota ?? '');
  const [salvato, setSalvato] = useState(false);
  const ultimo = useRef(diario);
  useEffect(() => {
    ultimo.current = diario;
  }, [diario]);
  const timer = useRef<number | undefined>(undefined);

  const salva = async (patch: Partial<DiarioGiorno>) => {
    const base: DiarioGiorno = ultimo.current ?? { giorno, nota: '', aggiornatoIl: '' };
    await repo.salvaDiario({ ...base, ...patch, giorno, aggiornatoIl: new Date().toISOString() });
    setSalvato(true);
    window.setTimeout(() => setSalvato(false), 1400);
  };

  const cambiaNota = (v: string) => {
    setNota(v);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void salva({ nota: v }), 600);
  };

  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <section className="rounded-[var(--radius-gruppo)] bg-superficie p-4" aria-labelledby="titolo-riflessione">
      <div className="mb-3 flex items-baseline justify-between">
        <h2 id="titolo-riflessione" className="text-[19px] font-bold tracking-tight">
          {titolo}
        </h2>
        <span className={`text-[13px] text-tenue transition-opacity ${salvato ? 'opacity-100' : 'opacity-0'}`} aria-live="polite">
          {salvato ? 'Salvato' : ''}
        </span>
      </div>
      <p className="mb-1.5 text-[14px] font-semibold text-tenue">Umore</p>
      <Scala etichetta="Umore" valore={diario?.umore} onCambia={(v) => void salva({ umore: v })} simboli={UMORE} descrizioni={UMORE_DESCR} />
      <p className="mt-4 mb-1.5 text-[14px] font-semibold text-tenue">Energia</p>
      <Scala etichetta="Energia" valore={diario?.energia} onCambia={(v) => void salva({ energia: v })} simboli={ENERGIA} descrizioni={ENERGIA_DESCR} />
      <textarea
        className="campo mt-4 min-h-24 resize-none leading-relaxed"
        placeholder={segnaposto}
        value={nota}
        maxLength={2000}
        onChange={(e) => cambiaNota(e.target.value)}
        onBlur={() => {
          window.clearTimeout(timer.current);
          if (nota !== (diario?.nota ?? '')) void salva({ nota });
        }}
        aria-label="Nota della giornata"
      />
    </section>
  );
}
