'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { BellRing, HandPlatter, ReceiptText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/feedback';
import { fmtTime } from '@/lib/dates';
import { money } from '@/lib/money';
import { STATUS_LABEL, type Order } from '@/lib/order-types';
import type { FloorTable, ServiceSnapshot } from '@/server/orders';
import { ServiceBar, StartScreen } from './frame';
import { useAwake, useSound } from './sound';
import { useNow, useService } from './use-service';

const LOOK: Record<FloorTable['status'], [string, string]> = {
  free: ['Libero', 'border-line bg-panel text-ink'], occupied: ['Occupato', 'border-[#1F5FAE] bg-[#1F5FAE] text-white'],
  waiting: ['In attesa', 'border-[#FFC24B] bg-[#FFC24B] text-black'], cleaning: ['Da pulire', 'border-dashed border-soft bg-raise text-soft'],
};
const mins = (now: number | null, at: string) => (now === null ? '' : `da ${Math.max(0, Math.floor((now - new Date(at).getTime()) / 60_000))} min`);

export function Floor({ rid, venue, currency, initial, back }: { rid: string; venue: string; currency: string; initial: ServiceSnapshot; back: string | null }) {
  const { snap, link, waiting, move, command } = useService(rid, initial);
  const sound = useSound('sala');
  const now = useNow();
  const [open, setOpen] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const known = useRef(new Set<string>());
  useAwake(sound.ready);
  const { play, prefs } = sound;

  const calls = useMemo(() => snap.tables.flatMap((t) => t.requests.map((r) => ({ ...r, t }))).sort((a, b) => a.created_at.localeCompare(b.created_at)), [snap.tables]);
  const ready = snap.orders.filter((o) => o.status === 'ready');
  const todo = [...calls.map((c) => c.id), ...ready.map((o) => o.id)].join();
  useEffect(() => {
    const ids = todo ? todo.split(',') : [];
    if (ids.some((i) => !known.current.has(i))) play(prefs);
    known.current = new Set(ids);
    if (!prefs.repeat || !ids.length) return;
    const t = setInterval(() => play(prefs), 30_000);
    return () => clearInterval(t);
  }, [todo, play, prefs]);
  const areas = [...new Set(snap.tables.map((t) => t.area))].filter(Boolean);
  const table = snap.tables.find((t) => t.id === open);
  const name = (t: { label: string; number: number }) => t.label || `Tavolo ${t.number}`;

  return (
    <div data-theme="venue" className="flex h-dvh flex-col overflow-hidden">
      <ServiceBar title="Sala" venue={venue} back={back} link={link} waiting={waiting} paused={!snap.ordering} sound={sound} />
      <main className="grid min-h-0 grow content-start gap-5 overflow-y-auto p-4 lg:grid-cols-[minmax(0,1fr)_23rem] lg:content-stretch lg:overflow-hidden lg:p-5">
        <section aria-label="Da fare" className="space-y-5 lg:order-2 lg:min-h-0 lg:overflow-y-auto">
          <div><h2 className="mb-2 text-lg font-semibold">Chiamate</h2>
            {calls.length ? <ul className="space-y-2">{calls.map((c) => (
              <li key={c.id} className="flex items-center gap-3 rounded-xl border-2 border-accent bg-panel p-3"><span className="text-accent-ink">{c.kind === 'bill' ? <ReceiptText size={26} aria-hidden /> : <BellRing size={26} aria-hidden />}</span><span className="min-w-0 grow"><b className="block text-lg leading-tight font-semibold">{name(c.t)}</b><span className="text-soft">{c.kind === 'bill' ? `Chiede il conto (${money(c.t.total_cents, currency)})` : 'Chiama il cameriere'}, {mins(now, c.created_at)}</span></span><Button look="primary" onClick={() => command({ do: 'request', id: c.id })}>Fatto</Button></li>))}</ul> : <p className="text-soft">Nessuna chiamata.</p>}</div>
          <div><h2 className="mb-2 text-lg font-semibold">Da portare al tavolo</h2>
            {ready.length ? <ul className="space-y-2">{ready.map((o) => <li key={o.id} className="flex items-center gap-3 rounded-xl border border-line bg-panel p-3"><HandPlatter size={26} aria-hidden className="shrink-0" /><span className="min-w-0 grow"><b className="block text-lg leading-tight font-semibold">Tavolo {o.table_number}</b><span className="text-soft">Ordine {o.number}: {o.items.map((i) => `${i.quantity} ${i.name}`).join(', ')}</span></span><Button look="primary" onClick={() => move(o, 'delivered')}>Portato</Button></li>)}</ul> : <p className="text-soft">Niente di pronto in cucina.</p>}</div>
        </section>
        <section aria-label="Tavoli" className="lg:min-h-0 lg:overflow-y-auto">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">Tavoli</h2>
            {areas.length > 0 && <div className="flex flex-wrap gap-2">{['', ...areas].map((a) => <button key={a} aria-pressed={a === filter} onClick={() => setFilter(a)} className={`min-h-11 rounded-lg border px-4 ${a === filter ? 'border-ink bg-ink text-panel' : 'border-line bg-panel'}`}>{a || 'Tutti'}</button>)}</div>}</div>
          {!snap.tables.length && <p className="text-soft">Non ci sono tavoli. Aggiungili da «QR e tavoli» nel pannello.</p>}
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-3">{snap.tables.filter((t) => !filter || t.area === filter).map((t) => (
            <li key={t.id}><button onClick={() => setOpen(t.id)} className={`relative flex min-h-32 w-full flex-col justify-between rounded-xl border-2 p-3 text-left ${LOOK[t.status][1]}`}>
              <span className="flex items-start justify-between gap-2"><b className="num text-4xl leading-none font-semibold tracking-[-0.03em]">{t.number}</b>{t.requests.length > 0 && <span className="grid size-9 place-items-center rounded-full bg-[#C4281C] text-white"><BellRing size={20} aria-label="Ha chiamato" /></span>}</span>
              <span className="leading-tight">{t.label && <span className="block truncate">{t.label}</span>}<b className="block font-semibold">{LOOK[t.status][0]}</b>{t.orders > 0 && <span className="num">{t.active ? `${t.active} in corso, ` : ''}{money(t.total_cents, currency)}</span>}</span>
            </button></li>))}</ul>
        </section>
      </main>
      {!sound.ready && <StartScreen title="Sala pronta" text="Un tocco attiva il suono delle chiamate e tiene acceso lo schermo." go={() => sound.unlock().then(() => play(prefs))} />}
      <Dialog open={!!table} onClose={() => setOpen(null)} title={table ? name(table) : ''}>{table && <TableSheet key={table.id} rid={rid} t={table} currency={currency} stamp={snap.at} command={command} close={() => setOpen(null)} />}</Dialog>
    </div>
  );
}

function TableSheet({ rid, t, currency, stamp, command, close }: { rid: string; t: FloorTable; currency: string; stamp: string; command: ReturnType<typeof useService>['command']; close: () => void }) {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { let on = true; fetch(`/api/service/${rid}?tavolo=${t.id}`).then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => on && setOrders(d.orders)).catch(() => {}); return () => { on = false; }; }, [rid, t.id, stamp]);
  const go = async (action: 'open' | 'close' | 'free') => { setBusy(true); const ok = await command({ do: 'table', id: t.id, action }); setBusy(false); if (ok) close(); };
  const seated = t.opened_at !== null;
  return (
    <div className="space-y-5">
      <p>{LOOK[t.status][0]}{seated && `, aperto alle ${fmtTime(t.opened_at!)}`}{t.area && `, ${t.area}`}</p>
      {seated && (orders === null ? <p className="text-soft">Carico gli ordini.</p> : !orders.length ? <p className="text-soft">Non ha ancora ordinato dal telefono.</p> : (
        <><ul className="divide-y divide-line">{orders.map((o) => <li key={o.id} className={`py-3 first:pt-0 ${o.status === 'cancelled' ? 'line-through opacity-60' : ''}`}><p className="flex justify-between gap-3 font-semibold"><span>Ordine {o.number}, {fmtTime(o.created_at)}</span><span className="num">{money(o.total_cents, currency)}</span></p><p className="text-soft">{STATUS_LABEL[o.status]}</p><ul className="mt-1">{o.items.map((i, k) => <li key={k} className="flex justify-between gap-3"><span>{i.quantity} {i.name}{i.choices.length > 0 && <span className="text-soft"> ({i.choices.map((c) => c.name).join(', ')})</span>}{i.note && <span className="text-soft">. {i.note}</span>}</span><span className="num shrink-0">{money(i.unit_cents * i.quantity, currency)}</span></li>)}</ul></li>)}</ul>
          <p className="flex justify-between border-t-2 border-ink pt-3 text-2xl font-semibold"><span>Totale</span><span className="num">{money(t.total_cents, currency)}</span></p><p className="text-sm text-soft">Solo quanto ordinato dal telefono. Aggiungi coperto e ordini a voce alla cassa.</p></>))}
      <div className="flex flex-wrap gap-2">
        {t.status === 'free' && <Button look="primary" size="lg" busy={busy} onClick={() => go('open')}>Apri il tavolo</Button>}
        {t.status === 'cleaning' && <Button look="primary" size="lg" busy={busy} onClick={() => go('free')}>Pulito, è libero</Button>}
        {seated && <Button look="primary" size="lg" busy={busy} disabled={t.active > 0} onClick={() => go('close')}>Chiudi il tavolo</Button>}
      </div>
      {seated && t.active > 0 && <p className="text-soft">Per chiuderlo, prima consegna o annulla {t.active === 1 ? 'l\'ordine in corso' : `i ${t.active} ordini in corso`}.</p>}
      {seated && t.active === 0 && <p className="text-soft">Chiudendolo, i telefoni di chi era seduto non potranno più ordinare.</p>}
    </div>
  );
}
