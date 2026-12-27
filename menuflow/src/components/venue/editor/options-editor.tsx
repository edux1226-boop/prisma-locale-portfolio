'use client';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Check, Input, Select } from '@/components/ui/kit';
import { MoneyInput } from '@/components/ui/money-input';
import type { OptionGroup } from '@/lib/menu';
import { uid } from '@/lib/uid';

const swap = <T,>(l: T[], i: number, x: T) => l.map((y, k) => (k === i ? x : y));

export function OptionsEditor({ value, onChange }: { value: OptionGroup[]; onChange: (v: OptionGroup[]) => void }) {
  const add = () => onChange([...value, { id: uid(), name: '', type: 'single', required: false, choices: [{ id: uid(), name: '', delta_cents: 0 }] }]);
  return (
    <div className="space-y-4">
      {value.map((g, gi) => {
        const set = (x: Partial<OptionGroup>) => onChange(swap(value, gi, { ...g, ...x }));
        return (
          <div key={g.id} className="rounded-lg border border-line p-3 sm:p-4">
            <div className="grid gap-3 sm:grid-cols-[1fr_14rem_auto]">
              <Input aria-label="Nome del gruppo" placeholder="Per esempio: Impasto" value={g.name} onChange={(e) => set({ name: e.target.value })} />
              <Select aria-label="Tipo di scelta" value={g.type} onChange={(e) => set({ type: e.target.value as OptionGroup['type'] })}><option value="single">Una sola scelta</option><option value="multi">Più scelte insieme</option></Select>
              <Button look="quiet" onClick={() => onChange(value.filter((_, k) => k !== gi))} aria-label={`Elimina ${g.name || 'gruppo'}`}><Trash2 size={18} /></Button>
            </div>
            <Check label="Il cliente deve scegliere" checked={g.required} onChange={(e) => set({ required: e.target.checked })} />
            <ul className="space-y-2">{g.choices.map((c, ci) => (
              <li key={c.id} className="grid grid-cols-[minmax(0,1fr)_7.5rem_auto] gap-2">
                <Input aria-label="Scelta" placeholder="Per esempio: Integrale" value={c.name} onChange={(e) => set({ choices: swap(g.choices, ci, { ...c, name: e.target.value }) })} />
                <MoneyInput signed allowEmpty={false} aria-label={`Differenza di prezzo per ${c.name || 'questa scelta'}`} value={c.delta_cents} onChange={(v) => set({ choices: swap(g.choices, ci, { ...c, delta_cents: v ?? 0 }) })} />
                <Button look="quiet" disabled={g.choices.length === 1} aria-label={`Elimina ${c.name || 'scelta'}`} onClick={() => set({ choices: g.choices.filter((_, k) => k !== ci) })}><Trash2 size={18} /></Button>
              </li>))}</ul>
            <Button size="sm" look="quiet" className="mt-2" onClick={() => set({ choices: [...g.choices, { id: uid(), name: '', delta_cents: 0 }] })}><Plus size={16} aria-hidden />Aggiungi scelta</Button>
          </div>
        );
      })}
      <Button onClick={add}><Plus size={18} aria-hidden />Aggiungi un gruppo di varianti</Button>
    </div>
  );
}
