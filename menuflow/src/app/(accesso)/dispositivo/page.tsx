'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useAct } from '@/components/ui/feedback';
import { Field, Input } from '@/components/ui/kit';
import { pairDeviceAction } from '@/server/actions/auth';

export default function Page() {
  const [run, busy] = useAct();
  const [code, setCode] = useState('');
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run(() => pairDeviceAction(code), { refresh: false }); }}>
      <h1 className="text-xl font-semibold">Collega questo tablet</h1>
      <p className="text-soft">Nel pannello del locale apri Impostazioni, aggiungi un tablet per la cucina o la sala e scrivi qui il codice.</p>
      <Field label="Codice di 8 cifre">
        <Input inputMode="numeric" autoComplete="one-time-code" required value={code} onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, '').slice(0, 9))} className="num text-center text-3xl! tracking-[.12em]" />
      </Field>
      <Button type="submit" look="primary" size="lg" busy={busy} className="w-full">Collega</Button>
      <Link href="/accedi" className="block pt-2 text-soft underline underline-offset-4 hover:text-ink">Accedi con email e password</Link>
    </form>
  );
}
