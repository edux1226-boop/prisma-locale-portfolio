/**
 * Grafici disegnati a mano in SVG. Regole comuni: segni sottili, griglia a filo, un solo
 * colore (inchiostro) salvo le aree, che hanno il loro. Ogni grafico ha la sua tabella
 * ("Mostra i dati") e il tooltip risponde a tocco, puntatore e tastiera.
 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

export function useLarghezza<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setW(el.clientWidth);
    const ro = new ResizeObserver(([e]) => e && setW(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

/** Tabella equivalente: il grafico non è mai l'unico modo di leggere un valore. */
export function TabellaDati({ titolo, colonne, righe }: { titolo: string; colonne: string[]; righe: Array<Array<string | number>> }) {
  return (
    <details className="mt-2 text-[14px]">
      <summary className="inline-flex min-h-11 cursor-pointer items-center rounded-xl px-1 font-semibold text-tenue">Mostra i dati</summary>
      <div className="max-h-72 overflow-auto">
        <table className="w-full tabular-nums">
          <caption className="sr-only">{titolo}</caption>
          <thead>
            <tr className="text-left text-tenue">
              {colonne.map((c, i) => (
                <th key={c} scope="col" className={`py-1.5 font-semibold ${i > 0 ? 'text-right' : ''}`}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-filo/70">
            {righe.map((r, i) => (
              <tr key={i}>
                {r.map((c, j) => (
                  <td key={j} className={`py-1.5 ${j > 0 ? 'text-right' : ''}`}>
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

export function Fumetto({ x, larghezza, children }: { x: number; larghezza: number; children: ReactNode }) {
  const W = 168;
  const left = Math.max(0, Math.min(larghezza - W, x - W / 2));
  return (
    <div
      className="pointer-events-none absolute top-0 z-10 rounded-xl bg-inchiostro px-3 py-2 text-[13px] leading-snug text-fondo shadow-lg"
      style={{ left, width: W }}
      role="status"
      aria-live="polite"
    >
      {children}
    </div>
  );
}

/** Indice selezionato da puntatore e frecce; si azzera uscendo. */
export function useSelezione(n: number, xDi: (i: number) => number, indiceDaX: (x: number) => number) {
  const [sel, setSel] = useState<number | null>(null);
  const daEvento = (e: React.PointerEvent<SVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const i = indiceDaX(e.clientX - r.left);
    setSel(Math.max(0, Math.min(n - 1, i)));
  };
  return {
    sel,
    x: sel === null ? 0 : xDi(sel),
    handlers: {
      onPointerMove: daEvento,
      onPointerDown: daEvento,
      onPointerLeave: (e: React.PointerEvent) => e.pointerType === 'mouse' && setSel(null),
      onKeyDown: (e: React.KeyboardEvent) => {
        if (e.key === 'ArrowRight') setSel((s) => Math.min(n - 1, (s ?? -1) + 1));
        else if (e.key === 'ArrowLeft') setSel((s) => Math.max(0, (s ?? n) - 1));
        else if (e.key === 'Escape') setSel(null);
        else return;
        e.preventDefault();
      },
      onBlur: () => setSel(null),
      tabIndex: 0,
    },
  };
}

/* ------------------------------------------------------------------ */
/* Andamento                                                           */
/* ------------------------------------------------------------------ */

export interface PuntoAndamento {
  etichetta: string;
  /** Etichetta breve per l'asse. */
  breve: string;
  valore: number | null;
  /** Linea di tendenza (media mobile), se c'è. */
  media?: number | null;
  dettaglio?: string;
}

/**
 * Percentuale nel tempo. Con `colonne` ogni punto è una colonna leggera e la linea è la
 * media mobile; altrimenti una linea con i punti.
 */
export function GraficoAndamento({ punti, colonne, descrizione }: { punti: PuntoAndamento[]; colonne: boolean; descrizione: string }) {
  const [ref, W] = useLarghezza<HTMLDivElement>();
  const H = 168;
  const sx = 34;
  const dx = 8;
  const top = 10;
  const bottom = H - 24;
  const n = punti.length;
  const passo = n > 1 ? (W - sx - dx) / (colonne ? n : n - 1) : 0;
  const xDi = (i: number) => (colonne ? sx + passo * (i + 0.5) : sx + passo * i);
  const yDi = (v: number) => bottom - (v / 100) * (bottom - top);
  const s = useSelezione(n, xDi, (x) => Math.round(colonne ? (x - sx) / passo - 0.5 : (x - sx) / passo));

  const linea = (valori: Array<number | null | undefined>) => {
    let d = '';
    let aperta = false;
    valori.forEach((v, i) => {
      if (v === null || v === undefined) {
        aperta = false;
        return;
      }
      d += `${aperta ? 'L' : 'M'}${xDi(i).toFixed(1)},${yDi(v).toFixed(1)}`;
      aperta = true;
    });
    return d;
  };
  const etichette = n <= 1 ? [0] : [0, Math.floor((n - 1) / 2), n - 1];
  const larg = Math.max(2, Math.min(24, passo - 2));
  const p = s.sel === null ? null : punti[s.sel];

  return (
    <div ref={ref} className="relative">
      {W > 0 && (
        <svg
          width={W}
          height={H}
          role="img"
          aria-label={descrizione}
          className="block touch-pan-y outline-none focus-visible:rounded-lg focus-visible:outline-2 focus-visible:outline-inchiostro"
          {...s.handlers}
        >
          {[0, 50, 100].map((v) => (
            <g key={v}>
              <line x1={sx} x2={W - dx} y1={yDi(v)} y2={yDi(v)} stroke="var(--filo)" strokeWidth={1} />
              <text x={sx - 6} y={yDi(v) + 4} textAnchor="end" className="fill-tenue text-[11px] tabular-nums">
                {v}%
              </text>
            </g>
          ))}
          {colonne &&
            punti.map((pt, i) =>
              pt.valore === null ? null : (
                <path
                  key={i}
                  d={barra(xDi(i) - larg / 2, yDi(pt.valore), larg, bottom - yDi(pt.valore))}
                  fill={s.sel === i ? 'color-mix(in oklab, var(--inchiostro) 45%, var(--superficie))' : 'color-mix(in oklab, var(--inchiostro) 16%, var(--superficie))'}
                />
              ),
            )}
          <path d={linea(colonne ? punti.map((pt) => pt.media) : punti.map((pt) => pt.valore))} fill="none" stroke="var(--inchiostro)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          {!colonne &&
            punti.map((pt, i) =>
              pt.valore === null ? null : <circle key={i} cx={xDi(i)} cy={yDi(pt.valore)} r={s.sel === i ? 5 : 3.5} fill="var(--inchiostro)" stroke="var(--superficie)" strokeWidth={2} />,
            )}
          {p && <line x1={s.x} x2={s.x} y1={top} y2={bottom} stroke="var(--tenue)" strokeWidth={1} />}
          {etichette.map((i) => (
            <text key={i} x={Math.max(sx, Math.min(W - dx, xDi(i)))} y={H - 6} textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'} className="fill-tenue text-[11px]">
              {punti[i]?.breve}
            </text>
          ))}
        </svg>
      )}
      {p && (
        <Fumetto x={s.x} larghezza={W}>
          <span className="block text-[15px] font-bold">{p.valore === null ? 'Niente in programma' : `${Math.round(p.valore)}%`}</span>
          <span className="block opacity-80">{p.etichetta}</span>
          {colonne && p.media !== null && p.media !== undefined && <span className="block opacity-80">media 7 giorni: {Math.round(p.media)}%</span>}
          {p.dettaglio && <span className="block opacity-80">{p.dettaglio}</span>}
        </Fumetto>
      )}
    </div>
  );
}

/** Rettangolo con gli angoli arrotondati solo in cima (data-end), quadrato sulla base. */
function barra(x: number, y: number, w: number, h: number): string {
  if (h <= 0) return '';
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

/* ------------------------------------------------------------------ */
/* Colonne (giorni della settimana, ore)                               */
/* ------------------------------------------------------------------ */

export function GraficoColonne({
  valori,
  etichette,
  mostraEtichetta,
  evidenzia,
  formato,
  dettaglio,
  descrizione,
  altezza = 120,
}: {
  valori: Array<number | null>;
  etichette: string[];
  /** Quali etichette dell'asse mostrare (le altre restano nel tooltip). */
  mostraEtichetta?: (i: number) => boolean;
  evidenzia: Set<number>;
  formato: (v: number) => string;
  dettaglio: (i: number) => string;
  descrizione: string;
  altezza?: number;
}) {
  const [ref, W] = useLarghezza<HTMLDivElement>();
  const H = altezza;
  const top = 18;
  const bottom = H - 22;
  const n = valori.length;
  const max = Math.max(1e-9, ...valori.map((v) => v ?? 0));
  const passo = n > 0 ? W / n : 0;
  const larg = Math.max(3, Math.min(24, passo - 4));
  const xDi = (i: number) => passo * (i + 0.5);
  const s = useSelezione(n, xDi, (x) => Math.floor(x / passo));
  const scala = (v: number) => ((bottom - top) * v) / max;

  return (
    <div ref={ref} className="relative">
      {W > 0 && (
        <svg width={W} height={H} role="img" aria-label={descrizione} className="block touch-pan-y outline-none focus-visible:rounded-lg focus-visible:outline-2 focus-visible:outline-inchiostro" {...s.handlers}>
          <line x1={0} x2={W} y1={bottom} y2={bottom} stroke="var(--filo)" strokeWidth={1} />
          {valori.map((v, i) => {
            const on = evidenzia.has(i);
            const h = v === null ? 0 : Math.max(v > 0 ? 2 : 0, scala(v));
            return (
              <g key={i}>
                <path
                  d={barra(xDi(i) - larg / 2, bottom - h, larg, h)}
                  fill={on || s.sel === i ? 'var(--inchiostro)' : 'color-mix(in oklab, var(--inchiostro) 22%, var(--superficie))'}
                />
                {on && v !== null && (
                  <text x={xDi(i)} y={bottom - h - 5} textAnchor="middle" className="fill-inchiostro text-[11.5px] font-semibold tabular-nums">
                    {formato(v)}
                  </text>
                )}
                {(mostraEtichetta?.(i) ?? true) && (
                  <text x={xDi(i)} y={H - 6} textAnchor="middle" className="fill-tenue text-[11px]">
                    {etichette[i]}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      )}
      {s.sel !== null && (
        <Fumetto x={s.x} larghezza={W}>
          {dettaglio(s.sel)}
        </Fumetto>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Heatmap dell'anno                                                   */
/* ------------------------------------------------------------------ */

export interface CellaMappa {
  giorno: string;
  livello: 0 | 1 | 2 | 3 | 4;
  fuori: boolean;
  testo: string;
}

/** Colonne = settimane, righe = giorni. Scorre in orizzontale e parte dal mese corrente. */
export function MappaAnno({
  colonne,
  mesi,
  giorniRiga,
  selezionato,
  onSeleziona,
  descrizione,
}: {
  colonne: Array<Array<CellaMappa | null>>;
  mesi: Array<{ colonna: number; nome: string }>;
  giorniRiga: string[];
  selezionato: string | null;
  onSeleziona: (g: string) => void;
  descrizione: string;
}) {
  const scorri = useRef<HTMLDivElement>(null);
  const C = 14;
  const G = 3;
  const sinistra = 26;
  const larghezza = sinistra + colonne.length * (C + G);
  const ultimaAttiva = colonne.findLastIndex((c) => c.some((x) => x && !x.fuori));

  useEffect(() => {
    const el = scorri.current;
    if (!el) return;
    el.scrollLeft = Math.max(0, sinistra + (ultimaAttiva + 1) * (C + G) - el.clientWidth + 12);
  }, [ultimaAttiva, colonne.length]);

  return (
    <div ref={scorri} className="scorri-nascosto -mx-4 overflow-x-auto px-4" role="group" aria-label={descrizione}>
      <div style={{ width: larghezza }} className="relative pt-5">
        {mesi.map((m) => (
          <span key={m.colonna} className="absolute top-0 text-[11px] text-tenue" style={{ left: sinistra + m.colonna * (C + G) }}>
            {m.nome}
          </span>
        ))}
        <div className="flex" style={{ gap: G }}>
          <div className="flex flex-col text-[10.5px] text-tenue" style={{ width: sinistra - G, gap: G }} aria-hidden="true">
            {giorniRiga.map((g, i) => (
              <span key={i} style={{ height: C, lineHeight: `${C}px` }}>
                {i % 2 === 0 ? g : ''}
              </span>
            ))}
          </div>
          {colonne.map((col, ci) => (
            <div key={ci} className="flex flex-col" style={{ gap: G }}>
              {col.map((c, ri) =>
                c ? (
                  <button
                    key={c.giorno}
                    type="button"
                    disabled={c.fuori}
                    aria-label={c.testo}
                    aria-pressed={selezionato === c.giorno}
                    onClick={() => onSeleziona(c.giorno)}
                    className={`cella-giorno block rounded-[4px] ${c.fuori ? 'opacity-35' : ''} ${selezionato === c.giorno ? 'outline-2 outline-offset-1 outline-inchiostro' : ''}`}
                    style={{ width: C, height: C }}
                    data-livello={c.livello}
                  />
                ) : (
                  <span key={`v${ri}`} style={{ width: C, height: C }} aria-hidden="true" />
                ),
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Barra orizzontale sottile, per le righe delle aree e dei task. */
export function Barra({ frazione, colore = 'var(--inchiostro)', etichetta }: { frazione: number; colore?: string; etichetta: string }) {
  return (
    <div className="h-2 overflow-hidden rounded-full bg-superficie-2" role="img" aria-label={etichetta}>
      <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${Math.max(0, Math.min(1, frazione)) * 100}%`, background: colore }} />
    </div>
  );
}
