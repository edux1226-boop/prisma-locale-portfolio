import { Importer } from '@/components/venue/importer';
import { LinkButton } from '@/components/ui/button';
import { Notice, PageHead } from '@/components/ui/kit';
import { aiReady } from '@/server/ai';
import { menuQuota, venuePage } from '@/server/workspace';

export const metadata = { title: 'Importa un menù' };
export default async function Page({ params }: PageProps<'/locale/[rid]/importa'>) {
  const { rid } = await params;
  const w = await venuePage(rid);
  const can = (await menuQuota(w)).canEdit || w.isAdmin;
  return (
    <>
      <PageHead title="Importa un menù" lead="Parti da quello che hai già. Niente va online da solo: prima controlli, poi pubblichi."><LinkButton href={`/locale/${rid}/menu`}>Torna al menù</LinkButton></PageHead>
      {can ? <Importer rid={rid} ai={aiReady()} allergens={w.plan.features.allergens} /> : <Notice title="Il menù è gestito dall'assistenza" action={<LinkButton href={`/locale/${rid}/assistenza`}>Scrivi all&apos;assistenza</LinkButton>}>Con il piano {w.plan.name} le modifiche dopo la prima pubblicazione passano dall&apos;assistenza.</Notice>}
    </>
  );
}
