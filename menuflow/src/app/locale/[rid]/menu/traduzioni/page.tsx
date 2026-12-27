import { TranslationsEditor } from '@/components/venue/translations';
import { LinkButton } from '@/components/ui/button';
import { Empty, PageHead } from '@/components/ui/kit';
import type { Lang } from '@/lib/langs';
import { aiReady } from '@/server/ai';
import { getDraft } from '@/server/menu';
import { venuePage } from '@/server/workspace';

export const metadata = { title: 'Traduzioni' };
export default async function Page({ params }: PageProps<'/locale/[rid]/menu/traduzioni'>) {
  const { rid } = await params;
  const w = await venuePage(rid, { feature: 'multilingual' });
  const langs = w.restaurant.langs.filter((l) => l !== w.restaurant.default_lang) as Lang[];
  return (
    <>
      <PageHead title="Traduzioni" lead="Confronta ogni testo con l'originale e conferma quelli giusti. Solo le traduzioni confermate vanno nel menù."><LinkButton href={`/locale/${rid}/menu`}>Torna al menù</LinkButton></PageHead>
      {langs.length ? <TranslationsEditor rid={rid} cats={await getDraft(rid)} langs={langs} ai={aiReady()} /> : <Empty title="Il menù è in una sola lingua" action={<LinkButton look="primary" href={`/locale/${rid}/menu`}>Vai al menù</LinkButton>}>Dal menù premi «Lingue» e scegli quali aggiungere.</Empty>}
    </>
  );
}
