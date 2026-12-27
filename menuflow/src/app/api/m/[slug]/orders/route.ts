import { z } from 'zod';
import { AppError } from '@/lib/errors';
import { assertSameOrigin, handle, json, readJson } from '@/server/http';
import { findOrder, OrderInput, placeOrder } from '@/server/orders';
import { liveMenu } from '@/server/public';
import { rateLimit } from '@/server/ratelimit';
import { readPass } from '@/server/table-pass';

async function open(slug: string) {
  const live = await liveMenu(slug);
  if (typeof live === 'string') throw new AppError('Il menù non è disponibile in questo momento.', 409);
  return { live, pass: await readPass(live.venue.restaurant.id) };
}

export async function POST(req: Request, { params }: RouteContext<'/api/m/[slug]/orders'>) {
  return handle('guest.order', async () => {
    assertSameOrigin(req);
    const key = z.uuid('Richiesta non valida.').parse(req.headers.get('idempotency-key'));
    const { live, pass } = await open((await params).slug);
    if (pass) await rateLimit(`order:${pass.t}`, 20, 600, 'Troppi ordini ravvicinati da questo tavolo. Chiedi al personale.');
    const { order, fresh } = await placeOrder(live, pass, key, OrderInput.parse(await readJson(req)));
    return json({ order }, fresh ? 201 : 200);
  });
}

/** Com'è finito un invio di cui il telefono non ha ricevuto risposta. */
export async function GET(req: Request, { params }: RouteContext<'/api/m/[slug]/orders'>) {
  return handle('guest.order.find', async () => {
    const key = z.uuid('Richiesta non valida.').parse(new URL(req.url).searchParams.get('key'));
    const { live, pass } = await open((await params).slug);
    const order = pass ? await findOrder(live.venue.restaurant.id, key, pass.t) : null;
    if (!order) throw new AppError('Ordine non trovato.', 404);
    return json({ order });
  });
}
