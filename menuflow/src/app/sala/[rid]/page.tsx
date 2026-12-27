import { redirect } from 'next/navigation';
import { Floor } from '@/components/service/floor';
import { Toasts } from '@/components/ui/feedback';
import { homeFor } from '@/server/auth';
import { serviceSnapshot } from '@/server/orders';
import { workspacePage } from '@/server/workspace';
import { Blocked } from '@/components/service/blocked';

export const metadata = { title: 'Sala' };
export const viewport = { themeColor: '#EEF2EF' };

export default async function Page({ params }: PageProps<'/sala/[rid]'>) {
  const { rid } = await params;
  const w = await workspacePage(rid, true);
  const s = w.session;
  if (s.kind === 'device' && s.device !== 'floor') redirect(homeFor(s));
  const back = s.kind === 'device' ? null : `/locale/${rid}`;
  if (!w.plan.features.ordering || (w.access.state === 'blocked' && !w.isAdmin)) return <Blocked back={back} reason={w.access.state === 'blocked' ? w.access.reason : `Il piano ${w.plan.name} non comprende gli ordini dal tavolo.`} />;
  return <Toasts><Floor rid={rid} venue={w.restaurant.name} currency={w.restaurant.currency} initial={await serviceSnapshot(w)} back={back} /></Toasts>;
}
