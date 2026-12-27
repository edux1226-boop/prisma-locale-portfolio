import 'server-only';
import { AppError } from '@/lib/errors';
import { addMonths } from '@/lib/dates';
import type { Plan, Subscription } from '@/lib/plans';
import { audit, type Actor } from './audit';
import { asAdmin, type Tx } from './db';
import { parsePlan } from './settings';
import { changeStripePlan } from './stripe';

const DAY = 86_400_000;

/** Estende il periodo pagato. Se è scaduto da poco riparte dalla scadenza, altrimenti da oggi. */
export async function extendPeriod(sql: Tx, rid: string, months: number, graceDays: number, now = new Date()) {
  const [s] = await sql<Subscription[]>`select * from subscriptions where restaurant_id = ${rid} for update`;
  const from = s.period_end && s.period_end.getTime() > now.getTime() - graceDays * DAY ? s.period_end : now;
  const end = addMonths(from, months);
  await sql`update subscriptions set period_end = ${end}, status = 'active', cancel_at_period_end = false, updated_at = now() where restaurant_id = ${rid}`;
  return end;
}

export async function markPaid(actor: Actor, paymentId: string, opts: { method: string; invoice_number: string; paid_at: Date }) {
  return asAdmin(async (sql) => {
    const [p] = await sql<{ restaurant_id: string; months: number; status: string; amount_cents: number; description: string }[]>`select * from payments where id = ${paymentId} for update`;
    if (!p) throw new AppError('Pagamento non trovato.');
    if (p.status === 'paid') throw new AppError('Questo pagamento risulta già incassato.');
    await sql`update payments set status = 'paid', paid_at = ${opts.paid_at}, method = ${opts.method}, invoice_number = ${opts.invoice_number} where id = ${paymentId}`;
    const [{ grace_days }] = await sql<{ grace_days: number }[]>`select grace_days from platform_settings`;
    const end = p.months > 0 ? await extendPeriod(sql, p.restaurant_id, p.months, grace_days) : null;
    await audit(sql, actor, p.restaurant_id, 'payment.paid', `Incassato: ${p.description}`, { amount_cents: p.amount_cents, period_end: end });
    return end;
  });
}

export async function changePlan(actor: Actor, rid: string, planId: string, monthlyCents: number) {
  const { plan, sub } = await asAdmin(async (sql) => {
    const [plan] = await sql<Plan[]>`select * from plans where id = ${planId}`;
    const [sub] = await sql<Subscription[]>`select * from subscriptions where restaurant_id = ${rid}`;
    if (!plan || !sub) throw new AppError('Piano o cliente non trovato.');
    return { plan: parsePlan(plan), sub };
  });
  // Prima Stripe: se rifiuta, da noi non cambia nulla.
  if (sub.billing === 'stripe' && sub.stripe_subscription_id) await changeStripePlan(sub.stripe_subscription_id, plan, monthlyCents);
  await asAdmin(async (sql) => {
    await sql`update subscriptions set plan_id = ${plan.id}, monthly_cents = ${monthlyCents}, updated_at = now() where restaurant_id = ${rid}`;
    if (plan.features.ordering) await sql`update restaurants set settings = settings || '{"ordering":true}' where id = ${rid}`;
    await audit(sql, actor, rid, 'plan.change', `Piano cambiato da ${sub.plan_id} a ${plan.id}`, { from: sub.plan_id, to: plan.id, monthly_cents: monthlyCents });
  });
}
