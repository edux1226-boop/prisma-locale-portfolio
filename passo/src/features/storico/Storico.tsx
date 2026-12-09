import { format } from 'date-fns';
import { it } from 'date-fns/locale/it';
import { useMemo, useState } from 'react';
import { Route, Switch, useLocation } from 'wouter';
import { useDati } from '../../data/RepoProvider';
import {
  aggiungiGiorni,
  aggiungiMesi,
  fineMese,
  giornoADate,
  giornoSettimana,
  inizioMese,
  intervalloGiorni,
  isGiornoKey,
} from '../../domain/giorno';
import { calcolaGiorno } from '../../domain/piano';
import { statistichePeriodo } from '../../domain/statistiche';
import { Intestazione, PulsanteIcona } from '../../ui/base';
import { Icona } from '../../ui/Icona';
import { maiuscola } from '../oggi/Oggi';
import { DettaglioGiorno } from './DettaglioGiorno';
import { RicercaDiario } from './RicercaDiario';

const NOMI = ['lun', 'mar', 'mer', 'gio', 'ven', 'sab', 'dom'];

/** Livello di colore (0–5) dalla percentuale del giorno. */
export function livello(p: number | null): number {
  if (p === null) return 0;
  if (p >= 99.5) return 5;
  if (p >= 75) return 4;
  if (p >= 50) return 3;
  if (p >= 25) return 2;
  return 1;
}

export function Calendario({ mese, onGiorno }: { mese: string; onGiorno: (g: string) => void }) {
  const { indice, oggi, impostazioni, diario } = useDati();
  const primo = impostazioni.primoGiornoSettimana;
  const giorni = intervalloGiorni(inizioMese(mese), fineMese(mese));
  const vuote = (giornoSettimana(giorni[0]!) - primo + 7) % 7;
  const intestazioni = Array.from({ length: 7 }, (_, i) => NOMI[(primo - 1 + i) % 7]!);
  const conNota = new Set(diario.filter((d) => d.nota.trim()).map((d) => d.giorno));

  return (
    <div>
      <div className="grid grid-cols-7 gap-1.5 px-1 pb-1.5 text-center text-[12.5px] font-semibold text-tenue" aria-hidden="true">
        {intestazioni.map((n) => (
          <span key={n}>{n}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1.5" role="grid" aria-label={`Calendario di ${format(giornoADate(mese), 'MMMM yyyy', { locale: it })}`}>
        {Array.from({ length: vuote }, (_, i) => (
          <span key={`v${i}`} aria-hidden="true" />
        ))}
        {giorni.map((g) => {
          const futuro = g > oggi;
          const prima = !indice.primoGiorno || g < indice.primoGiorno;
          const gc = !futuro && !prima ? calcolaGiorno(indice, g) : null;
          const p = gc?.percentuale ?? null;
          const l = livello(p);
          const numero = Number(g.slice(8));
          const etichetta = `${format(giornoADate(g), 'EEEE d MMMM', { locale: it })}: ${
            futuro ? 'in futuro' : gc?.pausa ? 'giorno di pausa' : p === null ? 'niente in programma' : `${Math.round(p)}% completato`
          }${gc?.minimo ? ', giorno minimo' : ''}${conNota.has(g) ? ', con nota' : ''}`;
          return (
            <button
              key={g}
              type="button"
              role="gridcell"
              aria-label={etichetta}
              aria-current={g === oggi ? 'date' : undefined}
              disabled={futuro}
              onClick={() => onGiorno(g)}
              className={`cella-giorno relative grid aspect-square place-items-center rounded-[12px] text-[15px] font-semibold transition-transform active:scale-95 disabled:active:scale-100 ${
                g === oggi ? 'ring-2 ring-inchiostro ring-offset-2 ring-offset-fondo' : ''
              } ${gc?.pausa ? 'border-[1.5px] border-dashed border-filo' : ''}`}
              data-livello={futuro || prima ? 'vuoto' : gc?.pausa ? 'pausa' : l}
            >
              {numero}
              <span className="absolute bottom-1 left-1/2 flex -translate-x-1/2 gap-0.5" aria-hidden="true">
                {gc?.minimo && <span className="size-1 rounded-full bg-current opacity-80" />}
                {conNota.has(g) && <span className="h-1 w-2 rounded-full bg-current opacity-60" />}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Legenda() {
  return (
    <div className="flex items-center gap-2 text-[12.5px] text-tenue" aria-hidden="true">
      <span>0%</span>
      {[1, 2, 3, 4, 5].map((l) => (
        <span key={l} className="cella-giorno size-4 rounded-[5px]" data-livello={l} />
      ))}
      <span>100%</span>
      <span className="ml-auto flex items-center gap-1">
        <span className="size-1.5 rounded-full bg-tenue" /> minimo
      </span>
      <span className="flex items-center gap-1">
        <span className="h-1.5 w-3 rounded-full bg-tenue" /> nota
      </span>
    </div>
  );
}

function Mese() {
  const { oggi, indice } = useDati();
  const [, naviga] = useLocation();
  const [mese, setMese] = useState(() => {
    const salvato = sessionStorage.getItem('passo:mese-storico');
    return salvato && isGiornoKey(salvato) ? salvato : inizioMese(oggi);
  });
  const cambia = (m: string) => {
    setMese(m);
    sessionStorage.setItem('passo:mese-storico', m);
  };
  const stat = useMemo(() => statistichePeriodo(indice, { da: mese, a: fineMese(mese) }, {}, oggi), [indice, mese, oggi]);
  const corrente = mese === inizioMese(oggi);
  const primoMese = indice.primoGiorno ? inizioMese(indice.primoGiorno) : inizioMese(oggi);

  return (
    <div>
      <Intestazione titolo="Storico" sotto="Ogni giorno resta qui, per sempre." />
      <div className="px-4">
        <RicercaDiario />
        <section className="mt-4 rounded-[var(--radius-gruppo)] bg-superficie p-4">
          <div className="mb-3 flex items-center gap-1">
            <h2 className="flex-1 text-[20px] font-bold tracking-tight">{maiuscola(format(giornoADate(mese), 'MMMM yyyy', { locale: it }))}</h2>
            {!corrente && (
              <button type="button" onClick={() => cambia(inizioMese(oggi))} className="min-h-11 rounded-xl px-3 text-[14px] font-semibold text-tenue active:bg-premuto">
                Oggi
              </button>
            )}
            <PulsanteIcona icona="sinistra" etichetta="Mese precedente" onClick={() => cambia(aggiungiMesi(mese, -1))} disabled={mese <= primoMese} className="disabled:opacity-30" />
            <PulsanteIcona icona="destra" etichetta="Mese successivo" onClick={() => cambia(aggiungiMesi(mese, 1))} disabled={corrente} className="disabled:opacity-30" />
          </div>
          <Calendario mese={mese} onGiorno={(g) => naviga(`/storico/${g}`)} />
          <div className="mt-4">
            <Legenda />
          </div>
        </section>
        {stat.giorniConDati > 0 && (
          <dl className="mt-3 grid grid-cols-3 gap-2">
            <Dato valore={stat.percentualeMedia === null ? '–' : `${Math.round(stat.percentualeMedia)}%`} etichetta="media del mese" />
            <Dato valore={String(stat.completati)} etichetta="task fatti" />
            <Dato valore={String(stat.giorniAttivi)} etichetta="giorni attivi" />
          </dl>
        )}
        <button
          type="button"
          onClick={() => naviga(`/storico/${aggiungiGiorni(oggi, -1)}`)}
          className="mt-3 flex min-h-14 w-full items-center gap-3 rounded-[var(--radius-gruppo)] bg-superficie px-4 text-left active:bg-premuto"
        >
          <Icona nome="annulla" className="text-tenue" />
          <span className="flex-1">
            <span className="block text-[15.5px] font-semibold">Hai dimenticato qualcosa ieri?</span>
            <span className="text-[13.5px] text-tenue">Apri il giorno e registralo a posteriori</span>
          </span>
          <Icona nome="destra" dimensione={18} className="text-tenue" />
        </button>
      </div>
    </div>
  );
}

function Dato({ valore, etichetta }: { valore: string; etichetta: string }) {
  return (
    <div className="rounded-2xl bg-superficie px-3 py-3">
      <dd className="titolo-display text-[24px]">{valore}</dd>
      <dt className="text-[12.5px] text-tenue">{etichetta}</dt>
    </div>
  );
}

export default function Storico() {
  return (
    <Switch>
      <Route path="/storico/:giorno">{(p) => (isGiornoKey(p.giorno) ? <DettaglioGiorno giorno={p.giorno} /> : <Mese />)}</Route>
      <Route component={Mese} />
    </Switch>
  );
}
