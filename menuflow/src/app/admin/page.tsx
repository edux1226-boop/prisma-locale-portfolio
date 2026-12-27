import Link from 'next/link';
import { Plus } from 'lucide-react';
import { ActivityList } from '@/components/admin/activity';
import { LinkButton } from '@/components/ui/button';
import { Columns } from '@/components/ui/chart';
import { Badge, Empty, Notice, PageHead, Panel } from '@/components/ui/kit';
import { fmtDate } from '@/lib/dates';
import { money } from '@/lib/money';
import { overview } from '@/server/overview';

export const metadata = { title: 'Panoramica' };
const PLAN_FILL = ['#4A5253', '#C9D0CE', '#C4F23A'];

export default async function Page({ searchParams }: PageProps<'/admin'>) {
  const demo = (await searchParams).demo === '1';
  const o = await overview(demo);
  const month = new Intl.DateTimeFormat('it-IT', { month: 'short' });
  const monthFull = new Intl.DateTimeFormat('it-IT', { month: 'long', year: 'numeric' });
  const total = o.plans.reduce((s, p) => s + p.n, 0);
  return (
    <>
      <PageHead title="Panoramica"><LinkButton href="/admin/clienti/nuovo" look="primary"><Plus size={18} aria-hidden />Nuovo cliente</LinkButton></PageHead>
      {(demo || o.demos > 0) && (
        <div className="mb-5"><Notice tone={demo ? 'warn' : 'none'} title={demo ? 'Stai guardando dati dimostrativi' : undefined}
          action={<Link href={demo ? '/admin' : '/admin?demo=1'} className="font-medium underline underline-offset-4">{demo ? 'Torna ai dati reali' : 'Guarda la panoramica dimostrativa'}</Link>}>
          {demo ? 'Questi numeri vengono dai locali di prova e non sono ricavi.' : `${o.demos} ${o.demos === 1 ? 'locale di prova è escluso' : 'locali di prova sono esclusi'} da questi numeri.`}</Notice></div>
      )}
      <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
        <section className="flex flex-col justify-between gap-8 rounded-xl border border-line bg-panel p-6">
          <div>
            <h2 className="text-soft">Ricavi mensili ricorrenti</h2>
            <p className="mt-1 text-6xl font-semibold tracking-[-0.045em] sm:text-7xl">{money(o.totals.mrr)}</p>
            <p className="mt-2 text-soft">da {o.totals.active} {o.totals.active === 1 ? 'abbonamento attivo' : 'abbonamenti attivi'}</p>
          </div>
          <div>
            <div className="flex h-4 gap-0.5" role="img" aria-label={o.plans.map((p) => `${p.name}: ${p.n}`).join(', ')}>
              {total === 0 ? <i className="grow rounded bg-raise" /> : o.plans.map((p, i) => p.n > 0 && <i key={p.id} className="first:rounded-l last:rounded-r" style={{ flexGrow: p.n, background: PLAN_FILL[i % 3] }} />)}
            </div>
            <ul className="mt-4 grid grid-cols-3 gap-4">
              {o.plans.map((p, i) => (
                <li key={p.id}><Link href={`/admin/clienti?piano=${p.id}`} className="block rounded-lg hover:text-accent-ink">
                  <span className="flex items-center gap-2 text-soft"><i className="size-2.5 rounded-[3px]" style={{ background: PLAN_FILL[i % 3] }} />{p.name}</span>
                  <span className="num text-2xl font-semibold">{p.n}</span><span className="num ml-2 text-sm text-soft">{money(p.mrr)}</span></Link></li>
              ))}
            </ul>
          </div>
        </section>
        <section className="grid grid-cols-2 overflow-hidden rounded-xl border border-line bg-panel">
          {([
            ['Ristoranti', o.totals.venues, '/admin/clienti'], ['Nuovi in 30 giorni', o.totals.fresh, '/admin/clienti'],
            ['Abbonamenti scaduti', o.totals.expired, '/admin/clienti?stato=blocked'], ['Richieste aperte', o.tickets, '/admin/assistenza'],
            ['Installazioni incassate', money(o.totals.setup_total), '/admin/pagamenti'], ['Incassato questo mese', money(o.totals.collected_month), '/admin/pagamenti'],
          ] as const).map(([label, value, href], i) => (
            <Link key={label} href={href} className={`flex flex-col justify-between gap-3 border-line p-5 hover:bg-raise ${i % 2 ? '' : 'border-r'} ${i < 4 ? 'border-b' : ''}`}>
              <span className="text-soft">{label}</span>
              <span className={`text-3xl font-semibold tracking-[-0.03em] ${label === 'Abbonamenti scaduti' && value ? 'text-warn' : ''}`}>{value}</span>
            </Link>
          ))}
        </section>
      </div>
      <Panel className="mt-5">
        <Columns title="Incassi degli ultimi 12 mesi" unit="money" series={[{ key: 'recurring', label: 'Abbonamenti', color: '#86AD12' }, { key: 'setup', label: 'Installazioni e altro', color: '#3987E5' }]}
          points={o.months.map((m) => { const d = new Date(`${m.month}-15T12:00:00Z`); return { label: month.format(d), full: monthFull.format(d), values: { recurring: m.recurring, setup: m.setup } }; })} />
      </Panel>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Panel title="Da incassare" action={<Link href="/admin/pagamenti" className="text-soft underline underline-offset-4 hover:text-ink">Tutti i pagamenti</Link>}>
          {o.due.length === 0 ? <p className="text-soft">Nessun pagamento in sospeso.</p> : (
            <ul className="divide-y divide-line">{o.due.map((p) => (
              <li key={p.id}><Link href={`/admin/clienti/${p.restaurant_id}?scheda=pagamenti`} className="flex items-center justify-between gap-4 py-3 hover:text-accent-ink">
                <span className="min-w-0"><span className="block truncate font-medium">{p.name}</span><span className="block truncate text-sm text-soft">{p.description}</span></span>
                <span className="shrink-0 text-right"><span className="num block font-semibold">{money(p.amount_cents)}</span>{p.status === 'failed' ? <Badge tone="bad">Non riuscito</Badge> : <span className="text-sm text-soft">entro {fmtDate(p.due_at)}</span>}</span></Link></li>))}</ul>)}
        </Panel>
        <Panel title="Ultime attività" action={<Link href="/admin/attivita" className="text-soft underline underline-offset-4 hover:text-ink">Tutto il registro</Link>}>
          {o.activity.length ? <ActivityList rows={o.activity} /> : <Empty title="Ancora nessuna attività">Qui compariranno pubblicazioni, pagamenti e cambi di piano.</Empty>}
        </Panel>
      </div>
    </>
  );
}
