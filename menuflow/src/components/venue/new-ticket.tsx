'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useAct } from '@/components/ui/feedback';
import { Field, Input, Select, Textarea } from '@/components/ui/kit';
import { openTicketAction } from '@/server/actions/tickets';

export function NewTicket({ rid, categories, subject }: { rid: string; categories: Record<string, string>; subject: string }) {
  const empty = { subject: '', category: 'technical', body: '' };
  const [f, setF] = useState({ ...empty, subject, category: subject ? 'billing' : 'technical' });
  const [run, busy] = useAct();
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run(() => openTicketAction(rid, f), { ok: (n) => `Richiesta ${n} inviata`, done: () => setF(empty) }); }}>
      <Field label="Di cosa si tratta"><Select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{Object.entries(categories).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
      <Field label="Titolo"><Input required minLength={3} maxLength={120} value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} placeholder="Per esempio: il QR del tavolo 4 non si apre" /></Field>
      <Field label="Cosa succede"><Textarea required rows={5} maxLength={5000} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} /></Field>
      <Button type="submit" look="primary" size="lg" busy={busy}>Invia la richiesta</Button>
    </form>
  );
}
