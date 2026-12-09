import { useMemo } from 'react';
import { useDati, useRepo } from '../../data/RepoProvider';
import { FRASI, fraseDelGiorno } from '../../domain/frasi';
import type { Frase } from '../../domain/tipi';
import { Icona } from '../../ui/Icona';
import { vibra } from '../../ui/feedback';

export function useFrasi(): Frase[] {
  const { frasiMie } = useDati();
  return useMemo(() => [...FRASI, ...frasiMie.map((f) => ({ id: f.id, testo: f.testo, autore: f.autore, tema: f.tema }))], [frasiMie]);
}

export function FraseGiorno() {
  const repo = useRepo();
  const { oggi, impostazioni, preferite } = useDati();
  const frasi = useFrasi();
  const scarto = impostazioni.fraseCambiata?.giorno === oggi ? impostazioni.fraseCambiata.indice : 0;
  const frase = fraseDelGiorno(oggi, frasi, scarto);
  if (!frase) return null;
  const preferita = preferite.some((p) => p.fraseId === frase.id);

  return (
    <figure className="relative rounded-[var(--radius-gruppo)] bg-superficie px-5 pt-4 pb-2">
      <blockquote className="text-[18px] leading-[1.38] font-medium tracking-[-0.01em] text-pretty">{frase.testo}</blockquote>
      <div className="mt-1 flex items-center gap-1">
        <figcaption className="min-w-0 flex-1 py-2 text-[13.5px] leading-snug text-tenue">
          {frase.autore ? (
            <>
              <span className="font-semibold text-inchiostro/80">{frase.autore}</span>
              {frase.fonte && <span className="block">{frase.fonte}</span>}
            </>
          ) : (
            'Frase del giorno'
          )}
        </figcaption>
        <button
          type="button"
          aria-label={preferita ? 'Togli dalle preferite' : 'Salva tra le preferite'}
          aria-pressed={preferita}
          onClick={() => {
            vibra();
            void repo.impostaPreferita(frase.id, !preferita);
          }}
          className={`grid size-11 place-items-center rounded-full active:bg-premuto ${preferita ? 'text-[var(--rosa)]' : 'text-tenue'}`}
        >
          <Icona nome="cuore" dimensione={21} fill={preferita ? 'currentColor' : 'none'} />
        </button>
        <button
          type="button"
          aria-label="Cambia frase"
          onClick={() => void repo.salvaImpostazioni({ fraseCambiata: { giorno: oggi, indice: scarto + 1 } })}
          className="grid size-11 place-items-center rounded-full text-tenue active:bg-premuto"
        >
          <Icona nome="annulla" dimensione={20} className="-scale-x-100" />
        </button>
      </div>
    </figure>
  );
}
