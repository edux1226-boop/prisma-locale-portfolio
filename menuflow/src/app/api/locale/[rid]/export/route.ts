import { AppError } from '@/lib/errors';
import { handle } from '@/server/http';
import { exportVenue } from '@/server/privacy';
import { rateLimit } from '@/server/ratelimit';
import { workspaceFor } from '@/server/workspace';

/** Copia completa dei dati, per il titolare che la chiede. Resta disponibile anche a servizio sospeso. */
export async function GET(_: Request, { params }: RouteContext<'/api/locale/[rid]/export'>) {
  return handle('export', async () => {
    const { rid } = await params;
    const w = await workspaceFor(rid, { evenIfBlocked: true });
    await rateLimit(`export:${rid}`, 10, 3600);
    const data = await exportVenue(rid);
    if (!data) throw new AppError('Locale non trovato.', 404);
    return new Response(JSON.stringify(data, null, 2), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'content-disposition': `attachment; filename="dati-${w.restaurant.slug}.json"` } });
  });
}
