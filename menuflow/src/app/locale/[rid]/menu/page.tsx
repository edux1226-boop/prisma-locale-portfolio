import { MenuEditor } from '@/components/venue/editor/menu-editor';
import { fmtDate } from '@/lib/dates';
import { readDesign } from '@/lib/design';
import { buildSnapshot, checkDraft, diffSnapshots, type Snapshot } from '@/lib/menu';
import { money } from '@/lib/money';
import { aiReady } from '@/server/ai';
import { asTenant } from '@/server/db';
import { getDraft } from '@/server/menu';
import { menuQuota, venuePage } from '@/server/workspace';

export const metadata = { title: 'Menù' };

export default async function Page({ params }: PageProps<'/locale/[rid]/menu'>) {
  const { rid } = await params;
  const w = await venuePage(rid);
  const r = w.restaurant, design = readDesign(r.design);
  const [draft, quota, [live]] = await Promise.all([getDraft(rid), menuQuota(w), asTenant(rid, (sql) => sql<{ snapshot: Snapshot }[]>`select snapshot from menu_versions where id = ${r.live_version_id}`)]);
  const hasItems = draft.some((c) => c.items.length);
  return (
    <MenuEditor rid={rid} slug={r.slug} draft={draft} design={design} features={w.plan.features} maxLangs={w.plan.limits.languages} plan={w.plan.name} ai={aiReady()}
      restaurant={{ name: r.name, kind: r.kind, address: r.address, phone: r.phone, description: r.description, logo_key: r.logo_key, cover_key: r.cover_key, currency: r.currency, default_lang: r.default_lang, langs: r.langs }}
      quota={{ limit: quota.limit, used: quota.used, left: quota.left, resets: fmtDate(quota.resets), firstPublish: quota.firstPublish }}
      canEdit={quota.canEdit || w.isAdmin} isAdmin={w.isAdmin} online={['ok', 'grace'].includes(w.access.state)} published={!!r.live_version_id}
      pending={hasItems ? diffSnapshots(live?.snapshot ?? null, buildSnapshot(r, design, draft), (c) => money(c, r.currency)) : []} problems={checkDraft(draft, r.langs, r.default_lang)} />
  );
}
