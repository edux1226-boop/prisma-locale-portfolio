import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { GET as findOrder, POST as orderRoute } from '@/app/api/m/[slug]/orders/route';
import { GET as scanRoute } from '@/app/q/[code]/route';
import { serviceSettings, type ServiceSnapshot, finishRequest, moveOrder, requestService, serviceSnapshot, setTable, tableOrders } from '@/server/orders';
import { asTenant, system } from '@/server/db';
import { subscribe } from '@/server/live';
import { publish } from '@/server/menu';
import { orderStats } from '@/server/stats';
import { liveMenu } from '@/server/public';
import { renewQrAction } from '@/server/actions/tables';
import type { Order } from '@/lib/order-types';
import { renewOf } from './helpers/orders';
import { request } from './helpers/next';
import { dish, ownerOf, post, scan, tables, venue, venueNow } from './helpers/world';

const option = { id: 'imp', name: 'Impasto', type: 'single' as const, required: true, choices: [{ id: 'c', name: 'Classico', delta_cents: 0 }, { id: 'i', name: 'Integrale', delta_cents: 100 }] };
type Room = Awaited<ReturnType<typeof open>>;
async function open(settings: Record<string, boolean> = {}) {
  const v = await venue({ tables: 3 });
  const pizza = await dish(v.rid, { options: [option] }), beer = await dish(v.rid, { name: 'Birra', price_cents: 400 });
  const w = await ownerOf(v);
  await publish(w, { kind: 'change', note: '' });
  if (Object.keys(settings).length) await asTenant(v.rid, (sql) => sql`update restaurants set settings = settings || ${sql.json(settings)}`);
  return { ...v, pizza, beer, w, tables: await tables(v.rid) };
}
const send = async (r: { slug: string }, lines: unknown[], key: string = randomUUID(), note = '') => {
  const res = await orderRoute(post('/x', { lines, note }, { 'idempotency-key': key }), { params: Promise.resolve({ slug: r.slug }) } as never);
  const body = await res.json();
  return { status: res.status, order: body.order as Order, error: body.error as string };
};
const pizzaLine = (r: Room, choice = 'i', quantity = 2) => ({ item_id: r.pizza, quantity, choices: [choice], note: 'senza olio' });
const table = async (r: Room, n: number) => (await serviceSnapshot(r.w)).tables.find((t) => t.number === n)!;

describe('ordine dal tavolo', () => {
  let r: Room;
  beforeAll(async () => { r = await open(); });
  it('il prezzo lo calcola il server, con le varianti', async () => {
    scan(r.rid, r.tables[0]);
    const x = await send(r, [{ ...pizzaLine(r), unit_cents: 1, price: 0 }, { item_id: r.beer, quantity: 1 }], undefined, 'siamo di fretta');
    expect(x.status).toBe(201);
    expect(x.order).toMatchObject({ table_number: 1, status: 'new', note: 'siamo di fretta', total_cents: 2 * 850 + 400 });
    expect(x.order.items[0]).toMatchObject({ name: 'Margherita', quantity: 2, note: 'senza olio', choices: [{ name: 'Integrale' }] });
    expect(await table(r, 1)).toMatchObject({ status: 'waiting', active: 1, total_cents: 2100 });
  });
  it('dieci invii della stessa richiesta fanno un solo ordine', async () => {
    scan(r.rid, r.tables[1]);
    const key = randomUUID();
    const all = await Promise.all(Array.from({ length: 10 }, () => send(r, [pizzaLine(r)], key)));
    expect(new Set(all.map((x) => x.order.id)).size).toBe(1);
    expect(all.filter((x) => x.status === 201)).toHaveLength(1);
    expect((await table(r, 2)).orders).toBe(1);
    const found = await findOrder(new Request(`http://localhost:3000/x?key=${key}`), { params: Promise.resolve({ slug: r.slug }) } as never);
    expect((await found.json()).order.id).toBe(all[0].order.id);
  });
  it('la chiave di un altro tavolo non rivela il suo ordine', async () => {
    scan(r.rid, r.tables[1]); const key = randomUUID(); await send(r, [pizzaLine(r)], key);
    scan(r.rid, r.tables[2]);
    expect((await findOrder(new Request(`http://localhost:3000/x?key=${key}`), { params: Promise.resolve({ slug: r.slug }) } as never)).status).toBe(404);
    expect((await send(r, [pizzaLine(r)], key)).status).toBe(409);
  });
  it('numeri progressivi senza buchi né doppioni, anche con ordini contemporanei', async () => {
    const q = await open();
    const out: number[] = [];
    // Il cookie è condiviso nella simulazione: i tavoli si alternano, gli invii di ciascuno sono paralleli.
    for (const t of q.tables) { scan(q.rid, t); out.push(...(await Promise.all([1, 2, 3].map(() => send(q, [pizzaLine(q)])))).map((x) => x.order.number)); }
    expect(out.sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });
  it('rifiuta quantità, varianti e piatti non validi', async () => {
    scan(r.rid, r.tables[2]);
    for (const line of [{ ...pizzaLine(r), quantity: 0 }, { ...pizzaLine(r), quantity: -3 }, { ...pizzaLine(r), quantity: 1.5 }, { ...pizzaLine(r), choices: [] }, { ...pizzaLine(r), choices: ['c', 'i'] }, { ...pizzaLine(r), choices: ['boh'] }, { ...pizzaLine(r), item_id: randomUUID() }])
      expect((await send(r, [line])).status, JSON.stringify(line)).toBeGreaterThanOrEqual(400);
    expect((await send(r, [])).status).toBe(400);
  });
  it('un piatto finito si blocca con il suo nome', async () => {
    scan(r.rid, r.tables[2]);
    await asTenant(r.rid, (sql) => sql`update items set available = false where id = ${r.beer}`);
    expect(await send(r, [{ item_id: r.beer, quantity: 1 }])).toMatchObject({ status: 409, error: expect.stringContaining('Birra') });
    await asTenant(r.rid, (sql) => sql`update items set available = true where id = ${r.beer}`);
  });
  it('un piatto solo in bozza non si può ordinare', async () => {
    scan(r.rid, r.tables[2]);
    expect((await send(r, [{ item_id: await dish(r.rid, { name: 'Segreto' }), quantity: 1 }])).status).toBe(409);
  });
  it('cambiare il menù non cambia gli ordini già fatti', async () => {
    scan(r.rid, r.tables[2]);
    const { order } = await send(r, [{ item_id: r.beer, quantity: 1 }]);
    await asTenant(r.rid, (sql) => sql`delete from items where id = ${r.beer}`);
    const again = (await tableOrders(r.w, r.tables[2].id)).find((o) => o.id === order.id)!;
    expect(again).toMatchObject({ total_cents: 400, items: [{ name: 'Birra', unit_cents: 400 }] });
  });
});

describe('chi può ordinare', () => {
  it('serve aver inquadrato il QR di questo locale, da meno di 4 ore', async () => {
    const [r, other] = [await open(), await open()];
    request.cookies.delete('mf_table'); expect((await send(r, [pizzaLine(r)])).status).toBe(403);
    scan(other.rid, other.tables[0]); expect((await send(r, [pizzaLine(r)])).status).toBe(403);
    scan(r.rid, r.tables[0], Date.now() - 5 * 3_600_000); expect((await send(r, [pizzaLine(r)])).status).toBe(403);
    scan(r.rid, r.tables[0]); request.cookies.set('mf_table', request.cookies.get('mf_table')!.replace(/^./, (c) => (c === 'a' ? 'b' : 'a')));
    expect((await send(r, [pizzaLine(r)])).status).toBe(403);
  });
  it('chiuso il tavolo, i telefoni di prima non ordinano più; una nuova scansione sì', async () => {
    const r = await open(); scan(r.rid, r.tables[0]);
    const { order } = await send(r, [pizzaLine(r)]);
    await expect(setTable(r.w, r.tables[0].id, 'close')).rejects.toThrow(/da consegnare/);
    await moveOrder(r.w, order.id, 'new', 'delivered');
    expect((await table(r, 1)).status).toBe('occupied');
    await setTable(r.w, r.tables[0].id, 'close');
    expect(await send(r, [pizzaLine(r)])).toMatchObject({ status: 403, error: expect.stringContaining('chiuso') });
    expect(await table(r, 1)).toMatchObject({ status: 'cleaning', orders: 0, total_cents: 0 });
    await setTable(r.w, r.tables[0].id, 'free');
    scan(r.rid, r.tables[0], Date.now() + 5); expect((await send(r, [pizzaLine(r)])).status).toBe(201);
  });
  it('con «solo tavoli aperti» decide il personale; in pausa non si ordina', async () => {
    const r = await open({ require_open_table: true }); scan(r.rid, r.tables[0]);
    expect((await send(r, [pizzaLine(r)])).status).toBe(409);
    await setTable(r.w, r.tables[0].id, 'open'); expect((await send(r, [pizzaLine(r)])).status).toBe(201);
    const p = await open({ ordering: false }); scan(p.rid, p.tables[0]);
    expect(serviceSettings(await venueNow(p.rid)).ordering).toBe(false);
    expect(await send(p, [pizzaLine(p)])).toMatchObject({ status: 409, error: expect.stringContaining('pausa') });
  });
  it('scendendo da Premium gli ordini si fermano ma il menù resta', async () => {
    const r = await open(); scan(r.rid, r.tables[0]);
    await system((sql) => sql`update subscriptions set plan_id = 'advance' where restaurant_id = ${r.rid}`);
    expect((await send(r, [pizzaLine(r)])).status).toBe(403);
    expect(typeof (await liveMenu(r.slug))).toBe('object');
  });
  it('il QR porta sempre allo stesso menù; rinnovarlo spegne quello vecchio', async () => {
    const r = await open(), t = r.tables[0], go = async (code: string) => scanRoute(new Request(`http://localhost:3000/q/${code}`), { params: Promise.resolve({ code }) } as never);
    const res = await go(t.code);
    expect(res.headers.get('location')).toContain(`/m/${r.slug}`); expect(res.headers.get('set-cookie')).toContain('mf_table='); expect(res.headers.get('set-cookie')).toContain('HttpOnly');
    await renewOf(r, t.id, renewQrAction);
    expect((await go(t.code)).headers.get('location')).toContain('qr-non-attivo');
    expect((await go((await tables(r.rid)).find((x) => x.id === t.id)!.code)).headers.get('location')).toContain(`/m/${r.slug}`);
  });
});

describe('cucina e sala', () => {
  it('due schermi sullo stesso ordine: il secondo non sovrascrive', async () => {
    const r = await open(); scan(r.rid, r.tables[0]);
    const { order } = await send(r, [pizzaLine(r)]);
    const both = await Promise.all([moveOrder(r.w, order.id, 'new', 'preparing'), moveOrder(r.w, order.id, 'new', 'cancelled')]);
    expect(both.filter((x) => x.moved)).toHaveLength(1);
    expect(both[0].order.status).toBe(both[1].order.status);
  });
  it('un ordine pronto non si annulla e uno annullato non torna indietro', async () => {
    const r = await open(); scan(r.rid, r.tables[0]);
    const { order: a } = await send(r, [pizzaLine(r)]), { order: b } = await send(r, [pizzaLine(r)]);
    await moveOrder(r.w, a.id, 'new', 'ready'); await expect(moveOrder(r.w, a.id, 'ready', 'cancelled')).rejects.toThrow();
    await moveOrder(r.w, b.id, 'new', 'cancelled'); expect((await moveOrder(r.w, b.id, 'cancelled', 'new')).moved).toBe(false);
    expect((await table(r, 1)).total_cents).toBe(1700);
  });
  it('la cucina viene avvisata entro un secondo, e solo del suo locale', async () => {
    const [r, other] = [await open(), await open()], heard: string[] = [], wrong: string[] = [];
    const off = [subscribe(r.rid, (k) => heard.push(k)), subscribe(other.rid, (k) => wrong.push(k))];
    await new Promise((d) => setTimeout(d, 400));
    scan(r.rid, r.tables[0]); await send(r, [pizzaLine(r)]);
    await expect.poll(() => heard, { timeout: 1000 }).toContain('orders');
    expect(wrong.filter((k) => k !== 'resync')).toEqual([]); off.forEach((f) => f());
  });
  it('una chiamata sola finché nessuno risponde', async () => {
    const r = await open(), v = await venueNow(r.rid), pass = { r: r.rid, t: r.tables[0].id, n: 1, at: Date.now() };
    await Promise.all([1, 2, 3].map(() => requestService(v, pass, 'waiter'))); await requestService(v, pass, 'bill');
    const s: ServiceSnapshot = await serviceSnapshot(r.w), calls = s.tables[0].requests;
    expect(calls.map((c) => c.kind).sort()).toEqual(['bill', 'waiter']);
    await finishRequest(r.w, calls[0].id); expect((await table(r, 1)).requests).toHaveLength(1);
  });
  it('le statistiche escludono gli ordini annullati', async () => {
    const r = await open(); scan(r.rid, r.tables[0]);
    await send(r, [pizzaLine(r)]); const { order } = await send(r, [pizzaLine(r)]); await moveOrder(r.w, order.id, 'new', 'cancelled');
    expect(await orderStats(r.w, 7)).toMatchObject({ orders: 1, value: 1700, cancelled: 1, items: [{ name: 'Margherita', n: 2, value: 1700 }] });
  });
});
