import { requireFeature } from '@/server/workspace';
import { handle } from '@/server/http';
import { listQr, qrFile } from '@/server/qr';
import { workspaceFor } from '@/server/workspace';

export async function GET(req: Request, { params }: RouteContext<'/api/locale/[rid]/qr/[id]'>) {
  return handle('qr.file', async () => {
    const { rid, id } = await params;
    const w = await workspaceFor(rid);
    if ((await listQr(rid)).find((q) => q.id === id)?.table_id) requireFeature(w, 'table_qr');
    const q = new URL(req.url).searchParams;
    const f = await qrFile(w, id, q.get('formato') === 'svg' ? 'svg' : 'png', q.get('testo') !== '0');
    return new Response(new Uint8Array(f.body), { headers: { 'content-type': f.type, 'content-disposition': `attachment; filename="${f.name}"`, 'cache-control': 'no-store', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; img-src data:" } });
  });
}
