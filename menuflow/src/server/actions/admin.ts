'use server';
import { z } from 'zod';
import { AppError } from '@/lib/errors';
import { FeaturesSchema, LimitsSchema } from '@/lib/plans';
import { act } from '../action';
import { audit } from '../audit';
import { issueToken, requireAdmin } from '../auth';
import { changePlan, extendPeriod, markPaid } from '../billing';
import { newCode } from '../crypto';
import { asAdmin } from '../db';
import { sendMail } from '../mail';
import { purgeVenue } from '../privacy';
import { getSettings } from '../settings';
import { cancelStripe } from '../stripe';
import { createVenue, NewVenueSchema, type NewVenue } from '../venues';
import { loadVenue } from '../workspace';

const uuid = z.uuid();
const date = z.coerce.date();

async function invite(userId: string, email: string, venue: string) {
  const link = await issueToken(userId, 'invite');
  const { brand_name } = await getSettings();
  const sent = await sendMail(email, `Il tuo accesso a ${brand_name}`, `Il menù digitale di ${venue} è pronto da gestire.\n\nScegli la password da qui, il link vale 7 giorni:\n${link}`);
  return { link, sent };
}

export async function createVenueAction(input: NewVenue) {
  return act('venue.create', async () => {
    const me = await requireAdmin();
    const data = NewVenueSchema.parse(input);
    const v = await createVenue(me, data);
    return { ...v, ...(await invite(v.userId, data.email, data.name)) };
  });
}

export async function newAccessLinkAction(rid: string) {
  return act('venue.link', async () => {
    const me = await requireAdmin();
    const [u] = await asAdmin((sql) => sql<{ id: string; email: string; name: string }[]>`
      select u.id, u.email, r.name from users u join restaurants r on r.id = u.restaurant_id where u.restaurant_id = ${uuid.parse(rid)} order by u.created_at limit 1`);
    if (!u) throw new AppError('Questo cliente non ha un account.');
    await asAdmin((sql) => audit(sql, me, rid, 'user.link', `Nuovo link di accesso per ${u.email}`));
    return invite(u.id, u.email, u.name);
  });
}

export async function setOwnerEmailAction(rid: string, email: string) {
  return act('venue.email', async () => {
    const me = await requireAdmin();
    const mail = z.email('L\'email non è valida').parse(email.trim().toLowerCase());
    await asAdmin(async (sql) => {
      const [taken] = await sql`select 1 from users where email = ${mail} and restaurant_id is distinct from ${uuid.parse(rid)}`;
      if (taken) throw new AppError('Questa email è già usata da un altro account.');
      const [u] = await sql<{ id: string }[]>`update users set email = ${mail} where id = (select id from users where restaurant_id = ${rid} order by created_at limit 1) returning id`;
      if (u) await sql`delete from sessions where user_id = ${u.id}`;
      await audit(sql, me, rid, 'user.email', `Email di accesso cambiata in ${mail}`);
    });
  });
}

export async function suspendAction(rid: string, reason: string) {
  return act('venue.suspend', async () => {
    const me = await requireAdmin();
    await asAdmin(async (sql) => {
      const r = await sql`update restaurants set status = 'suspended', suspended_reason = ${reason.trim().slice(0, 300)} where id = ${uuid.parse(rid)} and status = 'active' returning 1`;
      if (!r.length) throw new AppError('Il cliente non è attivo.');
      await audit(sql, me, rid, 'venue.suspend', `Account sospeso${reason.trim() ? `: ${reason.trim()}` : ''}`);
    });
  });
}
export async function reactivateAction(rid: string) {
  return act('venue.reactivate', async () => {
    const me = await requireAdmin();
    await asAdmin(async (sql) => {
      const r = await sql`update restaurants set status = 'active', suspended_reason = null, deleted_at = null where id = ${uuid.parse(rid)} and status <> 'active' returning 1`;
      if (!r.length) throw new AppError('Il cliente è già attivo.');
      await audit(sql, me, rid, 'venue.reactivate', 'Account riattivato');
    });
  });
}

/** Eliminazione in due tempi: prima spento e recuperabile per 30 giorni, poi cancellato davvero. */
export async function deleteVenueAction(rid: string, typed: string) {
  return act('venue.delete', async () => {
    const me = await requireAdmin();
    const v = await loadVenue({ id: rid });
    if (!v) throw new AppError('Cliente non trovato.');
    if (typed.trim() !== v.restaurant.name) throw new AppError('Il nome scritto non corrisponde.');
    if (v.sub.stripe_subscription_id && v.sub.status !== 'canceled') await cancelStripe(v.sub.stripe_subscription_id, true);
    await asAdmin(async (sql) => {
      await sql`update restaurants set status = 'deleted', deleted_at = now() where id = ${rid}`;
      await sql`delete from sessions where user_id in (select id from users where restaurant_id = ${rid}) or device_id in (select id from devices where restaurant_id = ${rid})`;
      await audit(sql, me, rid, 'venue.delete', 'Cliente eliminato: dati recuperabili per 30 giorni');
    });
  });
}
export async function purgeVenueAction(rid: string, typed: string) {
  return act('venue.purge', async () => {
    const me = await requireAdmin();
    const v = await loadVenue({ id: rid });
    if (!v || v.restaurant.status !== 'deleted') throw new AppError('Si possono cancellare per sempre solo i clienti già eliminati.');
    if (typed.trim() !== v.restaurant.name) throw new AppError('Il nome scritto non corrisponde.');
    await purgeVenue(rid, me);
  });
}

export async function saveNotesAction(rid: string, notes: string) {
  return act('venue.notes', async () => {
    await requireAdmin();
    await asAdmin((sql) => sql`update restaurants set internal_notes = ${notes.slice(0, 5000)} where id = ${uuid.parse(rid)}`);
  });
}

export async function changePlanAction(rid: string, input: { plan_id: string; monthly_cents: number }) {
  return act('plan.change', async () => {
    const me = await requireAdmin();
    const d = z.object({ plan_id: z.string(), monthly_cents: z.number().int().min(0) }).parse(input);
    await changePlan(me, uuid.parse(rid), d.plan_id, d.monthly_cents);
  });
}

export async function setSubscriptionAction(rid: string, input: { activated_at: string; period_end: string; setup_cents: number; hardware_included: boolean; billing: 'manual' | 'stripe' }) {
  return act('subscription.edit', async () => {
    const me = await requireAdmin();
    const d = z.object({ activated_at: date, period_end: date, setup_cents: z.number().int().min(0), hardware_included: z.boolean(), billing: z.enum(['manual', 'stripe']) })
      .refine((x) => x.period_end > x.activated_at, 'La scadenza deve essere dopo l\'attivazione').parse(input);
    await asAdmin(async (sql) => {
      const [s] = await sql<{ billing: string; stripe_subscription_id: string | null; status: string }[]>`select * from subscriptions where restaurant_id = ${uuid.parse(rid)} for update`;
      if (!s) throw new AppError('Cliente non trovato.');
      if (s.stripe_subscription_id && s.status !== 'canceled') {
        // Con Stripe attivo le date e gli addebiti li decide Stripe: cambiarle qui creerebbe due verità.
        throw new AppError('Questo abbonamento è gestito da Stripe: date e pagamenti si modificano da lì.');
      }
      const status = d.billing === 'stripe' ? 'pending' : 'active';
      await sql`update subscriptions set activated_at = ${d.activated_at}, period_end = ${d.billing === 'stripe' ? null : d.period_end}, setup_cents = ${d.setup_cents},
        hardware_included = ${d.hardware_included}, billing = ${d.billing}, status = ${status}, cancel_at_period_end = false, updated_at = now() where restaurant_id = ${rid}`;
      await audit(sql, me, rid, 'subscription.edit', `Abbonamento aggiornato, scadenza ${d.period_end.toLocaleDateString('it-IT')}`, { ...d });
    });
  });
}

export async function renewAction(rid: string, input: { months: number; amount_cents: number; method: string; invoice_number: string }) {
  return act('subscription.renew', async () => {
    const me = await requireAdmin();
    const d = z.object({ months: z.number().int().min(1).max(24), amount_cents: z.number().int().min(0), method: z.enum(['transfer', 'cash', 'card', 'other']), invoice_number: z.string().trim().max(60) }).parse(input);
    const v = await loadVenue({ id: rid });
    if (!v) throw new AppError('Cliente non trovato.');
    if (v.sub.billing === 'stripe') throw new AppError('Questo abbonamento si rinnova da solo con Stripe.');
    return asAdmin(async (sql) => {
      const { grace_days } = await getSettings();
      const end = await extendPeriod(sql, rid, d.months, grace_days);
      await sql`insert into payments ${sql({ restaurant_id: rid, kind: 'subscription', amount_cents: d.amount_cents, status: 'paid', method: d.method, months: d.months, invoice_number: d.invoice_number, description: `Rinnovo ${v.plan.name}, ${d.months} ${d.months === 1 ? 'mese' : 'mesi'}`, paid_at: new Date() } as Record<string, unknown>)}`;
      // Il rinnovo salda la richiesta generata in automatico per lo stesso periodo.
      await sql`delete from payments where restaurant_id = ${rid} and status = 'pending' and kind = 'subscription' and months > 0`;
      await audit(sql, me, rid, 'subscription.renew', `Rinnovato fino al ${end.toLocaleDateString('it-IT')}`, { ...d });
      return end;
    });
  });
}

export async function cancelSubscriptionAction(rid: string) {
  return act('subscription.cancel', async () => {
    const me = await requireAdmin();
    const v = await loadVenue({ id: rid });
    if (!v) throw new AppError('Cliente non trovato.');
    if (v.sub.stripe_subscription_id && v.sub.status !== 'canceled') await cancelStripe(v.sub.stripe_subscription_id, false);
    await asAdmin(async (sql) => {
      await sql`update subscriptions set cancel_at_period_end = true, updated_at = now() where restaurant_id = ${rid}`;
      await audit(sql, me, rid, 'subscription.cancel', 'Disdetta a fine periodo');
    });
  });
}

export async function addPaymentAction(rid: string, input: { kind: string; amount_cents: number; description: string; due_at: string }) {
  return act('payment.add', async () => {
    const me = await requireAdmin();
    const d = z.object({ kind: z.enum(['setup', 'other']), amount_cents: z.number().int().min(1, 'Scrivi l\'importo'), description: z.string().trim().min(2, 'Scrivi a cosa si riferisce').max(200), due_at: date }).parse(input);
    await asAdmin(async (sql) => {
      await sql`insert into payments ${sql({ ...d, restaurant_id: uuid.parse(rid), status: 'pending', method: 'transfer' })}`;
      await audit(sql, me, rid, 'payment.add', `Pagamento richiesto: ${d.description}`, { amount_cents: d.amount_cents });
    });
  });
}
export async function markPaidAction(paymentId: string, input: { method: string; invoice_number: string; paid_at: string }) {
  return act('payment.paid', async () => {
    const me = await requireAdmin();
    const d = z.object({ method: z.enum(['transfer', 'cash', 'card', 'other']), invoice_number: z.string().trim().max(60), paid_at: date }).parse(input);
    return markPaid(me, uuid.parse(paymentId), d);
  });
}
export async function voidPaymentAction(paymentId: string) {
  return act('payment.void', async () => {
    const me = await requireAdmin();
    await asAdmin(async (sql) => {
      const [p] = await sql<{ restaurant_id: string; description: string }[]>`delete from payments where id = ${uuid.parse(paymentId)} and status = 'pending' returning restaurant_id, description`;
      if (!p) throw new AppError('Si possono annullare solo i pagamenti in attesa.');
      await audit(sql, me, p.restaurant_id, 'payment.void', `Richiesta di pagamento annullata: ${p.description}`);
    });
  });
}

const PlanSchema = z.object({
  name: z.string().trim().min(2).max(40), tagline: z.string().trim().max(120),
  setup_cents: z.number().int().min(0), setup_hw_cents: z.number().int().min(0).nullable(), monthly_cents: z.number().int().min(0),
  features: FeaturesSchema, limits: LimitsSchema,
});
export type PlanInput = z.input<typeof PlanSchema>;
export async function savePlanAction(id: string, input: PlanInput) {
  return act('plan.save', async () => {
    const me = await requireAdmin();
    const d = PlanSchema.parse(input);
    await asAdmin(async (sql) => {
      const r = await sql`update plans set name = ${d.name}, tagline = ${d.tagline}, setup_cents = ${d.setup_cents}, setup_hw_cents = ${d.setup_hw_cents},
        monthly_cents = ${d.monthly_cents}, features = ${sql.json(d.features)}, limits = ${sql.json(d.limits)}, updated_at = now() where id = ${id} returning 1`;
      if (!r.length) throw new AppError('Piano non trovato.');
      await audit(sql, me, null, 'plan.save', `Piano ${d.name} aggiornato`, { ...d });
    });
  });
}

const SettingsSchema = z.object({
  brand_name: z.string().trim().min(2, 'Il nome è troppo corto').max(40), support_email: z.union([z.literal(''), z.email('Email di assistenza non valida')]),
  support_phone: z.string().trim().max(40), legal_name: z.string().trim().max(120), legal_address: z.string().trim().max(200),
  vat_number: z.string().trim().max(30), privacy_email: z.union([z.literal(''), z.email('Email privacy non valida')]), grace_days: z.number().int().min(0).max(60),
});
export async function saveSettingsAction(input: z.input<typeof SettingsSchema>) {
  return act('settings.save', async () => {
    const me = await requireAdmin();
    const d = SettingsSchema.parse(input);
    await asAdmin(async (sql) => {
      await sql`update platform_settings set ${sql({ ...d, updated_at: new Date() })}`;
      await audit(sql, me, null, 'settings.save', 'Impostazioni della piattaforma aggiornate');
    });
  });
}

export async function addAdminAction(name: string, email: string) {
  return act('admin.add', async () => {
    const me = await requireAdmin();
    const mail = z.email('L\'email non è valida').parse(email.trim().toLowerCase());
    const id = await asAdmin(async (sql) => {
      const [u] = await sql<{ id: string }[]>`insert into users (email, name, role) values (${mail}, ${name.trim()}, 'admin') on conflict (email) do nothing returning id`;
      if (!u) throw new AppError('Questa email è già usata.');
      await audit(sql, me, null, 'admin.add', `Nuovo amministratore: ${mail}`);
      return u.id;
    });
    return invite(id, mail, (await getSettings()).brand_name);
  });
}
export async function toggleAdminAction(id: string, disabled: boolean) {
  return act('admin.toggle', async () => {
    const me = await requireAdmin();
    if (id === me.id) throw new AppError('Non puoi disattivare il tuo stesso account.');
    await asAdmin(async (sql) => {
      const [u] = await sql<{ email: string }[]>`update users set disabled = ${disabled} where id = ${uuid.parse(id)} and role = 'admin' returning email`;
      if (!u) throw new AppError('Account non trovato.');
      if (disabled) await sql`delete from sessions where user_id = ${id}`;
      await audit(sql, me, null, 'admin.toggle', `${u.email} ${disabled ? 'disattivato' : 'riattivato'}`);
    });
  });
}

/** Solo in caso di codice compromesso: chi lo usa deve ristampare quel QR. */
export async function regenerateQrAction(qrId: string) {
  return act('qr.regenerate', async () => {
    const me = await requireAdmin();
    await asAdmin(async (sql) => {
      const [q] = await sql<{ restaurant_id: string }[]>`update qr_codes set code = ${newCode()} where id = ${uuid.parse(qrId)} returning restaurant_id`;
      if (!q) throw new AppError('QR non trovato.');
      await audit(sql, me, q.restaurant_id, 'qr.regenerate', 'Codice QR rigenerato: quello stampato non funziona più');
    });
  });
}
