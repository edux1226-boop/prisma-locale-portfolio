import Link from 'next/link';
import type { ReactNode } from 'react';
import { Columns, Ranking } from '@/components/ui/chart';
import { LinkButton } from '@/components/ui/button';
import { Empty, Notice, PageHead, Panel } from '@/components/ui/kit';
import { money } from '@/lib/money';
import { orderStats, scanStats, weekLabels } from '@/server/stats';
import { venuePage } from '@/server/workspace';

export const metadata = { title: 'Statistiche' };
const GREEN = '#0A8F58', BLUE = '#2A78D6';
const dayLabel = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short', timeZone: 'UTC' }), dayFull = new Intl.DateTimeFormat('it-IT', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const ofDay = (d: string) => { const x = new Date(`${d}T00:00:00Z`); return { label: dayLabel.format(x), full: dayFull.format(x) }; };
const fill = (n: number, rows: { k: number; n: number }[]) => Array.from({ length: n }, (_, k) => rows.find((r) => r.k === k)?.n ?? 0);
/** Una percentuale su pochi dati di partenza non dice nulla: in quel caso si mostra il numero di prima. */
const trend = (now: number, before: number, days: number, show: (n: number) => string = String) => {
  const pct = before ? Math.round(((now - before) / before) * 100) : Infinity;
  return Math.abs(pct) > 300 ? `Nei ${days} giorni prima: ${show(before)}` : `${pct >= 0 ? '+' : ''}${pct}% sui ${days} giorni prima`;
};
/** Dalle 6 del mattino alle 5: la serata resta unita. */
const hours = (values: number[]) => Array.from({ length: 24 }, (_, i) => (i + 6) % 24).map((h) => ({ label: `${h}`, full: `Dalle ${h} alle ${(h + 1) % 24}`, values: { n: values[h] } }));

export default async function Page({ params, searchParams }: PageProps<'/locale/[rid]/statistiche'>) {
  const [{ rid }, q] = [await params, await searchParams];
  const w = await venuePage(rid, { feature: 'scan_stats' });
  const days = [7, 30, 90].includes(Number(q.giorni)) ? Number(q.giorni) : 30;
  const withOrders = w.plan.features.order_stats && w.plan.features.ordering;
  const [s, o] = await Promise.all([scanStats(w, days), withOrders ? orderStats(w, days) : null]);
  const cur = w.restaurant.currency;
  return (
    <>
      <PageHead title="Statistiche">
        <nav aria-label="Periodo" className="flex rounded-lg border border-line bg-panel p-1">{[7, 30, 90].map((d) => <Link key={d} href={`?giorni=${d}`} aria-current={d === days ? 'page' : undefined} className={`flex min-h-10 items-center rounded-md px-4 ${d === days ? 'bg-ink text-panel' : ''}`}>{d} giorni</Link>)}</nav>
      </PageHead>
      {s.scans + s.views === 0 && !o?.orders ? <Empty title="Ancora nessun dato" action={<LinkButton href={`/locale/${rid}/qr`}>Vai ai QR</LinkButton>}>I numeri compaiono qui appena qualcuno inquadra un QR.</Empty> : (
        <div className="space-y-5">
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line lg:grid-cols-4">
            <Figure label="Scansioni" value={s.scans} note={trend(s.scans, s.before, days)} />
            {o ? <><Figure label="Ordini" value={o.orders} note={trend(o.orders, o.before_n, days)} /><Figure label="Valore degli ordini" value={money(o.value, cur)} note={trend(o.value, o.before_v, days, (n) => money(n, cur))} /><Figure label="Dall'ordine al pronto" value={o.minutes === null ? 'Nessun dato' : `${o.minutes} min`} note={o.cancelled ? `${o.cancelled} ${o.cancelled === 1 ? 'ordine annullato, escluso' : 'ordini annullati, esclusi'}` : 'In media'} /></>
              : <Figure label="Menù aperti" value={s.views} note="Anche da link, senza QR" />}
          </dl>
          {o && <Notice>Il valore degli ordini è la somma dei prezzi ordinati dal telefono. Non è l&apos;incasso: non tiene conto di sconti, coperto, ordini a voce o conti non pagati.</Notice>}
          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
            {o && <><Panel className="min-w-0 lg:col-span-2"><Columns title="Valore degli ordini, giorno per giorno" unit="money" currency={cur} series={[{ key: 'v', label: 'Valore', color: BLUE }]} points={o.byDay.map((d) => ({ ...ofDay(d.day), values: { v: d.value } }))} /></Panel>
              <Panel className="min-w-0"><Columns title="Ordini al giorno" series={[{ key: 'n', label: 'Ordini', color: BLUE }]} points={o.byDay.map((d) => ({ ...ofDay(d.day), values: { n: d.orders } }))} /></Panel>
              <Panel className="min-w-0"><Columns title="A che ora si ordina" series={[{ key: 'n', label: 'Ordini', color: BLUE }]} points={hours(fill(24, o.byHour))} /></Panel>
              <Panel className="min-w-0 lg:col-span-2"><Ranking title="I piatti più ordinati" color={BLUE} empty="Nessun ordine nel periodo." rows={o.items.map((i) => ({ label: i.name, value: i.n, extra: money(i.value, cur) }))} /></Panel></>}
            <Panel className="min-w-0 lg:col-span-2"><Columns title="Scansioni, giorno per giorno" series={[{ key: 'n', label: 'Scansioni', color: GREEN }]} points={s.byDay.map((d) => ({ ...ofDay(d.day), values: { n: d.scans } }))} /></Panel>
            <Panel className="min-w-0"><Columns title="In quali giorni" series={[{ key: 'n', label: 'Scansioni', color: GREEN }]} points={fill(7, s.byWeekday).map((n, i) => ({ ...weekLabels(i), values: { n } }))} /></Panel>
            <Panel className="min-w-0"><Columns title="A che ora" series={[{ key: 'n', label: 'Scansioni', color: GREEN }]} points={hours(fill(24, s.byHour))} /></Panel>
            <Panel className="min-w-0"><Ranking title="Piatti più guardati" color={GREEN} empty="Nessun piatto aperto nel periodo." rows={s.pages.filter((p) => p.type === 'view_item').slice(0, 10).map((p) => ({ label: p.label, value: p.n }))} /></Panel>
            <Panel className="min-w-0"><Ranking title="Categorie più guardate" color={GREEN} empty="Nessuna categoria aperta nel periodo." rows={s.pages.filter((p) => p.type === 'view_category').slice(0, 10).map((p) => ({ label: p.label, value: p.n }))} /></Panel>
            {s.tables.length > 0 && <Panel className="min-w-0"><Ranking title="Tavoli con più scansioni" color={GREEN} empty="" rows={s.tables.map((t) => ({ label: `Tavolo ${t.number}`, value: t.n }))} /></Panel>}
          </div>
          <p className="text-soft">Contiamo le aperture, non le persone: nessun indirizzo IP e nessun identificativo del cliente viene salvato.</p>
        </div>
      )}
    </>
  );
}
const Figure = ({ label, value, note }: { label: string; value: ReactNode; note: string }) => <div className="bg-panel p-4 sm:p-5"><dt className="text-soft">{label}</dt><dd className="num mt-1 text-3xl font-semibold tracking-[-0.03em]">{value}</dd><dd className="mt-1 text-sm text-soft">{note}</dd></div>;
