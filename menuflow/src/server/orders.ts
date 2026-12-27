import 'server-only';
import { z } from 'zod';
import { AppError } from '@/lib/errors';
import { priceLine, type PricedLine } from '@/lib/menu';
import type { GuestState, Order, OrderStatus } from '@/lib/order-types';
import { audit, type Actor } from './audit';
import { asDevice, asGuest, asTenant, system, type Tx } from './db';
import type { Live } from './public';
import type { TablePass } from './table-pass';
import type { Venue, Workspace } from './workspace';

export type ServiceSettings = { ordering: boolean; waiter_call: boolean; bill_request: boolean; require_open_table: boolean };
export const serviceSettings = (v: Venue): ServiceSettings => {
  const s = v.restaurant.settings as Partial<ServiceSettings>;
  return { ordering: s.ordering ?? true, waiter_call: s.waiter_call ?? true, bill_request: s.bill_request ?? true, require_open_table: s.require_open_table ?? false };
};

const plain = <T,>(v: unknown) => JSON.parse(JSON.stringify(v)) as T;
export async function readOrders(sql: Tx, where: ReturnType<Tx>, order = sql`o.created_at`, limit = 300): Promise<Order[]> {
  return plain<Order[]>(await sql`
    select o.id, o.number, o.table_id, o.table_number, o.status, o.note, o.total_cents, o.created_at, o.preparing_at, o.ready_at, o.delivered_at,
      (select coalesce(json_agg(json_build_object('name', i.name, 'quantity', i.quantity, 'unit_cents', i.unit_cents, 'choices', i.choices, 'note', i.note) order by i.position), '[]')
       from order_items i where i.order_id = o.id) items
    from orders o where ${where} order by ${order} limit ${limit}`);
}

// ---------------------------------------------------------------- cliente al tavolo
type TableRow = { id: string; number: number; status: string; access_valid_from: Date };
const openSession = async (sql: Tx, tableId: string) =>
  (await sql<{ id: string }[]>`select id from table_sessions where table_id = ${tableId} and closed_at is null`)[0] ?? null;

export async function guestState(v: Venue, soldOut: string[], pass: TablePass | null): Promise<GuestState | null> {
  if (!v.plan.features.ordering) return null;
  const s = serviceSettings(v);
  const none: GuestState = { table: null, can_order: false, reason: s.ordering ? 'scan' : 'paused', waiter: false, bill: false, open_requests: [], sold_out: soldOut, orders: [] };
  if (!pass) return none;
  return asGuest(v.restaurant.id, async (sql) => {
    const [t] = await sql<TableRow[]>`select * from dining_tables where id = ${pass.t}`;
    if (!t || t.access_valid_from.getTime() > pass.at) return none;
    const session = await openSession(sql, t.id);
    const orders = session ? await readOrders(sql, sql`o.session_id = ${session.id}`) : [];
    const requests = await sql<{ kind: 'waiter' | 'bill' }[]>`select kind from service_requests where table_id = ${t.id} and done_at is null`;
    const closed = s.require_open_table && !session;
    return {
      table: t.number, can_order: s.ordering && !closed, reason: !s.ordering ? 'paused' : closed ? 'closed' : null,
      waiter: s.waiter_call, bill: s.bill_request, open_requests: requests.map((r) => r.kind), sold_out: soldOut, orders,
    };
  });
}

export const OrderInput = z.object({
  note: z.string().trim().max(400).default(''),
  lines: z.array(z.object({
    item_id: z.uuid(), quantity: z.number().int().min(1).max(50),
    choices: z.array(z.string().max(40)).max(60).default([]), note: z.string().trim().max(200).default(''),
  })).min(1, 'L\'ordine è vuoto.').max(60),
});

export const findOrder = (rid: string, key: string, tableId: string) =>
  asGuest(rid, async (sql) => (await readOrders(sql, sql`o.idempotency_key = ${key} and o.table_id = ${tableId}`))[0] ?? null);

export async function placeOrder(live: Live, pass: TablePass | null, key: string, input: z.output<typeof OrderInput>): Promise<{ order: Order; fresh: boolean }> {
  const { venue: v, snap } = live;
  const rid = v.restaurant.id, s = serviceSettings(v);
  if (!v.plan.features.ordering) throw new AppError('Questo locale non riceve ordini dal telefono.', 403);
  if (!pass) throw new AppError('Per ordinare inquadra di nuovo il QR sul tavolo.', 403);
  const menu = new Map(snap.categories.flatMap((c) => c.items.map((i) => [i.id, i] as const)));

  return asGuest(rid, async (sql) => {
    // Il blocco sul tavolo mette in fila gli invii: due tocchi con la stessa chiave non possono creare due ordini.
    const [t] = await sql<TableRow[]>`select * from dining_tables where id = ${pass.t} for update`;
    if (!t || t.access_valid_from.getTime() > pass.at) throw new AppError('Il tavolo è stato chiuso. Per ordinare inquadra di nuovo il QR.', 403);
    const [already] = await readOrders(sql, sql`o.idempotency_key = ${key}`);
    if (already) {
      if (already.table_id !== t.id) throw new AppError('Richiesta non valida.', 409);
      return { order: already, fresh: false };
    }
    if (!s.ordering) throw new AppError('Gli ordini dal telefono sono in pausa. Chiedi al personale.', 409);

    const off = new Set((await sql<{ id: string }[]>`select id from items where not available`).map((i) => i.id));
    const lines: PricedLine[] = input.lines.map((l) => {
      const item = menu.get(l.item_id);
      if (!item) throw new AppError('Il menù è cambiato: ricarica la pagina e controlla l\'ordine.', 409);
      if (off.has(item.id)) throw new AppError(`«${item.name}» è appena finito. Toglilo dall'ordine per continuare.`, 409);
      const priced = priceLine(item, l);
      if (typeof priced === 'string') throw new AppError(priced, 409);
      return priced;
    });

    let session = await openSession(sql, t.id);
    if (!session) {
      if (s.require_open_table) throw new AppError('Chiedi al personale di aprire il tavolo.', 409);
      [session] = await sql<{ id: string }[]>`insert into table_sessions ${sql({ restaurant_id: rid, table_id: t.id })} returning id`;
    }
    const [{ day, number }] = await sql<{ day: string; number: number }[]>`
      insert into order_counters (restaurant_id, day, last) values (${rid}, (now() at time zone ${v.restaurant.timezone})::date, 1)
      on conflict (restaurant_id, day) do update set last = order_counters.last + 1 returning day::text, last as number`;
    const total = lines.reduce((sum, l) => sum + l.unit_cents * l.quantity, 0);
    const [{ id }] = await sql<{ id: string }[]>`insert into orders ${sql({
      restaurant_id: rid, table_id: t.id, table_number: t.number, session_id: session.id, number, day, note: input.note, total_cents: total, idempotency_key: key,
    })} returning id`;
    await sql`insert into order_items ${sql(lines.map((l, position) => ({ ...l, choices: sql.json(l.choices), restaurant_id: rid, order_id: id, position })) as Record<string, unknown>[])}`;
    if (t.status !== 'waiting') await sql`update dining_tables set status = 'waiting' where id = ${t.id}`;
    return { order: (await readOrders(sql, sql`o.id = ${id}`))[0], fresh: true };
  });
}

export async function requestService(v: Venue, pass: TablePass | null, kind: 'waiter' | 'bill') {
  const s = serviceSettings(v);
  if (!v.plan.features.ordering || !(kind === 'waiter' ? s.waiter_call : s.bill_request)) throw new AppError('Questa funzione non è attiva: rivolgiti al personale.', 403);
  if (!pass) throw new AppError('Inquadra di nuovo il QR sul tavolo.', 403);
  await asGuest(v.restaurant.id, async (sql) => {
    const [t] = await sql<TableRow[]>`select * from dining_tables where id = ${pass.t}`;
    if (!t || t.access_valid_from.getTime() > pass.at) throw new AppError('Inquadra di nuovo il QR sul tavolo.', 403);
    await sql`insert into service_requests ${sql({ restaurant_id: v.restaurant.id, table_id: t.id, kind })} on conflict do nothing`;
  });
}

// ---------------------------------------------------------------- cucina e sala
const staff = <T,>(w: Workspace, fn: (sql: Tx) => Promise<T>) => (w.session.kind === 'device' ? asDevice(w.rid, fn) : asTenant(w.rid, fn));
const who = (w: Workspace): Actor => ({ id: w.session.kind === 'device' ? null : w.session.id, label: w.session.label });

/** Lo stato del tavolo segue gli ordini: in attesa finché qualcosa deve arrivare, poi occupato. */
async function syncTable(sql: Tx, tableId: string | null) {
  if (!tableId) return;
  const [t] = await sql<{ status: string; open: boolean; busy: boolean }[]>`
    select t.status, exists (select 1 from table_sessions s where s.table_id = t.id and s.closed_at is null) open,
      exists (select 1 from orders o join table_sessions s on s.id = o.session_id where s.table_id = t.id and s.closed_at is null and o.status in ('new','preparing','ready')) busy
    from dining_tables t where t.id = ${tableId} for update of t`;
  if (!t?.open) return;
  const next = t.busy ? 'waiting' : 'occupied';
  if (next !== t.status) await sql`update dining_tables set status = ${next} where id = ${tableId}`;
}

/**
 * `from` è lo stato che vedeva chi ha toccato il pulsante. Se nel frattempo un altro tablet ha già
 * spostato la comanda, la richiesta non sovrascrive nulla e risponde con la situazione vera.
 */
export async function moveOrder(w: Workspace, id: string, from: OrderStatus, to: OrderStatus): Promise<{ order: Order; moved: boolean }> {
  return staff(w, async (sql) => {
    const [o] = await sql<{ status: OrderStatus; table_id: string | null; number: number }[]>`select status, table_id, number from orders where id = ${id} for update`;
    if (!o) throw new AppError('Ordine non trovato.', 404);
    const moved = o.status === from && from !== to && o.status !== 'cancelled';
    if (moved) {
      if (to === 'cancelled' && !['new', 'preparing'].includes(from)) throw new AppError('Un ordine pronto non si può più annullare.');
      const reached = (s: OrderStatus) => ['new', 'preparing', 'ready', 'delivered'].indexOf(to) >= ['new', 'preparing', 'ready', 'delivered'].indexOf(s);
      await sql`update orders set status = ${to},
        preparing_at = ${to === 'cancelled' ? sql`preparing_at` : reached('preparing') ? sql`coalesce(preparing_at, now())` : null},
        ready_at = ${to === 'cancelled' ? sql`ready_at` : reached('ready') ? sql`coalesce(ready_at, now())` : null},
        delivered_at = ${to === 'delivered' ? sql`now()` : null}, cancelled_at = ${to === 'cancelled' ? sql`now()` : null} where id = ${id}`;
      await syncTable(sql, o.table_id);
      if (to === 'cancelled') await audit(sql, who(w), w.rid, 'order.cancel', `Ordine ${o.number} annullato`);
    }
    return { order: (await readOrders(sql, sql`o.id = ${id}`))[0], moved };
  });
}

export type FloorTable = {
  id: string; number: number; label: string; area: string; status: 'free' | 'occupied' | 'waiting' | 'cleaning'; opened_at: string | null;
  active: number; orders: number; total_cents: number; requests: { id: string; kind: 'waiter' | 'bill'; created_at: string }[];
};
export type ServiceSnapshot = { at: string; ordering: boolean; orders: Order[]; tables: FloorTable[] };

/** Tutto ciò che serve a cucina e sala, in un'unica lettura coerente. */
export async function serviceSnapshot(w: Workspace): Promise<ServiceSnapshot> {
  return staff(w, async (sql) => {
    const orders = await readOrders(sql, sql`(o.status in ('new','preparing','ready') and o.created_at > now() - interval '24 hours') or (o.status = 'delivered' and o.delivered_at > now() - interval '3 hours')`);
    const tables = await sql`
      select t.id, t.number, t.label, t.area, t.status, s.opened_at,
        count(o.id) filter (where o.status in ('new','preparing','ready'))::int active, count(o.id) filter (where o.status <> 'cancelled')::int orders,
        coalesce(sum(o.total_cents) filter (where o.status <> 'cancelled'), 0)::int total_cents,
        coalesce((select json_agg(json_build_object('id', r.id, 'kind', r.kind, 'created_at', r.created_at) order by r.created_at) from service_requests r where r.table_id = t.id and r.done_at is null), '[]') requests
      from dining_tables t left join table_sessions s on s.table_id = t.id and s.closed_at is null left join orders o on o.session_id = s.id
      group by t.id, s.id order by t.number`;
    return { at: new Date().toISOString(), ordering: serviceSettings(w).ordering, orders, tables: plain<FloorTable[]>(tables) };
  });
}

export const tableOrders = (w: Workspace, tableId: string) =>
  staff(w, (sql) => readOrders(sql, sql`o.session_id = (select id from table_sessions where table_id = ${tableId} and closed_at is null)`));

export async function setTable(w: Workspace, tableId: string, action: 'open' | 'close' | 'free') {
  await staff(w, async (sql) => {
    const [t] = await sql<TableRow[]>`select * from dining_tables where id = ${tableId} for update`;
    if (!t) throw new AppError('Tavolo non trovato.', 404);
    const session = await openSession(sql, tableId);
    if (action === 'open') {
      if (!session) await sql`insert into table_sessions ${sql({ restaurant_id: w.rid, table_id: tableId })}`;
      await sql`update dining_tables set status = 'occupied' where id = ${tableId}`;
      return syncTable(sql, tableId);
    }
    if (action === 'close') {
      if (session) {
        const [{ n }] = await sql<{ n: number }[]>`select count(*)::int n from orders where session_id = ${session.id} and status in ('new','preparing','ready')`;
        if (n) throw new AppError(`Il tavolo ${t.number} ha ancora ${n === 1 ? 'un ordine' : `${n} ordini`} da consegnare.`, 409);
        await sql`update table_sessions set closed_at = now() where id = ${session.id}`;
      }
      await sql`update service_requests set done_at = now() where table_id = ${tableId} and done_at is null`;
      // Da qui in poi i telefoni di chi si è alzato non possono più ordinare su questo tavolo.
      await sql`update dining_tables set status = 'cleaning', access_valid_from = now() where id = ${tableId}`;
      return;
    }
    if (session) throw new AppError(`Il tavolo ${t.number} è ancora aperto: chiudilo prima.`, 409);
    await sql`update dining_tables set status = 'free' where id = ${tableId}`;
  });
}

export const finishRequest = (w: Workspace, id: string) =>
  staff(w, (sql) => sql`update service_requests set done_at = now() where id = ${id} and done_at is null`);

// ---------------------------------------------------------------- scansioni e visite
export const logEvent = (rid: string, e: { type: 'scan' | 'view_menu' | 'view_category' | 'view_item'; table_number?: number | null; target_id?: string | null; target_label?: string | null }) =>
  asGuest(rid, (sql) => sql`insert into menu_events ${sql({ restaurant_id: rid, table_number: null, target_id: null, target_label: null, ...e })}`);

export const findCode = (code: string) =>
  system(async (sql) => (await sql<{ rid: string; slug: string; active: boolean; status: string; table_id: string | null; number: number | null }[]>`
    select q.restaurant_id rid, r.slug, q.active, r.status, q.table_id, t.number
    from qr_codes q join restaurants r on r.id = q.restaurant_id left join dining_tables t on t.id = q.table_id where q.code = ${code}`)[0] ?? null);
