import 'server-only';
import Stripe from 'stripe';
import { AppError } from '@/lib/errors';
import type { Plan } from '@/lib/plans';
import { audit } from './audit';
import { asAdmin, system, type Tx } from './db';
import { env } from './env';
import type { Workspace } from './workspace';

let client: Stripe | undefined;
export function stripe(): Stripe {
  if (!env.stripeKey) throw new AppError('I pagamenti online non sono ancora configurati: manca STRIPE_SECRET_KEY.', 503);
  // STRIPE_API_BASE serve solo ai test, che usano il server di prova ufficiale stripe-mock.
  const base = process.env.STRIPE_API_BASE ? new URL(process.env.STRIPE_API_BASE) : null;
  return (client ??= new Stripe(env.stripeKey, base ? { host: base.hostname, port: base.port, protocol: 'http' } : {}));
}
export const stripeReady = () => !!env.stripeKey;

const productData = (plan: Pick<Plan, 'name'>) => ({ name: `Abbonamento ${plan.name}` });

async function customerFor(w: Workspace): Promise<string> {
  if (w.sub.stripe_customer_id) return w.sub.stripe_customer_id;
  const c = await stripe().customers.create(
    { name: w.restaurant.name, email: w.restaurant.email || undefined, phone: w.restaurant.phone || undefined, metadata: { restaurant_id: w.rid } },
    { idempotencyKey: `customer-${w.rid}` });
  await asAdmin((sql) => sql`update subscriptions set stripe_customer_id = ${c.id} where restaurant_id = ${w.rid}`);
  return c.id;
}

/** Primo pagamento: installazione una tantum più abbonamento mensile, in un'unica pagina Stripe. */
export async function checkoutUrl(w: Workspace): Promise<string> {
  if (w.sub.billing !== 'stripe') throw new AppError('Questo cliente paga fuori da Stripe.');
  if (w.sub.stripe_subscription_id && w.sub.status !== 'canceled') throw new AppError('L\'abbonamento online è già attivo.');
  const currency = w.restaurant.currency.toLowerCase();
  const setupPaid = await system((sql) => sql`select 1 from payments where restaurant_id = ${w.rid} and kind = 'setup' and status = 'paid' limit 1`);
  const lines: Stripe.Checkout.SessionCreateParams.LineItem[] = [
    { quantity: 1, price_data: { currency, unit_amount: w.sub.monthly_cents, recurring: { interval: 'month' }, product_data: productData(w.plan) } },
  ];
  if (w.sub.setup_cents > 0 && !setupPaid.length)
    lines.push({ quantity: 1, price_data: { currency, unit_amount: w.sub.setup_cents, product_data: { name: `Installazione ${w.plan.name}` } } });
  const session = await stripe().checkout.sessions.create({
    mode: 'subscription', customer: await customerFor(w), line_items: lines, locale: 'it',
    client_reference_id: w.rid, metadata: { restaurant_id: w.rid }, subscription_data: { metadata: { restaurant_id: w.rid } },
    success_url: `${env.appUrl}/locale/${w.rid}/abbonamento?esito=ok`, cancel_url: `${env.appUrl}/locale/${w.rid}/abbonamento?esito=annullato`,
  });
  if (!session.url) throw new AppError('Stripe non ha restituito la pagina di pagamento. Riprova.');
  return session.url;
}

/** Portale Stripe: carta, fatture e disdetta. */
export async function portalUrl(w: Workspace): Promise<string> {
  if (!w.sub.stripe_customer_id) throw new AppError('Non c\'è ancora un pagamento online da gestire.');
  const s = await stripe().billingPortal.sessions.create({ customer: w.sub.stripe_customer_id, return_url: `${env.appUrl}/locale/${w.rid}/abbonamento`, locale: 'it' });
  return s.url;
}

export async function changeStripePlan(subscriptionId: string, plan: Plan, monthlyCents: number) {
  const s = stripe();
  const sub = await s.subscriptions.retrieve(subscriptionId);
  const item = sub.items.data[0];
  const product = await s.products.create(productData(plan));
  await s.subscriptions.update(subscriptionId, {
    items: [{ id: item.id, price_data: { currency: item.price.currency, product: product.id, unit_amount: monthlyCents, recurring: { interval: 'month' } } }],
    proration_behavior: 'create_prorations',
  });
}

export const cancelStripe = (subscriptionId: string, now: boolean) =>
  now ? stripe().subscriptions.cancel(subscriptionId) : stripe().subscriptions.update(subscriptionId, { cancel_at_period_end: true });

// ---------------------------------------------------------------- webhook
const date = (unix: number | null | undefined) => (unix ? new Date(unix * 1000) : null);
const idOf = (v: string | { id: string } | null | undefined) => (typeof v === 'string' ? v : v?.id ?? null);

/** Applica un evento una sola volta: Stripe può consegnarlo più volte e in ordine sparso. */
export async function applyStripeEvent(event: Stripe.Event): Promise<'applied' | 'duplicate' | 'ignored'> {
  return system(async (sql) => {
    const [fresh] = await sql`insert into stripe_events (id, type) values (${event.id}, ${event.type}) on conflict do nothing returning id`;
    if (!fresh) return 'duplicate';
    switch (event.type) {
      case 'checkout.session.completed': {
        const s = event.data.object;
        const rid = s.metadata?.restaurant_id;
        if (!rid || s.mode !== 'subscription') return 'ignored';
        await sql`update subscriptions set stripe_customer_id = ${idOf(s.customer)}, stripe_subscription_id = ${idOf(s.subscription)}, updated_at = now() where restaurant_id = ${rid}`;
        return 'applied';
      }
      case 'customer.subscription.created':
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted':
        return syncSubscription(sql, event.data.object, event.type === 'customer.subscription.deleted', date(event.created)!);
      case 'invoice.paid':
      case 'invoice.payment_failed':
        return recordInvoice(sql, event.data.object, event.type === 'invoice.paid', date(event.created)!);
      default:
        return 'ignored';
    }
  });
}

async function findVenue(sql: Tx, customer: string | null, metaRid?: string) {
  const [r] = await sql<{ restaurant_id: string; status: string; stripe_subscription_id: string | null; stripe_event_at: Date | null }[]>`
    select restaurant_id, status, stripe_subscription_id, stripe_event_at from subscriptions
    where stripe_customer_id = ${customer} ${metaRid ? sql`or restaurant_id = ${metaRid}` : sql``} for update`;
  return r;
}

/** Arrivata dopo una notifica più recente: racconta uno stato già superato. */
const stale = (v: { stripe_event_at: Date | null }, at: Date) => !!v.stripe_event_at && v.stripe_event_at > at;

async function syncSubscription(sql: Tx, s: Stripe.Subscription, deleted: boolean, at: Date) {
  const v = await findVenue(sql, idOf(s.customer), s.metadata?.restaurant_id);
  if (!v) return 'ignored' as const;
  if (stale(v, at)) return 'ignored' as const;
  // Un vecchio abbonamento disdetto non deve spegnere quello nuovo.
  if (v.stripe_subscription_id && v.stripe_subscription_id !== s.id && (deleted || s.status === 'canceled')) return 'ignored' as const;
  const status = deleted || s.status === 'canceled' || s.status === 'incomplete_expired' ? 'canceled'
    : s.status === 'active' || s.status === 'trialing' ? 'active'
      : s.status === 'incomplete' ? 'pending' : 'past_due';
  const end = date(s.items.data[0]?.current_period_end);
  await sql`update subscriptions set status = ${status}, stripe_subscription_id = ${s.id}, stripe_customer_id = ${idOf(s.customer)},
    period_end = ${status === 'canceled' ? date(s.ended_at) ?? new Date() : end}, cancel_at_period_end = ${s.cancel_at_period_end || !!s.cancel_at}, stripe_event_at = ${at},
    activated_at = case when status = 'pending' and ${status} = 'active' then ${date(s.start_date) ?? new Date()} else activated_at end, updated_at = now()
    where restaurant_id = ${v.restaurant_id}`;
  if (status !== v.status) await audit(sql, { id: null, label: 'Stripe' }, v.restaurant_id, 'subscription.sync', `Abbonamento online: ${v.status} → ${status}`);
  return 'applied' as const;
}

async function recordInvoice(sql: Tx, inv: Stripe.Invoice, paid: boolean, at: Date) {
  const v = await findVenue(sql, idOf(inv.customer));
  if (!v || !inv.id) return 'ignored' as const;
  const lines = inv.lines.data;
  const recurring = (l: Stripe.InvoiceLineItem) => l.parent?.type === 'subscription_item_details';
  // Installazione e canone finiscono nella stessa fattura Stripe: qui restano due voci distinte.
  const parts = [
    { kind: 'subscription', ref: `${inv.id}:sub`, lines: lines.filter(recurring) },
    { kind: 'setup', ref: `${inv.id}:setup`, lines: lines.filter((l) => !recurring(l)) },
  ];
  for (const p of parts) {
    if (!p.lines.length) continue;
    const amount = Math.max(0, p.lines.reduce((s, l) => s + l.amount, 0));
    await sql`insert into payments ${sql({
      restaurant_id: v.restaurant_id, kind: p.kind, amount_cents: amount, status: paid ? 'paid' : 'failed', method: 'stripe',
      description: p.lines.map((l) => l.description).filter(Boolean).join('; ').slice(0, 300), invoice_number: inv.number ?? '',
      invoice_url: inv.hosted_invoice_url ?? null, paid_at: paid ? date(inv.status_transitions?.paid_at) ?? new Date() : null, stripe_ref: p.ref,
    } as Record<string, unknown>)}
      on conflict (stripe_ref) do update set status = case when payments.status = 'paid' then 'paid' else excluded.status end,
        paid_at = coalesce(payments.paid_at, excluded.paid_at), invoice_number = excluded.invoice_number, invoice_url = excluded.invoice_url`;
  }
  // Se nel frattempo la stessa fattura è stata pagata, il tentativo fallito non conta più.
  const [settled] = await sql`select 1 from payments where stripe_ref in ${sql(parts.map((p) => p.ref))} and status = 'paid'`;
  if (!paid && !settled && !stale(v, at)) {
    await sql`update subscriptions set status = 'past_due', updated_at = now() where restaurant_id = ${v.restaurant_id} and status = 'active'`;
    await audit(sql, { id: null, label: 'Stripe' }, v.restaurant_id, 'payment.failed', 'Pagamento automatico non riuscito');
  }
  return 'applied' as const;
}

export function verifyStripeEvent(body: string, signature: string | null): Stripe.Event {
  if (!env.stripeWebhookSecret) throw new AppError('Manca STRIPE_WEBHOOK_SECRET.', 503);
  if (!signature) throw new AppError('Firma mancante.', 400);
  try {
    return Stripe.webhooks.constructEvent(body, signature, env.stripeWebhookSecret);
  } catch {
    throw new AppError('Firma non valida.', 400);
  }
}
