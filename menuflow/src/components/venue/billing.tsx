'use client';
import { CreditCard } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAct } from '@/components/ui/feedback';
import { checkoutAction, portalAction } from '@/server/actions/venue';

export function PayButton({ rid, mode, label }: { rid: string; mode: 'checkout' | 'portal'; label: string }) {
  const [run, busy] = useAct();
  return <Button look={mode === 'checkout' ? 'primary' : 'plain'} size="lg" busy={busy} onClick={() => run(() => (mode === 'checkout' ? checkoutAction(rid) : portalAction(rid)), { refresh: false, done: (url) => location.assign(url) })}><CreditCard size={20} aria-hidden />{label}</Button>;
}
