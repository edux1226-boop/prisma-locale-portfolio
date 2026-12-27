import { asTenant } from '@/server/db';
import type { Result } from '@/lib/errors';

/** Rinnova il QR di un tavolo passando dall'azione vera. */
export async function renewOf(r: { rid: string }, table: string, action: (rid: string, id: string) => Promise<Result<unknown>>) {
  const [q] = await asTenant(r.rid, (sql) => sql<{ id: string }[]>`select id from qr_codes where table_id = ${table}`);
  const x = await action(r.rid, q.id);
  if (!x.ok) throw new Error(x.error);
}
