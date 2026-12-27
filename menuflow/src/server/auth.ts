import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { AppError } from '@/lib/errors';
import { env } from './env';
import { newToken, sha256, verifyPassword } from './crypto';
import { system } from './db';
import { clientKey, rateLimit } from './ratelimit';

const COOKIE = 'mf_session';
const USER_DAYS = 14;
const DEVICE_DAYS = 365;

export type Session =
  | { kind: 'admin'; id: string; name: string; email: string; label: string }
  | { kind: 'owner'; id: string; name: string; email: string; label: string; rid: string }
  | { kind: 'device'; id: string; name: string; label: string; rid: string; device: 'kitchen' | 'floor' };

type Row = {
  user_id: string | null; name: string | null; email: string | null; role: string | null; user_rid: string | null;
  device_id: string | null; device_name: string | null; device_kind: 'kitchen' | 'floor' | null; device_rid: string | null;
};

export async function readSession(token: string | undefined): Promise<Session | null> {
  if (!token) return null;
  const [r] = await system((sql) => sql<Row[]>`
    select u.id user_id, u.name, u.email, u.role, u.restaurant_id user_rid,
           d.id device_id, d.name device_name, d.kind device_kind, d.restaurant_id device_rid
    from sessions s
    left join users u on u.id = s.user_id and not u.disabled
    left join devices d on d.id = s.device_id and d.revoked_at is null
    where s.id = ${sha256(token)} and s.expires_at > now()`);
  if (r?.user_id) {
    const base = { id: r.user_id, name: r.name!, email: r.email!, label: r.name || r.email! };
    return r.role === 'admin' ? { kind: 'admin', ...base } : { kind: 'owner', ...base, rid: r.user_rid! };
  }
  if (r?.device_id) return { kind: 'device', id: r.device_id, name: r.device_name!, label: `Dispositivo ${r.device_name}`, rid: r.device_rid!, device: r.device_kind! };
  return null;
}

export const getSession = cache(async () => readSession((await cookies()).get(COOKIE)?.value));

export async function startSession(who: { user_id: string } | { device_id: string }): Promise<void> {
  const token = newToken();
  const days = 'user_id' in who ? USER_DAYS : DEVICE_DAYS;
  const expires = new Date(Date.now() + days * 86_400_000);
  await system((sql) => sql`insert into sessions ${sql({ id: sha256(token), ...who, expires_at: expires } as Record<string, unknown>)}`);
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: env.appUrl.startsWith('https:'), path: '/', expires });
}

export async function endSession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await system((sql) => sql`delete from sessions where id = ${sha256(token)}`);
  jar.delete(COOKIE);
}

export async function login(email: string, password: string): Promise<{ role: 'admin' | 'owner'; rid: string | null }> {
  const mail = email.trim().toLowerCase();
  const slow = 'Troppi tentativi. Aspetta 15 minuti e riprova, oppure reimposta la password.';
  await rateLimit(`login:${await clientKey()}`, 30, 900, slow);
  await rateLimit(`login:${sha256(mail)}`, 8, 900, slow);
  const [u] = await system((sql) => sql<{ id: string; password_hash: string | null; disabled: boolean; role: 'admin' | 'owner'; restaurant_id: string | null; status: string | null }[]>`
    select u.*, r.status from users u left join restaurants r on r.id = u.restaurant_id where u.email = ${mail}`);
  const good = await verifyPassword(password, u?.password_hash ?? null);
  if (!u || !good || u.disabled || u.status === 'deleted') throw new AppError('Email o password non corrette.', 401);
  await system(async (sql) => {
    await sql`update users set last_login_at = now() where id = ${u.id}`;
    await sql`delete from rate_limits where key = ${`login:${sha256(mail)}`}`;
  });
  await startSession({ user_id: u.id });
  return { role: u.role, rid: u.restaurant_id };
}

export const homeFor = (s: Session) =>
  s.kind === 'admin' ? '/admin' : s.kind === 'owner' ? `/locale/${s.rid}` : s.device === 'kitchen' ? `/cucina/${s.rid}` : `/sala/${s.rid}`;

/** Per le pagine amministrative: chi non è amministratore non deve nemmeno sapere che esistono. */
export async function requireAdminPage() {
  const s = await getSession();
  if (!s) redirect('/accedi');
  if (s.kind !== 'admin') redirect(homeFor(s));
  return s;
}
export async function requireAdmin() {
  const s = await getSession();
  if (s?.kind !== 'admin') throw new AppError('Operazione riservata agli amministratori.', 403);
  return s;
}

// ---------------------------------------------------------------- inviti e recupero password
export async function issueToken(userId: string, kind: 'invite' | 'reset'): Promise<string> {
  const token = newToken();
  await system(async (sql) => {
    await sql`delete from auth_tokens where user_id = ${userId}`;
    await sql`insert into auth_tokens (hash, user_id, kind, expires_at)
      values (${sha256(token)}, ${userId}, ${kind}, now() + ${kind === 'invite' ? '7 days' : '1 hour'}::interval)`;
  });
  return `${env.appUrl}/password/${token}`;
}
export async function tokenOwner(token: string) {
  const [r] = await system((sql) => sql<{ user_id: string; email: string; kind: 'invite' | 'reset' }[]>`
    select t.user_id, u.email, t.kind from auth_tokens t join users u on u.id = t.user_id
    where t.hash = ${sha256(token)} and t.used_at is null and t.expires_at > now() and not u.disabled`);
  return r ?? null;
}
