'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useAct } from '@/components/ui/feedback';
import { Badge, Textarea } from '@/components/ui/kit';
import { fmtDateTime } from '@/lib/dates';
import { replyTicketAction, staffReplyAction } from '@/server/actions/tickets';
import type { TicketRow } from '@/server/tickets';

const CATS: Record<string, string> = { technical: 'Problema tecnico', menu: 'Menù', billing: 'Abbonamento e pagamenti', other: 'Altro' };

export function TicketList({ rows, venueSide }: { rows: TicketRow[]; venueSide?: boolean }) {
  return <ul className="space-y-3">{rows.map((t) => <Ticket key={t.id} t={t} venueSide={venueSide} />)}</ul>;
}

function Ticket({ t, venueSide }: { t: TicketRow; venueSide?: boolean }) {
  const [text, setText] = useState('');
  const [run, busy] = useAct();
  const status = t.status === 'open' ? <Badge tone="warn">{venueSide ? 'In attesa di risposta' : 'Da rispondere'}</Badge> : t.status === 'answered' ? <Badge tone="ok">Risposta inviata</Badge> : <Badge>Risolta</Badge>;
  return (
    <li className="rounded-xl border border-line bg-panel">
      <details open={!venueSide && t.status === 'open'}>
        <summary className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-4">
          <b className="num">{t.number}</b><span className="min-w-0 grow font-medium">{t.subject}</span>{t.priority && <Badge tone="accent">Prioritaria</Badge>}{status}
          <span className="w-full text-sm text-soft">{!venueSide && `${t.name}, `}{CATS[t.category]}, {fmtDateTime(t.updated_at)}</span>
        </summary>
        <div className="space-y-3 border-t border-line px-5 py-4">
          {t.messages.map((m) => (
            <div key={m.id} className={`max-w-[70ch] rounded-xl px-4 py-3 ${m.from_staff ? 'ml-auto bg-ok-bg' : 'bg-raise'}`}><p className="text-sm text-soft">{m.from_staff ? 'Assistenza' : m.author_label}, {fmtDateTime(m.created_at)}</p><p className="whitespace-pre-wrap">{m.body}</p></div>
          ))}
          <Textarea aria-label="Risposta" value={text} onChange={(e) => setText(e.target.value)} placeholder={t.status === 'closed' ? 'Scrivi per riaprire la richiesta' : 'Scrivi una risposta'} />
          <div className="flex flex-wrap gap-2">
            <Button look="primary" busy={busy} disabled={!text.trim()} onClick={() => run(() => (venueSide ? replyTicketAction(t.restaurant_id, t.id, text) : staffReplyAction(t.id, text, false)), { ok: 'Risposta inviata', done: () => setText('') })}>Rispondi</Button>
            {!venueSide && t.status !== 'closed' && <Button busy={busy} onClick={() => run(() => staffReplyAction(t.id, text, true), { ok: 'Richiesta risolta', done: () => setText('') })}>{text.trim() ? 'Rispondi e chiudi' : 'Segna come risolta'}</Button>}
            {!venueSide && <Link className="self-center px-2 text-soft underline underline-offset-4 hover:text-ink" href={`/admin/clienti/${t.restaurant_id}`}>Scheda di {t.name}</Link>}
          </div>
        </div>
      </details>
    </li>
  );
}
