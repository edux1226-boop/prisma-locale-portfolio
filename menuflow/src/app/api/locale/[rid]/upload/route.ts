import { z } from 'zod';
import { assertSameOrigin, handle, json, readBody } from '@/server/http';
import { assertCanEdit } from '@/server/menu';
import { rateLimit } from '@/server/ratelimit';
import { MAX_IMAGE, saveImage } from '@/server/storage';
import { workspaceFor } from '@/server/workspace';

export async function POST(req: Request, { params }: RouteContext<'/api/locale/[rid]/upload'>) {
  return handle('upload', async () => {
    assertSameOrigin(req);
    const { rid } = await params;
    const w = await workspaceFor(rid);
    await assertCanEdit(w);
    await rateLimit(`upload:${rid}`, 300, 3600);
    const kind = z.enum(['photo', 'logo', 'cover']).parse(new URL(req.url).searchParams.get('kind'));
    return json({ key: await saveImage(rid, kind, await readBody(req, MAX_IMAGE)) }, 201);
  });
}
