'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Confirm, Dialog, useAct } from '@/components/ui/feedback';
import { Badge, Field, Input, Select } from '@/components/ui/kit';
import { MoneyInput } from '@/components/ui/money-input';
import { fmtDate, isoDay } from '@/lib/dates';
import { money } from '@/lib/money';
import { addPaymentAction, markPaidAction, voidPaymentAction } from '@/server/actions/admin';
import type { PaymentRow } from '@/server/overview';
import { Method } from './tools';

const METHOD: Record<string, string> = { stripe: 'Stripe', transfer: 'Bonifico', cash: 'Contanti', card: 'Carta', other: 'Altro' };
export function PaymentTable({ rows, venues }: { rows: PaymentRow[]; venues?: boolean }) {
  if (!rows.length) return <p className="text-soft">Nessun pagamento registrato.</p>;
  return (
    <ul className="divide-y divide-line">{rows.map((p) => (
      <li key={p.id} className="flex flex-wrap items-center gap-x-5 gap-y-2 py-3">
        <span className="min-w-0 grow basis-64">{venues && <Link className="block font-semibold underline-offset-4 hover:underline" href={`/admin/clienti/${p.restaurant_id}?scheda=pagamenti`}>{p.name}</Link>}<span className={venues ? 'text-soft' : 'font-medium'}>{p.description || 'Pagamento'}</span>
          {(p.invoice_number || p.invoice_url) && <span className="block text-sm text-soft">Fattura {p.invoice_number}{p.invoice_url && <> <a className="underline" href={p.invoice_url} target="_blank" rel="noreferrer">apri</a></>}</span>}</span>
        <span className="text-sm text-soft">{p.status === 'paid' ? `${fmtDate(p.paid_at)}, ${METHOD[p.method]}` : `entro ${fmtDate(p.due_at)}`}</span>
        <Badge tone={p.status === 'paid' ? 'ok' : p.status === 'failed' ? 'bad' : 'warn'}>{{ paid: 'Incassato', pending: 'Da incassare', failed: 'Non riuscito', refunded: 'Rimborsato' }[p.status]}</Badge>
        <b className="num w-24 text-right">{money(p.amount_cents)}</b>
        {p.status === 'pending' && <span className="flex gap-2"><Collect p={p} /><Confirm size="sm" label="Annulla" title="Annullare questa richiesta?" confirm="Annulla la richiesta" ok="Richiesta annullata" action={() => voidPaymentAction(p.id)} body={p.description} /></span>}
      </li>))}</ul>
  );
}
function Collect({ p }: { p: PaymentRow }) {
  const [open, setOpen] = useState(false);
  const [run, busy] = useAct();
  const [f, setF] = useState({ method: 'transfer', invoice_number: '', paid_at: isoDay(new Date()) });
  return <>
    <Button size="sm" look="primary" onClick={() => setOpen(true)}>Segna incassato</Button>
    <Dialog open={open} onClose={() => setOpen(false)} title={`Incasso di ${money(p.amount_cents)}`}>
      <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); const r = await run(() => markPaidAction(p.id, f), { ok: (end) => (end ? `Incassato. Abbonamento rinnovato fino al ${fmtDate(end)}` : 'Pagamento incassato') }); if (r.ok) setOpen(false); }}>
        <p className="text-soft">{p.description}{p.months > 0 && ', rinnova l\'abbonamento'}</p>
        <Field label="Data"><Input type="date" required value={f.paid_at} onChange={(e) => setF({ ...f, paid_at: e.target.value })} /></Field>
        <Field label="Metodo"><Method value={f.method} onChange={(method) => setF({ ...f, method })} /></Field>
        <Field label="Numero fattura"><Input value={f.invoice_number} onChange={(e) => setF({ ...f, invoice_number: e.target.value })} /></Field>
        <Button type="submit" look="primary" busy={busy}>Segna incassato</Button>
      </form>
    </Dialog>
  </>;
}
export function NewPayment({ rid }: { rid: string }) {
  const [open, setOpen] = useState(false);
  const [run, busy] = useAct();
  const [f, setF] = useState({ kind: 'other', amount_cents: 0, description: '', due_at: isoDay(new Date()) });
  return <>
    <Button size="sm" onClick={() => setOpen(true)}>Aggiungi una richiesta</Button>
    <Dialog open={open} onClose={() => setOpen(false)} title="Nuova richiesta di pagamento">
      <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); const r = await run(() => addPaymentAction(rid, f), { ok: 'Richiesta aggiunta' }); if (r.ok) setOpen(false); }}>
        <Field label="Tipo"><Select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}><option value="setup">Installazione</option><option value="other">Altro servizio</option></Select></Field>
        <Field label="Importo"><MoneyInput value={f.amount_cents || null} onChange={(v, ok) => ok && setF({ ...f, amount_cents: v ?? 0 })} /></Field>
        <Field label="Descrizione"><Input required value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
        <Field label="Scadenza"><Input type="date" required value={f.due_at} onChange={(e) => setF({ ...f, due_at: e.target.value })} /></Field>
        <Button type="submit" look="primary" busy={busy}>Aggiungi</Button>
      </form>
    </Dialog>
  </>;
}
