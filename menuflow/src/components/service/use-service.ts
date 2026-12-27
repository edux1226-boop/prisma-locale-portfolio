'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useToast } from '@/components/ui/feedback';
import { STATUS_LABEL, type Order, type OrderStatus } from '@/lib/order-types';
import type { ServiceSnapshot } from '@/server/orders';

export type Move = { id: string; number: number; from: OrderStatus; to: OrderStatus };
type Link = 'live' | 'slow' | 'off';

/**
 * Tiene allineato uno schermo di servizio.
 * - Un evento dal server fa rileggere tutto: nessuno stato ricostruito a pezzi, quindi nulla da perdere.
 * - Se il canale in tempo reale cade, si rilegge ogni pochi secondi.
 * - Senza rete, gli spostamenti restano in coda sul tablet e partono al ritorno; il server li accetta
 *   solo se l'ordine è ancora nello stato di partenza, così due tablet non si sovrascrivono.
 */
export function useService(rid: string, initial: ServiceSnapshot) {
  const key = `mf-coda-${rid}`;
  const toast = useToast();
  const [snap, setSnap] = useState(initial);
  const [link, setLink] = useState<Link>('live');
  const [queue, setQueue] = useState<Move[]>([]);
  const box = useRef<Move[]>([]);
  const sending = useRef(false), reading = useRef(false), again = useRef(false), stream = useRef(false), seq = useRef(0);

  const keep = useCallback((q: Move[]) => { box.current = q; setQueue(q); try { if (q.length) localStorage.setItem(key, JSON.stringify(q)); else localStorage.removeItem(key); } catch { /* memoria piena o bloccata */ } }, [key]);
  const gone = (r: Response) => { if (r.status === 401 || r.status === 403) location.reload(); };

  const read = useCallback(async () => {
    if (reading.current) { again.current = true; return; }
    reading.current = true;
    do {
      again.current = false;
      const mine = seq.current;
      try {
        const r = await fetch(`/api/service/${rid}`, { signal: AbortSignal.timeout(10_000) });
        if (!r.ok) { gone(r); throw new Error(); }
        const next = (await r.json()) as ServiceSnapshot;
        // Una lettura partita prima di uno spostamento è già vecchia: si rifà.
        if (mine === seq.current) setSnap(next); else again.current = true;
        setLink(stream.current ? 'live' : 'slow');
      } catch { setLink('off'); }
    } while (again.current && navigator.onLine);
    reading.current = false;
  }, [rid]);

  const flush = useCallback(async () => {
    if (sending.current) return;
    sending.current = true;
    while (box.current.length) {
      const m = box.current[0];
      try {
        const r = await fetch(`/api/service/${rid}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ do: 'move', id: m.id, from: m.from, to: m.to }), signal: AbortSignal.timeout(10_000) });
        if (r.status >= 500) throw new Error();
        const d = await r.json().catch(() => ({}));
        seq.current++;
        if (!r.ok) { gone(r); toast('bad', d.error ?? 'Spostamento non riuscito.'); }
        else {
          const o = d.order as Order;
          setSnap((s) => ({ ...s, orders: s.orders.map((x) => (x.id === o.id ? o : x)) }));
          if (!d.moved && o.status !== m.to) toast('bad', `L'ordine ${o.number} era già «${STATUS_LABEL[o.status].toLowerCase()}» su un altro schermo.`);
        }
        keep(box.current.slice(1));
      } catch { setLink('off'); break; }
    }
    sending.current = false;
    if (!box.current.length) read();
  }, [rid, keep, read, toast]);

  useEffect(() => {
    try { const old = JSON.parse(localStorage.getItem(key) ?? '[]') as Move[]; if (old.length) keep(old); } catch { /* coda illeggibile */ }
    let es: EventSource | null = null, wait: ReturnType<typeof setTimeout> | undefined;
    const soon = () => { clearTimeout(wait); wait = setTimeout(read, 60); };
    const open = () => {
      es?.close();
      es = new EventSource(`/api/live/${rid}`);
      es.onmessage = () => { stream.current = true; soon(); if (box.current.length) flush(); };
      es.onerror = () => { stream.current = false; setLink((l) => (l === 'off' ? l : 'slow')); };
    };
    const back = () => { open(); flush(); read(); };
    const lost = () => { stream.current = false; setLink('off'); };
    const seen = () => { if (document.visibilityState === 'visible') back(); };
    open(); flush();
    let tick = 0;
    const poll = setInterval(() => { tick++; if (box.current.length) flush(); else if (!stream.current || tick % 6 === 0) read(); if (es?.readyState === EventSource.CLOSED) open(); }, 5000);
    addEventListener('online', back); addEventListener('offline', lost); document.addEventListener('visibilitychange', seen);
    return () => { es?.close(); clearTimeout(wait); clearInterval(poll); removeEventListener('online', back); removeEventListener('offline', lost); document.removeEventListener('visibilitychange', seen); };
  }, [rid, key, keep, read, flush]);

  const orders = useMemo(() => {
    const now = new Date().toISOString();
    return snap.orders.map((o) => queue.reduce((x, m) => (m.id === x.id && x.status === m.from ? { ...x, status: m.to, ready_at: m.to === 'ready' ? now : x.ready_at, delivered_at: m.to === 'delivered' ? now : x.delivered_at } : x), o));
  }, [snap.orders, queue]);

  const move = useCallback((o: Order, to: OrderStatus) => { if (o.status === to) return; seq.current++; keep([...box.current, { id: o.id, number: o.number, from: o.status, to }]); flush(); }, [keep, flush]);
  /** I tavoli non si mettono in coda: chiudere un conto alla cieca farebbe più danni che aspettare. */
  const command = useCallback(async (body: { do: 'table'; id: string; action: 'open' | 'close' | 'free' } | { do: 'request'; id: string }) => {
    try {
      const r = await fetch(`/api/service/${rid}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(10_000) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { toast('bad', d.error ?? 'Operazione non riuscita. Riprova.'); read(); return false; }
      seq.current++;
      await read();
      return true;
    } catch { setLink('off'); toast('bad', 'Connessione assente: riprova quando torna la rete.'); return false; }
  }, [rid, read, toast]);

  return { snap: { ...snap, orders }, link, waiting: queue.length, move, command };
}

/** Orologio che fa avanzare i minuti senza rileggere il server. */
export function useNow(every = 10_000) {
  const [now, set] = useState<number | null>(null);
  useEffect(() => { const go = () => set(Date.now()); go(); const t = setInterval(go, every); return () => clearInterval(t); }, [every]);
  return now;
}
