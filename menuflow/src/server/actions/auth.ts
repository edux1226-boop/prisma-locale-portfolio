'use server';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { AppError } from '@/lib/errors';
import { act } from '../action';
import { audit } from '../audit';
import { endSession, getSession, issueToken, login, startSession, tokenOwner } from '../auth';
import { hashPassword, sha256, verifyPassword } from '../crypto';
import { system } from '../db';
import { mailReady, sendMail } from '../mail';
import { clientKey, rateLimit } from '../ratelimit';
import { getSettings } from '../settings';

const PasswordSchema = z.string().min(10, 'La password deve avere almeno 10 caratteri').max(200);

export async function loginAction(_prev: { error: string } | null, form: FormData) {
  const r = await act('login', () => login(String(form.get('email') ?? ''), String(form.get('password') ?? '')));
  if (!r.ok) return { error: r.error };
  redirect(r.data.role === 'admin' ? '/admin' : `/locale/${r.data.rid}`);
}

export async function logoutAction() {
  await endSession();
  redirect('/accedi');
}

/** Risponde sempre allo stesso modo: non rivela quali email hanno un account. */
export async function requestResetAction(email: string) {
  return act('password.request', async () => {
    const mail = z.email('L\'email non è valida').parse(email.trim().toLowerCase());
    if (!mailReady()) throw new AppError('L\'invio delle email non è ancora attivo. Chiedi all\'assistenza un nuovo link di accesso.');
    await rateLimit(`reset:${await clientKey()}`, 5, 3600);
    await rateLimit(`reset:${sha256(mail)}`, 3, 3600);
    const [u] = await system((sql) => sql<{ id: string }[]>`select id from users where email = ${mail} and not disabled`);
    if (u) {
      const { brand_name } = await getSettings();
      await sendMail(mail, `Nuova password per ${brand_name}`, `Per scegliere una nuova password apri questo link entro un'ora:\n\n${await issueToken(u.id, 'reset')}\n\nSe non l'hai chiesto tu, ignora questo messaggio: la password attuale resta valida.`);
    }
  });
}

export async function setPasswordAction(token: string, password: string) {
  const r = await act('password.set', async () => {
    await rateLimit(`token:${await clientKey()}`, 20, 3600);
    const hash = await hashPassword(PasswordSchema.parse(password));
    const owner = await tokenOwner(token);
    if (!owner) throw new AppError('Il link è scaduto o è già stato usato. Chiedine uno nuovo.');
    await system(async (sql) => {
      const used = await sql`update auth_tokens set used_at = now() where hash = ${sha256(token)} and used_at is null returning 1`;
      if (!used.length) throw new AppError('Il link è già stato usato.');
      await sql`update users set password_hash = ${hash} where id = ${owner.user_id}`;
      // Chi era entrato con la vecchia password viene disconnesso.
      await sql`delete from sessions where user_id = ${owner.user_id}`;
    });
    await startSession({ user_id: owner.user_id });
  });
  if (!r.ok) return r;
  redirect('/');
}

export async function changePasswordAction(current: string, next: string) {
  return act('password.change', async () => {
    const s = await getSession();
    if (!s || s.kind === 'device') throw new AppError('Accedi di nuovo.', 401);
    await rateLimit(`pw:${s.id}`, 8, 900);
    const [u] = await system((sql) => sql<{ password_hash: string }[]>`select password_hash from users where id = ${s.id}`);
    if (!(await verifyPassword(current, u.password_hash))) throw new AppError('La password attuale non è corretta.');
    const hash = await hashPassword(PasswordSchema.parse(next));
    await system(async (sql) => {
      await sql`update users set password_hash = ${hash} where id = ${s.id}`;
      await sql`delete from sessions where user_id = ${s.id}`;
      await audit(sql, s, s.kind === 'owner' ? s.rid : null, 'password.change', 'Password cambiata');
    });
    await startSession({ user_id: s.id });
  });
}

/** Collega un tablet: il codice a 8 cifre vale una sola volta e scade dopo 15 minuti. */
export async function pairDeviceAction(code: string) {
  const r = await act('device.pair', async () => {
    await rateLimit(`pair:${await clientKey()}`, 10, 900);
    const digits = code.replace(/\D/g, '');
    if (digits.length !== 8) throw new AppError('Il codice ha 8 cifre.');
    const [d] = await system((sql) => sql<{ id: string }[]>`
      update devices set pairing_hash = null, pairing_expires_at = null, paired_at = now(), last_seen_at = now()
      where pairing_hash = ${sha256(digits)} and pairing_expires_at > now() and revoked_at is null returning id`);
    if (!d) throw new AppError('Codice errato o scaduto. Creane uno nuovo dal pannello, alla voce Dispositivi.');
    await startSession({ device_id: d.id });
  });
  if (!r.ok) return r;
  redirect('/');
}
