import { AppError } from '@/lib/errors';
import { handle, json } from '@/server/http';
import { guestState } from '@/server/orders';
import { liveMenu } from '@/server/public';
import { readPass } from '@/server/table-pass';

export async function GET(_: Request, { params }: RouteContext<'/api/m/[slug]/state'>) {
  return handle('guest.state', async () => {
    const live = await liveMenu((await params).slug);
    if (typeof live === 'string') throw new AppError('Menù non disponibile.', 404);
    const state = await guestState(live.venue, live.soldOut, await readPass(live.venue.restaurant.id));
    if (!state) throw new AppError('Questo locale non riceve ordini dal telefono.', 403);
    return json(state);
  });
}
