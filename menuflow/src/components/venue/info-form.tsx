'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useAct } from '@/components/ui/feedback';
import { Field, Input, Select, Textarea } from '@/components/ui/kit';
import { KINDS } from '@/lib/kinds';
import { saveInfoAction } from '@/server/actions/venue';

export type Info = { name: string; kind: string; owner_name: string; email: string; phone: string; address: string; description: string };
export function InfoForm({ rid, info, done }: { rid: string; info: Info; done?: () => void }) {
  const [f, setF] = useState(info);
  const [run, busy] = useAct();
  const set = (k: keyof Info) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  return (
    <form className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); run(() => saveInfoAction(rid, f), { ok: 'Dati salvati. Per vederli nel menù online, pubblica.', done }); }}>
      <Field label="Nome del locale"><Input required value={f.name} onChange={set('name')} /></Field>
      <Field label="Tipo di attività"><Select value={f.kind} onChange={set('kind')}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
      <Field label="Proprietario"><Input value={f.owner_name} onChange={set('owner_name')} /></Field>
      <Field label="Email di contatto"><Input type="email" value={f.email} onChange={set('email')} /></Field>
      <Field label="Telefono"><Input type="tel" value={f.phone} onChange={set('phone')} /></Field>
      <Field label="Indirizzo"><Input value={f.address} onChange={set('address')} /></Field>
      <Field label="Descrizione del locale" className="sm:col-span-2"><Textarea value={f.description} onChange={set('description')} /></Field>
      <div className="sm:col-span-2"><Button type="submit" look="primary" busy={busy}>Salva i dati</Button></div>
    </form>
  );
}
