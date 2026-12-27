'use client';
import { useState } from 'react';
import { Button, LinkButton } from '@/components/ui/button';
import { CopyField } from '@/components/ui/copy';
import { useAct } from '@/components/ui/feedback';
import { Check, Field, Input, Notice, Panel, Select, Textarea } from '@/components/ui/kit';
import { MoneyInput } from '@/components/ui/money-input';
import { TEMPLATE_FOR_KIND, TEMPLATE_IDS, TEMPLATES, type TemplateId } from '@/lib/design';
import { KINDS, type Kind } from '@/lib/kinds';
import { LANG_NAMES, LANGS, type Lang } from '@/lib/langs';
import { money } from '@/lib/money';
import { describeChanges, setupPrice, type Plan } from '@/lib/plans';
import { createVenueAction } from '@/server/actions/admin';

export function NewClient({ plans, stripe }: { plans: Plan[]; stripe: boolean }) {
  const [run, busy] = useAct();
  const [f, setF] = useState({ name: '', kind: 'ristorante' as Kind, owner_name: '', email: '', phone: '', address: '', description: '' });
  const [planId, setPlanId] = useState(plans[1]?.id ?? plans[0].id);
  const [hardware, setHardware] = useState(false);
  const [setup, setSetup] = useState<number | null>(null);
  const [monthly, setMonthly] = useState<number | null>(null);
  const [billing, setBilling] = useState<'manual' | 'stripe'>('manual');
  const [paid, setPaid] = useState(false);
  const [template, setTemplate] = useState<TemplateId | null>(null);
  const [accent, setAccent] = useState<string | null>(null);
  const [langs, setLangs] = useState<Lang[]>(['it']);
  const [tables, setTables] = useState(0);
  const [done, setDone] = useState<{ id: string; link: string; sent: boolean } | null>(null);
  const plan = plans.find((p) => p.id === planId)!;
  const style = template ?? TEMPLATE_FOR_KIND[f.kind];
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  if (done) return (
    <Panel title={`${f.name} è pronto`}>
      <div className="max-w-2xl space-y-5">
        <p>{done.sent ? `Abbiamo inviato a ${f.email} il link per scegliere la password. Puoi anche mandarglielo tu:` : `Manda questo link a ${f.email}: serve a scegliere la password. Vale 7 giorni.`}</p>
        <CopyField value={done.link} label="Link di accesso" />
        <div className="flex flex-wrap gap-2">
          <LinkButton look="primary" href={`/locale/${done.id}/menu`}>Crea il menù</LinkButton>
          <LinkButton href={`/locale/${done.id}/importa`}>Importa un menù esistente</LinkButton>
          <LinkButton href={`/admin/clienti/${done.id}`}>Apri la scheda cliente</LinkButton>
        </div>
      </div>
    </Panel>
  );

  return (
    <form className="grid items-start gap-5 xl:grid-cols-[1fr_24rem]" onSubmit={(e) => {
      e.preventDefault();
      run(() => createVenueAction({ ...f, plan_id: planId, hardware, setup_cents: setup, monthly_cents: monthly, billing, setup_paid: paid, template: style, accent, langs, tables }), { ok: `${f.name} creato`, refresh: false, done: setDone });
    }}>
      <div className="space-y-5">
        <Panel title="Il locale">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nome del locale"><Input required value={f.name} onChange={set('name')} autoFocus /></Field>
            <Field label="Tipo di attività"><Select value={f.kind} onChange={set('kind')}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
            <Field label="Proprietario"><Input value={f.owner_name} onChange={set('owner_name')} /></Field>
            <Field label="Email" hint="Sarà il suo nome utente"><Input type="email" required value={f.email} onChange={set('email')} /></Field>
            <Field label="Telefono"><Input type="tel" value={f.phone} onChange={set('phone')} /></Field>
            <Field label="Indirizzo"><Input value={f.address} onChange={set('address')} /></Field>
            <Field label="Descrizione del locale" hint="Aiuta a scrivere descrizioni coerenti con lo stile della cucina" className="sm:col-span-2"><Textarea value={f.description} onChange={set('description')} /></Field>
          </div>
        </Panel>
        <Panel title="Stile del menù">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {TEMPLATE_IDS.map((id) => { const t = TEMPLATES[id]; const c = t.defaults.colors; return (
              <button type="button" key={id} aria-pressed={style === id} onClick={() => { setTemplate(id); setAccent(null); }} className={`rounded-lg border p-1.5 text-left ${style === id ? 'border-accent outline-2 outline-accent' : 'border-line hover:border-soft'}`}>
                <span className="flex h-14 flex-col justify-end gap-1 rounded-md p-2" style={{ background: c.bg }}><i className="h-1.5 w-3/4 rounded-full" style={{ background: c.text }} /><i className="h-1.5 w-1/3 rounded-full" style={{ background: c.accent }} /></span>
                <span className="mt-1.5 block px-0.5 text-sm leading-tight">{t.name}</span>
              </button>); })}
          </div>
          <div className="mt-4 flex flex-wrap items-end gap-4">
            <Field label="Colore del marchio"><input type="color" className="h-11 w-24 rounded-lg border border-line bg-field p-1" value={accent ?? TEMPLATES[style].defaults.colors.accent} onChange={(e) => setAccent(e.target.value)} /></Field>
            <p className="max-w-[46ch] pb-2 text-sm text-soft">Logo, copertina, caratteri e altri colori si scelgono nella sezione Aspetto, con l&apos;anteprima accanto.</p>
          </div>
        </Panel>
        {plan.features.multilingual && (
          <Panel title="Lingue"><div className="flex flex-wrap gap-x-6">{LANGS.map((l) => <Check key={l} label={LANG_NAMES[l]} checked={l === 'it' || langs.includes(l)} disabled={l === 'it'} onChange={(e) => setLangs(e.target.checked ? [...langs, l] : langs.filter((x) => x !== l))} />)}</div></Panel>
        )}
      </div>
      <div className="space-y-5 xl:sticky xl:top-6">
        <Panel title="Piano">
          <div className="space-y-2">
            {plans.map((p) => (
              <label key={p.id} className={`flex gap-3 rounded-lg border p-3 ${p.id === planId ? 'border-accent bg-raise' : 'border-line hover:border-soft'}`}>
                <input type="radio" name="plan" checked={p.id === planId} onChange={() => { setPlanId(p.id); setHardware(false); setSetup(null); setMonthly(null); }} className="mt-1 size-4 accent-[var(--accent)]" />
                <span className="grow"><span className="flex justify-between gap-3 font-semibold"><span>{p.name}</span><span className="num">{money(p.monthly_cents)} al mese</span></span><span className="block text-sm text-soft">{describeChanges(p.limits.menu_changes_per_month)}</span></span>
              </label>
            ))}
          </div>
          <div className="mt-4 space-y-4">
            {plan.setup_hw_cents != null && <Check label="Tablet fornito da noi" hint={`Installazione ${money(plan.setup_hw_cents)} con tablet, ${money(plan.setup_cents)} senza`} checked={hardware} onChange={(e) => { setHardware(e.target.checked); setSetup(null); }} />}
            <div className="grid grid-cols-2 gap-3">
              <Field label="Installazione"><MoneyInput value={setup ?? setupPrice(plan, hardware)} onChange={(v, ok) => ok && setSetup(v ?? 0)} /></Field>
              <Field label="Canone mensile"><MoneyInput value={monthly ?? plan.monthly_cents} onChange={(v, ok) => ok && setMonthly(v ?? 0)} /></Field>
            </div>
            {plan.features.table_qr && <Field label="Tavoli" hint="Uno per QR, numerati da soli. Si aggiungono anche dopo."><Input type="number" min={0} max={200} value={tables} onChange={(e) => setTables(Math.max(0, +e.target.value))} /></Field>}
            <Field label="Come paga"><Select value={billing} onChange={(e) => setBilling(e.target.value as 'manual')}><option value="manual">Bonifico, contanti o POS</option><option value="stripe" disabled={!stripe}>Carta online con Stripe{stripe ? '' : ' (da configurare)'}</option></Select></Field>
            {billing === 'manual' ? <Check label="Installazione già incassata" checked={paid} onChange={(e) => setPaid(e.target.checked)} />
              : <Notice>Il menù andrà online dopo il primo pagamento, che il cliente farà dal suo pannello.</Notice>}
          </div>
        </Panel>
        <Button type="submit" look="primary" size="lg" busy={busy} className="w-full">Crea il cliente</Button>
      </div>
    </form>
  );
}
