import { json } from '@/server/http';
import { system } from '@/server/db';

export async function GET() {
  try { await system((sql) => sql`select 1`); return json({ ok: true }); } catch { return json({ ok: false }, 503); }
}
