import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getSession, homeFor } from '@/server/auth';
import { LoginForm } from './form';

export const metadata: Metadata = { title: 'Accedi' };
export default async function Page() {
  const s = await getSession();
  if (s) redirect(homeFor(s));
  return <LoginForm />;
}
