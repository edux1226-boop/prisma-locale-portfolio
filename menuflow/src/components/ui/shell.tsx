'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { Ellipsis, LogOut, X } from 'lucide-react';
import { Toasts } from './feedback';

export type NavItem = { href: string; label: string; icon: ReactNode; exact?: boolean; count?: number; locked?: boolean };

export function Shell({ theme, brand, nav, footer, banner, logout, children }: {
  theme: 'admin' | 'venue'; brand: ReactNode; nav: NavItem[]; footer?: ReactNode; banner?: ReactNode; logout: () => Promise<void>; children: ReactNode;
}) {
  const path = usePathname();
  const [drawer, setDrawer] = useState(false);
  const on = (n: NavItem) => (n.exact ? path === n.href : path === n.href || path.startsWith(`${n.href}/`));
  const row = (n: NavItem) => (
    <Link key={n.href} href={n.href} aria-current={on(n) ? 'page' : undefined} onClick={() => setDrawer(false)}
      className={`flex min-h-11 items-center gap-3 rounded-lg px-3 transition-colors ${on(n) ? 'bg-raise font-semibold text-ink' : 'text-soft hover:bg-raise hover:text-ink'}`}>
      <span className={on(n) ? 'text-accent-ink' : ''}>{n.icon}</span>
      <span className="grow">{n.label}</span>
      {!!n.count && <span className="num rounded-md bg-accent px-1.5 text-sm font-semibold text-on-accent">{n.count}</span>}
    </Link>
  );
  const exit = (
    <form action={logout}><button className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-soft hover:bg-raise hover:text-ink"><LogOut size={20} aria-hidden />Esci</button></form>
  );
  const main = nav.slice(0, 4);
  return (
    <div data-theme={theme} className="min-h-dvh lg:grid lg:grid-cols-[15.5rem_minmax(0,1fr)]">
      <Toasts>
        <aside className="sticky top-0 hidden h-dvh flex-col gap-1 overflow-y-auto border-r border-line bg-panel p-3 lg:flex">
          <div className="px-3 pt-3 pb-5">{brand}</div>
          <nav aria-label="Principale" className="flex flex-col gap-0.5">{nav.map(row)}</nav>
          <div className="mt-auto space-y-1 pt-4">{footer}{exit}</div>
        </aside>
        <div className="min-w-0">
          <div className="flex items-center border-b border-line bg-panel px-4 py-3 lg:hidden">{brand}</div>
          {banner}
          <main className="mx-auto max-w-[84rem] px-4 pt-6 pb-28 sm:px-6 lg:px-10 lg:pt-9 lg:pb-16">{children}</main>
        </div>
        <nav aria-label="Principale" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-panel pb-[env(safe-area-inset-bottom)] lg:hidden">
          {main.map((n) => (
            <Link key={n.href} href={n.href} aria-current={on(n) ? 'page' : undefined} className={`flex min-h-15 flex-col items-center justify-center gap-0.5 text-xs ${on(n) ? 'font-semibold text-accent-ink' : 'text-soft'}`}>{n.icon}<span>{n.label}</span></Link>
          ))}
          <button onClick={() => setDrawer(true)} className="flex min-h-15 flex-col items-center justify-center gap-0.5 text-xs text-soft"><Ellipsis size={20} aria-hidden />Altro</button>
        </nav>
        {drawer && (
          <div className="fixed inset-0 z-40 flex flex-col justify-end bg-black/60 lg:hidden" onClick={() => setDrawer(false)}>
            <div className="max-h-[85dvh] overflow-y-auto rounded-t-2xl border-t border-line bg-panel p-3 pb-8" onClick={(e) => e.stopPropagation()}>
              <button onClick={() => setDrawer(false)} aria-label="Chiudi" className="ml-auto block p-3 text-soft"><X size={20} /></button>
              {nav.slice(4).map(row)}
              <div className="mt-3 border-t border-line pt-3">{footer}{exit}</div>
            </div>
          </div>
        )}
      </Toasts>
    </div>
  );
}
