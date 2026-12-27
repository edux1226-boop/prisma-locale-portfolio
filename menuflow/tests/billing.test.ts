import Stripe from 'stripe';
import { beforeAll, describe, expect, it } from 'vitest';
import { POST as webhook } from '@/app/api/stripe/webhook/route';
import { POST as cron } from '@/app/api/cron/route';
import { addPaymentAction, markPaidAction, renewAction, purgeVenueAction, deleteVenueAction } from '@/server/actions/admin';
import { checkoutAction } from '@/server/actions/venue';
import { asAdmin, system } from '@/server/db';
import { exportVenue } from '@/server/privacy';
import { listPayments } from '@/server/overview';
import { admin, as, dish, ownerOf, venue, venueNow } from './helpers/world';

const SECRET = 'whsec_prova';
let n = 0;
const T0 = 1_780_000_000;
const event = (type: string, object: Record<string, unknown>, at = T0 + ++n, id = `evt_${crypto.randomUUID()}`) => ({ id, object: 'event', type, created: at, data: { object } });
const deliver = (e: unknown, signature?: string) => {
  const body = JSON.stringify(e);
  return webhook(new Request('http://localhost:3000/api/stripe/webhook', { method: 'POST', body, headers: { 'stripe-signature': signature ?? Stripe.webhooks.generateTestHeaderString({ payload: body, secret: SECRET }) } }));
};
const sub = (c: string, status: string, x: Record<string, unknown> = {}) => ({ id: `sub_${c}`, object: 'subscription', customer: c, status, start_date: T0, cancel_at_period_end: false, cancel_at: null, ended_at: null, metadata: {}, items: { data: [{ current_period_end: Math.floor(Date.now() / 1000) + 30 * 86_400 }] }, ...x });
const line = (amount: number, type: string, description: string) => ({ amount, description, parent: { type } });
const invoice = (c: string, id = `in_${c}`) => ({ id, object: 'invoice', customer: c, number: 'F-1', hosted_invoice_url: 'https://stripe.test/i', status_transitions: { paid_at: T0 }, lines: { data: [line(6000, 'subscription_item_details', 'Abbonamento'), line(30000, 'invoice_item_details', 'Installazione')] } });
async function client() {
  const v = await venue({ billing: 'stripe' }), c = `cus_${v.rid.slice(0, 8)}`;
  await system((sql) => sql`update subscriptions set stripe_customer_id = ${c} where restaurant_id = ${v.rid}`);
  return { ...v, c };
}
const state = async (rid: string) => { const v = await venueNow(rid); return [v.sub.status, v.access.state]; };
beforeAll(() => { process.env.STRIPE_WEBHOOK_SECRET = SECRET; });

describe('notifiche di Stripe', () => {
  it('firma assente o falsa: rifiutata, nulla cambia', async () => {
    const v = await client(), e = event('customer.subscription.updated', sub(v.c, 'active'));
    expect((await deliver(e, '')).status).toBe(400); expect((await deliver(e, 't=1,v1=abc')).status).toBe(400);
    expect(await state(v.rid)).toEqual(['pending', 'pending']);
  });
  it('primo pagamento: attiva e registra installazione e canone separati', async () => {
    const v = await client();
    for (const e of [event('checkout.session.completed', { mode: 'subscription', customer: v.c, subscription: `sub_${v.c}`, metadata: { restaurant_id: v.rid } }), event('invoice.paid', invoice(v.c)), event('customer.subscription.updated', sub(v.c, 'active'))]) expect((await deliver(e)).status).toBe(200);
    expect(await state(v.rid)).toEqual(['active', 'ok']);
    expect((await listPayments({ rid: v.rid })).map((p) => [p.kind, p.amount_cents, p.status]).sort()).toEqual([['setup', 30000, 'paid'], ['subscription', 6000, 'paid']]);
  });
  it('la stessa notifica due volte conta una volta', async () => {
    const v = await client(), e = event('invoice.paid', invoice(v.c)); await deliver(e); await deliver(e); await deliver({ ...e, id: 'evt_altro' + v.c });
    expect(await listPayments({ rid: v.rid })).toHaveLength(2);
  });
  it('pagamento fallito, poi riuscito', async () => {
    const v = await client(); await deliver(event('customer.subscription.updated', sub(v.c, 'active')));
    await deliver(event('invoice.payment_failed', invoice(v.c))); expect(await state(v.rid)).toEqual(['past_due', 'grace']);
    await deliver(event('invoice.paid', invoice(v.c))); await deliver(event('customer.subscription.updated', sub(v.c, 'active')));
    expect(await state(v.rid)).toEqual(['active', 'ok']); expect((await listPayments({ rid: v.rid })).every((p) => p.status === 'paid')).toBe(true);
  });
  it('notizie vecchie arrivate in ritardo non spengono chi ha pagato', async () => {
    const v = await client(), late = event('customer.subscription.updated', sub(v.c, 'past_due')), failed = event('invoice.payment_failed', invoice(v.c));
    await deliver(event('invoice.paid', invoice(v.c))); await deliver(event('customer.subscription.updated', sub(v.c, 'active')));
    await deliver(late); await deliver(failed);
    expect(await state(v.rid)).toEqual(['active', 'ok']);
  });
  it('disdetta: attivo fino a fine periodo, poi spento', async () => {
    const v = await client(); await deliver(event('customer.subscription.updated', sub(v.c, 'active', { cancel_at_period_end: true })));
    expect(await venueNow(v.rid)).toMatchObject({ sub: { cancel_at_period_end: true }, access: { state: 'ok' } });
    await deliver(event('customer.subscription.deleted', sub(v.c, 'canceled', { ended_at: Math.floor(Date.now() / 1000) - 5 })));
    expect(await state(v.rid)).toEqual(['canceled', 'blocked']);
  });
  it('un cliente sconosciuto non rompe nulla', async () => { expect((await deliver(event('invoice.paid', invoice('cus_ignoto')))).status).toBe(200); });
});

describe('incassi a mano', () => {
  it('il rinnovo parte dalla scadenza, non da oggi', async () => {
    const v = await venue({}, new Date(Date.now() - 20 * 86_400_000)), before = (await venueNow(v.rid)).sub.period_end!;
    await as({ user_id: await admin() });
    expect((await renewAction(v.rid, { months: 1, amount_cents: 6000, method: 'transfer', invoice_number: '12' })).ok).toBe(true);
    const days = ((await venueNow(v.rid)).sub.period_end!.getTime() - before.getTime()) / 86_400_000;
    expect(days).toBeGreaterThan(27); expect(days).toBeLessThan(32);
  });
  it('un pagamento si incassa una volta sola', async () => {
    const v = await venue(); await as({ user_id: await admin() });
    await addPaymentAction(v.rid, { kind: 'other', amount_cents: 5000, description: 'Foto dei piatti', due_at: '2026-12-31' });
    const p = (await listPayments({ rid: v.rid })).find((x) => x.description === 'Foto dei piatti')!, paid = () => markPaidAction(p.id, { method: 'cash', invoice_number: '', paid_at: '2026-12-31' });
    expect((await paid()).ok).toBe(true); expect((await paid()).ok).toBe(false);
  });
  it('la manutenzione chiede il rinnovo una volta e solo con la chiave', async () => {
    const v = await venue({}, new Date(Date.now() - 27 * 86_400_000));
    const run = (h: Record<string, string> = {}) => cron(new Request('http://localhost:3000/api/cron', { method: 'POST', headers: h }));
    expect((await run()).status).toBe(401); expect((await run({ authorization: 'Bearer sbagliata' })).status).toBe(401);
    const ok = { authorization: 'Bearer cron-di-prova' }; await run(ok); expect((await run(ok)).status).toBe(200);
    expect((await listPayments({ rid: v.rid })).filter((p) => p.description.startsWith('Rinnovo'))).toHaveLength(1);
  });
  it('senza chiave Stripe il pagamento online spiega cosa manca', async () => {
    const v = await venue({ billing: 'stripe' }); await ownerOf(v);
    expect(await checkoutAction(v.rid)).toMatchObject({ ok: false, error: expect.stringContaining('STRIPE_SECRET_KEY') });
  });
});

describe('dati personali', () => {
  it('esporta tutto ciò che riguarda il locale, senza segreti', async () => {
    const v = await venue(); await dish(v.rid); const x = JSON.stringify(await exportVenue(v.rid));
    expect(x).toContain('Margherita'); expect(x).not.toMatch(/password_hash|pairing_hash|internal_notes/);
  });
  it('la cancellazione chiede il nome esatto e non lascia nulla', async () => {
    const v = await venue({ name: 'Da Cancellare' }); await dish(v.rid); await as({ user_id: await admin() });
    expect((await deleteVenueAction(v.rid, 'sbagliato')).ok).toBe(false);
    expect((await deleteVenueAction(v.rid, 'Da Cancellare')).ok).toBe(true); expect((await venueNow(v.rid)).access.state).toBe('blocked');
    expect((await purgeVenueAction(v.rid, 'Da Cancellare')).ok).toBe(true);
    for (const t of ['restaurants where id', 'users where restaurant_id', 'items where restaurant_id', 'payments where restaurant_id']) expect((await asAdmin((sql) => sql.unsafe(`select 1 from ${t} = '${v.rid}'`))).length).toBe(0);
  });
});
