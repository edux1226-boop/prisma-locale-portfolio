import Link from 'next/link';
import { ChartColumn, ClipboardList, CreditCard, House, LifeBuoy, Palette, QrCode, Settings, UtensilsCrossed } from 'lucide-react';
import { Tent } from '@/components/admin/tent';
import { Shell, type NavItem } from '@/components/ui/shell';
import { fmtDate } from '@/lib/dates';
import { logoutAction } from '@/server/actions/auth';
import { workspacePage } from '@/server/workspace';

export async function generateMetadata({ params }: LayoutProps<'/locale/[rid]'>) {
  return { title: { default: (await workspacePage((await params).rid)).restaurant.name, template: `%s | ${(await workspacePage((await params).rid)).restaurant.name}` } };
}

export default async function Layout({ children, params }: LayoutProps<'/locale/[rid]'>) {
  const { rid } = await params;
  const w = await workspacePage(rid);
  const { restaurant: r, plan, access, isAdmin } = w;
  const f = plan.features, blocked = access.state === 'blocked' && !isAdmin;
  const at = (p: string) => `/locale/${rid}${p}`;
  const i = 20;
  const all: (NavItem | false)[] = [
    { href: at(''), label: 'Inizio', icon: <House size={i} />, exact: true },
    { href: at('/menu'), label: 'Menù', icon: <UtensilsCrossed size={i} /> },
    f.ordering && { href: at('/ordini'), label: 'Ordini', icon: <ClipboardList size={i} /> },
    { href: at('/qr'), label: f.table_qr ? 'QR e tavoli' : 'QR code', icon: <QrCode size={i} /> },
    { href: at('/aspetto'), label: 'Aspetto', icon: <Palette size={i} /> },
    f.scan_stats && { href: at('/statistiche'), label: 'Statistiche', icon: <ChartColumn size={i} /> },
    { href: at('/abbonamento'), label: 'Abbonamento', icon: <CreditCard size={i} /> },
    { href: at('/assistenza'), label: 'Assistenza', icon: <LifeBuoy size={i} /> },
    { href: at('/impostazioni'), label: 'Impostazioni', icon: <Settings size={i} /> },
  ];
  const nav = all.filter((n) => !!n).filter((n) => !blocked || /abbonamento|assistenza/.test(n.href));
  const warn = access.state === 'grace' || access.state === 'pending' || access.state === 'blocked';
  return (
    <Shell theme="venue" nav={nav} logout={logoutAction}
      brand={<span className="flex min-w-0 items-center gap-3"><Tent name={r.name} design={r.design as never} logo={r.logo_key} size={40} /><b className="truncate text-lg font-semibold tracking-[-0.01em]">{r.name}</b></span>}
      banner={<>
        {isAdmin && <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 bg-ink px-4 py-2 text-sm text-panel sm:px-6 lg:px-10"><span>Stai lavorando nel pannello di {r.name} come amministratore{r.is_demo && ', locale dimostrativo'}.</span><Link href={`/admin/clienti/${rid}`} className="underline underline-offset-4">Torna alla scheda cliente</Link></div>}
        {!isAdmin && r.is_demo && <p className="bg-ink px-4 py-2 text-sm text-panel sm:px-6 lg:px-10">Locale dimostrativo: piatti, ordini e statistiche sono inventati.</p>}
        {warn && <div className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2.5 sm:px-6 lg:px-10 ${access.state === 'blocked' ? 'bg-bad-bg' : 'bg-warn-bg'}`} role="status"><span>{access.reason}{access.until && ` Il servizio resta attivo fino al ${fmtDate(access.until)}.`}{access.state === 'pending' && ' Puoi già preparare il menù: andrà online dopo il pagamento.'}{access.state === 'blocked' && ' Il menù pubblico non è visibile.'}</span><Link href={at('/abbonamento')} className="font-semibold underline underline-offset-4">Vai all&apos;abbonamento</Link></div>}
      </>}>{children}</Shell>
  );
}
