import 'server-only';
import { cookies } from 'next/headers';
import { sign, unsign } from './crypto';
import { env } from './env';

/** Prova firmata che questo telefono ha inquadrato il QR di quel tavolo, a quell'ora. */
export type TablePass = { r: string; t: string; n: number; at: number };
const COOKIE = 'mf_table';
const HOURS = 4;

export const passCookie = (p: TablePass) =>
  `${COOKIE}=${sign(p, 'table')}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${HOURS * 3600}${env.appUrl.startsWith('https:') ? '; Secure' : ''}`;

export async function readPass(rid: string): Promise<TablePass | null> {
  const p = unsign<TablePass>((await cookies()).get(COOKIE)?.value, 'table');
  return p && p.r === rid && Date.now() - p.at < HOURS * 3_600_000 ? p : null;
}
