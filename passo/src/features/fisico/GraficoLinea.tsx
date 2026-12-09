import { format } from 'date-fns';
import { it } from 'date-fns/locale/it';
import { differenzaGiorni, giornoADate, type GiornoKey } from '../../domain/giorno';
import { Fumetto, TabellaDati, useLarghezza, useSelezione } from '../statistiche/grafici';

export interface PuntoLinea {
  giorno: GiornoKey;
  valore: number;
  /** Linea di tendenza (es. media di 7 giorni). Senza, la linea unisce i valori. */
  media?: number;
  dettaglio?: string;
}

const num = (n: number, dec = 1) => n.toLocaleString('it-IT', { maximumFractionDigits: dec });

/** Una serie nel tempo, asse x proporzionale alle date. Punti leggeri, linea di tendenza a 2px. */
export function GraficoLinea({ punti, unita, descrizione, titoloTabella, decimali = 1 }: { punti: PuntoLinea[]; unita: string; descrizione: string; titoloTabella: string; decimali?: number }) {
  const [ref, W] = useLarghezza<HTMLDivElement>();
  const H = 176;
  const sx = 40;
  const dx = 10;
  const top = 12;
  const bottom = H - 24;
  const n = punti.length;
  const primo = punti[0]?.giorno;
  const ultimo = punti[n - 1]?.giorno;
  const span = primo && ultimo ? Math.max(1, differenzaGiorni(primo, ultimo)) : 1;
  const xDi = (i: number) => (n <= 1 ? (sx + W - dx) / 2 : sx + ((W - sx - dx) * differenzaGiorni(primo!, punti[i]!.giorno)) / span);
  const valori = punti.flatMap((p) => (p.media !== undefined ? [p.valore, p.media] : [p.valore]));
  const minV = valori.length ? Math.min(...valori) : 0;
  const maxV = valori.length ? Math.max(...valori) : 1;
  const pad = Math.max((maxV - minV) * 0.15, 0.5);
  const y0 = minV - pad;
  const y1 = maxV + pad;
  const yDi = (v: number) => bottom - ((v - y0) / (y1 - y0)) * (bottom - top);
  const indiceDaX = (x: number) => {
    let best = 0;
    for (let i = 1; i < n; i++) if (Math.abs(xDi(i) - x) < Math.abs(xDi(best) - x)) best = i;
    return best;
  };
  const s = useSelezione(n, xDi, indiceDaX);
  const conMedia = punti.some((p) => p.media !== undefined);
  const linea = punti
    .map((p, i) => ({ i, v: conMedia ? p.media : p.valore }))
    .filter((x): x is { i: number; v: number } => x.v !== undefined)
    .map((x, k) => `${k ? 'L' : 'M'}${xDi(x.i).toFixed(1)},${yDi(x.v).toFixed(1)}`)
    .join('');
  const tacche = [y0 + (y1 - y0) * 0.15, (y0 + y1) / 2, y1 - (y1 - y0) * 0.15];
  const p = s.sel === null ? null : punti[s.sel];
  const breve = (g: GiornoKey) => format(giornoADate(g), 'd MMM', { locale: it });

  return (
    <div>
      <div ref={ref} className="relative">
        {W > 0 && n > 0 && (
          <svg
            width={W}
            height={H}
            role="img"
            aria-label={descrizione}
            className="block touch-pan-y outline-none focus-visible:rounded-lg focus-visible:outline-2 focus-visible:outline-inchiostro"
            {...s.handlers}
          >
            {tacche.map((v) => (
              <g key={v}>
                <line x1={sx} x2={W - dx} y1={yDi(v)} y2={yDi(v)} stroke="var(--filo)" strokeWidth={1} />
                <text x={sx - 6} y={yDi(v) + 4} textAnchor="end" className="fill-tenue text-[11px] tabular-nums">
                  {num(v, v >= 100 ? 0 : 1)}
                </text>
              </g>
            ))}
            {conMedia &&
              punti.map((pt, i) => (
                <circle key={`v${i}`} cx={xDi(i)} cy={yDi(pt.valore)} r={s.sel === i ? 4.5 : 3} fill="color-mix(in oklab, var(--inchiostro) 30%, var(--superficie))" />
              ))}
            <path d={linea} fill="none" stroke="var(--inchiostro)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            {!conMedia &&
              punti.map((pt, i) => <circle key={i} cx={xDi(i)} cy={yDi(pt.valore)} r={s.sel === i ? 5 : 4} fill="var(--inchiostro)" stroke="var(--superficie)" strokeWidth={2} />)}
            {p && <line x1={s.x} x2={s.x} y1={top} y2={bottom} stroke="var(--tenue)" strokeWidth={1} />}
            {primo && (
              <text x={sx} y={H - 6} className="fill-tenue text-[11px]">
                {breve(primo)}
              </text>
            )}
            {ultimo && n > 1 && (
              <text x={W - dx} y={H - 6} textAnchor="end" className="fill-tenue text-[11px]">
                {breve(ultimo)}
              </text>
            )}
          </svg>
        )}
        {p && (
          <Fumetto x={s.x} larghezza={W}>
            <span className="block text-[15px] font-bold">
              {num(p.valore, decimali)} {unita}
            </span>
            <span className="block opacity-80">{format(giornoADate(p.giorno), 'EEEE d MMMM', { locale: it })}</span>
            {p.media !== undefined && (
              <span className="block opacity-80">
                media 7 giorni: {num(p.media, decimali)} {unita}
              </span>
            )}
            {p.dettaglio && <span className="block opacity-80">{p.dettaglio}</span>}
          </Fumetto>
        )}
      </div>
      <TabellaDati
        titolo={titoloTabella}
        colonne={conMedia ? ['Giorno', unita, 'Media 7 giorni'] : ['Giorno', unita, 'Dettaglio']}
        righe={[...punti].reverse().map((pt) => [breve(pt.giorno), num(pt.valore, decimali), conMedia ? (pt.media === undefined ? '–' : num(pt.media, decimali)) : (pt.dettaglio ?? '')])}
      />
    </div>
  );
}
