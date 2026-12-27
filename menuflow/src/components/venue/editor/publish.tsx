'use client';
import { useState } from 'react';
import { Rocket } from 'lucide-react';
import { AnchorButton, Button, LinkButton } from '@/components/ui/button';
import { Dialog, useAct } from '@/components/ui/feedback';
import { Check, Field, Input, Notice } from '@/components/ui/kit';
import type { Problem } from '@/lib/menu';
import { publishAction } from '@/server/actions/menu';

export type QuotaView = { limit: number | null; used: number; left: number | null; resets: string; firstPublish: boolean };

export function Publish({ rid, slug, pending, problems, quota, isAdmin, plan, online, onFix }: {
  rid: string; slug: string; pending: string[]; problems: Problem[]; quota: QuotaView; isAdmin: boolean; plan: string; online: boolean; onFix: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [technical, setTechnical] = useState(false);
  const [checked, setChecked] = useState(false);
  const [done, setDone] = useState<{ number: number } | null>(null);
  const [run, busy] = useAct();
  const blocks = problems.filter((p) => p.level === 'block'), warns = problems.filter((p) => p.level === 'warn');
  const spent = !quota.firstPublish && quota.left === 0 && !technical;
  return (
    <>
      <Button look="primary" size="lg" disabled={!pending.length} onClick={() => { setDone(null); setChecked(false); setOpen(true); }}><Rocket size={20} aria-hidden />{pending.length ? 'Pubblica' : 'Tutto pubblicato'}</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={done ? 'Menù online' : 'Controlla e pubblica'}>
        {done ? (
          <div className="space-y-4">
            <p>{online ? 'I clienti vedono già la nuova versione.' : 'La versione è pronta. Sarà visibile appena l\'abbonamento è attivo.'} I QR stampati restano gli stessi.</p>
            <div className="flex flex-wrap gap-2">{online && <AnchorButton look="primary" href={`/m/${slug}`} target="_blank">Apri il menù</AnchorButton>}<LinkButton href={`/locale/${rid}/qr`}>Scarica i QR</LinkButton><AnchorButton href={`/api/pdf/${rid}/menu`}>Scarica il PDF</AnchorButton></div>
          </div>
        ) : (
          <div className="space-y-4">
            {blocks.length > 0 && <Notice tone="bad" title="Prima di pubblicare, sistema questi punti"><ul className="mt-1 max-h-48 space-y-1 overflow-y-auto">{blocks.map((p, i) => <li key={i}>{p.item_id ? <button className="text-left underline underline-offset-4" onClick={() => { setOpen(false); onFix(p.item_id!); }}>{p.text}</button> : p.text}</li>)}</ul></Notice>}
            {warns.map((p, i) => <Notice key={i} tone="warn">{p.text}</Notice>)}
            <div><p className="font-semibold">Cosa cambia</p><ul className="mt-1 max-h-52 space-y-0.5 overflow-y-auto text-soft">{pending.map((p, i) => <li key={i}>{p}</li>)}</ul></div>
            {!quota.firstPublish && quota.limit !== null && !technical && <Notice tone={spent ? 'bad' : 'none'}>{spent ? (quota.limit === 0 ? `Il piano ${plan} non comprende modifiche ordinarie.` : `Le ${quota.limit} modifiche di questo mese sono finite. Tornano il ${quota.resets}.`) : `Userai 1 modifica: poi te ne ${quota.left! - 1 === 1 ? 'resta 1' : `restano ${quota.left! - 1}`} fino al ${quota.resets}.`}</Notice>}
            {isAdmin && !quota.firstPublish && <Check label="È la correzione di un errore tecnico" hint="Non consuma le modifiche del cliente e resta segnata nello storico." checked={technical} onChange={(e) => setTechnical(e.target.checked)} />}
            <Field label="Promemoria (facoltativo)" hint="Lo vedi solo tu, nello storico delle versioni."><Input value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder="Per esempio: menù d'autunno" /></Field>
            <Check label="Ho controllato prezzi, ingredienti e allergeni" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
            <Button look="primary" size="lg" className="w-full" busy={busy} disabled={!checked || blocks.length > 0 || spent} onClick={() => run(() => publishAction(rid, { kind: technical ? 'technical' : 'change', note }), { done: (d) => { setDone(d); setNote(''); setTechnical(false); } })}>Pubblica il menù</Button>
          </div>
        )}
      </Dialog>
    </>
  );
}
