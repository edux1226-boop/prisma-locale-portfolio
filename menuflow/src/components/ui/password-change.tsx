'use client';
import { useState } from 'react';
import { changePasswordAction } from '@/server/actions/auth';
import { Button } from './button';
import { useAct } from './feedback';
import { Field, Input } from './kit';

export function PasswordChange() {
  const [run, busy] = useAct();
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  return (
    <form className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); run(() => changePasswordAction(a, b), { ok: 'Password cambiata. Gli altri dispositivi sono stati disconnessi.', done: () => { setA(''); setB(''); } }); }}>
      <Field label="Password attuale"><Input type="password" required autoComplete="current-password" value={a} onChange={(e) => setA(e.target.value)} /></Field>
      <Field label="Nuova password" hint="Almeno 10 caratteri"><Input type="password" required minLength={10} autoComplete="new-password" value={b} onChange={(e) => setB(e.target.value)} /></Field>
      <div className="sm:col-span-2"><Button type="submit" busy={busy}>Cambia password</Button></div>
    </form>
  );
}
