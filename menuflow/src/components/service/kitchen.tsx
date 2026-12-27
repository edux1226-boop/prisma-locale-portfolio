'use client';
import { DndContext, DragOverlay, PointerSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { useEffect, useMemo, useRef, useState } from 'react';
import { MoreHorizontal, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/feedback';
import { fmtTime } from '@/lib/dates';
import { NEXT_STATUS, STATUS_LABEL, type Order, type OrderStatus } from '@/lib/order-types';
import type { ServiceSnapshot } from '@/server/orders';
import { ServiceBar, StartScreen } from './frame';
import { useAwake, useSound } from './sound';
import { useNow, useService } from './use-service';

const COLS = ['new', 'preparing', 'ready'] as const;
const HEAD: Record<(typeof COLS)[number], string> = { new: 'Nuovi', preparing: 'In preparazione', ready: 'Pronti' };
const GO: Partial<Record<OrderStatus, string>> = { new: 'Inizia', preparing: 'Pronto', ready: 'Consegnato' };
const BACK: Partial<Record<OrderStatus, OrderStatus>> = { preparing: 'new', ready: 'preparing', delivered: 'ready' };
type Times = { warn: number; late: number };

export function Kitchen({ rid, venue, initial, back }: { rid: string; venue: string; initial: ServiceSnapshot; back: string | null }) {
  const { snap, link, waiting, move } = useService(rid, initial);
  const sound = useSound('cucina');
  const now = useNow();
  const [tab, setTab] = useState<(typeof COLS)[number]>('new');
  const [drag, setDrag] = useState<Order | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const [past, setPast] = useState(false);
  const [sure, setSure] = useState(false);
  const known = useRef(new Set(initial.orders.map((o) => o.id)));
  useAwake(sound.ready);
  const { play, prefs } = sound;

  const by = useMemo(() => Object.fromEntries(COLS.map((s) => [s, snap.orders.filter((o) => o.status === s)])) as Record<(typeof COLS)[number], Order[]>, [snap.orders]);
  const done = useMemo(() => snap.orders.filter((o) => o.status === 'delivered').sort((a, b) => (b.delivered_at ?? '').localeCompare(a.delivered_at ?? '')), [snap.orders]);
  const fresh = by.new.length;
  useEffect(() => {
    const arrived = by.new.some((o) => !known.current.has(o.id));
    snap.orders.forEach((o) => known.current.add(o.id));
    if (arrived) play(prefs);
  }, [snap.orders, by.new, play, prefs]);
  useEffect(() => {
    if (!prefs.repeat || !fresh) return;
    const t = setInterval(() => play(prefs), 20_000);
    return () => clearInterval(t);
  }, [fresh, prefs, play]);

  // Sul tablet la colonna deve poter scorrere: si trascina solo tenendo premuto.
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 10 } }), useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }));
  const end = ({ active, over }: DragEndEvent) => { setDrag(null); const o = snap.orders.find((x) => x.id === active.id); if (o && over) move(o, over.id as OrderStatus); };
  const open = snap.orders.find((o) => o.id === menu);

  return (
    <div data-theme="admin" className="flex h-dvh flex-col overflow-hidden">
      <ServiceBar title="Cucina" venue={venue} back={back} link={link} waiting={waiting} paused={!snap.ordering} sound={sound} times>
        <Button size="sm" onClick={() => setPast(true)}>Consegnati{done.length > 0 && <b className="num">{done.length}</b>}</Button>
      </ServiceBar>
      <div className="grid shrink-0 grid-cols-[1fr_1.7fr_1fr] gap-1 border-b border-line p-2 md:hidden" role="tablist">{COLS.map((s) => <button key={s} role="tab" aria-selected={tab === s} onClick={() => setTab(s)} className={`min-h-12 rounded-lg px-1 text-[0.95rem] font-semibold ${tab === s ? 'bg-ink text-bg' : 'bg-raise'}`}>{HEAD[s]} <span className="num">{by[s].length}</span></button>)}</div>
      <DndContext id="cucina" sensors={sensors} onDragStart={(e) => setDrag(snap.orders.find((o) => o.id === e.active.id) ?? null)} onDragEnd={end} onDragCancel={() => setDrag(null)}>
        <main className="grid min-h-0 grow md:grid-cols-3">
          {COLS.map((s) => <Column key={s} status={s} n={by[s].length} shown={tab === s}>{by[s].map((o) => <Ticket key={o.id} o={o} now={now} times={prefs} onGo={() => move(o, NEXT_STATUS[o.status]!)} onMenu={() => { setSure(false); setMenu(o.id); }} />)}</Column>)}
        </main>
        <DragOverlay>{drag && <div className="rotate-2"><Face o={drag} now={now} times={prefs} /></div>}</DragOverlay>
      </DndContext>
      {!sound.ready && <StartScreen title="Cucina pronta" text="Un tocco attiva il suono dei nuovi ordini e tiene acceso lo schermo." go={() => sound.unlock().then(() => play(prefs))} />}
      <Dialog open={!!open} onClose={() => setMenu(null)} title={open ? `Ordine ${open.number}, tavolo ${open.table_number}` : ''}>
        {open && <div className="grid gap-3">
          {(['new', 'preparing', 'ready', 'delivered'] as const).filter((s) => s !== open.status).map((s) => <Button key={s} size="lg" onClick={() => { move(open, s); setMenu(null); }}>Sposta in «{STATUS_LABEL[s]}»</Button>)}
          {['new', 'preparing'].includes(open.status) && (sure ? <Button size="lg" look="danger" onClick={() => { move(open, 'cancelled'); setMenu(null); }}>Sì, annulla l&apos;ordine {open.number}</Button> : <Button size="lg" look="danger" onClick={() => setSure(true)}>Annulla l&apos;ordine</Button>)}
          {sure && <p className="text-soft">Il cliente lo vedrà come annullato. Avvisa il tavolo a voce.</p>}
        </div>}
      </Dialog>
      <Dialog open={past} onClose={() => setPast(false)} title="Consegnati nelle ultime 3 ore">
        {done.length ? <ul className="divide-y divide-line">{done.map((o) => <li key={o.id} className="flex items-center gap-3 py-3"><b className="num w-12 text-xl">{o.number}</b><span className="min-w-0 grow"><b className="block font-semibold">Tavolo {o.table_number}, alle {o.delivered_at && fmtTime(o.delivered_at)}</b><span className="text-soft">{o.items.map((i) => `${i.quantity} ${i.name}`).join(', ')}</span></span><Button size="sm" onClick={() => move(o, BACK.delivered!)}><Undo2 size={16} aria-hidden />Riporta</Button></li>)}</ul> : <p className="text-soft">Ancora nessuno.</p>}
      </Dialog>
    </div>
  );
}

function Column({ status, n, shown, children }: { status: (typeof COLS)[number]; n: number; shown: boolean; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <section ref={setNodeRef} aria-label={HEAD[status]} className={`min-h-0 flex-col border-line md:flex md:border-r md:last:border-r-0 ${shown ? 'flex' : 'hidden'} ${isOver ? 'bg-raise' : ''}`}>
      <h2 className="hidden items-baseline justify-between px-4 pt-3 pb-1 text-xl font-semibold md:flex">{HEAD[status]}<span className={`num text-3xl ${status === 'new' && n ? 'text-accent' : 'text-soft'}`}>{n}</span></h2>
      <div className="min-h-0 grow space-y-3 overflow-y-auto overscroll-contain p-3">{n ? children : <p className="px-1 py-3 text-lg text-soft">{status === 'new' ? 'Nessun ordine da iniziare.' : status === 'preparing' ? 'Niente sul fuoco.' : 'Niente da portare.'}</p>}</div>
    </section>
  );
}

function Ticket({ o, now, times, onGo, onMenu }: { o: Order; now: number | null; times: Times; onGo: () => void; onMenu: () => void }) {
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: o.id });
  return <article ref={setNodeRef} {...listeners} aria-label={`Ordine ${o.number}, tavolo ${o.table_number}`} className={`select-none ${isDragging ? 'opacity-30' : ''}`}><Face o={o} now={now} times={times} onGo={onGo} onMenu={onMenu} /></article>;
}

/** La comanda: carta bianca, tavolo enorme, quantità davanti al piatto. */
function Face({ o, now, times, onGo, onMenu }: { o: Order; now: number | null; times: Times; onGo?: () => void; onMenu?: () => void }) {
  // Il tempo conta fino al pronto, poi misura quanto il piatto aspetta di essere portato.
  const from = o.status === 'ready' && o.ready_at ? o.ready_at : o.created_at;
  const min = now === null ? 0 : Math.max(0, Math.floor((now - new Date(from).getTime()) / 60_000));
  const limit = o.status === 'ready' ? { warn: 3, late: 6 } : times;
  const band = min >= limit.late ? 'bg-[#C4281C] text-white' : min >= limit.warn ? 'bg-[#FFC21A] text-black' : o.status === 'new' ? 'bg-[#C4F23A] text-black' : 'bg-[#DDE2DF] text-black';
  return (
    <div className="overflow-hidden rounded-md bg-white font-kds text-black">
      <div className={`flex items-center justify-between gap-3 px-3 py-1.5 ${band}`}>
        <span className="text-[2.1rem] leading-none font-extrabold">Tav. {o.table_number}</span>
        <span className="text-right leading-tight"><b className="num block text-[1.6rem] leading-none font-extrabold">{min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60}`}</b><span className="num text-lg">n. {o.number}, {fmtTime(o.created_at)}</span></span>
      </div>
      <ul className="divide-y divide-black/15 px-3">{o.items.map((i, k) => (
        <li key={k} className="grid grid-cols-[2.6rem_1fr] py-2 text-[1.45rem] leading-[1.15]"><b className="num font-extrabold">{i.quantity}×</b><span><b className="font-bold">{i.name}</b>{i.choices.map((c, j) => <span key={j} className="block text-xl">{c.name}</span>)}{i.note && <strong className="mt-1 block bg-black px-2 py-1 text-xl font-bold text-white">{i.note}</strong>}</span></li>))}</ul>
      {o.note && <p className="mx-3 mb-2 bg-black px-2 py-1 text-xl font-bold text-white">{o.note}</p>}
      {onGo && <div className="grid grid-cols-[1fr_3.5rem] gap-2 p-2 pt-0"><button onClick={onGo} className="min-h-14 rounded-md bg-black text-2xl font-bold text-white active:bg-black/75">{GO[o.status]}</button><button onClick={onMenu} aria-label={`Altre azioni per l'ordine ${o.number}`} className="grid place-items-center rounded-md border-2 border-black/25 active:bg-black/10"><MoreHorizontal size={26} /></button></div>}
    </div>
  );
}
