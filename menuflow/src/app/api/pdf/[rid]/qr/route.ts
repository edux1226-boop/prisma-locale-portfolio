import { AppError } from '@/lib/errors';
import { readQrStyle } from '@/lib/qr';
import { handle } from '@/server/http';
import { qrPdf, type PerPage } from '@/server/pdf/qr-pdf';
import { listQr, logoPng, qrUrl, tableName } from '@/server/qr';
import { rateLimit } from '@/server/ratelimit';
import { workspaceFor } from '@/server/workspace';

export async function GET(req: Request, { params }: RouteContext<'/api/pdf/[rid]/qr'>) {
  return handle('pdf.qr', async () => {
    const { rid } = await params;
    const w = await workspaceFor(rid);
    await rateLimit(`pdf:${rid}`, 60, 3600);
    const q = new URL(req.url).searchParams;
    const per = ([2, 6, 12].includes(Number(q.get('per'))) ? Number(q.get('per')) : 6) as PerPage;
    const all = (await listQr(rid)).filter((x) => x.active);
    const tables = all.filter((x) => x.table_id), ids = q.get('id')?.split(',');
    // Senza QR per tavolo si riempie il foglio con lo stesso codice, da mettere su tutti i tavoli.
    const picked = w.plan.features.table_qr && tables.length ? tables.filter((x) => !ids || ids.includes(x.id)) : Array.from({ length: per }, () => all.find((x) => !x.table_id)).filter((x) => x !== undefined);
    if (!picked.length) throw new AppError('Non ci sono QR attivi da stampare.', 409);
    const pdf = await qrPdf(w.restaurant.name, picked.map((x) => ({ url: qrUrl(x.code), title: x.number ? tableName(x) : '' })), readQrStyle(w.restaurant.qr_style), await logoPng(w), per);
    return new Response(new Uint8Array(pdf), { headers: { 'content-type': 'application/pdf', 'content-disposition': `inline; filename="qr-${w.restaurant.slug}.pdf"`, 'cache-control': 'no-store' } });
  });
}
