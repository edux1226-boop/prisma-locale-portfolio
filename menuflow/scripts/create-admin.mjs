// Crea il primo amministratore e stampa il link per scegliere la password.
// Uso: npm run admin:create -- nome@esempio.it "Nome Cognome"
import { createHash, randomBytes } from 'node:crypto';
import postgres from 'postgres';
import { need } from './env.mjs';

const [email, name = ''] = process.argv.slice(2);
if (!email?.includes('@')) {
  console.error('Uso: npm run admin:create -- nome@esempio.it "Nome Cognome"');
  process.exit(1);
}
const sql = postgres(need('DATABASE_ADMIN_URL'), { max: 1 });
try {
  const token = randomBytes(32).toString('base64url');
  await sql.begin(async (tx) => {
    await tx`select set_config('app.scope', 'system', true)`;
    const [u] = await tx`insert into users (email, name, role) values (${email.toLowerCase()}, ${name}, 'admin')
      on conflict (email) do update set email = excluded.email returning id, role`;
    if (u.role !== 'admin') throw new Error('Questa email appartiene a un ristoratore: usane un\'altra.');
    await tx`delete from auth_tokens where user_id = ${u.id}`;
    await tx`insert into auth_tokens (hash, user_id, kind, expires_at)
      values (${createHash('sha256').update(token).digest('hex')}, ${u.id}, 'invite', now() + interval '7 days')`;
  });
  console.log(`Apri questo link per scegliere la password (vale 7 giorni):\n${(process.env.APP_URL ?? 'http://localhost:3000').replace(/\/+$/, '')}/password/${token}`);
} finally {
  await sql.end();
}
