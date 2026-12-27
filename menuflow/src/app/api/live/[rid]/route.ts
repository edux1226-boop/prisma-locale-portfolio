import { handle } from '@/server/http';
import { subscribe } from '@/server/live';
import { workspaceFor } from '@/server/workspace';

export const dynamic = 'force-dynamic';
const LIFE = 10 * 60_000, BEAT = 20_000;

/**
 * Dice solo «è cambiato qualcosa»: i dati li chiede poi lo schermo, con i suoi permessi.
 * La connessione si chiude ogni dieci minuti e il browser la riapre: così l'accesso viene ricontrollato.
 */
export async function GET(req: Request, { params }: RouteContext<'/api/live/[rid]'>) {
  return handle('live', async () => {
    const { rid } = await params;
    await workspaceFor(rid, { feature: 'ordering', devices: true });
    const text = new TextEncoder();
    let stop = () => {};
    const stream = new ReadableStream({
      start(c) {
        const send = (s: string) => { try { c.enqueue(text.encode(s)); } catch { stop(); } };
        const off = subscribe(rid, (kind) => send(`data: ${kind}\n\n`));
        const beat = setInterval(() => send(': ok\n\n'), BEAT);
        const end = setTimeout(() => stop(), LIFE);
        stop = () => { off(); clearInterval(beat); clearTimeout(end); stop = () => {}; try { c.close(); } catch { /* già chiuso */ } };
        req.signal.addEventListener('abort', () => stop());
        send('retry: 3000\ndata: ready\n\n');
      },
      cancel: () => stop(),
    });
    return new Response(stream, { headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-store, no-transform', 'x-accel-buffering': 'no', connection: 'keep-alive' } });
  });
}
