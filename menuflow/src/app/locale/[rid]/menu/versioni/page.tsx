import { Confirm } from '@/components/ui/feedback';
import { AnchorButton, LinkButton } from '@/components/ui/button';
import { Badge, Empty, PageHead } from '@/components/ui/kit';
import { fmtDateTime } from '@/lib/dates';
import { restoreAction } from '@/server/actions/menu';
import { listVersions } from '@/server/menu';
import { menuQuota, venuePage } from '@/server/workspace';

export const metadata = { title: 'Versioni' };
const KIND = { setup: 'Prima pubblicazione', change: 'Modifica', technical: 'Correzione tecnica' } as const;

export default async function Page({ params }: PageProps<'/locale/[rid]/menu/versioni'>) {
  const { rid } = await params;
  const w = await venuePage(rid);
  const [versions, quota] = await Promise.all([listVersions(rid), menuQuota(w)]);
  const can = quota.canEdit || w.isAdmin;
  return (
    <>
      <PageHead title="Versioni del menù" lead="Ogni pubblicazione resta qui. Puoi riportarne una nella bozza, controllarla e pubblicarla di nuovo."><LinkButton href={`/locale/${rid}/menu`}>Torna al menù</LinkButton></PageHead>
      {!versions.length ? <Empty title="Nessuna versione">La prima compare quando pubblichi il menù.</Empty> : (
        <ol className="divide-y divide-line rounded-xl border border-line bg-panel">{versions.map((v) => {
          const live = v.id === w.restaurant.live_version_id;
          return (
            <li key={v.id} className="flex flex-wrap items-start gap-x-5 gap-y-3 p-4 sm:p-5">
              <div className="min-w-0 flex-1 basis-72">
                <p className="flex flex-wrap items-center gap-2 text-lg font-semibold">Versione {v.number} {live && <Badge tone="ok">Online</Badge>}{v.kind !== 'change' && <Badge>{KIND[v.kind]}</Badge>}</p>
                <p className="text-soft">{fmtDateTime(v.published_at)}, {v.author_label}</p>
                {v.note && <p className="mt-1">{v.note}</p>}
                {v.changes.length > 0 && <details className="mt-1"><summary className="py-1 underline underline-offset-4">{v.changes.length === 1 ? 'Una differenza' : `${v.changes.length} differenze`}</summary><ul className="mt-1 space-y-0.5 text-soft">{v.changes.map((c, i) => <li key={i}>{c}</li>)}</ul></details>}
              </div>
              {live ? <AnchorButton href={`/m/${w.restaurant.slug}`} target="_blank">Apri</AnchorButton> : can && <Confirm label="Riporta nella bozza" title={`Riportare la versione ${v.number} nella bozza?`} body="La bozza attuale viene sostituita, anche i piatti nascosti e quelli mai pubblicati. Il menù online non cambia finché non pubblichi." confirm="Riporta nella bozza" ok={`Versione ${v.number} riportata nella bozza`} action={restoreAction.bind(null, rid, v.id)} />}
            </li>);
        })}</ol>
      )}
    </>
  );
}
