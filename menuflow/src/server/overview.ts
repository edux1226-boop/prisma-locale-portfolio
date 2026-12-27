import 'server-only';
import { accessState, type Access, type SubStatus } from '@/lib/plans';
import { asAdmin, type Tx } from './db';
import { getSettings } from './settings';

/** Un abbonamento genera ricavo finché il servizio è acceso, tolleranza compresa. */
const earning = (sql: Tx, grace: number) => sql`r.status = 'active' and s.status in ('active','past_due')
  and (s.period_end is null or s.period_end > now() - make_interval(days => case when s.cancel_at_period_end then 0 else ${grace} end))`;

export async function overview(demo: boolean) {
  const { grace_days } = await getSettings();
  return asAdmin(async (sql) => {
    const mine = sql`r.is_demo = ${demo} and r.status <> 'deleted'`;
    const [totals] = await sql<{ venues: number; active: number; expired: number; fresh: number; mrr: number; setup_total: number; setup_month: number; collected_month: number }[]>`
      select count(*)::int venues,
        count(*) filter (where ${earning(sql, grace_days)})::int active,
        count(*) filter (where not (${earning(sql, grace_days)}) and s.status <> 'pending')::int expired,
        count(*) filter (where r.created_at >= now() - interval '30 days')::int fresh,
        coalesce(sum(s.monthly_cents) filter (where ${earning(sql, grace_days)}), 0)::int mrr,
        (select coalesce(sum(amount_cents), 0)::int from payments p join restaurants r on r.id = p.restaurant_id where r.is_demo = ${demo} and p.status = 'paid' and p.kind = 'setup') setup_total,
        (select coalesce(sum(amount_cents), 0)::int from payments p join restaurants r on r.id = p.restaurant_id where r.is_demo = ${demo} and p.status = 'paid' and p.kind = 'setup' and p.paid_at >= date_trunc('month', now())) setup_month,
        (select coalesce(sum(amount_cents), 0)::int from payments p join restaurants r on r.id = p.restaurant_id where r.is_demo = ${demo} and p.status = 'paid' and p.paid_at >= date_trunc('month', now())) collected_month
      from restaurants r join subscriptions s on s.restaurant_id = r.id where ${mine}`;
    const plans = await sql<{ id: string; name: string; n: number; mrr: number }[]>`
      select p.id, p.name, count(r.id)::int n, coalesce(sum(s.monthly_cents) filter (where ${earning(sql, grace_days)}), 0)::int mrr
      from plans p left join subscriptions s on s.plan_id = p.id left join restaurants r on r.id = s.restaurant_id and ${mine}
      group by p.id order by p.position`;
    const months = await sql<{ month: string; recurring: number; setup: number }[]>`
      select to_char(m, 'YYYY-MM') as month,
        coalesce(sum(p.amount_cents) filter (where p.kind = 'subscription'), 0)::int recurring,
        coalesce(sum(p.amount_cents) filter (where p.kind <> 'subscription'), 0)::int setup
      from generate_series(date_trunc('month', now()) - interval '11 months', date_trunc('month', now()), interval '1 month') m
      left join (select p.* from payments p join restaurants r on r.id = p.restaurant_id where r.is_demo = ${demo} and p.status = 'paid') p
        on date_trunc('month', p.paid_at) = m
      group by m order by m`;
    const activity = await recentActivity(sql, 12, demo);
    const due = await sql<{ id: string; restaurant_id: string; name: string; description: string; amount_cents: number; due_at: Date | null; status: string }[]>`
      select p.id, p.restaurant_id, r.name, p.description, p.amount_cents, p.due_at, p.status from payments p join restaurants r on r.id = p.restaurant_id
      where p.status in ('pending','failed') and ${mine} order by p.due_at nulls last limit 6`;
    const [{ tickets, demos }] = await sql<{ tickets: number; demos: number }[]>`
      select (select count(*)::int from tickets t join restaurants r on r.id = t.restaurant_id where t.status = 'open' and r.is_demo = ${demo}) tickets,
        (select count(*)::int from restaurants where is_demo and status <> 'deleted') demos`;
    return { totals, plans, months, activity, due, tickets, demos };
  });
}

export type ActivityRow = { id: string; at: Date; actor_label: string; action: string; summary: string; restaurant_id: string | null; name: string | null };
export const recentActivity = (sql: Tx, limit: number, demo: boolean | null, before?: string) => sql<ActivityRow[]>`
  select a.id::text, a.at, a.actor_label, a.action, a.summary, a.restaurant_id, r.name from audit_log a left join restaurants r on r.id = a.restaurant_id
  where ${demo === null ? sql`true` : demo ? sql`r.is_demo` : sql`(r.id is null or not r.is_demo)`} ${before ? sql`and a.id < ${before}` : sql``}
  order by a.id desc limit ${limit}`;

export type ClientRow = {
  id: string; name: string; slug: string; kind: string; owner_name: string; email: string; address: string; plan_id: string; plan_name: string; monthly_cents: number;
  period_end: Date | null; is_demo: boolean; live_version_id: string | null; tables: number; design: { colors?: { bg: string; accent: string } }; logo_key: string | null; access: Access;
};
export async function listClients(f: { q?: string; plan?: string; state?: string }): Promise<ClientRow[]> {
  const { grace_days } = await getSettings();
  const rows = await asAdmin((sql) => sql<(Omit<ClientRow, 'access'> & { status: 'active' | 'suspended' | 'deleted'; suspended_reason: string | null; sub_status: SubStatus; cancel_at_period_end: boolean })[]>`
    select r.id, r.name, r.slug, r.kind, r.owner_name, r.email, r.address, r.status, r.suspended_reason, r.is_demo, r.live_version_id, r.design, r.logo_key,
      s.plan_id, p.name plan_name, s.monthly_cents, s.period_end, s.status sub_status, s.cancel_at_period_end,
      (select count(*)::int from dining_tables t where t.restaurant_id = r.id) tables
    from restaurants r join subscriptions s on s.restaurant_id = r.id join plans p on p.id = s.plan_id
    where ${f.q ? sql`(r.name ilike ${'%' + f.q.replace(/[%_\\]/g, '\\$&') + '%'} or r.owner_name ilike ${'%' + f.q.replace(/[%_\\]/g, '\\$&') + '%'} or r.email ilike ${'%' + f.q.replace(/[%_\\]/g, '\\$&') + '%'})` : sql`true`}
      and ${f.plan ? sql`s.plan_id = ${f.plan}` : sql`true`} and ${f.state === 'deleted' ? sql`r.status = 'deleted'` : sql`r.status <> 'deleted'`}
    order by r.is_demo, r.name`);
  return rows.map((r) => ({ ...r, access: accessState(r, { status: r.sub_status, period_end: r.period_end, cancel_at_period_end: r.cancel_at_period_end }, grace_days) }))
    .filter((r) => !f.state || f.state === 'deleted' || r.access.state === f.state);
}

export type PaymentRow = { id: string; restaurant_id: string; name: string; kind: string; amount_cents: number; status: 'pending' | 'paid' | 'failed' | 'refunded'; method: string; description: string; invoice_number: string; invoice_url: string | null; due_at: Date | null; paid_at: Date | null; created_at: Date; months: number; is_demo: boolean };
export const listPayments = (f: { rid?: string; status?: string }) => asAdmin((sql) => sql<PaymentRow[]>`
  select p.*, r.name, r.is_demo from payments p join restaurants r on r.id = p.restaurant_id
  where ${f.rid ? sql`p.restaurant_id = ${f.rid}` : sql`not r.is_demo`} and ${f.status ? sql`p.status = ${f.status}` : sql`true`}
  order by (p.status in ('pending','failed')) desc, coalesce(p.paid_at, p.due_at, p.created_at) desc limit 300`);
