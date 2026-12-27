import 'server-only';
import { createHash, createHmac, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';
import { env } from './env';

const N = 2 ** 16, R = 8, P = 1, LEN = 32;
const derive = (password: string, salt: Buffer, n: number, r: number, p: number) =>
  new Promise<Buffer>((ok, no) =>
    scrypt(password.normalize('NFKC'), salt, LEN, { N: n, r, p, maxmem: 256 * n * r }, (e, k) => (e ? no(e) : ok(k))));

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `scrypt$${N}$${R}$${P}$${salt.toString('base64')}$${(await derive(password, salt, N, R, P)).toString('base64')}`;
}

const DUMMY = `scrypt$${N}$${R}$${P}$${Buffer.alloc(16).toString('base64')}$${Buffer.alloc(LEN).toString('base64')}`;
/** Con hash assente fa comunque il calcolo: il tempo di risposta non rivela se l'email esiste. */
export async function verifyPassword(password: string, stored: string | null): Promise<boolean> {
  const [, n, r, p, salt, key] = (stored ?? DUMMY).split('$');
  const got = await derive(password, Buffer.from(salt, 'base64'), +n, +r, +p);
  return timingSafeEqual(got, Buffer.from(key, 'base64')) && stored !== null;
}

export const newToken = () => randomBytes(32).toString('base64url');
export const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');

const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz';
export const newCode = (len = 10) => Array.from({ length: len }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
export const newDigits = (len = 8) => Array.from({ length: len }, () => randomInt(10)).join('');

const mac = (body: string, purpose: string) => createHmac('sha256', env.secret).update(`${purpose}.${body}`).digest('base64url');
export function sign(payload: object, purpose: string): string {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${body}.${mac(body, purpose)}`;
}
export function unsign<T>(token: string | undefined, purpose: string): T | null {
  const [body, sig] = (token ?? '').split('.');
  if (!body || !sig) return null;
  const good = Buffer.from(mac(body, purpose));
  const given = Buffer.from(sig);
  if (good.length !== given.length || !timingSafeEqual(good, given)) return null;
  try { return JSON.parse(Buffer.from(body, 'base64url').toString()) as T; } catch { return null; }
}
