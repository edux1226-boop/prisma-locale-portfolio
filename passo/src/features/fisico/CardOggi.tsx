import { useDati } from '../../data/RepoProvider';
import { obiettivi, pesoAttuale, totali } from '../../domain/fisico/nutrizione';
import { giornoDiAllenamento, prossimaSeduta } from '../../domain/fisico/scheda';
import { Icona } from '../../ui/Icona';
import { useFisico, usePosizione } from './dati';
import { qui } from '../../app/percorso';

/** In Oggi: la seduta del giorno e le proteine, con un tocco per andarci. */
export function CardFisicoOggi() {
  const { oggi, impostazioni } = useDati();
  const fisico = useFisico();
  const pos = usePosizione(fisico?.scheda, oggi);
  if (!fisico?.scheda || !pos || pos.finita || pos.nonIniziata) return null;
  const sc = fisico.scheda;
  const mie = fisico.allenamenti.filter((a) => a.schedaId === sc.id);
  const inCorso = mie.find((a) => !a.finitoIl);
  const fatta = mie.some((a) => a.finitoIl && a.giorno === oggi);
  const prossima = prossimaSeduta(sc, mie);
  const allenamento = giornoDiAllenamento(sc, oggi);

  const profilo = impostazioni.fisico;
  const ob = profilo ? obiettivi(profilo, pos.fase, pesoAttuale(fisico.corpo, oggi, profilo)) : null;
  const prot = totali(fisico.alimentazione.find((g) => g.giorno === oggi)).proteine;

  const riga = inCorso
    ? { titolo: 'Seduta in corso', sotto: 'Tocca per riprendere', href: `/fisico/seduta/${inCorso.id}` }
    : allenamento && !fatta
      ? { titolo: `Seduta ${prossima.sigla} · ${prossima.titolo}`, sotto: `Settimana ${pos.settimana} · ${pos.blocco.nome.toLowerCase()}`, href: '/fisico' }
      : null;

  if (!riga && !ob) return null;
  return (
    <section className="overflow-hidden rounded-[var(--radius-gruppo)] bg-superficie" aria-label="Fisico">
      {riga && (
        <a href={qui(riga.href)} className="flex min-h-14 items-center gap-3 px-4 py-3 active:bg-premuto">
          <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-superficie-2" aria-hidden="true">
            <Icona nome="manubrio" dimensione={20} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15.5px] font-semibold">{riga.titolo}</span>
            <span className="block text-[13.5px] text-tenue">{riga.sotto}</span>
          </span>
          <Icona nome="destra" dimensione={18} className="text-tenue" />
        </a>
      )}
      {ob && (
        <a href={qui('/fisico/alimentazione')} className={`flex min-h-13 items-center gap-3 px-4 py-2.5 active:bg-premuto ${riga ? 'border-t border-filo/70' : ''}`}>
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline justify-between text-[14.5px]">
              <span className="font-semibold">Proteine</span>
              <span className="text-tenue tabular-nums">
                {prot} di {ob.proteine} g
              </span>
            </span>
            <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-superficie-2" aria-hidden="true">
              <span className={`block h-full rounded-full ${prot >= ob.proteine ? 'bg-[var(--salvia)]' : 'bg-inchiostro'}`} style={{ width: `${Math.min(100, (prot / ob.proteine) * 100)}%` }} />
            </span>
          </span>
          <Icona nome="destra" dimensione={18} className="text-tenue" />
        </a>
      )}
    </section>
  );
}
