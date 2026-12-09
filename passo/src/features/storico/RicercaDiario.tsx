import { format } from 'date-fns';
import { it } from 'date-fns/locale/it';
import { useDeferredValue, useMemo, useState } from 'react';
import { useLocation } from 'wouter';
import { useDati } from '../../data/RepoProvider';
import { giornoADate } from '../../domain/giorno';
import { cercaDiario } from '../../domain/diario';
import { Icona } from '../../ui/Icona';
import { UMORE } from '../oggi/Riflessione';

export function RicercaDiario() {
  const { diario } = useDati();
  const [, naviga] = useLocation();
  const [query, setQuery] = useState('');
  const differita = useDeferredValue(query);
  const risultati = useMemo(() => (differita.trim().length >= 2 ? cercaDiario(diario, differita) : null), [diario, differita]);
  const conNote = diario.filter((d) => d.nota.trim()).length;

  return (
    <div>
      <label className="relative block">
        <span className="sr-only">Cerca nel diario</span>
        <Icona nome="cerca" dimensione={20} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-tenue" />
        <input
          type="search"
          className="campo pr-12 pl-11"
          placeholder={conNote > 0 ? `Cerca nel diario (${conNote} ${conNote === 1 ? 'nota' : 'note'})` : 'Cerca nel diario'}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          enterKeyHint="search"
          autoComplete="off"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Cancella la ricerca"
            className="absolute top-1/2 right-1 grid size-11 -translate-y-1/2 place-items-center rounded-full text-tenue active:bg-premuto"
          >
            <Icona nome="chiudi" dimensione={18} />
          </button>
        )}
      </label>
      {risultati && (
        <section className="mt-3 overflow-hidden rounded-[var(--radius-gruppo)] bg-superficie" aria-live="polite">
          {risultati.length === 0 ? (
            <p className="px-4 py-5 text-center text-[15px] text-tenue">
              {conNote === 0 ? 'Il diario è ancora vuoto: le note della sera finiscono qui.' : `Nessuna nota con «${differita.trim()}».`}
            </p>
          ) : (
            <>
              <p className="px-4 pt-3 text-[13.5px] font-semibold text-tenue">
                {risultati.length === 1 ? '1 giorno' : `${risultati.length} giorni`}
              </p>
              <ul className="divide-y divide-filo/70">
                {risultati.slice(0, 50).map(({ voce, pezzi }) => (
                  <li key={voce.giorno}>
                    <button type="button" onClick={() => naviga(`/storico/${voce.giorno}`)} className="flex w-full gap-3 px-4 py-3 text-left active:bg-premuto">
                      <span className="min-w-0 flex-1">
                        <span className="block text-[14px] font-semibold">
                          {format(giornoADate(voce.giorno), 'EEEE d MMMM yyyy', { locale: it })}
                        </span>
                        <span className="mt-0.5 block text-[15px] leading-snug text-tenue">
                          {pezzi.map((p, i) =>
                            i % 2 === 1 ? (
                              <mark key={i} className="rounded-[4px] bg-[color-mix(in_oklab,var(--ambra)_30%,transparent)] px-0.5 text-inchiostro">
                                {p}
                              </mark>
                            ) : (
                              <span key={i}>{p}</span>
                            ),
                          )}
                        </span>
                      </span>
                      {voce.umore && (
                        <span className="text-[20px]" aria-label={`umore ${voce.umore} su 5`}>
                          {UMORE[voce.umore - 1]}
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}
    </div>
  );
}
