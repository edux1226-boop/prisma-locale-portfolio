import postgres from 'postgres';
import { expect, it } from 'vitest';
import { system } from '@/server/db';
import { ADMIN_URL } from './helpers/env';

it('una migrazione ad applicazione accesa non lascia errori', async () => {
  const db = postgres(ADMIN_URL, { max: 1 });
  const read = () => Promise.all(Array.from({ length: 12 }, () => system((sql) => sql`select * from prova.migrazione_viva`)));
  await db`create schema if not exists prova`; await db`grant usage on schema prova to menuflow_app_test`; await db`create table prova.migrazione_viva (a int)`; await db`grant select on prova.migrazione_viva to menuflow_app_test`; await db`insert into prova.migrazione_viva values (1)`;
  await read(); await read();
  await db`alter table prova.migrazione_viva add column b int`;
  expect((await read())[0][0]).toEqual({ a: 1, b: null });
  await db`drop schema prova cascade`; await db.end();
});
