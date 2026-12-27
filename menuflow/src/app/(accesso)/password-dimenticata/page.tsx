'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useAct } from '@/components/ui/feedback';
import { Field, Input, Notice } from '@/components/ui/kit';
import { requestResetAction } from '@/server/actions/auth';

export default function Page() {
  const [run, busy] = useAct();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run(() => requestResetAction(email), { refresh: false, done: () => setSent(true) }); }}>
      <h1 className="text-xl font-semibold">Scegli una nuova password</h1>
      {sent ? <Notice tone="ok" title="Controlla la posta">Se {email} ha un account, riceverà un link valido un&apos;ora.</Notice> : <>
        <Field label="Email del tuo account"><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" /></Field>
        <Button type="submit" look="primary" size="lg" busy={busy} className="w-full">Invia il link</Button>
      </>}
      <Link href="/accedi" className="block pt-2 text-soft underline underline-offset-4 hover:text-ink">Torna all&apos;accesso</Link>
    </form>
  );
}
