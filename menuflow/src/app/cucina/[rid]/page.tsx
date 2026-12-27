import { redirect } from 'next/navigation';
import { Kitchen } from '@/components/service/kitchen';
import { Toasts } from '@/components/ui/feedback';
import { homeFor } from '@/server/auth';
import { serviceSnapshot } from '@/server/orders';
import { workspacePage } from '@/server/workspace';
import { Blocked } from '@/components/service/blocked';

export const metadata = { title: 'Cucina' };
export const viewport = { themeColor: '#000000' };

export default async function Page({ params }: PageProps<'/cucina/[rid]'>) {
  const { rid } = await params;
  const w = await workspacePage(rid, true);
  const s = w.session;
  if (s.kind === 'device' && s.device !== 'kitchen') redirect(homeFor(s));
  const back = s.kind === 'device' ? null : `/locale/${rid}`;
  if (!w.plan.features.ordering || (w.access.state === 'blocked' && !w.isAdmin)) return <Blocked back={back} reason={w.access.state === 'blocked' ? w.access.reason : `Il piano ${w.plan.name} non comprende gli ordini dal tavolo.`} />;
  return <Toasts><Kitchen rid={rid} venue={w.restaurant.name} initial={await serviceSnapshot(w)} back={back} /></Toasts>;
}
