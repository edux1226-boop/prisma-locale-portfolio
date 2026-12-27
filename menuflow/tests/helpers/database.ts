import { execFileSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import postgres from 'postgres';
import { ADMIN_URL, TEST_ENV } from './env';

/** Ogni esecuzione parte da zero e passa dalle stesse migrazioni della produzione. */
export default async function setup() {
  const sql = postgres(ADMIN_URL, { max: 1, onnotice: () => {} });
  await sql.unsafe('drop schema if exists app cascade; drop schema public cascade; create schema public;');
  await sql.end();
  execFileSync('node', ['scripts/migrate.mjs'], { env: { ...process.env, ...TEST_ENV }, stdio: 'pipe' });
  return () => rmSync('.data/test-media', { recursive: true, force: true });
}
