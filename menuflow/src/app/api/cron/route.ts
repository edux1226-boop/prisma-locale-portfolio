import { timingSafeEqual } from 'node:crypto';
import { AppError } from '@/lib/errors';
import { env } from '@/server/env';
import { sha256 } from '@/server/crypto';
import { handle, json } from '@/server/http';
import { runJobs } from '@/server/privacy';

/** Una chiamata al giorno basta. Ripeterla non fa danni. */
export async function POST(req: Request) {
  return handle('cron', async () => {
    const given = req.headers.get('authorization') ?? '';
    if (!env.cronSecret || !timingSafeEqual(Buffer.from(sha256(given)), Buffer.from(sha256(`Bearer ${env.cronSecret}`)))) throw new AppError('Non autorizzato.', 401);
    return json(await runJobs());
  });
}
export const GET = POST;
