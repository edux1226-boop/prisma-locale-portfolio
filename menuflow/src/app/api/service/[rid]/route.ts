import { z } from 'zod';
import { AppError } from '@/lib/errors';
import { assertSameOrigin, handle, json, readJson } from '@/server/http';
import { system } from '@/server/db';
import { finishRequest, moveOrder, serviceSnapshot, setTable, tableOrders } from '@/server/orders';
import { workspaceFor } from '@/server/workspace';

const enter = (rid: string) => workspaceFor(rid, { feature: 'ordering', devices: true });

export async function GET(req: Request, { params }: RouteContext<'/api/service/[rid]'>) {
  return handle('service.read', async () => {
    const w = await enter((await params).rid);
    const table = new URL(req.url).searchParams.get('tavolo');
    if (table) return json({ orders: await tableOrders(w, z.uuid().parse(table)) });
    if (w.session.kind === 'device') { const { id } = w.session; await system((sql) => sql`update devices set last_seen_at = now() where id = ${id} and (last_seen_at is null or last_seen_at < now() - interval '1 minute')`); }
    return json(await serviceSnapshot(w));
  });
}

const status = z.enum(['new', 'preparing', 'ready', 'delivered', 'cancelled']);
const Command = z.discriminatedUnion('do', [
  z.object({ do: z.literal('move'), id: z.uuid(), from: status, to: status }),
  z.object({ do: z.literal('table'), id: z.uuid(), action: z.enum(['open', 'close', 'free']) }),
  z.object({ do: z.literal('request'), id: z.uuid() }),
]);
export async function POST(req: Request, { params }: RouteContext<'/api/service/[rid]'>) {
  return handle('service.write', async () => {
    assertSameOrigin(req);
    const w = await enter((await params).rid);
    const c = Command.parse(await readJson(req));
    if (c.do === 'move') return json(await moveOrder(w, c.id, c.from, c.to));
    if (w.session.kind === 'device' && w.session.device !== 'floor') throw new AppError('Questo tablet è collegato alla cucina: i tavoli si gestiscono dalla sala.', 403);
    if (c.do === 'table') await setTable(w, c.id, c.action); else await finishRequest(w, c.id);
    return json({ ok: true });
  });
}
