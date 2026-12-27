import { Banknote, Building2, History, Layers, LayoutDashboard, LifeBuoy, Settings } from 'lucide-react';
import { Shell } from '@/components/ui/shell';
import { Wordmark } from '@/components/ui/wordmark';
import { logoutAction } from '@/server/actions/auth';
import { requireAdminPage } from '@/server/auth';
import { asAdmin } from '@/server/db';
import { getSettings } from '@/server/settings';

export default async function Layout({ children }: { children: React.ReactNode }) {
  const me = await requireAdminPage();
  const { brand_name } = await getSettings();
  const [{ n }] = await asAdmin((sql) => sql<{ n: number }[]>`select count(*)::int n from tickets where status = 'open'`);
  const i = 20;
  return (
    <Shell theme="admin" brand={<Wordmark name={brand_name} />} logout={logoutAction} footer={<p className="px-3 pb-1 text-sm text-soft">{me.label}</p>}
      nav={[
        { href: '/admin', label: 'Panoramica', icon: <LayoutDashboard size={i} />, exact: true },
        { href: '/admin/clienti', label: 'Clienti', icon: <Building2 size={i} /> },
        { href: '/admin/pagamenti', label: 'Pagamenti', icon: <Banknote size={i} /> },
        { href: '/admin/assistenza', label: 'Assistenza', icon: <LifeBuoy size={i} />, count: n },
        { href: '/admin/piani', label: 'Piani e prezzi', icon: <Layers size={i} /> },
        { href: '/admin/attivita', label: 'Attività', icon: <History size={i} /> },
        { href: '/admin/impostazioni', label: 'Impostazioni', icon: <Settings size={i} /> },
      ]}>{children}</Shell>
  );
}
