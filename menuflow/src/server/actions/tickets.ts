'use server';
import { z } from 'zod';
import { AppError } from '@/lib/errors';
import { act } from '../action';
import { audit } from '../audit';
import { requireAdmin } from '../auth';
import { asAdmin, asTenant } from '../db';
import { sendMail } from '../mail';
import { rateLimit } from '../ratelimit';
import { getSettings } from '../settings';
import { openTicket } from '../tickets';
import { workspaceFor } from '../workspace';

const body = z.string().trim().min(2, 'Scrivi un messaggio').max(5000);

export async function openTicketAction(rid: string, input: { subject: string; category: string; body: string }) {
  return act('ticket.open', async () => {
    const w = await workspaceFor(rid, { evenIfBlocked: true });
    await rateLimit(`ticket:${rid}`, 10, 3600);
    const d = z.object({ subject: z.string().trim().min(3, 'Scrivi un titolo breve').max(120), category: z.enum(['technical', 'menu', 'billing', 'other']), body }).parse(input);
    const t = await openTicket(w, w.session.label, d);
    const { support_email } = await getSettings();
    if (support_email) await sendMail(support_email, `${w.plan.features.priority_support ? '[Prioritaria] ' : ''}Richiesta ${t.number} da ${w.restaurant.name}`, `${d.subject}\n\n${d.body}`);
    return t.number;
  });
}

export async function replyTicketAction(rid: string, ticketId: string, text: string) {
  return act('ticket.reply', async () => {
    const w = await workspaceFor(rid, { evenIfBlocked: true });
    const msg = body.parse(text);
    await asTenant(rid, async (sql) => {
      const r = await sql`update tickets set status = 'open', closed_at = null, updated_at = now() where id = ${z.uuid().parse(ticketId)} returning 1`;
      if (!r.length) throw new AppError('Richiesta non trovata.');
      await sql`insert into ticket_messages ${sql({ restaurant_id: rid, ticket_id: ticketId, from_staff: false, author_label: w.session.label, body: msg })}`;
    });
  });
}

export async function staffReplyAction(ticketId: string, text: string, close: boolean) {
  return act('ticket.staff', async () => {
    const me = await requireAdmin();
    const msg = text.trim();
    if (!close) body.parse(msg);
    const t = await asAdmin(async (sql) => {
      const [t] = await sql<{ restaurant_id: string; number: number; subject: string; email: string }[]>`
        update tickets set status = ${close ? 'closed' : 'answered'}, closed_at = ${close ? new Date() : null}, updated_at = now() from restaurants r
        where tickets.id = ${z.uuid().parse(ticketId)} and r.id = tickets.restaurant_id returning tickets.restaurant_id, tickets.number, tickets.subject, r.email`;
      if (!t) throw new AppError('Richiesta non trovata.');
      if (msg) await sql`insert into ticket_messages ${sql({ restaurant_id: t.restaurant_id, ticket_id: ticketId, from_staff: true, author_label: me.label, body: msg })}`;
      if (close) await audit(sql, me, t.restaurant_id, 'ticket.close', `Richiesta ${t.number} risolta: ${t.subject}`);
      return t;
    });
    if (msg && t.email) await sendMail(t.email, `Risposta alla richiesta ${t.number}: ${t.subject}`, msg);
  });
}
