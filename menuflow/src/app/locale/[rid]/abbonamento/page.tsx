import { Check } from 'lucide-react';
import { PayButton } from '@/components/venue/billing';
import { AnchorButton, LinkButton } from '@/components/ui/button';
import { Badge, accessTone, Facts, Notice, PageHead, Panel } from '@/components/ui/kit';
import { fmtDate } from '@/lib/dates';
import { money } from '@/lib/money';
import { describeChanges, FEATURES, type Feature } from '@/lib/plans';
import { listPayments } from '@/server/overview';
import { getPlans, getSettings } from '@/server/settings';
import { stripeReady } from '@/server/stripe';
import { ticketQuota } from '@/server/tickets';
import { menuQuota, venuePage } from '@/server/workspace';

export const metadata = { title: 'Abbonamento' };
const PAY = { pending: ['Da pagare', 'warn'], paid: ['Pagato', 'ok'], failed: ['Non riuscito', 'bad'], refunded: ['Rimborsato', 'none'] } as const;

export default async function Page({ params, searchParams }: PageProps<'/locale/[rid]/abbonamento'>) {
  const [{ rid }, q] = [await params, await searchParams];
  const w = await venuePage(rid, { evenIfBlocked: true });
  const { sub, plan, access } = w, cur = w.restaurant.currency;
  const [plans, payments, menu, tickets, settings] = await Promise.all([getPlans(), listPayments({ rid }), menuQuota(w), ticketQuota(w), getSettings()]);
  const online = sub.billing === 'stripe' && stripeReady();
  const live = sub.stripe_subscription_id && sub.status !== 'canceled';
  const period = { month: 'al mese', year: 'all\'anno', lifetime: 'in tutto' }[tickets.period];
  return (
    <>
      <PageHead title="Abbonamento" />
      <div className="space-y-5">
        {q.esito === 'ok' && <Notice tone="ok" title="Pagamento inviato">{sub.status === 'pending' ? 'Aspettiamo la conferma di Stripe: di solito bastano pochi secondi. Ricarica la pagina tra poco.' : 'L\'abbonamento è attivo.'}</Notice>}
        {q.esito === 'annullato' && <Notice title="Pagamento annullato">Non è stato addebitato nulla. Puoi riprovare quando vuoi.</Notice>}
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <Panel title={`Piano ${plan.name}`} action={<Badge tone={accessTone(access.state)}>{access.label}</Badge>}>
            <p className="num mb-4 text-4xl font-semibold tracking-[-0.03em]">{money(sub.monthly_cents, cur)} <span className="text-base font-normal tracking-normal text-soft">al mese</span></p>
            {access.reason && <p className="mb-4">{access.reason}</p>}
            <Facts rows={[
              ['Attivo dal', fmtDate(sub.activated_at)],
              [sub.cancel_at_period_end ? 'Termina il' : sub.billing === 'stripe' && live ? 'Prossimo addebito' : 'Pagato fino al', sub.period_end ? fmtDate(sub.period_end) : 'Senza scadenza'],
              ['Installazione', money(sub.setup_cents, cur)],
              ['Pagamento', sub.billing === 'stripe' ? 'Carta, con rinnovo automatico' : 'Bonifico, contanti o altro accordo'],
            ]} />
            <div className="mt-5 flex flex-wrap gap-2">
              {online && !live && <PayButton rid={rid} mode="checkout" label={sub.status === 'canceled' ? 'Riattiva con la carta' : 'Paga e attiva'} />}
              {online && sub.stripe_customer_id && live && <PayButton rid={rid} mode="portal" label="Carta, fatture e disdetta" />}
            </div>
            {sub.billing === 'stripe' && !stripeReady() && <Notice tone="warn">I pagamenti con carta non sono ancora attivi. Scrivici e ti diciamo come pagare.</Notice>}
            {sub.billing === 'manual' && <p className="text-soft">Per rinnovare{settings.support_email ? <> scrivi a <a className="underline underline-offset-4" href={`mailto:${settings.support_email}`}>{settings.support_email}</a></> : ' apri una richiesta in Assistenza'}. La data si aggiorna quando registriamo il pagamento.</p>}
          </Panel>
          <Panel title="Quanto hai usato">
            <Facts rows={[
              ['Modifiche al menù', menu.limit === null ? 'Illimitate' : menu.limit === 0 ? 'Tramite assistenza' : `${menu.used} su ${menu.limit}, si azzerano il ${fmtDate(menu.resets)}`],
              ['Interventi tecnici', tickets.limit === null ? 'Illimitati' : `${tickets.used} su ${tickets.limit} ${period}${tickets.resets ? `, si azzerano il ${fmtDate(tickets.resets)}` : ''}`],
              ['Lingue del menù', `${w.restaurant.langs.length} su ${plan.limits.languages}`],
            ]} />
            <p className="mt-4 text-soft">Segnare un piatto come finito e le correzioni di errori tecnici non consumano modifiche.</p>
          </Panel>
        </div>
        <Panel title="Pagamenti" flush={payments.length > 0}>
          {!payments.length ? <p className="text-soft">Non ci sono ancora pagamenti registrati.</p> : (
            <ul className="divide-y divide-line">{payments.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-x-5 gap-y-1 px-5 py-3.5"><span className="min-w-0 flex-1 basis-52"><b className="block font-medium">{p.description || 'Pagamento'}</b><span className="text-soft">{p.status === 'paid' ? `Pagato il ${fmtDate(p.paid_at)}` : p.due_at ? `Entro il ${fmtDate(p.due_at)}` : fmtDate(p.created_at)}{p.invoice_number && `, fattura ${p.invoice_number}`}</span></span>
                <Badge tone={PAY[p.status][1]}>{PAY[p.status][0]}</Badge><b className="num font-semibold">{money(p.amount_cents, cur)}</b>{p.invoice_url && <AnchorButton size="sm" href={p.invoice_url} target="_blank" rel="noopener noreferrer">Ricevuta</AnchorButton>}</li>))}</ul>)}
        </Panel>
        {access.state !== 'blocked' && (
          <section><h2 className="mb-3 text-xl font-semibold">I piani</h2>
            <div className="grid gap-px overflow-hidden rounded-xl border border-line bg-line lg:grid-cols-3">{plans.map((p) => (
              <article key={p.id} className="flex flex-col bg-panel p-5"><h3 className="flex items-center gap-2 text-lg font-semibold">{p.name}{p.id === plan.id && <Badge tone="ok">Il tuo</Badge>}</h3><p className="num mt-1 text-2xl font-semibold">{money(p.monthly_cents, cur)} <span className="text-base font-normal text-soft">al mese</span></p><p className="mt-1 text-soft">{p.tagline}</p>
                <ul className="my-4 space-y-1.5"><li className="flex gap-2"><Check size={18} className="mt-1 shrink-0 text-ok" aria-hidden />Menù online, pagina per telefono, QR e hosting</li><li className="flex gap-2"><Check size={18} className="mt-1 shrink-0 text-ok" aria-hidden />{describeChanges(p.limits.menu_changes_per_month)}</li>{(Object.keys(FEATURES) as Feature[]).filter((f) => p.features[f]).map((f) => <li key={f} className="flex gap-2"><Check size={18} className="mt-1 shrink-0 text-ok" aria-hidden />{FEATURES[f]}</li>)}</ul>
                {p.id !== plan.id && <LinkButton className="mt-auto self-start" href={`/locale/${rid}/assistenza?oggetto=${encodeURIComponent(`Vorrei passare al piano ${p.name}`)}`}>Chiedi il passaggio</LinkButton>}</article>))}</div>
            <p className="mt-3 text-soft">Il cambio di piano può prevedere un costo di installazione: te lo confermiamo prima di attivarlo.</p></section>
        )}
      </div>
    </>
  );
}
