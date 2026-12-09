import { useMemo } from 'react';
import { useDati } from '../../data/RepoProvider';
import { riepilogoAnno, riepilogoMese, type Riepilogo } from '../../domain/riepilogo';
import { Icona } from '../../ui/Icona';

/** Card con il riepilogo del mese (o dell'anno, a gennaio). `idMese` = "mese:YYYY-MM". */
export function CardRiepilogo({ idMese, onChiudi }: { idMese: string; onChiudi?: () => void }) {
  const { indice, oggi, aree } = useDati();
  const mese = idMese.replace('mese:', '');
  const r = useMemo<{ mese: Riepilogo; anno?: Riepilogo }>(() => {
    const m = riepilogoMese(indice, `${mese}-01`, oggi, aree);
    const anno = mese.endsWith('-12') ? riepilogoAnno(indice, Number(mese.slice(0, 4)), oggi, aree) : undefined;
    return { mese: m, anno };
  }, [indice, mese, oggi, aree]);
  return (
    <div className="space-y-3">
      {r.anno && !r.anno.vuoto && <Scheda r={r.anno} onChiudi={onChiudi} anno />}
      <Scheda r={r.mese} onChiudi={r.anno && !r.anno.vuoto ? undefined : onChiudi} />
    </div>
  );
}

export function Scheda({ r, onChiudi, anno }: { r: Riepilogo; onChiudi?: () => void; anno?: boolean }) {
  return (
    <article className="relative overflow-hidden rounded-[var(--radius-gruppo)] bg-superficie p-5">
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-1.5"
        style={{ background: 'linear-gradient(90deg, var(--indaco), var(--viola), var(--corallo), var(--ambra), var(--rosa), var(--ottanio))' }}
      />
      <div className="flex items-start gap-2">
        <div className="flex-1">
          <p className="text-[13.5px] font-medium text-tenue">{r.sottotitolo}</p>
          <h3 className="titolo-display mt-0.5 text-[26px]">{r.titolo}</h3>
        </div>
        {onChiudi && (
          <button type="button" onClick={onChiudi} aria-label="Chiudi il riepilogo" className="-mt-1 -mr-2 grid size-11 place-items-center rounded-full text-tenue active:bg-premuto">
            <Icona nome="chiudi" dimensione={18} />
          </button>
        )}
      </div>
      {!r.vuoto && (
        <dl className="mt-4 grid grid-cols-3 gap-2">
          <Numero valore={r.numeri.completati.toLocaleString('it-IT')} etichetta="task fatti" />
          <Numero valore={`${r.numeri.giorniAttivi}`} etichetta={`giorni attivi su ${r.numeri.giorniTotali}`} />
          <Numero valore={r.numeri.media === null ? '–' : `${Math.round(r.numeri.media)}%`} etichetta="media" />
        </dl>
      )}
      <ul className={`mt-4 space-y-2 text-[15.5px] leading-snug ${anno ? '' : ''}`}>
        {r.righe.map((riga, i) => (
          <li key={i} className={i === r.righe.length - 1 && !r.vuoto ? 'pt-1 font-semibold' : ''}>
            {riga}
          </li>
        ))}
      </ul>
    </article>
  );
}

function Numero({ valore, etichetta }: { valore: string; etichetta: string }) {
  return (
    <div className="rounded-2xl bg-superficie-2/70 px-3 py-2.5">
      <dd className="titolo-display text-[24px]">{valore}</dd>
      <dt className="mt-0.5 text-[12.5px] leading-tight text-tenue">{etichetta}</dt>
    </div>
  );
}
