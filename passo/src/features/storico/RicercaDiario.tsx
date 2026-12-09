import { format } from 'date-fns';
import { it } from 'date-fns/locale/it';
import { useDeferredValue, useMemo, useState } from 'react';
import { useLocation } from 'wouter';
import { useDati } from '../../data/RepoProvider';
import { giornoADate } from '../../domain/giorno';
import { cercaDiario, normalizza } from '../../domain/diario';
import { stileArea } from '../../ui/colori';
import { Icona } from '../../ui/Icona';
import { UMORE } from '../oggi/Riflessione';

export function RicercaDiario() {
  const { diario, task, log, aree } = useDati();
  const [, naviga] = useLocation();
  const [query, setQuery] = useState('');
  const differita = useDeferredValue(query);
  const risultati = useMemo(() => (differita.trim().length >= 2 ? cercaDiario(diario, differita) : null), [diario, differita]);
  const conNote = diario.filter((d) => d.nota.trim()).length;
  // Anche i task col nome cercato: "palestra" deve trovare i giorni in palestra, non solo le note.
  const taskTrovati = useMemo(() => {
    if (differita.trim().length < 2) return [];
    const parole = normalizza(differita).split(/\s+/).filter(Boolean);
    return task
      .filter((t) => parole.every((p) => normalizza(t.titolo).includes(p)))
      .map((t) => ({ t, giorni: new Set(log.filter((l) => l.taskId === t.id && !l.annullatoIl && l.quantita > 0).map((l) => l.giorno)).size }))
      .filter((x) => x.giorni > 0)
      .slice(0, 5);
  }, [task, log, differita]);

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
      {taskTrovati.length > 0 && (
        <ul className="mt-3 divide-y divide-filo/70 overflow-hidden rounded-[var(--radius-gruppo)] bg-superficie">
          {taskTrovati.map(({ t, giorni }) => {
            const a = aree.find((x) => x.id === t.areaId);
            return (
              <li key={t.id} style={stileArea(a)}>
                <button type="button" onClick={() => naviga(`/statistiche?task=${t.id}`)} className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left active:bg-premuto">
                  <span className="grid size-8 place-items-center rounded-[10px] bg-[var(--a-v)] text-[17px]" aria-hidden="true">
                    {a?.emoji}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15.5px] font-semibold">{t.titolo}</span>
                    <span className="text-[13.5px] text-tenue">
                      Fatto in {giorni} {giorni === 1 ? 'giorno' : 'giorni'}
                      {t.demo ? ' · demo' : ''}
                    </span>
                  </span>
                  <Icona nome="statistiche" dimensione={19} className="text-tenue" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {risultati && (
        <section className="mt-3 overflow-hidden rounded-[var(--radius-gruppo)] bg-superficie" aria-live="polite">
          {risultati.length === 0 ? (
            <p className="px-4 py-5 text-center text-[15px] text-tenue">
              {conNote === 0 ? 'Il diario è ancora vuoto: le note della sera finiscono qui.' : `Nessuna nota contiene «${differita.trim()}».`}
            </p>
          ) : (
            <>
              <p className="px-4 pt-3 text-[13.5px] font-semibold text-tenue">
                {risultati.length === 1 ? '1 nota' : `${risultati.length} note`}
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
