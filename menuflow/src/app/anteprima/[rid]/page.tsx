import { Preview } from '@/components/menu/preview';
import { designFor, TEMPLATE_IDS, type TemplateId } from '@/lib/design';
import { applyPlan } from '@/lib/menu';
import { draftSnapshot, getDraft } from '@/server/menu';
import { workspacePage } from '@/server/workspace';

export const metadata = { title: 'Anteprima del menù' };

/** La bozza come la vedrà il cliente. Con ?modello= si prova un modello senza salvarlo. */
export default async function Page({ params, searchParams }: PageProps<'/anteprima/[rid]'>) {
  const w = await workspacePage((await params).rid);
  const { modello } = await searchParams;
  const snap = applyPlan(await draftSnapshot(w), w.plan.features);
  if (TEMPLATE_IDS.includes(modello as TemplateId)) snap.design = { ...designFor(modello as TemplateId), tagline: snap.design.tagline };
  const soldOut = (await getDraft(w.rid)).flatMap((c) => c.items).filter((i) => !i.available).map((i) => i.id);
  return <Preview slug={w.restaurant.slug} initial={snap} showAllergens={w.plan.features.allergens} soldOut={soldOut} />;
}
