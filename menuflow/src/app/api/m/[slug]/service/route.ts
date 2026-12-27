import { z } from 'zod';
import { AppError } from '@/lib/errors';
import { assertSameOrigin, handle, json, readJson } from '@/server/http';
import { requestService } from '@/server/orders';
import { liveMenu } from '@/server/public';
import { rateLimit } from '@/server/ratelimit';
import { readPass } from '@/server/table-pass';

export async function POST(req: Request, { params }: RouteContext<'/api/m/[slug]/service'>) {
  return handle('guest.service', async () => {
    assertSameOrigin(req);
    const { kind } = z.object({ kind: z.enum(['waiter', 'bill']) }).parse(await readJson(req, 500));
    const live = await liveMenu((await params).slug);
    if (typeof live === 'string') throw new AppError('Menù non disponibile.', 404);
    const pass = await readPass(live.venue.restaurant.id);
    if (pass) await rateLimit(`service:${pass.t}`, 12, 600, 'Il personale è già stato avvisato.');
    await requestService(live.venue, pass, kind);
    return json({ ok: true }, 201);
  });
}
