import { AppError } from '@/lib/errors';
import { isLang } from '@/lib/langs';
import { applyPlan, type Snapshot } from '@/lib/menu';
import { asTenant } from '@/server/db';
import { handle } from '@/server/http';
import { menuPdf } from '@/server/pdf/menu-pdf';
import { rateLimit } from '@/server/ratelimit';
import { workspaceFor } from '@/server/workspace';

/** Il PDF nasce dalla versione pubblicata, così carta e telefono dicono la stessa cosa. */
export async function GET(req: Request, { params }: RouteContext<'/api/pdf/[rid]/menu'>) {
  return handle('pdf.menu', async () => {
    const { rid } = await params;
    const w = await workspaceFor(rid);
    await rateLimit(`pdf:${rid}`, 60, 3600);
    const [v] = await asTenant(rid, (sql) => sql<{ snapshot: Snapshot }[]>`select snapshot from menu_versions where id = ${w.restaurant.live_version_id}`);
    if (!v) throw new AppError('Pubblica il menù prima di scaricare il PDF.', 409);
    const q = new URL(req.url).searchParams, l = q.get('lingua');
    const snap = applyPlan(v.snapshot, w.plan.features);
    const lang = isLang(l) && snap.restaurant.langs.includes(l) ? l : snap.restaurant.default_lang;
    const pdf = await menuPdf(snap, { lang, white: q.get('sfondo') === 'bianco', allergens: w.plan.features.allergens });
    return new Response(new Uint8Array(pdf), { headers: { 'content-type': 'application/pdf', 'content-disposition': `inline; filename="menu-${w.restaurant.slug}-${lang}.pdf"`, 'cache-control': 'no-store' } });
  });
}
