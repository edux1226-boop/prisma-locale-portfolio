import 'server-only';
import { audit, type Actor } from './audit';
import { asAdmin } from './db';
import { deleteMedia } from './storage';

const TABLES = ['categories', 'items', 'menu_versions', 'dining_tables', 'qr_codes', 'table_sessions', 'orders', 'order_items', 'service_requests',
  'menu_events', 'tickets', 'ticket_messages', 'payments', 'audit_log', 'devices'] as const;

/** Tutti i dati di un locale in un unico file leggibile (artt. 15 e 20 GDPR). */
export async function exportVenue(rid: string) {
  return asAdmin(async (sql) => {
    const [restaurant] = await sql`select * from restaurants where id = ${rid}`;
    if (!restaurant) return null;
    const { internal_notes: _n, ...pub } = restaurant;
    const out: Record<string, unknown> = {
      exported_at: new Date().toISOString(), restaurant: pub,
      subscription: (await sql`select * from subscriptions where restaurant_id = ${rid}`)[0],
      users: await sql`select id, email, name, role, created_at, last_login_at from users where restaurant_id = ${rid}`,
    };
    for (const t of TABLES) out[t] = await sql`select * from ${sql(t)} where restaurant_id = ${rid}`;
    (out.devices as Record<string, unknown>[]).forEach((d) => delete d.pairing_hash);
    return out;
  });
}

/** Cancellazione definitiva: database (a cascata) e fotografie. Resta solo una riga di registro senza dati personali. */
export async function purgeVenue(rid: string, actor: Actor) {
  await asAdmin(async (sql) => {
    await sql`update restaurants set live_version_id = null where id = ${rid}`;
    await sql`delete from restaurants where id = ${rid}`;
    await audit(sql, actor, null, 'venue.purge', 'Dati di un cliente cancellati definitivamente', { restaurant_id: rid });
  });
  await deleteMedia(rid);
}

/** Manutenzione quotidiana, chiamata da /api/cron. */
export async function runJobs() {
  const system: Actor = { id: null, label: 'Manutenzione' };
  const old = await asAdmin((sql) => sql<{ id: string }[]>`select id from restaurants where status = 'deleted' and deleted_at < now() - interval '30 days'`);
  for (const r of old) await purgeVenue(r.id, system);
  const rest = await asAdmin(async (sql) => {
    await sql`delete from sessions where expires_at < now()`;
    await sql`delete from auth_tokens where expires_at < now() - interval '1 day'`;
    await sql`delete from rate_limits where reset_at < now()`;
    const events = await sql`delete from menu_events where at < now() - interval '24 months'`;
    // Richiesta di rinnovo una settimana prima, una sola per periodo.
    const due = await sql`
      insert into payments (restaurant_id, kind, amount_cents, status, method, months, due_at, description)
      select s.restaurant_id, 'subscription', s.monthly_cents, 'pending', 'transfer', 1, s.period_end, 'Rinnovo ' || p.name || ', 1 mese'
      from subscriptions s join plans p on p.id = s.plan_id join restaurants r on r.id = s.restaurant_id
      where s.billing = 'manual' and s.status = 'active' and not s.cancel_at_period_end and r.status = 'active' and not r.is_demo
        and s.period_end between now() - interval '30 days' and now() + interval '7 days'
        and not exists (select 1 from payments x where x.restaurant_id = s.restaurant_id and x.status = 'pending' and x.kind = 'subscription' and x.months > 0)
      returning 1`;
    return { events: events.count, renewals: due.length };
  });
  return { purged: old.length, ...rest };
}
