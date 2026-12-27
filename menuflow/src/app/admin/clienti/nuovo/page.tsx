import { PageHead } from '@/components/ui/kit';
import { stripeReady } from '@/server/stripe';
import { getPlans } from '@/server/settings';
import { NewClient } from './form';

export const metadata = { title: 'Nuovo cliente' };
export default async function Page() {
  return <><PageHead title="Nuovo cliente" lead="Si crea l'account, il QR permanente e una bozza di menù già vestita. Potrai cambiare tutto dopo." /><NewClient plans={await getPlans()} stripe={stripeReady()} /></>;
}
