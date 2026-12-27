import { beforeAll, describe, expect, it } from 'vitest';
import { GET as exportRoute } from '@/app/api/locale/[rid]/export/route';
import { GET as live } from '@/app/api/live/[rid]/route';
import { GET as menuPdf } from '@/app/api/pdf/[rid]/menu/route';
import { GET as qrPdf } from '@/app/api/pdf/[rid]/qr/route';
import { GET as service, POST as command } from '@/app/api/service/[rid]/route';
import { publish } from '@/server/menu';
import { suspendAction } from '@/server/actions/admin';
import { deleteItemAction, publishAction, saveItemAction } from '@/server/actions/menu';
import { renewQrAction, toggleQrAction } from '@/server/actions/tables';
import { saveInfoAction } from '@/server/actions/venue';
import { openTicketAction, replyTicketAction, staffReplyAction } from '@/server/actions/tickets';
import { asAdmin, asDevice, asGuest, asTenant, pool, system } from '@/server/db';
import { requestService } from '@/server/orders';
import { workspaceFor } from '@/server/workspace';
import { admin, as, dish, itemInput, ownerOf, post, tables, venue, venueNow } from './helpers/world';

let a: Awaited<ReturnType<typeof venue>>, b: typeof a, itemB: string, kitchen: string, ticketB: string;
beforeAll(async () => {
  [a, b] = [await venue(), await venue()];
  itemB = await dish(b.rid);
  const w = await ownerOf(b);
  await publish(w, { kind: 'change', note: '' });
  const [t] = await tables(b.rid);
  await requestService(await venueNow(b.rid), { r: b.rid, t: t.id, n: 1, at: Date.now() }, 'waiter');
  await openTicketAction(b.rid, { subject: 'Domanda', category: 'menu', body: 'Testo' });
  ticketB = (await system((sql) => sql<{ id: string }[]>`select id from tickets where restaurant_id = ${b.rid}`))[0].id;
  kitchen = (await asTenant(a.rid, (sql) => sql<{ id: string }[]>`insert into devices ${sql({ restaurant_id: a.rid, name: 'Cucina', kind: 'kitchen', paired_at: new Date() })} returning id`))[0].id;
});

describe('il database separa i locali', () => {
  it('il ruolo applicativo non può scavalcare la RLS', async () => {
    const [r] = await pool()<{ rolsuper: boolean; rolbypassrls: boolean }[]>`select rolsuper, rolbypassrls from pg_roles where rolname = current_user`;
    expect(r).toEqual({ rolsuper: false, rolbypassrls: false });
    const open = await pool()`select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and relname <> 'schema_migrations' and not (relrowsecurity and relforcerowsecurity)`;
    expect(open).toHaveLength(0);
  });
  it('senza ambito non si legge nulla', async () => {
    for (const t of ['restaurants', 'users', 'orders', 'items', 'payments', 'sessions', 'auth_tokens']) expect((await pool().unsafe(`select 1 from ${t}`)).length, t).toBe(0);
  });
  it('in ogni tabella un locale vede solo le proprie righe', async () => {
    const all = await system((sql) => sql<{ table_name: string }[]>`select table_name from information_schema.columns where table_schema = 'public' and column_name = 'restaurant_id'`);
    expect(all.length).toBeGreaterThan(15);
    for (const run of [asTenant, asDevice, asGuest])
      for (const { table_name: t } of all) {
        const n = await run(a.rid, (sql) => sql.unsafe(`select 1 from ${t} where restaurant_id = '${b.rid}'`));
        expect(n.length, t).toBe(0);
      }
  });
  it('non si scrive nel locale di un altro, nemmeno conoscendo gli id', async () => {
    await expect(asTenant(a.rid, (sql) => sql`insert into categories ${sql({ restaurant_id: b.rid, name: 'Intruso' })}`)).rejects.toThrow(/row-level security/);
    expect((await asTenant(a.rid, (sql) => sql`update items set price_cents = 1 where id = ${itemB} returning id`)).length).toBe(0);
    expect((await asTenant(a.rid, (sql) => sql`delete from items where id = ${itemB} returning id`)).length).toBe(0);
  });
  it('il cliente al tavolo non legge account, pagamenti, richieste o dispositivi', async () => {
    for (const t of ['users', 'payments', 'subscriptions', 'tickets', 'ticket_messages', 'devices', 'audit_log', 'sessions', 'auth_tokens', 'categories', 'qr_codes'])
      expect((await asGuest(b.rid, (sql) => sql.unsafe(`select 1 from ${t}`))).length, t).toBe(0);
  });
  it('il ristoratore non si cambia piano, stato o indirizzo da solo', async () => {
    expect((await asTenant(a.rid, (sql) => sql`update subscriptions set plan_id = 'premium', monthly_cents = 0 returning 1`)).length).toBe(0);
    await expect(asTenant(a.rid, (sql) => sql`update restaurants set slug = 'altro'`)).rejects.toThrow(/riservata/);
    await expect(asTenant(a.rid, (sql) => sql`insert into payments ${sql({ restaurant_id: a.rid, kind: 'setup', amount_cents: 0, status: 'paid' })}`)).rejects.toThrow();
  });
  it('il registro non si riscrive', async () => { await expect(asAdmin((sql) => sql`update audit_log set summary = ''`)).rejects.toThrow(/permission denied/); });
});

describe('le funzioni controllano chi chiama', () => {
  const calls = (rid: string): Record<string, () => Promise<Response>> => {
    const c = { params: Promise.resolve({ rid }) } as never, r = (p: string) => new Request(`http://localhost:3000${p}`);
    return { esportazione: () => exportRoute(r('/x'), c), 'pdf menù': () => menuPdf(r('/x'), c), 'pdf qr': () => qrPdf(r('/x'), c), servizio: () => service(r('/x'), c), live: () => live(r('/x'), c), comando: () => command(post('/x', { do: 'request', id: crypto.randomUUID() }), c) };
  };
  it('senza accesso: 401 ovunque', async () => { await as(null); for (const [n, f] of Object.entries(calls(b.rid))) expect((await f()).status, n).toBe(401); });
  it('il proprietario di un altro locale: 403 ovunque', async () => { await as({ user_id: a.userId }); for (const [n, f] of Object.entries(calls(b.rid))) expect((await f()).status, n).toBe(403); });
  it('le azioni rifiutano un locale altrui', async () => {
    await as({ user_id: a.userId });
    const [t] = await tables(b.rid);
    const qr = (await system((sql) => sql<{ id: string }[]>`select id from qr_codes where table_id = ${t.id}`))[0].id;
    for (const r of [await deleteItemAction(b.rid, itemB), await publishAction(b.rid, { kind: 'change', note: '' }), await saveInfoAction(b.rid, {}), await toggleQrAction(b.rid, qr, false), await renewQrAction(a.rid, qr), await replyTicketAction(a.rid, ticketB, 'ciao')]) expect(r.ok).toBe(false);
  });
  it('un piatto non si può spostare nella categoria di un altro locale', async () => {
    await as({ user_id: a.userId });
    const [c] = await system((sql) => sql<{ id: string }[]>`select id from categories where restaurant_id = ${b.rid}`);
    expect(await saveItemAction(a.rid, null, itemInput(c.id))).toMatchObject({ ok: false });
  });
  it('le azioni amministrative rifiutano il ristoratore', async () => {
    await as({ user_id: a.userId });
    expect(await suspendAction(b.rid, 'x')).toMatchObject({ ok: false });
    expect(await staffReplyAction(ticketB, 'x', false)).toMatchObject({ ok: false });
  });
  it('il tablet della cucina vede solo il servizio del suo locale', async () => {
    await as({ device_id: kitchen });
    expect((await calls(a.rid).servizio()).status).toBe(200);
    expect((await calls(a.rid).comando()).status).toBe(403);
    expect((await calls(a.rid).esportazione()).status).toBe(403);
    expect((await calls(b.rid).servizio()).status).toBe(403);
    expect(await publishAction(a.rid, { kind: 'change', note: '' })).toMatchObject({ ok: false });
  });
  it('scollegato il tablet, l\'accesso finisce subito', async () => {
    await as({ device_id: kitchen });
    await asTenant(a.rid, (sql) => sql`update devices set revoked_at = now() where id = ${kitchen}`);
    expect((await calls(a.rid).servizio()).status).toBe(401);
  });
  it('una richiesta da un altro sito viene respinta', async () => {
    await as({ user_id: a.userId });
    const r = await command(post('/x', {}, { 'sec-fetch-site': 'cross-site' }), { params: Promise.resolve({ rid: a.rid }) } as never);
    expect(r.status).toBe(403);
  });
  it('l\'amministratore entra ovunque', async () => { await as({ user_id: await admin() }); expect((await workspaceFor(b.rid)).isAdmin).toBe(true); });
});
