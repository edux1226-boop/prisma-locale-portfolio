import { redirect } from 'next/navigation';
import { getSession, homeFor } from '@/server/auth';

export default async function Page() {
  const s = await getSession();
  redirect(s ? homeFor(s) : '/accedi');
}
