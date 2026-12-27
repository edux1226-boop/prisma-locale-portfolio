'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { InfoForm, type Info } from '@/components/venue/info-form';
import { AnchorButton, Button } from '@/components/ui/button';
import { CopyField } from '@/components/ui/copy';
import { Confirm, Dialog, useAct } from '@/components/ui/feedback';
import { Check, Facts, Field, Input, Notice, Panel, Select, Textarea } from '@/components/ui/kit';
import { MoneyInput } from '@/components/ui/money-input';
import { fmtDate, isoDay } from '@/lib/dates';
import { money } from '@/lib/money';
import { describeChanges, FEATURES, type Feature, type Plan, type Subscription } from '@/lib/plans';
import { cancelSubscriptionAction, changePlanAction, deleteVenueAction, newAccessLinkAction, purgeVenueAction, reactivateAction, renewAction, saveNotesAction, setOwnerEmailAction, setSubscriptionAction, suspendAction } from '@/server/actions/admin';

export function EditInfo({ rid, info }: { rid: string; info: Info }) {
  const [open, setOpen] = useState(false);
  return <><Button size="sm" onClick={() => setOpen(true)}>Modifica</Button><Dialog wide open={open} onClose={() => setOpen(false)} title="Dati del cliente"><InfoForm rid={rid} info={info} done={() => setOpen(false)} /></Dialog></>;
}

export function Notes({ rid, notes }: { rid: string; notes: string }) {
  const [text, setText] = useState(notes);
  const [run, busy] = useAct();
  return <div className="space-y-3"><Textarea aria-label="Note interne" value={text} onChange={(e) => setText(e.target.value)} placeholder="Il ristoratore non le vede" /><Button size="sm" busy={busy} disabled={text === notes} onClick={() => run(() => saveNotesAction(rid, text), { ok: 'Note salvate' })}>Salva le note</Button></div>;
}

export function AccessTools({ rid, email }: { rid: string; email: string }) {
  const [run, busy] = useAct();
  const [link, setLink] = useState<{ link: string; sent: boolean } | null>(null);
  const [edit, setEdit] = useState(false);
  const [mail, setMail] = useState(email);
  return (
    <div className="mt-4 space-y-3">
      <div className="flex flex-wrap gap-2">
        <Button size="sm" busy={busy} onClick={() => run(() => newAccessLinkAction(rid), { done: setLink, refresh: false })}>Crea un link di accesso</Button>
        <Button size="sm" onClick={() => setEdit(true)}>Cambia email di accesso</Button>
      </div>
      {link && <div className="space-y-2"><CopyField value={link.link} label="Link di accesso" /><p className="text-sm text-soft">{link.sent ? 'Inviato anche per email. ' : ''}Vale 7 giorni e una sola volta. I link precedenti non funzionano più.</p></div>}
      <Dialog open={edit} onClose={() => setEdit(false)} title="Email di accesso">
        <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); const r = await run(() => setOwnerEmailAction(rid, mail), { ok: 'Email di accesso cambiata' }); if (r.ok) setEdit(false); }}>
          <Field label="Nuova email"><Input type="email" required value={mail} onChange={(e) => setMail(e.target.value)} /></Field>
          <Button type="submit" look="primary" busy={busy}>Salva</Button>
        </form>
      </Dialog>
    </div>
  );
}

export function SubscriptionTools({ rid, sub, plans }: { rid: string; sub: Subscription; plans: Plan[] }) {
  const plan = plans.find((p) => p.id === sub.plan_id)!;
  const online = !!sub.stripe_subscription_id && sub.status !== 'canceled';
  return (
    <div className="grid items-start gap-5 lg:grid-cols-2">
      <Panel title={`Piano ${plan.name}`}>
        <Facts rows={[['Canone', `${money(sub.monthly_cents)} al mese`], ['Installazione', `${money(sub.setup_cents)}${sub.hardware_included ? ', tablet compreso' : ''}`], ['Attivazione', fmtDate(sub.activated_at)], [sub.cancel_at_period_end ? 'Termina il' : 'Rinnovo', fmtDate(sub.period_end)], ['Pagamento', sub.billing === 'stripe' ? 'Carta online con Stripe' : 'Bonifico, contanti o POS'], ['Modifiche', describeChanges(plan.limits.menu_changes_per_month)]]} />
      </Panel>
      {sub.billing === 'manual' && <Renew rid={rid} sub={sub} />}
      <ChangePlan rid={rid} sub={sub} plans={plans} />
      {online ? <Panel title="Date e scadenza"><p className="text-soft">Con Stripe attivo, rinnovi e scadenze arrivano da lì e si aggiornano da soli.</p></Panel> : <Dates key={String(sub.period_end)} rid={rid} sub={sub} />}
      {!sub.cancel_at_period_end && sub.status !== 'canceled' && (
        <Panel title="Disdetta"><p className="mb-4 text-soft">Il servizio resta attivo fino al {fmtDate(sub.period_end)}, poi il menù pubblico si spegne. I dati restano.</p>
          <Confirm label="Registra la disdetta" look="danger" title="Disdire l'abbonamento?" confirm="Disdici a fine periodo" ok="Disdetta registrata" action={() => cancelSubscriptionAction(rid)} body={`Resta attivo fino al ${fmtDate(sub.period_end)}. Un rinnovo registrato prima di quella data annulla la disdetta.`} /></Panel>
      )}
    </div>
  );
}

function Renew({ rid, sub }: { rid: string; sub: Subscription }) {
  const [run, busy] = useAct();
  const [months, setMonths] = useState(1);
  const [amount, setAmount] = useState<number | null>(null);
  const [method, setMethod] = useState('transfer');
  const [invoice, setInvoice] = useState('');
  return (
    <Panel title="Registra un rinnovo">
      <form className="grid grid-cols-2 gap-4" onSubmit={(e) => { e.preventDefault(); run(() => renewAction(rid, { months, amount_cents: amount ?? sub.monthly_cents * months, method, invoice_number: invoice }), { ok: (end) => `Rinnovato fino al ${fmtDate(end)}` }); }}>
        <Field label="Mesi"><Input type="number" min={1} max={24} value={months} onChange={(e) => { setMonths(+e.target.value); setAmount(null); }} /></Field>
        <Field label="Incassato"><MoneyInput value={amount ?? sub.monthly_cents * months} onChange={(v, ok) => ok && setAmount(v ?? 0)} /></Field>
        <Field label="Metodo"><Method value={method} onChange={setMethod} /></Field>
        <Field label="Numero fattura"><Input value={invoice} onChange={(e) => setInvoice(e.target.value)} /></Field>
        <Button type="submit" look="primary" busy={busy} className="col-span-2">Incassa e rinnova</Button>
      </form>
    </Panel>
  );
}
export const Method = ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
  <Select value={value} onChange={(e) => onChange(e.target.value)}><option value="transfer">Bonifico</option><option value="cash">Contanti</option><option value="card">Carta o POS</option><option value="other">Altro</option></Select>
);

function ChangePlan({ rid, sub, plans }: { rid: string; sub: Subscription; plans: Plan[] }) {
  const [id, setId] = useState(sub.plan_id);
  const [monthly, setMonthly] = useState<number | null>(sub.monthly_cents);
  const from = plans.find((p) => p.id === sub.plan_id)!, to = plans.find((p) => p.id === id)!;
  const diff = (Object.keys(FEATURES) as Feature[]).filter((k) => from.features[k] !== to.features[k]);
  const same = id === sub.plan_id && monthly === sub.monthly_cents;
  return (
    <Panel title="Cambia piano">
      <div className="grid grid-cols-2 gap-4">
        <Field label="Piano"><Select value={id} onChange={(e) => { setId(e.target.value); setMonthly(plans.find((p) => p.id === e.target.value)!.monthly_cents); }}>{plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field>
        <Field label="Canone mensile"><MoneyInput value={monthly} onChange={(v, ok) => ok && setMonthly(v ?? 0)} /></Field>
      </div>
      {diff.length > 0 && <div className="mt-4 text-sm">{[true, false].map((gain) => { const l = diff.filter((k) => to.features[k] === gain); return l.length > 0 && <p key={String(gain)} className="mt-1"><b>{gain ? 'Si aggiunge: ' : 'Si spegne: '}</b><span className="text-soft">{l.map((k) => FEATURES[k]).join(', ')}</span></p>; })}</div>}
      <div className="mt-4"><Confirm label="Cambia piano" look="primary" disabled={same} title={`Passare a ${to.name}?`} confirm="Cambia piano" ok={`Piano cambiato in ${to.name}`} action={() => changePlanAction(rid, { plan_id: id, monthly_cents: monthly ?? 0 })}
        body={`Vale da subito, a ${money(monthly ?? 0)} al mese. Ciò che il nuovo piano non comprende smette di vedersi nel menù, ma i dati restano.${sub.billing === 'stripe' ? ' Stripe calcolerà la differenza sul mese in corso.' : ''}`} /></div>
    </Panel>
  );
}

function Dates({ rid, sub }: { rid: string; sub: Subscription }) {
  const [run, busy] = useAct();
  const [f, setF] = useState({ activated_at: isoDay(sub.activated_at), period_end: isoDay(sub.period_end), setup_cents: sub.setup_cents, hardware_included: sub.hardware_included, billing: sub.billing });
  return (
    <Panel title="Date e scadenza">
      <form className="grid grid-cols-2 gap-4" onSubmit={(e) => { e.preventDefault(); run(() => setSubscriptionAction(rid, { ...f, period_end: f.period_end || isoDay(new Date(Date.now() + 31 * 864e5)) }), { ok: 'Abbonamento aggiornato' }); }}>
        <Field label="Attivazione" hint="Decide il giorno in cui si azzerano le modifiche"><Input type="date" required value={f.activated_at} onChange={(e) => setF({ ...f, activated_at: e.target.value })} /></Field>
        <Field label="Scadenza"><Input type="date" required={f.billing === 'manual'} disabled={f.billing === 'stripe'} value={f.period_end} onChange={(e) => setF({ ...f, period_end: e.target.value })} /></Field>
        <Field label="Installazione"><MoneyInput value={f.setup_cents} onChange={(v, ok) => ok && setF({ ...f, setup_cents: v ?? 0 })} /></Field>
        <Field label="Come paga"><Select value={f.billing} onChange={(e) => setF({ ...f, billing: e.target.value as 'manual' })}><option value="manual">Bonifico, contanti o POS</option><option value="stripe">Carta online con Stripe</option></Select></Field>
        <div className="col-span-2"><Check label="Tablet fornito da noi" checked={f.hardware_included} onChange={(e) => setF({ ...f, hardware_included: e.target.checked })} /></div>
        {f.billing === 'stripe' && <div className="col-span-2"><Notice tone="warn">Il menù pubblico resta spento finché il cliente non completa il pagamento dal suo pannello.</Notice></div>}
        <Button type="submit" busy={busy} className="col-span-2">Salva</Button>
      </form>
    </Panel>
  );
}

export function DangerZone({ rid, name, status, hasStripe }: { rid: string; name: string; status: string; hasStripe: boolean }) {
  const router = useRouter();
  const [reason, setReason] = useState('');
  return (
    <Panel title="Sospensione ed eliminazione" className="lg:col-span-2">
      <div className="flex flex-wrap gap-2">
        <AnchorButton href={`/api/locale/${rid}/export`} download>Esporta tutti i dati</AnchorButton>
        {status === 'active' ? <>
          <Confirm label="Sospendi l'account" title={`Sospendere ${name}?`} confirm="Sospendi" ok="Account sospeso" action={() => suspendAction(rid, reason)}
            body={<><p className="mb-3">Il menù pubblico si spegne e il ristoratore vede solo abbonamento e assistenza. Si riattiva quando vuoi.</p><Input aria-label="Motivo" placeholder="Motivo, visibile al ristoratore" value={reason} onChange={(e) => setReason(e.target.value)} /></>} />
          <Confirm label="Elimina il cliente" look="danger" title={`Eliminare ${name}?`} confirm="Elimina" ok="Cliente eliminato" typed={name} action={() => deleteVenueAction(rid, name)}
            body={`I QR smettono di funzionare subito.${hasStripe ? ' L\'abbonamento Stripe viene chiuso immediatamente.' : ''} Hai 30 giorni per ripensarci, poi i dati si cancellano per sempre.`} />
        </> : <Confirm label="Riattiva l'account" look="primary" title={`Riattivare ${name}?`} confirm="Riattiva" ok="Account riattivato" action={() => reactivateAction(rid)} body="Menù pubblico, QR e pannello tornano disponibili." />}
        {status === 'deleted' && <Confirm label="Cancella per sempre" look="danger" title="Cancellare tutto adesso?" confirm="Cancella per sempre" ok="Dati cancellati" typed={name} action={() => purgeVenueAction(rid, name)} done={() => router.replace('/admin/clienti')} body="Menù, foto, ordini, pagamenti e account spariscono senza possibilità di recupero. Prima esporta ciò che devi conservare per legge, come i dati di fatturazione." />}
      </div>
    </Panel>
  );
}
