import { z } from 'zod';
import { AppError } from '@/lib/errors';
import { assertSameOrigin, handle, readJson } from '@/server/http';
import { logEvent } from '@/server/orders';
import { clientKey, rateLimit } from '@/server/ratelimit';
import { readPass } from '@/server/table-pass';
import { liveMenu } from '@/server/public';

const Body = z.object({ type: z.enum(['view_menu', 'view_category', 'view_item']), id: z.uuid().optional() });

export async function POST(req: Request, { params }: RouteContext<'/api/m/[slug]/events'>) {
  return handle('guest.events', async () => {
    assertSameOrigin(req);
    const { slug } = await params;
    const e = Body.parse(await readJson(req, 2000));
    await rateLimit(`ev:${await clientKey()}`, 300, 600);
    const live = await liveMenu(slug);
    if (typeof live === 'string') throw new AppError('Menù non trovato.', 404);
    // Il nome lo prende il server dal menù: nessuno può scrivere testo libero nelle statistiche altrui.
    const cats = live.snap.categories;
    const label = e.type === 'view_category' ? cats.find((c) => c.id === e.id)?.name : e.type === 'view_item' ? cats.flatMap((c) => c.items).find((i) => i.id === e.id)?.name : null;
    if (e.type !== 'view_menu' && !label) throw new AppError('Voce non trovata.', 404);
    const pass = await readPass(live.venue.restaurant.id);
    await logEvent(live.venue.restaurant.id, { type: e.type, table_number: pass?.n ?? null, target_id: e.id ?? null, target_label: label ?? null });
    return new Response(null, { status: 204 });
  });
}
