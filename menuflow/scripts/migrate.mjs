// Applica le migrazioni con il proprietario del database e prepara il ruolo limitato
// con cui gira l'applicazione. Si può rilanciare quante volte si vuole.
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import postgres from 'postgres';
import { need } from './env.mjs';

const app = new URL(need('DATABASE_URL'));
// Con il pooler di Supabase l'utente è "ruolo.progetto": il ruolo è la prima parte.
const role = decodeURIComponent(app.username).split('.')[0];
const password = decodeURIComponent(app.password);
if (!/^[a-z_][a-z0-9_]*$/.test(role)) throw new Error(`Nome di ruolo non valido in DATABASE_URL: ${role}`);

const sql = postgres(need('DATABASE_ADMIN_URL'), { max: 1, onnotice: () => {} });
const dir = fileURLToPath(new URL('../db/migrations/', import.meta.url));

try {
  const [me] = await sql`select current_user as name`;
  if (me.name === role) throw new Error('DATABASE_URL e DATABASE_ADMIN_URL usano lo stesso utente: l\'isolamento RLS non sarebbe garantito.');

  await sql`create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())`;
  const done = new Set((await sql`select name from schema_migrations`).map((r) => r.name));
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
    if (done.has(file)) continue;
    await sql.begin(async (tx) => {
      await tx.unsafe(readFileSync(dir + file, 'utf8'));
      await tx`insert into schema_migrations (name) values (${file})`;
    });
    console.log(`applicata ${file}`);
  }

  const literal = `'${password.replaceAll("'", "''")}'`;
  const [exists] = await sql`select rolsuper, rolbypassrls from pg_roles where rolname = ${role}`;
  await sql.unsafe(`${exists ? 'alter' : 'create'} role ${role} login nobypassrls password ${literal}`);
  if (exists?.rolsuper) throw new Error(`${role} è superuser: scegli un ruolo dedicato in DATABASE_URL.`);
  await sql.unsafe(`
    grant usage on schema public, app to ${role};
    grant select, insert, update, delete on all tables in schema public to ${role};
    grant usage, select on all sequences in schema public to ${role};
    grant execute on all functions in schema app to ${role};
    revoke all on schema_migrations from ${role};
    -- Il registro si può solo scrivere e leggere (la cancellazione del cliente passa dalla cascata).
    revoke update, delete, truncate on audit_log from ${role};`);
  // Su Supabase l'API REST pubblica usa anon/authenticated: qui non devono vedere nulla.
  for (const r of await sql`select rolname from pg_roles where rolname in ('anon', 'authenticated')`) {
    await sql.unsafe(`revoke all on all tables in schema public from ${r.rolname}`);
  }
  console.log(`database pronto, ruolo applicativo: ${role}`);
} finally {
  await sql.end();
}
