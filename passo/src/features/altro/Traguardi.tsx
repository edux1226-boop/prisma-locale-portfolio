import { format } from 'date-fns';
import { it } from 'date-fns/locale/it';
import { useMemo } from 'react';
import { useLocation } from 'wouter';
import { useDati } from '../../data/RepoProvider';
import { giornoADate } from '../../domain/giorno';
import { NOMI_GRUPPI, statoTraguardi, type GruppoTraguardo, type SimboloTraguardo, type StatoTraguardo } from '../../domain/traguardi';
import type { Area } from '../../domain/tipi';
import { Intestazione } from '../../ui/base';
import { pieno, velo } from '../../ui/colori';
import { Icona, type NomeIcona } from '../../ui/Icona';

const ORDINE: GruppoTraguardo[] = ['inizio', 'serie', 'quantita', 'abitudini', 'aree'];

const ICONE: Record<SimboloTraguardo, NomeIcona> = {
  area: 'altro',
  calendario: 'storico',
  ritorno: 'annulla',
  foglia: 'foglia',
  nota: 'matita',
  timer: 'timer',
  curiosita: 'curiosita',
  scudo: 'scudo',
};

/** Medaglia tipografica: inchiostro pieno se presa, tratteggiata se no. Il colore solo per le aree. */
export function Medaglia({ t, presa, area, grande }: { t: StatoTraguardo; presa: boolean; area?: Area; grande?: boolean }) {
  const dim = grande ? 'size-14' : 'size-12';
  if ('simbolo' in t.segno && t.segno.simbolo === 'area') {
    return (
      <span
        aria-hidden="true"
        className={`grid ${dim} shrink-0 place-items-center rounded-full text-[24px] ${presa ? '' : 'border-2 border-dashed border-filo opacity-60 grayscale'}`}
        style={presa && area ? { background: velo(area.colore), boxShadow: `inset 0 0 0 2px ${pieno(area.colore)}` } : undefined}
      >
        {area?.emoji}
      </span>
    );
  }
  const base = `grid ${dim} shrink-0 place-items-center rounded-full ${presa ? 'bg-inchiostro text-fondo' : 'border-2 border-dashed border-filo text-tenue'}`;
  if ('numero' in t.segno) {
    const lungo = t.segno.numero.length;
    const corpo = lungo >= 4 ? 'text-[14px]' : lungo === 3 ? 'text-[17px]' : grande ? 'text-[24px]' : 'text-[21px]';
    return (
      <span aria-hidden="true" className={`${base} ${corpo} font-extrabold tracking-tight tabular-nums`}>
        {t.segno.numero}
      </span>
    );
  }
  return (
    <span aria-hidden="true" className={base}>
      <Icona nome={ICONE[t.segno.simbolo]} dimensione={grande ? 24 : 21} />
    </span>
  );
}

export default function Traguardi() {
  const { indice, oggi, aree, diario, sessioni, argomenti, impostazioni, traguardi } = useDati();
  const [, naviga] = useLocation();
  const stato = useMemo(
    () => statoTraguardi({ ix: indice, oggi, aree, diario, sessioni, argomenti, imp: impostazioni }),
    [indice, oggi, aree, diario, sessioni, argomenti, impostazioni],
  );
  const sbloccati = new Map(traguardi.map((t) => [t.id, t]));
  const areaDi = new Map(aree.map((a) => [a.id, a]));
  const presi = stato.filter((t) => sbloccati.has(t.id)).length;
  // Il prossimo più vicino: dà una direzione senza mettere fretta.
  const prossimo = stato
    .filter((t) => !sbloccati.has(t.id) && !t.raggiunto && t.attuale > 0 && t.obiettivo > 1)
    .sort((a, b) => b.attuale / b.obiettivo - a.attuale / a.obiettivo)[0];

  return (
    <div className="pb-8">
      <Intestazione titolo="Traguardi" sotto={`${presi} di ${stato.length}`} indietro={() => naviga('/altro')} />
      <div className="space-y-6 px-4">
        {prossimo && (
          <section className="flex items-center gap-4 rounded-[var(--radius-gruppo)] bg-superficie p-4" aria-label="Il prossimo traguardo">
            <Medaglia t={prossimo} presa={false} area={prossimo.areaId ? areaDi.get(prossimo.areaId) : undefined} grande />
            <div className="min-w-0 flex-1">
              <p className="text-[13.5px] text-tenue">Il prossimo</p>
              <p className="text-[17px] leading-tight font-bold">{prossimo.titolo}</p>
              <div className="mt-2 flex items-center gap-3">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-superficie-2">
                  <div className="h-full rounded-full bg-inchiostro" style={{ width: `${(prossimo.attuale / prossimo.obiettivo) * 100}%` }} />
                </div>
                <span className="text-[14px] font-semibold tabular-nums">
                  {prossimo.attuale}/{prossimo.obiettivo}
                </span>
              </div>
            </div>
          </section>
        )}
        {ORDINE.map((g) => {
          const lista = stato.filter((t) => t.gruppo === g);
          if (lista.length === 0) return null;
          return (
            <section key={g}>
              <h2 className="mb-2 px-1 text-[15px] font-semibold text-tenue">{NOMI_GRUPPI[g]}</h2>
              <ul className="divide-y divide-filo overflow-hidden rounded-[var(--radius-gruppo)] bg-superficie">
                {lista.map((t) => {
                  const s = sbloccati.get(t.id);
                  return (
                    <li key={t.id} className="flex items-center gap-3.5 px-4 py-3">
                      <Medaglia t={t} presa={!!s} area={t.areaId ? areaDi.get(t.areaId) : undefined} />
                      <div className="min-w-0 flex-1">
                        <p className={`text-[15.5px] leading-tight font-semibold ${s ? '' : 'text-tenue'}`}>{t.titolo}</p>
                        <p className="mt-0.5 text-[13.5px] leading-snug text-tenue">{t.descrizione}</p>
                        {s ? (
                          <p className="mt-1 text-[13px] font-semibold">
                            {format(giornoADate(s.giorno), 'd MMMM yyyy', { locale: it })}
                            {s.demo ? ' · demo' : ''}
                          </p>
                        ) : (
                          t.obiettivo > 1 && (
                            <div className="mt-1.5 flex items-center gap-2" aria-label={`${t.attuale} su ${t.obiettivo}`}>
                              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-superficie-2">
                                <span className="block h-full rounded-full bg-inchiostro/70" style={{ width: `${(t.attuale / t.obiettivo) * 100}%` }} />
                              </span>
                              <span className="text-[12.5px] text-tenue tabular-nums">
                                {t.attuale}/{t.obiettivo}
                              </span>
                            </div>
                          )
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
        <p className="px-2 text-center text-[13px] leading-snug text-tenue">Ogni traguardo resta tuo anche se poi la serie si interrompe.</p>
      </div>
    </div>
  );
}
