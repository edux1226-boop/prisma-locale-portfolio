/**
 * Il «server» della dimostrazione: vive nella pagina, in memoria, e segue le stesse regole di
 * src/server/orders.ts. I prezzi li calcola la stessa funzione usata dall'applicazione vera.
 */
import { priceLine, type SnapItem, type Snapshot } from '@/lib/menu';
import type { GuestState, Order, OrderStatus } from '@/lib/order-types';
import type { FloorTable, ServiceSnapshot } from '@/server/orders';
import { uid } from '@/lib/uid';
import menu from './menu.json';

export const GUEST_TABLE = 7;
type Table = { id: string; number: number; status: FloorTable['status']; opened_at: string | null; session: string | null; requests: FloorTable['requests'] };
type Row = Order & { session: string | null; key: string };
type Reply = { status: number; data?: unknown };

const snap = menu as unknown as Snapshot;
const items = new Map(snap.categories.flatMap((c) => c.items.map((i) => [i.id, i] as const)));
const find = (name: string) => [...items.values()].find((i) => i.name === name)!;
const ago = (min: number) => new Date(Date.now() - min * 60_000).toISOString();

let tables: Table[] = [], orders: Row[] = [], last = 0, pass = true;

function insert(t: Table, lines: { item: SnapItem; choices: string[]; quantity: number; note: string }[], note: string, key: string, at = ago(0)): Row | string {
  const priced = lines.map((l) => priceLine(l.item, { item_id: l.item.id, choices: l.choices, quantity: l.quantity, note: l.note }));
  const wrong = priced.find((p) => typeof p === 'string');
  if (typeof wrong === 'string') return wrong;
  const rows = priced.filter((p) => typeof p !== 'string');
  if (!t.session) { t.session = uid(); t.opened_at = at; }
  const o: Row = {
    id: uid(), number: ++last, table_id: t.id, table_number: t.number, status: 'new', note, session: t.session, key,
    total_cents: rows.reduce((s, l) => s + l.unit_cents * l.quantity, 0), created_at: at, preparing_at: null, ready_at: null, delivered_at: null,
    items: rows.map(({ name, quantity, unit_cents, choices, note: n }) => ({ name, quantity, unit_cents, choices, note: n })),
  };
  orders.push(o); sync(t);
  return o;
}
function sync(t: Table) {
  if (t.session) t.status = orders.some((o) => o.session === t.session && ['new', 'preparing', 'ready'].includes(o.status)) ? 'waiting' : 'occupied';
}

export function reset() {
  tables = Array.from({ length: 12 }, (_, i) => ({ id: uid(), number: i + 1, status: 'free', opened_at: null, session: null, requests: [] }));
  orders = []; last = 20; pass = true;
  // La prima scelta di ogni gruppo obbligatorio, come farebbe un cliente di fretta.
  const line = (name: string, quantity = 1, note = '') => { const item = find(name); return { item, quantity, note, choices: item.options.filter((g) => g.required).map((g) => g.choices[0].id) }; };
  const seed = (table: number, min: number, status: OrderStatus, lines: ReturnType<typeof line>[], note = '') => {
    const o = insert(tables[table - 1], lines, note, uid(), ago(min)) as Row;
    o.status = status;
    if (status !== 'new') o.preparing_at = ago(min - 1);
    if (status === 'ready' || status === 'delivered') o.ready_at = ago(1);
    if (status === 'delivered') o.delivered_at = ago(1);
    sync(tables[table - 1]);
  };
  seed(3, 31, 'delivered', [line('Margherita', 2), line('Birra alla spina', 2)]);
  seed(9, 16, 'ready', [line('Marinara'), line('Pomodorini e rucola')]);
  seed(2, 12, 'preparing', [line('Diavola', 2), line('Supplì al telefono', 4)]);
  seed(11, 6, 'preparing', [line('Margherita', 1, 'Senza basilico'), line('Insalata dell\'orto')]);
  seed(5, 1, 'new', [line('Bruschette al pomodoro'), line('Acqua in bottiglia', 2)], 'Uno di noi è allergico alle noci');
  tables[2].requests.push({ id: uid(), kind: 'bill', created_at: ago(1) });
  tables[7].status = 'cleaning';
}
export const rescan = () => { pass = true; };
export const waitingInKitchen = () => orders.filter((o) => o.status === 'new').length;
export const guestSeated = () => pass;

const mine = () => tables[GUEST_TABLE - 1];
const guest = (): GuestState => {
  const t = mine(), soldOut = [find('Patate e rosmarino').id];
  if (!pass) return { table: null, can_order: false, reason: 'scan', waiter: false, bill: false, open_requests: [], sold_out: soldOut, orders: [] };
  return { table: t.number, can_order: true, reason: null, waiter: true, bill: true, open_requests: t.requests.map((r) => r.kind), sold_out: soldOut, orders: t.session ? orders.filter((o) => o.session === t.session) : [] };
};
const service = (): ServiceSnapshot => ({
  at: new Date().toISOString(), ordering: true, orders: orders.filter((o) => o.status !== 'cancelled'),
  tables: tables.map((t) => {
    const own = t.session ? orders.filter((o) => o.session === t.session && o.status !== 'cancelled') : [];
    return { id: t.id, number: t.number, label: '', area: '', status: t.status, opened_at: t.opened_at, requests: t.requests, active: own.filter((o) => o.status !== 'delivered').length, orders: own.length, total_cents: own.reduce((s, o) => s + o.total_cents, 0) };
  }),
});
const no = (status: number, error: string): Reply => ({ status, data: { error } });

function place(key: string, body: { note: string; lines: { item_id: string; choices: string[]; quantity: number; note: string }[] }): Reply {
  if (!pass) return no(403, 'Il tavolo è stato chiuso. Per ordinare inquadra di nuovo il QR.');
  const already = orders.find((o) => o.key === key);
  if (already) return { status: 200, data: { order: already } };
  const gone = body.lines.find((l) => guest().sold_out.includes(l.item_id));
  if (gone) return no(409, `«${items.get(gone.item_id)!.name}» è appena finito. Toglilo dall'ordine per continuare.`);
  const o = insert(mine(), body.lines.map((l) => ({ ...l, item: items.get(l.item_id)! })), body.note, key);
  return typeof o === 'string' ? no(409, o) : { status: 201, data: { order: o } };
}

function command(c: { do: 'move'; id: string; from: OrderStatus; to: OrderStatus } | { do: 'table'; id: string; action: 'open' | 'close' | 'free' } | { do: 'request'; id: string }): Reply {
  if (c.do === 'request') { tables.forEach((t) => { t.requests = t.requests.filter((r) => r.id !== c.id); }); return { status: 200, data: { ok: true } }; }
  if (c.do === 'move') {
    const o = orders.find((x) => x.id === c.id);
    if (!o) return no(404, 'Ordine non trovato.');
    const moved = o.status === c.from && c.from !== c.to;
    if (moved) {
      const at = new Date().toISOString();
      o.status = c.to;
      if (c.to === 'new') o.preparing_at = null;
      if (c.to === 'preparing') { o.preparing_at ??= at; o.ready_at = null; }
      if (c.to === 'ready' || c.to === 'delivered') o.ready_at ??= at;
      o.delivered_at = c.to === 'delivered' ? at : null;
      const t = tables.find((x) => x.id === o.table_id);
      if (t && t.session === o.session) sync(t);
    }
    return { status: 200, data: { order: o, moved } };
  }
  const t = tables.find((x) => x.id === c.id)!;
  const active = service().tables.find((x) => x.id === c.id)!.active;
  if (c.action === 'open') { t.session ??= uid(); t.opened_at ??= new Date().toISOString(); sync(t); }
  if (c.action === 'close') {
    if (active) return no(409, `Il tavolo ${t.number} ha ancora ${active === 1 ? 'un ordine' : `${active} ordini`} da consegnare.`);
    Object.assign(t, { session: null, opened_at: null, requests: [], status: 'cleaning' });
    if (t.number === GUEST_TABLE) pass = false;
  }
  if (c.action === 'free') t.status = 'free';
  return { status: 200, data: { ok: true } };
}

/** Risponde come le API dell'applicazione. `changed` dice se gli altri schermi devono rileggere. */
export function handle(method: string, url: string, key: string, body: never): Reply & { changed: boolean } {
  const u = new URL(url, 'http://demo'), post = method === 'POST';
  const go = (): Reply => {
    if (u.pathname.endsWith('/state')) return { status: 200, data: guest() };
    if (u.pathname.endsWith('/orders')) {
      if (post) return place(key, body);
      const o = orders.find((x) => x.key === u.searchParams.get('key'));
      return o ? { status: 200, data: { order: o } } : no(404, 'Ordine non trovato.');
    }
    if (u.pathname.endsWith('/service')) {
      const { kind } = body as { kind: 'waiter' | 'bill' };
      if (!pass) return no(403, 'Inquadra di nuovo il QR sul tavolo.');
      if (!mine().requests.some((r) => r.kind === kind)) mine().requests.push({ id: uid(), kind, created_at: new Date().toISOString() });
      return { status: 200, data: { ok: true } };
    }
    const id = u.searchParams.get('tavolo');
    if (id) { const t = tables.find((x) => x.id === id); return { status: 200, data: { orders: orders.filter((o) => t?.session && o.session === t.session) } }; }
    return post ? command(body) : { status: 200, data: service() };
  };
  const r = JSON.parse(JSON.stringify(go())) as Reply;
  return { ...r, changed: post && r.status < 300 };
}
reset();
