import Link from 'next/link';
import { TicketList } from '@/components/admin/tickets';
import { Empty, PageHead } from '@/components/ui/kit';
import { listTickets } from '@/server/tickets';

export const metadata = { title: 'Assistenza' };
const VIEWS = { open: 'Da rispondere', answered: 'Risposte inviate', closed: 'Risolte' } as const;
export default async function Page({ searchParams }: PageProps<'/admin/assistenza'>) {
  const raw = (await searchParams).stato;
  const status = (typeof raw === 'string' && raw in VIEWS ? raw : 'open') as keyof typeof VIEWS;
  const rows = await listTickets({ status });
  return (
    <>
      <PageHead title="Assistenza" lead="Le richieste dei clienti Premium arrivano in cima." />
      <nav aria-label="Stato delle richieste" className="mb-5 flex gap-1 border-b border-line">{Object.entries(VIEWS).map(([k, l]) => <Link key={k} href={`?stato=${k}`} aria-current={k === status ? 'page' : undefined} className={`-mb-px border-b-2 px-3 py-2.5 whitespace-nowrap ${k === status ? 'border-accent font-semibold' : 'border-transparent text-soft hover:text-ink'}`}>{l}</Link>)}</nav>
      {rows.length ? <TicketList key={status} rows={rows} /> : <Empty title={status === 'open' ? 'Nessuna richiesta in attesa' : 'Nessuna richiesta qui'} />}
    </>
  );
}
