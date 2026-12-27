import 'server-only';
import { asTenant } from './db';
import type { Workspace } from './workspace';

export type Slot = { n: number; v: number };
const WEEK = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'], WEEK_FULL = ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica'];
export const weekLabels = (i: number) => ({ label: WEEK[i], full: WEEK_FULL[i] });

/** Giorni e ore sono quelli del locale, non del server. */
export async function scanStats(w: Workspace, days: number) {
  const tz = w.restaurant.timezone;
  return asTenant(w.rid, async (sql) => {
    const since = sql`at >= ((now() at time zone ${tz})::date - ${days - 1}::int) at time zone ${tz}`;
    const byDay = await sql<{ day: string; scans: number }[]>`
      select d::date::text as day, count(e.id)::int scans
      from generate_series((now() at time zone ${tz})::date - ${days - 1}::int, (now() at time zone ${tz})::date, interval '1 day') d
      left join menu_events e on e.type = 'scan' and (e.at at time zone ${tz})::date = d::date and ${since} group by d order by d`;
    const byWeekday = await sql<{ k: number; n: number }[]>`select extract(isodow from at at time zone ${tz})::int - 1 k, count(*)::int n from menu_events where type = 'scan' and ${since} group by 1`;
    const byHour = await sql<{ k: number; n: number }[]>`select extract(hour from at at time zone ${tz})::int k, count(*)::int n from menu_events where type = 'scan' and ${since} group by 1`;
    const pages = await sql<{ type: string; label: string; n: number }[]>`
      select type, target_label as label, count(*)::int n from menu_events where type in ('view_category', 'view_item') and target_label is not null and ${since} group by 1, 2 order by n desc limit 40`;
    const tables = await sql<{ number: number; n: number }[]>`select table_number as number, count(*)::int n from menu_events where type = 'scan' and table_number is not null and ${since} group by 1 order by n desc limit 10`;
    const [{ views, before }] = await sql<{ views: number; before: number }[]>`
      select count(*) filter (where type = 'view_menu' and ${since})::int views,
        count(*) filter (where type = 'scan' and not (${since}) and at >= ((now() at time zone ${tz})::date - ${days * 2 - 1}::int) at time zone ${tz})::int before from menu_events`;
    return { byDay, byWeekday, byHour, pages, tables, views, before, scans: byDay.reduce((s, d) => s + d.scans, 0) };
  });
}

/** Gli ordini annullati non contano mai, né nei numeri né negli importi. */
export async function orderStats(w: Workspace, days: number) {
  const tz = w.restaurant.timezone;
  return asTenant(w.rid, async (sql) => {
    const since = sql`o.status <> 'cancelled' and o.day >= (now() at time zone ${tz})::date - ${days - 1}::int`;
    const byDay = await sql<{ day: string; orders: number; value: number }[]>`
      select d::date::text as day, count(o.id)::int orders, coalesce(sum(o.total_cents), 0)::int value
      from generate_series((now() at time zone ${tz})::date - ${days - 1}::int, (now() at time zone ${tz})::date, interval '1 day') d
      left join orders o on o.day = d::date and ${since} group by d order by d`;
    const byHour = await sql<{ k: number; n: number }[]>`select extract(hour from o.created_at at time zone ${tz})::int k, count(*)::int n from orders o where ${since} group by 1`;
    const items = await sql<{ name: string; n: number; value: number }[]>`
      select i.name, sum(i.quantity)::int n, sum(i.quantity * i.unit_cents)::int as value from order_items i join orders o on o.id = i.order_id where ${since} group by 1 order by n desc, 3 desc limit 15`;
    const [r] = await sql<{ minutes: number | null; cancelled: number; before_n: number; before_v: number }[]>`
      select round(avg(extract(epoch from o.ready_at - o.created_at) / 60) filter (where o.ready_at is not null and ${since}))::int minutes,
        count(*) filter (where o.status = 'cancelled' and o.day >= (now() at time zone ${tz})::date - ${days - 1}::int)::int cancelled,
        count(*) filter (where o.status <> 'cancelled' and o.day < (now() at time zone ${tz})::date - ${days - 1}::int)::int before_n,
        coalesce(sum(o.total_cents) filter (where o.status <> 'cancelled' and o.day < (now() at time zone ${tz})::date - ${days - 1}::int), 0)::int before_v
      from orders o where o.day >= (now() at time zone ${tz})::date - ${days * 2 - 1}::int`;
    return { byDay, byHour, items, ...r, orders: byDay.reduce((s, d) => s + d.orders, 0), value: byDay.reduce((s, d) => s + d.value, 0) };
  });
}
