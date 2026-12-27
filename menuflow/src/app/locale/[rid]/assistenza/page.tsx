import { TicketList } from '@/components/admin/tickets';
import { NewTicket } from '@/components/venue/new-ticket';
import { Empty, Notice, PageHead, Panel } from '@/components/ui/kit';
import { fmtDate } from '@/lib/dates';
import { getSettings } from '@/server/settings';
import { CATEGORIES, listTickets, ticketQuota } from '@/server/tickets';
import { venuePage } from '@/server/workspace';

export const metadata = { title: 'Assistenza' };
export default async function Page({ params, searchParams }: PageProps<'/locale/[rid]/assistenza'>) {
  const [{ rid }, q] = [await params, await searchParams];
  const w = await venuePage(rid, { evenIfBlocked: true });
  const [rows, quota, s] = await Promise.all([listTickets({ rid }), ticketQuota(w), getSettings()]);
  return (
    <>
      <PageHead title="Assistenza" lead={w.plan.features.priority_support ? 'Le tue richieste passano davanti alle altre.' : undefined} />
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Panel title="Scrivici">
          {quota.limit !== null && <div className="mb-4"><Notice tone={quota.left ? 'none' : 'warn'}>{quota.left ? `Ti ${quota.left === 1 ? 'resta 1 intervento tecnico' : `restano ${quota.left} interventi tecnici`}` : 'Hai usato gli interventi tecnici compresi'}{quota.resets ? `${quota.left ? ' fino al' : ': tornano il'} ${fmtDate(quota.resets)}` : ''}. Le domande su menù e abbonamento non contano.</Notice></div>}
          <NewTicket rid={rid} categories={CATEGORIES} subject={typeof q.oggetto === 'string' ? q.oggetto.slice(0, 120) : ''} />
          {(s.support_phone || s.support_email) && <p className="mt-5 border-t border-line pt-4 text-soft">Oppure: {s.support_phone && <a className="underline underline-offset-4" href={`tel:${s.support_phone.replace(/\s/g, '')}`}>{s.support_phone}</a>}{s.support_phone && s.support_email && ', '}{s.support_email && <a className="underline underline-offset-4" href={`mailto:${s.support_email}`}>{s.support_email}</a>}</p>}
        </Panel>
        <section><h2 className="mb-3 text-lg font-semibold">Le tue richieste</h2>{rows.length ? <TicketList rows={rows} venueSide /> : <Empty title="Nessuna richiesta">Qui trovi le tue domande e le nostre risposte.</Empty>}</section>
      </div>
    </>
  );
}
