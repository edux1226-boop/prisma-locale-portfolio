'use client';
import Link from 'next/link';
import { useActionState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, Input, Notice } from '@/components/ui/kit';
import { loginAction } from '@/server/actions/auth';

export function LoginForm() {
  const [state, action, busy] = useActionState(loginAction, null);
  return (
    <form action={action} className="space-y-4">
      <h1 className="text-xl font-semibold">Accedi al pannello</h1>
      {state?.error && <Notice tone="bad">{state.error}</Notice>}
      <Field label="Email"><Input name="email" type="email" autoComplete="username" required autoFocus /></Field>
      <Field label="Password"><Input name="password" type="password" autoComplete="current-password" required /></Field>
      <Button type="submit" look="primary" size="lg" busy={busy} className="w-full">Accedi</Button>
      <p className="flex flex-wrap justify-between gap-3 pt-2 text-soft">
        <Link href="/password-dimenticata" className="underline underline-offset-4 hover:text-ink">Password dimenticata</Link>
        <Link href="/dispositivo" className="underline underline-offset-4 hover:text-ink">Collega un tablet</Link>
      </p>
    </form>
  );
}
