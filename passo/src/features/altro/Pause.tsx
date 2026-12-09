import { format } from 'date-fns';
import { it } from 'date-fns/locale/it';
import { useState, type ReactNode } from 'react';
import { useLocation } from 'wouter';
import { useDati, useRepo } from '../../data/RepoProvider';
import { aggiungiGiorni, differenzaGiorni, giornoADate, type GiornoKey } from '../../domain/giorno';
import { GIORNI_RECUPERO_SERIE } from '../../domain/piano';
import { primaDelGiorno } from '../../domain/testo';
import type { Pausa } from '../../domain/tipi';
import { Intestazione, Pulsante, Vuoto } from '../../ui/base';
import { Foglio } from '../../ui/Foglio';
import { Icona } from '../../ui/Icona';
import { terminaPausa } from '../azioni';
import { EditorPausa } from './EditorPausa';

const f = (g: GiornoKey, fmt: string) => format(giornoADate(g), fmt, { locale: it });

export function descriviPausa(p: Pausa, oggi: GiornoKey): string {
  if (!p.al) {
    if (p.dal > oggi) return `dal ${f(p.dal, 'EEE d MMM')}, fino a quando riparti`;
    const giorno = differenzaGiorni(p.dal, oggi) + 1;
    return p.dal === oggi
      ? 'da oggi, fino a quando riparti'
      : `${primaDelGiorno('dal', Number(p.dal.slice(8)))}${f(p.dal, 'd MMM')} · oggi è ${primaDelGiorno('il', giorno)}${giorno}° giorno`;
  }
  const giorni = differenzaGiorni(p.dal, p.al) + 1;
  const quando =
    p.dal === p.al ? f(p.dal, 'EEE d MMM yyyy') : p.dal.slice(0, 7) === p.al.slice(0, 7) ? `${f(p.dal, 'd')}–${f(p.al, 'd MMM yyyy')}` : `${f(p.dal, 'd MMM')} – ${f(p.al, 'd MMM yyyy')}`;
  return `${quando} · ${giorni} ${giorni === 1 ? 'giorno' : 'giorni'}`;
}

export default function Pause() {
  const repo = useRepo();
  const { pause, oggi } = useDati();
  const [, naviga] = useLocation();
  const [editor, setEditor] = useState<Pausa | 'nuova' | null>(null);
  const limite = aggiungiGiorni(oggi, -GIORNI_RECUPERO_SERIE);
  const ordinate = [...pause].sort((a, b) => b.dal.localeCompare(a.dal));
  const inCorso = ordinate.filter((p) => p.dal <= oggi && (!p.al || oggi <= p.al));
  const future = ordinate.filter((p) => p.dal > oggi).reverse();
  const passate = ordinate.filter((p) => !!p.al && p.al < oggi);
  // Modificabile se finisce dentro la finestra di recupero: prima di lì lo storico resta com'è.
  const modificabile = (p: Pausa) => !p.al || p.al >= limite;

  const matita = (p: Pausa) => (
    <button type="button" onClick={() => setEditor(p)} aria-label={`Modifica ${p.motivo || 'pausa'}`} className="grid size-11 shrink-0 place-items-center rounded-full text-tenue active:bg-premuto">
      <Icona nome="matita" dimensione={19} />
    </button>
  );

  const riga = (p: Pausa, azione?: ReactNode) => (
    <li key={p.id} className="flex min-h-16 items-center gap-3 px-4 py-2.5">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-superficie-2 text-tenue">
        <Icona nome="pausa" dimensione={18} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15.5px] font-semibold">{p.motivo || 'Pausa'}</span>
        <span className="block text-[13.5px] leading-snug text-tenue">
          {descriviPausa(p, oggi)}
          {p.demo ? ' · demo' : ''}
        </span>
      </span>
      {azione}
    </li>
  );

  const sezione = (titolo: string, lista: Pausa[], azione: (p: Pausa) => ReactNode, piede?: ReactNode) =>
    lista.length > 0 && (
      <section>
        <h2 className="mb-2 px-1 text-[15px] font-semibold text-tenue">{titolo}</h2>
        <ul className="divide-y divide-filo overflow-hidden rounded-[var(--radius-gruppo)] bg-superficie">{lista.map((p) => riga(p, azione(p)))}</ul>
        {piede}
      </section>
    );

  return (
    <div className="pb-8">
      <Intestazione titolo="Giorni di pausa" indietro={() => naviga('/altro')} />
      <div className="space-y-5 px-4">
        <p className="px-1 text-[15px] leading-relaxed text-tenue">
          Febbre, vacanza, settimana di esami: i giorni di pausa non contano nella percentuale e non rompono la serie. Quello che fai lo stesso resta nei totali.
        </p>
        {sezione('In corso', inCorso, (p) => (
          <span className="flex shrink-0 items-center gap-1">
            {matita(p)}
            <button type="button" onClick={() => void terminaPausa(repo, p, oggi)} className="min-h-11 rounded-xl bg-inchiostro px-3 text-[14px] font-semibold text-fondo active:opacity-80">
              Riparto oggi
            </button>
          </span>
        ))}
        <Pulsante pieno variante={inCorso.length > 0 ? 'secondario' : 'primario'} icona="piu" onClick={() => setEditor('nuova')}>
          {inCorso.length > 0 ? 'Programma un’altra pausa' : 'Nuova pausa'}
        </Pulsante>
        {sezione('In programma', future, matita)}
        {sezione(
          'Passate',
          passate,
          (p) => (modificabile(p) ? matita(p) : undefined),
          <p className="mt-2 px-1 text-[13px] leading-snug text-tenue">Le pause finite da più di {GIORNI_RECUPERO_SERIE} giorni restano come sono: lo storico non si riscrive.</p>,
        )}
        {pause.length === 0 && <Vuoto icona="🏖️" titolo="Nessuna pausa" testo="Quando ti serve fermarti, segnalo qui o da Oggi: la serie ti aspetta." />}
      </div>
      <Foglio aperto={!!editor} onChiudi={() => setEditor(null)} titolo={editor === 'nuova' ? 'Nuova pausa' : 'Modifica la pausa'}>
        {editor && <EditorPausa pausa={editor === 'nuova' ? undefined : editor} oggi={oggi} onChiudi={() => setEditor(null)} />}
      </Foglio>
    </div>
  );
}
