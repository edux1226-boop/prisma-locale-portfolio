import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ExternalLink } from 'lucide-react';
import { ActivityList } from '@/components/admin/activity';
import { Tent } from '@/components/admin/tent';
import { TicketList } from '@/components/admin/tickets';
import { LinkButton } from '@/components/ui/button';
import { accessTone, Badge, Empty, Facts, Notice, PageHead, Panel } from '@/components/ui/kit';
import { fmtDate, fmtDateTime } from '@/lib/dates';
import { kindName } from '@/lib/kinds';
import { money } from '@/lib/money';
import { describeChanges } from '@/lib/plans';
import { requireAdminPage } from '@/server/auth';
import { asAdmin } from '@/server/db';
import { listVersions } from '@/server/menu';
import { listPayments, type ActivityRow } from '@/server/overview';
import { getPlans } from '@/server/settings';
import { listTickets } from '@/server/tickets';
import { loadVenue, menuQuota } from '@/server/workspace';
import { AccessTools, DangerZone, EditInfo, Notes, SubscriptionTools } from './tools';
import { NewPayment, PaymentTable } from './payments';

export const metadata = { title: 'Scheda cliente' };
const TABS = { scheda: 'Scheda', abbonamento: 'Abbonamento', pagamenti: 'Pagamenti e fatture', menu: 'Storico del menù', assistenza: 'Problemi tecnici', attivita: 'Registro' } as const;

export default async function Page({ params, searchParams }: PageProps<'/admin/clienti/[rid]'>) {
  await requireAdminPage();
  const { rid } = await params;
  const raw = (await searchParams).scheda;
  const tab = (typeof raw === 'string' && raw in TABS ? raw : 'scheda') as keyof typeof TABS;
  const v = await loadVenue({ id: rid });
  if (!v) notFound();
  const { restaurant: r, sub, plan, access } = v;
  const deleted = r.status === 'deleted';

  return (
    <>
      <PageHead title={<span className="flex items-center gap-4"><Tent name={r.name} design={r.design as never} logo={r.logo_key} size={56} />{r.name}</span>}>
        {!deleted && <>
          <LinkButton look="primary" href={`/locale/${rid}/menu`}>Gestisci il menù</LinkButton>
          <LinkButton href={`/locale/${rid}`}>Entra nel pannello</LinkButton>
          {plan.features.ordering && <LinkButton href={`/cucina/${rid}`} target="_blank">Pannello ordini</LinkButton>}
          {r.live_version_id && access.state !== 'blocked' && <LinkButton href={`/m/${r.slug}`} target="_blank"><ExternalLink size={18} aria-hidden />Menù online</LinkButton>}
        </>}
      </PageHead>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <Badge tone={accessTone(access.state)}>{access.label}</Badge><Badge>{plan.name}</Badge>{r.is_demo && <Badge>Locale di prova</Badge>}
        {access.reason && <span className="text-soft">{access.reason}{access.until && ` Fino al ${fmtDate(access.until)}.`}</span>}
      </div>
      {deleted && <div className="mb-5"><Notice tone="bad" title="Cliente eliminato">I dati si cancellano da soli 30 giorni dopo l&apos;eliminazione ({fmtDate(r.deleted_at)}). Fino ad allora puoi riattivarlo dal fondo della scheda.</Notice></div>}
      <nav aria-label="Sezioni della scheda" className="mb-5 flex gap-1 overflow-x-auto border-b border-line">
        {Object.entries(TABS).map(([k, label]) => <Link key={k} href={`?scheda=${k}`} aria-current={k === tab ? 'page' : undefined} className={`-mb-px border-b-2 px-3 py-2.5 whitespace-nowrap ${k === tab ? 'border-accent font-semibold' : 'border-transparent text-soft hover:text-ink'}`}>{label}</Link>)}
      </nav>
      {tab === 'scheda' && <Overview />}
      {tab === 'abbonamento' && <SubscriptionTools rid={rid} sub={{ ...sub }} plans={await getPlans()} />}
      {tab === 'pagamenti' && <Panel title="Pagamenti e fatture" action={<NewPayment rid={rid} />}><PaymentTable rows={await listPayments({ rid })} /><p className="mt-4 max-w-[75ch] text-sm text-soft">Qui si registra il numero della fattura. La fattura elettronica va emessa con il tuo programma di fatturazione o dal commercialista.</p></Panel>}
      {tab === 'menu' && <Versions />}
      {tab === 'assistenza' && <Tickets />}
      {tab === 'attivita' && <Log />}
    </>
  );

  async function Overview() {
    const [quota, [c]] = await Promise.all([menuQuota(v!), asAdmin((sql) => sql<{ tables: number; codes: number; codes_off: number; items: number; scans: number; last_login: Date | null; login: string; has_password: boolean }[]>`
      select (select count(*)::int from dining_tables where restaurant_id = ${rid}) tables, (select count(*)::int from qr_codes where restaurant_id = ${rid}) codes,
        (select count(*)::int from qr_codes where restaurant_id = ${rid} and not active) codes_off, (select count(*)::int from items where restaurant_id = ${rid}) items,
        (select count(*)::int from menu_events where restaurant_id = ${rid} and type = 'scan' and at > now() - interval '30 days') scans, u.last_login_at last_login, u.email login, u.password_hash is not null has_password
      from (select 1) x left join lateral (select * from users where restaurant_id = ${rid} order by created_at limit 1) u on true`)]);
    return (
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Panel title="Dati del cliente" action={!deleted && <EditInfo rid={rid} info={{ name: r.name, kind: r.kind, owner_name: r.owner_name, email: r.email, phone: r.phone, address: r.address, description: r.description }} />}>
          <Facts rows={[['Tipo', kindName(r.kind)], ['Proprietario', r.owner_name], ['Email', r.email], ['Telefono', r.phone], ['Indirizzo', r.address], ['Descrizione', r.description], ['Cliente dal', fmtDate(r.created_at)]]} />
        </Panel>
        <div className="space-y-5">
          <Panel title="In breve">
            <Facts rows={[
              ['Attivazione', fmtDate(sub.activated_at)], ['Prossimo rinnovo', fmtDate(sub.period_end)],
              ['Menù', <Link key="m" className="underline underline-offset-4" href={`/locale/${rid}/menu`}>{c.items} piatti</Link>], ['Modifiche', quota.limit === null ? 'Illimitate' : quota.limit === 0 ? describeChanges(0) : `${quota.used} di ${quota.limit} usate, si azzerano il ${fmtDate(quota.resets)}`],
              ['Tavoli', <Link key="t" className="underline underline-offset-4" href={`/locale/${rid}/qr`}>{c.tables}</Link>], ['QR generati', `${c.codes}${c.codes_off ? `, ${c.codes_off} disattivati` : ''}`], ['Scansioni in 30 giorni', c.scans],
            ]} />
          </Panel>
          {!deleted && <Panel title="Accesso del ristoratore"><Facts rows={[['Account', c.login], ['Password', c.has_password ? 'Impostata' : 'Non ancora scelta'], ['Ultimo accesso', c.last_login ? fmtDateTime(c.last_login) : 'Mai']]} /><AccessTools rid={rid} email={c.login ?? ''} /></Panel>}
          <Panel title="Note interne"><Notes rid={rid} notes={r.internal_notes} /></Panel>
        </div>
        <DangerZone rid={rid} name={r.name} status={r.status} hasStripe={!!sub.stripe_subscription_id} />
      </div>
    );
  }
  async function Versions() {
    const rows = await listVersions(rid);
    if (!rows.length) return <Empty title="Il menù non è ancora stato pubblicato" action={<LinkButton href={`/locale/${rid}/menu`} look="primary">Apri il menù</LinkButton>} />;
    return <Panel><ol className="divide-y divide-line">{rows.map((x) => (
      <li key={x.id} className="py-4 first:pt-0 last:pb-0"><div className="flex flex-wrap items-center gap-2"><b>Versione {x.number}</b>{x.kind === 'change' ? <Badge tone="warn">Modifica conteggiata</Badge> : <Badge>{x.kind === 'setup' ? 'Configurazione iniziale' : 'Correzione tecnica'}</Badge>}<span className="text-sm text-soft">{fmtDateTime(x.published_at)}, {x.author_label}</span></div>
        {x.note && <p className="mt-1">{x.note}</p>}<ul className="mt-1 text-soft">{x.changes.slice(0, 12).map((t, i) => <li key={i}>{t}</li>)}{x.changes.length > 12 && <li>e altre {x.changes.length - 12}</li>}</ul></li>))}</ol></Panel>;
  }
  async function Tickets() {
    const rows = await listTickets({ rid });
    return rows.length ? <TicketList rows={rows} /> : <Empty title="Nessuna richiesta di assistenza">Le richieste inviate dal ristoratore restano qui, anche dopo la chiusura.</Empty>;
  }
  async function Log() {
    const rows = await asAdmin((sql) => sql<ActivityRow[]>`select id::text, at, actor_label, action, summary, restaurant_id, null as name from audit_log where restaurant_id = ${rid} order by id desc limit 200`);
    return <Panel><ActivityList rows={rows} hideVenue /></Panel>;
  }
}
