import { randomUUID } from 'node:crypto';
import type { DraftItem, ItemInput } from '@/lib/menu';
import { startSession } from '@/server/auth';
import { asAdmin, asTenant } from '@/server/db';
import { passCookie } from '@/server/table-pass';
import { createVenue, NewVenueSchema, type NewVenue } from '@/server/venues';
import { loadVenue, workspaceFor, type Workspace } from '@/server/workspace';
import { request } from './next';

export const actor = { id: null, label: 'Test' };
export const input = (x: Partial<NewVenue> = {}): NewVenue => ({ name: `Locale ${randomUUID().slice(0, 6)}`, kind: 'pizzeria', email: `${randomUUID()}@test.local`, plan_id: 'premium', billing: 'manual', tables: 2, ...x });

export async function venue(x: Partial<NewVenue> = {}, now?: Date) {
  const v = await createVenue(actor, NewVenueSchema.parse(input(x)), { now });
  return { ...v, rid: v.id };
}
export async function admin() {
  const [u] = await asAdmin((sql) => sql<{ id: string }[]>`insert into users (email, role, name) values (${`${randomUUID()}@admin.local`}, 'admin', 'Amministratore') returning id`);
  return u.id;
}
/** Da qui in poi le chiamate arrivano come questa persona. null = nessuno. */
export async function as(who: { user_id: string } | { device_id: string } | null) {
  request.cookies.delete('mf_session');
  if (who) await startSession(who);
}
export async function ownerOf(v: { rid: string; userId: string }): Promise<Workspace> { await as({ user_id: v.userId }); return workspaceFor(v.rid, { evenIfBlocked: true }); }

export async function dish(rid: string, x: Partial<ItemInput & DraftItem> = {}) {
  return asTenant(rid, async (sql) => {
    let [c] = await sql<{ id: string }[]>`select id from categories limit 1`;
    if (!c) [c] = await sql<{ id: string }[]>`insert into categories ${sql({ restaurant_id: rid, name: 'Pizze' })} returning id`;
    const { options, i18n, ...rest } = x;
    const [i] = await sql<{ id: string }[]>`insert into items ${sql({ restaurant_id: rid, category_id: c.id, name: 'Margherita', price_cents: 750, ...rest, options: sql.json((options ?? []) as never), i18n: sql.json((i18n ?? {}) as never) } as Record<string, unknown>)} returning id`;
    return i.id;
  });
}
export const itemInput = (category_id: string, x: Partial<ItemInput> = {}): ItemInput => ({ category_id, name: 'Marinara', description: '', price_cents: 600, price_note: '', ingredients: '', allergens: [], tags: [], note: '', options: [], featured: false, hidden: false, photo_key: null, i18n: {}, ...x });
export const tables = (rid: string) => asTenant(rid, (sql) => sql<{ id: string; number: number; status: string; code: string }[]>`select t.id, t.number, t.status, q.code from dining_tables t join qr_codes q on q.table_id = t.id order by t.number`);
/** Come se il telefono avesse appena inquadrato quel tavolo. */
export function scan(rid: string, t: { id: string; number: number }, at = Date.now()) {
  request.cookies.set('mf_table', /=([^;]+)/.exec(passCookie({ r: rid, t: t.id, n: t.number, at }))![1]);
}
export const venueNow = async (rid: string) => (await loadVenue({ id: rid }))!;
export const post = (url: string, body: unknown, headers: Record<string, string> = {}) => new Request(`http://localhost:3000${url}`, { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json', 'sec-fetch-site': 'same-origin', ...headers } });
