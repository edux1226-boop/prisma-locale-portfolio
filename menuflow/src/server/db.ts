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

export async function run<T>(ctx: Scope, fn: (sql: Tx) => Promise<T>): Promise<T> {
  const rid = 'rid' in ctx ? ctx.rid : '';
  return (await pool().begin(async (sql) => {
    await sql`select set_config('app.scope', ${ctx.scope}, true), set_config('app.rid', ${rid}, true)`;
    return fn(sql);
  })) as T;
}

export const system = <T>(fn: (sql: Tx) => Promise<T>) => run({ scope: 'system' }, fn);
export const asAdmin = <T>(fn: (sql: Tx) => Promise<T>) => run({ scope: 'admin' }, fn);
export const asTenant = <T>(rid: string, fn: (sql: Tx) => Promise<T>) => run({ scope: 'tenant', rid }, fn);
export const asDevice = <T>(rid: string, fn: (sql: Tx) => Promise<T>) => run({ scope: 'device', rid }, fn);
export const asGuest = <T>(rid: string, fn: (sql: Tx) => Promise<T>) => run({ scope: 'public', rid }, fn);
