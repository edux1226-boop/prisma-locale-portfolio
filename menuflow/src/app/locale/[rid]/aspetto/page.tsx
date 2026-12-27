import { LookEditor } from '@/components/venue/look-editor';
import { readDesign } from '@/lib/design';
import { applyPlan, buildSnapshot, type Snapshot } from '@/lib/menu';
import { aiReady } from '@/server/ai';
import { getDraft } from '@/server/menu';
import { menuQuota, venuePage } from '@/server/workspace';

export const metadata = { title: 'Aspetto' };
/** Con il menù ancora vuoto il modello si giudica su due voci neutre, dichiarate come esempio. */
const SAMPLE: Snapshot['categories'] = [{ id: 'esempio', name: 'Categoria di esempio', description: '', i18n: {}, items: ['Primo piatto di esempio', 'Secondo piatto di esempio'].map((name, i) => ({ id: `e${i}`, name, description: 'Qui comparirà la descrizione che scriverai.', price: 1000, price_note: '', ingredients: '', allergens: [], tags: [], note: '', photo: null, options: [], featured: false, i18n: {} })) }];

export default async function Page({ params }: PageProps<'/locale/[rid]/aspetto'>) {
  const { rid } = await params;
  const w = await venuePage(rid);
  const r = w.restaurant, design = readDesign(r.design);
  const [draft, quota] = await Promise.all([getDraft(rid), menuQuota(w)]);
  const snap = applyPlan(buildSnapshot(r, design, draft), w.plan.features);
  return <LookEditor rid={rid} design={design} logo={r.logo_key} cover={r.cover_key} ai={aiReady()} canEdit={quota.canEdit || w.isAdmin} snap={snap.categories.length ? snap : { ...snap, categories: SAMPLE }} />;
}
