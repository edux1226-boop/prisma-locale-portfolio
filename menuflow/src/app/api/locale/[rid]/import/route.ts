import { MAX_IMPORT, readMenuFile } from '@/server/import';
import { assertSameOrigin, handle, json, readBody } from '@/server/http';
import { assertCanEdit } from '@/server/menu';
import { rateLimit } from '@/server/ratelimit';
import { workspaceFor } from '@/server/workspace';

export const maxDuration = 300;

export async function POST(req: Request, { params }: RouteContext<'/api/locale/[rid]/import'>) {
  return handle('import', async () => {
    assertSameOrigin(req);
    const { rid } = await params;
    const w = await workspaceFor(rid);
    await assertCanEdit(w);
    await rateLimit(`import:${rid}`, 40, 3600);
    const name = decodeURIComponent(req.headers.get('x-file-name') ?? 'menu');
    return json(await readMenuFile(w, name, await readBody(req, MAX_IMPORT)));
  });
}
