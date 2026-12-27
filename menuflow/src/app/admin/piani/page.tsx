import { PageHead } from '@/components/ui/kit';
import { getPlans } from '@/server/settings';
import { PlanEditor } from './editor';

export const metadata = { title: 'Piani e prezzi' };
export default async function Page() {
  const plans = await getPlans();
  return (
    <>
      <PageHead title="Piani e prezzi" lead="Funzioni e limiti cambiano subito per tutti i clienti del piano. I prezzi valgono per i nuovi: chi è già abbonato tiene il suo canone finché non lo modifichi dalla scheda." />
      <div className="grid items-start gap-5 xl:grid-cols-3">{plans.map((p) => <PlanEditor key={p.id} plan={p} />)}</div>
    </>
  );
}
