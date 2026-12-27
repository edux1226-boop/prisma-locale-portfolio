import 'server-only';
import { ZodError } from 'zod';
import { AppError } from '@/lib/errors';
import { describe } from './action';

const noStore = { 'cache-control': 'no-store' };
export const json = (data: unknown, status = 200) => Response.json(data, { status, headers: noStore });

/** Le scritture arrivano solo dalle nostre pagine: un altro sito non può inviarle al posto del visitatore. */
export function assertSameOrigin(req: Request) {
  const site = req.headers.get('sec-fetch-site');
  if (site ? site === 'same-origin' : originHost(req) === req.headers.get('host')) return;
  throw new AppError('Richiesta non consentita.', 403);
}
const originHost = (req: Request) => { try { return new URL(req.headers.get('origin') ?? '').host; } catch { return null; } };

export async function handle(where: string, fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (e) {
    return json({ error: describe(e, where) }, e instanceof AppError ? e.status : e instanceof ZodError ? 400 : 500);
  }
}

/** Legge il corpo con un tetto: una richiesta enorme si ferma prima di occupare memoria. */
export async function readBody(req: Request, max: number): Promise<Buffer> {
  if (Number(req.headers.get('content-length') ?? 0) > max) throw new AppError('Il file è troppo grande.', 413);
  const parts: Uint8Array[] = [];
  let size = 0;
  const reader = req.body?.getReader();
  if (!reader) return Buffer.alloc(0);
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) { await reader.cancel(); throw new AppError('Il file è troppo grande.', 413); }
    parts.push(value);
  }
  return Buffer.concat(parts);
}
export async function readJson(req: Request, max = 64_000): Promise<unknown> {
  try { return JSON.parse((await readBody(req, max)).toString()); } catch (e) { if (e instanceof AppError) throw e; throw new AppError('Richiesta non valida.'); }
}
