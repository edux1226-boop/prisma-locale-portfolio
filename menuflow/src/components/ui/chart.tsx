'use client';
import { useState } from 'react';

export type Series = { key: string; label: string; color: string };
export type Point = { label: string; full?: string; values: Record<string, number> };
export type Unit = 'money' | 'count';
const fmt = (n: number, unit: Unit, currency = 'EUR') =>
  unit === 'money' ? new Intl.NumberFormat('it-IT', { style: 'currency', currency, maximumFractionDigits: n % 100 ? 2 : 0 }).format(n / 100) : new Intl.NumberFormat('it-IT').format(n);

function niceMax(max: number, unit: Unit) {
  const scale = unit === 'money' ? 100 : 1;
  const v = Math.max(max / scale, unit === 'money' ? 10 : 4);
  const step = 10 ** Math.floor(Math.log10(v));
  const top = [1, 2, 2.5, 4, 5, 8, 10].map((m) => m * step).find((x) => x >= v && Number.isInteger(x / (unit === 'count' ? 1 : .5)))!;
  return top * scale;
}

/** Colonne, anche impilate. Dettaglio al passaggio, al tocco o da tastiera; la tabella contiene tutti i valori. */
export function Columns({ title, points, series, unit = 'count', currency, height = 220 }: { title: string; points: Point[]; series: Series[]; unit?: Unit; currency?: string; height?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const total = (p: Point) => series.reduce((s, k) => s + (p.values[k.key] ?? 0), 0);
  const top = niceMax(Math.max(0, ...points.map(total)), unit);
  const every = Math.ceil(points.length / 12);
  const at = hover == null ? null : points[hover];
  return (
    <figure>
      <figcaption className="mb-4 flex flex-wrap items-center justify-between gap-x-5 gap-y-2">
        <span className="text-lg font-semibold tracking-[-0.01em]">{title}</span>
        <span className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-soft">
          {series.length > 1 && series.map((s) => <span key={s.key} className="flex items-center gap-1.5"><i className="size-3 rounded-[3px]" style={{ background: s.color }} />{s.label}</span>)}
          <button className="underline underline-offset-4 hover:text-ink" onClick={() => setTable(!table)}>{table ? 'Vedi il grafico' : 'Vedi la tabella'}</button>
        </span>
      </figcaption>
      {table ? (
        <div className="max-h-72 overflow-auto">
          <table className="num w-full text-left text-sm"><thead className="text-soft"><tr><th className="py-1.5 font-medium">Periodo</th>{series.map((s) => <th key={s.key} className="py-1.5 text-right font-medium">{s.label}</th>)}</tr></thead>
            <tbody>{points.map((p, i) => <tr key={i} className="border-t border-line"><td className="py-1.5">{p.full ?? p.label}</td>{series.map((s) => <td key={s.key} className="py-1.5 text-right">{fmt(p.values[s.key] ?? 0, unit, currency)}</td>)}</tr>)}</tbody></table>
        </div>
      ) : (
        <div className="grid grid-cols-[auto_1fr] gap-x-3">
          <div className="num relative w-max text-right text-xs text-soft" style={{ height }}>
            <span className="invisible">{fmt(top, unit, currency)}</span>
            {[1, .5, 0].map((f) => <span key={f} className="absolute right-0 -translate-y-1/2" style={{ top: `${(1 - f) * 100}%` }}>{fmt(top * f, unit, currency)}</span>)}
          </div>
          <div className="relative" style={{ height }} onMouseLeave={() => setHover(null)}>
            {[1, .5, 0].map((f) => <i key={f} className="absolute inset-x-0 h-px bg-line" style={{ top: `${(1 - f) * 100}%` }} />)}
            <div className="absolute inset-0 flex">
              {points.map((p, i) => (
                <button key={i} onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} onClick={() => setHover(i)}
                  aria-label={`${p.full ?? p.label}: ${series.map((s) => `${s.label} ${fmt(p.values[s.key] ?? 0, unit, currency)}`).join(', ')}`}
                  className={`flex h-full min-w-0 flex-1 flex-col-reverse items-center gap-0.5 px-px ${hover === i ? 'bg-ink/6' : ''}`}>
                  {series.map((s, k) => {
                    const v = p.values[s.key] ?? 0;
                    const last = !series.slice(k + 1).some((x) => p.values[x.key]);
                    return v > 0 && <i key={s.key} className={`w-full max-w-6 ${last ? 'rounded-t-[4px]' : ''}`} style={{ height: `${Math.max(1, (v / top) * 100)}%`, background: s.color }} />;
                  })}
                </button>
              ))}
            </div>
            {at && (
              <div className="pointer-events-none absolute -top-2 z-10 w-max max-w-56 -translate-y-full rounded-lg border border-line bg-raise px-3 py-2 text-sm shadow-lg"
                style={{ left: `${((hover! + .5) / points.length) * 100}%`, transform: `translate(${hover! < points.length / 3 ? '0' : hover! > (points.length * 2) / 3 ? '-100%' : '-50%'}, -100%)` }}>
                <p className="text-soft">{at.full ?? at.label}</p>
                {series.map((s) => <p key={s.key} className="num flex items-center gap-2"><i className="h-0.5 w-3" style={{ background: s.color }} /><b className="font-semibold">{fmt(at.values[s.key] ?? 0, unit, currency)}</b>{series.length > 1 && <span className="text-soft">{s.label}</span>}</p>)}
              </div>
            )}
          </div>
          <span />
          <div className="mt-2 flex text-xs text-soft">{points.map((p, i) => <span key={i} className="min-w-0 flex-1 text-center whitespace-nowrap">{i % every === 0 ? p.label : ''}</span>)}</div>
        </div>
      )}
    </figure>
  );
}

/** Classifica: nome, barra, valore. */
export function Ranking({ title, rows, color, unit = 'count', currency, empty }: { title: string; rows: { label: string; value: number; extra?: string }[]; color: string; unit?: Unit; currency?: string; empty: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div>
      <h2 className="mb-4 text-lg font-semibold tracking-[-0.01em]">{title}</h2>
      {rows.length === 0 ? <p className="text-soft">{empty}</p> : (
        <ol className="space-y-3">{rows.map((r) => (
          <li key={r.label}>
            <div className="flex items-baseline justify-between gap-4"><span className="min-w-0 truncate">{r.label}</span><span className="num shrink-0 font-semibold">{fmt(r.value, unit, currency)}{r.extra && <span className="ml-2 font-normal text-soft">{r.extra}</span>}</span></div>
            <i className="mt-1 block h-2 rounded-r-[4px]" style={{ width: `${Math.max(1.5, (r.value / max) * 100)}%`, background: color }} />
          </li>))}</ol>
      )}
    </div>
  );
}
