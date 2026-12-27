'use client';
import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAct } from '@/components/ui/feedback';
import { Input } from '@/components/ui/kit';
import { availabilityAction } from '@/server/actions/menu';

type Row = { id: string; name: string; category: string; available: boolean };
export function SoldOutPicker({ rid, items }: { rid: string; items: Row[] }) {
  const [q, setQ] = useState('');
  const [run, busy] = useAct();
  const off = items.filter((i) => !i.available);
  const hits = q.trim().length < 2 ? [] : items.filter((i) => i.available && i.name.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 6);
  const set = (i: Row, available: boolean) => run(() => availabilityAction(rid, i.id, available), { ok: available ? `«${i.name}» è di nuovo disponibile` : `«${i.name}» segnato come finito`, done: () => setQ('') });
  return (
    <div className="space-y-3">
      <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Quale piatto è finito?" aria-label="Cerca il piatto finito" />
      {hits.length > 0 && <ul className="divide-y divide-line rounded-lg border border-line">{hits.map((i) => <li key={i.id} className="flex items-center justify-between gap-3 px-3 py-2"><span className="min-w-0"><span className="block truncate">{i.name}</span><span className="text-sm text-soft">{i.category}</span></span><Button size="sm" busy={busy} onClick={() => set(i, false)}>È finito</Button></li>)}</ul>}
      {q.trim().length >= 2 && !hits.length && <p className="text-soft">Nessun piatto disponibile con questo nome.</p>}
      {off.length > 0 ? <ul className="space-y-2">{off.map((i) => <li key={i.id} className="flex items-center justify-between gap-3 rounded-lg bg-warn-bg px-3 py-2"><span className="min-w-0 truncate font-medium">{i.name}</span><Button size="sm" busy={busy} onClick={() => set(i, true)}><RotateCcw size={16} aria-hidden />È tornato</Button></li>)}</ul>
        : !q && <p className="text-soft">Adesso è tutto disponibile.</p>}
    </div>
  );
}
