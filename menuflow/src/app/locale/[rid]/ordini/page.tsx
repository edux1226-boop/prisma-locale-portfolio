import Link from 'next/link';
import { ChefHat, ChevronLeft, ChevronRight, HandPlatter } from 'lucide-react';
import { LinkButton } from '@/components/ui/button';
import { Badge, Empty, PageHead } from '@/components/ui/kit';
import { fmtTime } from '@/lib/dates';
import { money } from '@/lib/money';
import { STATUS_LABEL } from '@/lib/order-types';
import { asTenant } from '@/server/db';
import { readOrders } from '@/server/orders';
import { venuePage } from '@/server/workspace';

export const metadata = { title: 'Ordini' };
const TONE = { new: 'warn', preparing: 'warn', ready: 'accent', delivered: 'ok', cancelled: 'bad' } as const;
const full = new Intl.DateTimeFormat('it-IT', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const shift = (day: string, n: number) => { const d = new Date(`${day}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

export default async function Page({ params, searchParams }: PageProps<'/locale/[rid]/ordini'>) {
  const [{ rid }, q] = [await params, await searchParams];
  const w = await venuePage(rid, { feature: 'ordering' });
  const cur = w.restaurant.currency;
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: w.restaurant.timezone }).format(new Date());
  const asked = typeof q.giorno === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(q.giorno) && !isNaN(Date.parse(q.giorno)) ? q.giorno : today;
  const day = asked > today ? today : asked;
  const orders = await asTenant(rid, (sql) => readOrders(sql, sql`o.day = ${day}`, sql`o.number desc`, 1000));
  const good = orders.filter((o) => o.status !== 'cancelled');
  return (
    <>
      <PageHead title="Ordini"><LinkButton href={`/cucina/${rid}`}><ChefHat size={18} aria-hidden />Apri la cucina</LinkButton><LinkButton href={`/sala/${rid}`}><HandPlatter size={18} aria-hidden />Apri la sala</LinkButton></PageHead>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1"><Link aria-label="Giorno prima" href={`?giorno=${shift(day, -1)}`} className="grid size-11 place-items-center rounded-lg border border-line bg-panel"><ChevronLeft size={20} /></Link><h2 className="px-3 text-lg font-semibold first-letter:uppercase">{day === today ? 'Oggi' : full.format(new Date(`${day}T00:00:00Z`))}</h2>{day < today && <Link aria-label="Giorno dopo" href={`?giorno=${shift(day, 1)}`} className="grid size-11 place-items-center rounded-lg border border-line bg-panel"><ChevronRight size={20} /></Link>}</div>
        <p className="text-soft"><b className="num text-ink">{good.length}</b> {good.length === 1 ? 'ordine' : 'ordini'}, valore <b className="num text-ink">{money(good.reduce((s, o) => s + o.total_cents, 0), cur)}</b> (non è l&apos;incasso)</p>
      </div>
      {!orders.length ? <Empty title="Nessun ordine in questo giorno" /> : (
        <ul className="divide-y divide-line rounded-xl border border-line bg-panel">{orders.map((o) => (
          <li key={o.id}><details><summary className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3.5 sm:px-5"><b className="num w-10 text-lg font-semibold">{o.number}</b><span className="min-w-0 flex-1 basis-40"><b className="font-medium">Tavolo {o.table_number}</b><span className="block truncate text-soft">{o.items.map((i) => `${i.quantity} ${i.name}`).join(', ')}</span></span><span className="num text-soft">{fmtTime(o.created_at)}</span><Badge tone={TONE[o.status]}>{STATUS_LABEL[o.status]}</Badge><b className="num font-semibold">{money(o.total_cents, cur)}</b></summary>
            <div className="border-t border-line bg-raise px-4 py-4 sm:px-5"><ul className="max-w-xl space-y-1.5">{o.items.map((i, k) => <li key={k} className="flex justify-between gap-4"><span>{i.quantity} {i.name}{i.choices.map((c, j) => <span key={j} className="block text-soft">{c.group}: {c.name}</span>)}{i.note && <span className="block text-soft">Nota: {i.note}</span>}</span><span className="num">{money(i.unit_cents * i.quantity, cur)}</span></li>)}</ul>{o.note && <p className="mt-2">Nota dell&apos;ordine: {o.note}</p>}<p className="mt-3 text-soft">{o.preparing_at && `Iniziato alle ${fmtTime(o.preparing_at)}. `}{o.ready_at && `Pronto alle ${fmtTime(o.ready_at)}. `}{o.delivered_at && `Consegnato alle ${fmtTime(o.delivered_at)}.`}</p></div></details></li>))}</ul>)}
    </>
  );
}
