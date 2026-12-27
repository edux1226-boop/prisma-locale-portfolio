'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useAct } from '@/components/ui/feedback';
import { Check, Field, Input, Panel, Select } from '@/components/ui/kit';
import { MoneyInput } from '@/components/ui/money-input';
import { FEATURES, type Feature, type Plan } from '@/lib/plans';
import { savePlanAction } from '@/server/actions/admin';

/** Numero oppure "senza limite". */
function Limit({ label, value, onChange }: { label: string; value: number | null; onChange: (v: number | null) => void }) {
  return (
    <fieldset><legend className="mb-1.5 font-medium">{label}</legend>
      <div className="flex items-center gap-4"><Input type="number" min={0} aria-label={label} className="w-24!" disabled={value === null} value={value ?? ''} onChange={(e) => onChange(Math.max(0, +e.target.value))} />
        <Check label="Senza limite" checked={value === null} onChange={(e) => onChange(e.target.checked ? null : 0)} /></div></fieldset>
  );
}
export function PlanEditor({ plan }: { plan: Plan }) {
  const [p, setP] = useState(plan);
  const [run, busy] = useAct();
  const { menu_changes_per_month, tickets, tickets_period, languages } = p.limits;
  const lim = (l: Partial<Plan['limits']>) => setP({ ...p, limits: { ...p.limits, ...l } });
  return (
    <Panel title={plan.name}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run(() => savePlanAction(p.id, p), { ok: `Piano ${p.name} aggiornato` }); }}>
        <Field label="Nome"><Input required value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} /></Field>
        <Field label="Descrizione breve"><Input value={p.tagline} onChange={(e) => setP({ ...p, tagline: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Canone mensile"><MoneyInput value={p.monthly_cents} onChange={(v, ok) => ok && setP({ ...p, monthly_cents: v ?? 0 })} /></Field>
          <Field label="Installazione"><MoneyInput value={p.setup_cents} onChange={(v, ok) => ok && setP({ ...p, setup_cents: v ?? 0 })} /></Field>
        </div>
        <Field label="Installazione con tablet" hint="Vuoto se il piano non prevede hardware"><MoneyInput value={p.setup_hw_cents} onChange={(v, ok) => ok && setP({ ...p, setup_hw_cents: v })} /></Field>
        <Limit label="Modifiche del menù al mese" value={menu_changes_per_month} onChange={(v) => lim({ menu_changes_per_month: v })} />
        <Limit label="Interventi tecnici" value={tickets} onChange={(v) => lim({ tickets: v })} />
        {tickets !== null && <Field label="Gli interventi si contano"><Select value={tickets_period} onChange={(e) => lim({ tickets_period: e.target.value as 'month' })}><option value="month">ogni mese</option><option value="year">ogni anno</option><option value="lifetime">una volta sola</option></Select></Field>}
        <Field label="Lingue del menù"><Input type="number" min={1} max={7} value={languages} onChange={(e) => lim({ languages: Math.min(7, Math.max(1, +e.target.value)) })} /></Field>
        <fieldset><legend className="mb-1 font-medium">Funzioni comprese</legend>{(Object.keys(FEATURES) as Feature[]).map((k) => <Check key={k} label={FEATURES[k]} checked={p.features[k]} onChange={(e) => setP({ ...p, features: { ...p.features, [k]: e.target.checked } })} />)}</fieldset>
        <Button type="submit" look="primary" busy={busy} className="w-full">Salva {plan.name}</Button>
      </form>
    </Panel>
  );
}
