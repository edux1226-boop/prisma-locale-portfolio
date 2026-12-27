import { findCode, logEvent } from '@/server/orders';
import { logError } from '@/server/log';
import { passCookie } from '@/server/table-pass';
import { loadVenue } from '@/server/workspace';

const BOT = /bot|crawl|spider|preview|facebookexternalhit|whatsapp|telegram|slack|curl|wget/i;

/** Indirizzo permanente stampato nel QR. Cambia la destinazione, mai il codice. */
export async function GET(req: Request, { params }: RouteContext<'/q/[code]'>) {
  const { code } = await params;
  const go = (location: string, cookie?: string) =>
    new Response(null, { status: 302, headers: { location, 'cache-control': 'no-store', ...(cookie ? { 'set-cookie': cookie } : {}) } });
  const q = /^[A-Za-z0-9]{8,16}$/.test(code) ? await findCode(code) : null;
  if (!q || q.status === 'deleted') return go('/qr-non-attivo');
  if (!q.active) return go('/qr-non-attivo?motivo=spento');
  if (!BOT.test(req.headers.get('user-agent') ?? '')) await logEvent(q.rid, { type: 'scan', table_number: q.number }).catch((e) => logError('scan', e));
  const venue = q.table_id ? await loadVenue({ id: q.rid }) : null;
  const cookie = venue?.plan.features.ordering ? passCookie({ r: q.rid, t: q.table_id!, n: q.number!, at: Date.now() }) : undefined;
  return go(`/m/${q.slug}`, cookie);
}
