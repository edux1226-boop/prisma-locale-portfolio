import 'server-only';
import postgres, { type Sql, type TransactionSql } from 'postgres';
import { env } from './env';

export type Tx = TransactionSql;

/**
 * Ambito con cui si apre una transazione. Le policy RLS del database lo usano per decidere
 * quali righe esistono: una query senza filtro non può comunque uscire dal proprio ristorante.
 */
export type Scope =
  | { scope: 'system' | 'admin' }
  | { scope: 'tenant' | 'device' | 'public'; rid: string };

const store = globalThis as unknown as { __mfSql?: Sql };
export function pool(): Sql {
  return (store.__mfSql ??= postgres(env.databaseUrl, {
    max: Number(process.env.DATABASE_POOL) || 10, idle_timeout: 30, connect_timeout: 10,
    // Compatibile con i pooler in modalità transazione.
    prepare: process.env.DATABASE_PREPARE !== 'false',
  }));
}

/** Dopo una migrazione le connessioni già aperte ricordano la forma vecchia delle tabelle e fallirebbero fino al riavvio. */
const outdated = (e: unknown) => (e as { code?: string })?.code === '0A000' && /cached plan/.test((e as Error).message);

export async function run<T>(ctx: Scope, fn: (sql: Tx) => Promise<T>): Promise<T> {
  const rid = 'rid' in ctx ? ctx.rid : '';
  const go = (db: Sql) => db.begin(async (sql) => {
    await sql`select set_config('app.scope', ${ctx.scope}, true), set_config('app.rid', ${rid}, true)`;
    return fn(sql);
  }) as Promise<T>;
  const db = pool();
  try {
    return await go(db);
  } catch (e) {
    if (!outdated(e)) throw e;
    // La transazione è stata annullata per intero: si può rifare su connessioni nuove senza doppioni.
    if (store.__mfSql === db) { store.__mfSql = undefined; void db.end({ timeout: 30 }); }
    return go(pool());
  }
}

export const system = <T>(fn: (sql: Tx) => Promise<T>) => run({ scope: 'system' }, fn);
export const asAdmin = <T>(fn: (sql: Tx) => Promise<T>) => run({ scope: 'admin' }, fn);
export const asTenant = <T>(rid: string, fn: (sql: Tx) => Promise<T>) => run({ scope: 'tenant', rid }, fn);
export const asDevice = <T>(rid: string, fn: (sql: Tx) => Promise<T>) => run({ scope: 'device', rid }, fn);
export const asGuest = <T>(rid: string, fn: (sql: Tx) => Promise<T>) => run({ scope: 'public', rid }, fn);
