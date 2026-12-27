import { ActivityList } from '@/components/admin/activity';
import { LinkButton } from '@/components/ui/button';
import { Empty, PageHead, Panel } from '@/components/ui/kit';
import { asAdmin } from '@/server/db';
import { recentActivity } from '@/server/overview';

export const metadata = { title: 'Attività' };
export default async function Page({ searchParams }: PageProps<'/admin/attivita'>) {
  const { prima } = await searchParams;
  const before = typeof prima === 'string' && /^\d{1,18}$/.test(prima) ? prima : undefined;
  const rows = await asAdmin((sql) => recentActivity(sql, 60, null, before));
  return (
    <>
      <PageHead title="Attività" lead="Il registro delle operazioni importanti. Non si può modificare dal pannello." />
      {rows.length === 0 ? <Empty title="Nessuna attività registrata" /> : <Panel><ActivityList rows={rows} /></Panel>}
      <div className="mt-4 flex gap-2">
        {before && <LinkButton href="/admin/attivita">Più recenti</LinkButton>}
        {rows.length === 60 && <LinkButton href={`/admin/attivita?prima=${rows.at(-1)!.id}`}>Precedenti</LinkButton>}
      </div>
    </>
  );
}
