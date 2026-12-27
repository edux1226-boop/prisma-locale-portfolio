import 'server-only';
import type { Tx } from './db';

export type Actor = { id: string | null; label: string };
export const audit = (sql: Tx, actor: Actor, rid: string | null, action: string, summary: string, details: Record<string, unknown> = {}) =>
  sql`insert into audit_log (restaurant_id, actor_id, actor_label, action, summary, details)
      values (${rid}, ${actor.id}, ${actor.label}, ${action}, ${summary}, ${sql.json(details as never)})`;
