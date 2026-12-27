import Link from 'next/link';
import { Check, ChefHat, ExternalLink, HandPlatter } from 'lucide-react';
import { SoldOutPicker } from '@/components/venue/sold-out';
import { AnchorButton, LinkButton } from '@/components/ui/button';
import { Badge, PageHead, Panel } from '@/components/ui/kit';
import { fmtDate, fmtDateTime } from '@/lib/dates';
import { asTenant } from '@/server/db';
import { getDraft } from '@/server/menu';
import { menuQuota, venuePage } from '@/server/workspace';

type Counts = { scans: number; active: number; calls: number; items: number; published: Date | null; version: number | null };

export default async function Page({ params }: PageProps<'/locale/[rid]'>) {
  const { rid } = await params;
  const w = await venuePage(rid);
  const f = w.plan.features, r = w.restaurant;
  const [quota, draft, [c]] = await Promise.all([menuQuota(w), getDraft(rid), asTenant(rid, (sql) => sql<Counts[]>`
    select (select count(*)::int from menu_events where type = 'scan' and at > now() - interval '7 days') scans, (select count(*)::int from items) items,
      (select count(*)::int from orders where status in ('new','preparing','ready') and created_at > now() - interval '24 hours') active,
      (select count(*)::int from service_requests where done_at is null) calls, v.published_at published, v.number version
    from restaurants r left join menu_versions v on v.id = r.live_version_id`)]);
  const at = (p: string) => `/locale/${rid}${p}`;

  return (
    <>
      <PageHead title={r.live_version_id ? 'Buon lavoro' : 'Prepariamo il tuo menù'} />
      <div className="grid items-start gap-5 lg:grid-cols-2">
        {!r.live_version_id && (
          <Panel title="Per andare online" className="lg:col-span-2">
            <ol className="divide-y divide-line">
              <Step done={c.items > 0} title="Inserisci i piatti" text="Scrivili a mano, oppure parti da un PDF, un foglio Excel o le foto del menù di carta." action={<><LinkButton href={at('/importa')}>Importa un menù</LinkButton><LinkButton look={c.items ? 'plain' : 'primary'} href={at('/menu')}>Aggiungi piatti</LinkButton></>} />
              <Step done={!!r.logo_key || c.items > 0} title="Scegli l'aspetto" text="Dieci modelli, con i tuoi colori e il tuo logo." action={<LinkButton href={at('/aspetto')}>Scegli il modello</LinkButton>} />
              <Step done={false} title="Controlla e pubblica" text="Rileggi prezzi e allergeni. Pubblicando, il QR inizia a mostrare il menù." action={<LinkButton look={c.items ? 'primary' : 'plain'} href={at('/menu')}>Vai al menù</LinkButton>} />
            </ol>
          </Panel>
        )}
        {f.ordering && (
          <section aria-label="Servizio" className="grid grid-cols-2 gap-3 sm:gap-5 lg:col-span-2">
            <Big href={`/cucina/${rid}`} icon={<ChefHat size={34} />} title="Cucina" n={c.active} text={c.active === 1 ? 'ordine in corso' : 'ordini in corso'} />
            <Big href={`/sala/${rid}`} icon={<HandPlatter size={34} />} title="Sala" n={c.calls} text={c.calls === 1 ? 'chiamata da seguire' : 'chiamate da seguire'} />
          </section>
        )}
        {r.live_version_id && (
          <Panel title="Menù online" action={<Badge tone={w.access.state === 'blocked' || w.access.state === 'pending' ? 'bad' : 'ok'}>{w.access.state === 'blocked' || w.access.state === 'pending' ? 'Non visibile' : 'Visibile'}</Badge>}>
            <p className="text-soft">Versione {c.version}, pubblicata il {fmtDateTime(c.published!)}.</p>
            <p className="mt-1 text-soft">{quota.limit === null ? 'Puoi modificarlo quando vuoi.' : quota.limit === 0 ? 'Per cambiarlo, scrivi all\'assistenza.' : quota.left ? `${quota.left === 1 ? 'Ti resta 1 modifica' : `Ti restano ${quota.left} modifiche`} fino al ${fmtDate(quota.resets)}.` : `Hai usato le modifiche di questo mese. Tornano il ${fmtDate(quota.resets)}.`}</p>
            <div className="mt-4 flex flex-wrap gap-2"><LinkButton look="primary" size="lg" href={at('/menu')}>{quota.canEdit || w.isAdmin ? 'Modifica il menù' : 'Vedi il menù'}</LinkButton><AnchorButton size="lg" href={`/m/${r.slug}`} target="_blank"><ExternalLink size={20} aria-hidden />Apri come cliente</AnchorButton></div>
          </Panel>
        )}
        {f.availability && c.items > 0 && <Panel title="Piatti finiti"><p className="mb-4 text-soft">Segna quello che è finito: sparisce subito dagli ordinabili e non conta come modifica.</p><SoldOutPicker rid={rid} items={draft.flatMap((x) => x.items.map((i) => ({ id: i.id, name: i.name, category: x.name, available: i.available })))} /></Panel>}
        {f.scan_stats && <Panel title="Ultimi 7 giorni" action={<Link href={at('/statistiche')} className="underline underline-offset-4">Statistiche</Link>}><p className="num text-5xl font-semibold tracking-[-0.03em]">{c.scans}</p><p className="mt-1 text-soft">{c.scans === 1 ? 'scansione del QR' : 'scansioni del QR'}</p></Panel>}
      </div>
    </>
  );
}

const Step = ({ done, title, text, action }: { done: boolean; title: string; text: string; action: React.ReactNode }) => (
  <li className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4 first:pt-0 last:pb-0">
    <span className={`grid size-8 shrink-0 place-items-center rounded-full border-2 ${done ? 'border-ok bg-ok text-panel' : 'border-line'}`}>{done && <Check size={18} aria-label="Fatto" />}</span>
    <div className="min-w-0 flex-1 basis-56"><p className="font-semibold">{title}</p><p className="text-soft">{text}</p></div><div className="flex flex-wrap gap-2">{action}</div>
  </li>
);
const Big = ({ href, icon, title, n, text }: { href: string; icon: React.ReactNode; title: string; n: number; text: string }) => (
  <Link href={href} className={`flex min-h-36 flex-col justify-between rounded-xl border p-4 transition-colors sm:p-5 ${n ? 'border-accent bg-accent text-on-accent' : 'border-line bg-panel hover:border-accent'}`}>
    <span className="flex items-center justify-between">{icon}<b className="num text-4xl font-semibold tracking-[-0.03em]">{n}</b></span><span><b className="block text-xl font-semibold">{title}</b><span className={n ? '' : 'text-soft'}>{text}</span></span>
  </Link>
);
