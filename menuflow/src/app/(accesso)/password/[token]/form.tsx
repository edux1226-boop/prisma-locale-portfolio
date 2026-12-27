'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useAct } from '@/components/ui/feedback';
import { Field, Input } from '@/components/ui/kit';
import { setPasswordAction } from '@/server/actions/auth';

export function PasswordForm({ token, email }: { token: string; email: string }) {
  const [run, busy] = useAct();
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const mismatch = b.length > 0 && a !== b;
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (!mismatch) run(() => setPasswordAction(token, a), { refresh: false }); }}>
      <h1 className="text-xl font-semibold">Scegli la password</h1>
      <input type="hidden" autoComplete="username" value={email} readOnly />
      <p className="text-soft">Account: {email}</p>
      <Field label="Password" hint="Almeno 10 caratteri. Una frase va benissimo."><Input type="password" minLength={10} required autoComplete="new-password" value={a} onChange={(e) => setA(e.target.value)} /></Field>
      <Field label="Ripeti la password" error={mismatch ? 'Le due password sono diverse' : undefined}><Input type="password" required autoComplete="new-password" value={b} onChange={(e) => setB(e.target.value)} /></Field>
      <Button type="submit" look="primary" size="lg" busy={busy} disabled={mismatch} className="w-full">Salva ed entra</Button>
    </form>
  );
}
