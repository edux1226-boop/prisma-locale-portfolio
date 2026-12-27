import 'server-only';
import { AppError } from '@/lib/errors';
import { ticketsWindow } from '@/lib/plans';
import { asAdmin, asTenant, system } from './db';
import type { Venue } from './workspace';

export type TicketRow = { id: string; restaurant_id: string; name: string; number: number; subject: string; category: string; priority: boolean; status: 'open' | 'answered' | 'closed'; created_at: Date; updated_at: Date; messages: { id: string; from_staff: boolean; author_label: string; body: string; created_at: string }[] };
export const CATEGORIES: Record<string, string> = { technical: 'Problema tecnico', menu: 'Menù', billing: 'Abbonamento e pagamenti', other: 'Altro' };

export const listTickets = (f: { rid?: string; status?: string }) => asAdmin((sql) => sql<TicketRow[]>`
  select t.*, r.name, coalesce((select json_agg(json_build_object('id', m.id, 'from_staff', m.from_staff, 'author_label', m.author_label, 'body', m.body, 'created_at', m.created_at) order by m.created_at) from ticket_messages m where m.ticket_id = t.id), '[]') messages
  from tickets t join restaurants r on r.id = t.restaurant_id
  where ${f.rid ? sql`t.restaurant_id = ${f.rid}` : sql`true`} and ${f.status ? sql`t.status = ${f.status}` : sql`true`}
  order by (t.status = 'open') desc, t.priority desc, t.updated_at desc limit 200`);

export async function ticketQuota(v: Venue) {
  const { tickets: limit, tickets_period } = v.plan.limits;
  if (limit === null) return { limit, used: 0, left: null, resets: null, period: tickets_period };
  const w = ticketsWindow(v.sub, tickets_period);
  // Contano solo i problemi tecnici: domande su menù e pagamenti restano sempre possibili.
  const [{ n }] = await system((sql) => sql<{ n: number }[]>`select count(*)::int n from tickets where restaurant_id = ${v.restaurant.id} and category = 'technical' and created_at >= ${w.start}`);
  return { limit, used: n, left: Math.max(0, limit - n), resets: w.end, period: tickets_period };
}

export async function openTicket(v: Venue, author: string, t: { subject: string; category: string; body: string }) {
  if (t.category === 'technical') {
    const q = await ticketQuota(v);
    if (q.left === 0) throw new AppError(`Il piano ${v.plan.name} comprende ${q.limit} interventi tecnici e li hai già usati.`, 403);
  }
  return asTenant(v.restaurant.id, async (sql) => {
    const [row] = await sql<{ id: string; number: number }[]>`insert into tickets ${sql({ restaurant_id: v.restaurant.id, subject: t.subject, category: t.category, priority: v.plan.features.priority_support })} returning id, number`;
    await sql`insert into ticket_messages ${sql({ restaurant_id: v.restaurant.id, ticket_id: row.id, from_staff: false, author_label: author, body: t.body })}`;
    return row;
  });
}
