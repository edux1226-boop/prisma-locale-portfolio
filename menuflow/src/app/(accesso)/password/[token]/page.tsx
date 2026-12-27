import Link from 'next/link';
import { Notice } from '@/components/ui/kit';
import { tokenOwner } from '@/server/auth';
import { PasswordForm } from './form';

export const metadata = { title: 'Scegli la password', referrer: 'no-referrer' as const };
export default async function Page({ params }: PageProps<'/password/[token]'>) {
  const { token } = await params;
  const owner = await tokenOwner(token);
  if (!owner) return (
    <div className="space-y-4">
      <Notice tone="bad" title="Questo link non è più valido">È scaduto o è già stato usato. Chiedine uno nuovo.</Notice>
      <Link href="/accedi" className="block text-soft underline underline-offset-4">Vai all&apos;accesso</Link>
    </div>
  );
  return <PasswordForm token={token} email={owner.email} />;
}
