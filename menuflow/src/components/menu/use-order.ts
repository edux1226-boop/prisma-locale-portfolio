'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { GuestState, Order } from '@/lib/order-types';
import type { SnapItem } from '@/lib/menu';
import { uid } from '@/lib/uid';

export type CartLine = { key: string; item_id: string; choices: string[]; quantity: number; note: string };
export type Pending = { key: string; body: string };

const read = <T,>(k: string, fallback: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? '') as T; } catch { return fallback; } };
const write = (k: string, v: unknown) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { /* navigazione privata: il carrello vive in memoria */ } };

/** Carrello, invio e stato degli ordini. Il carrello sopravvive a un ricaricamento della pagina. */
export function useOrder(slug: string, initial: GuestState | null) {
  const store = `mf:${slug}:${initial?.table ?? 0}`;
  const [guest, setGuest] = useState(initial);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [note, setNote] = useState('');
  const [phase, setPhase] = useState<'idle' | 'sending' | 'offline' | 'error'>('idle');
  const [error, setError] = useState('');
  const [received, setReceived] = useState<Order | null>(null);
  const lock = useRef(false);

  useEffect(() => { if (initial?.table) setCart(read<CartLine[]>(`${store}:cart`, [])); }, [store, initial?.table]);
  const saveCart = useCallback((lines: CartLine[]) => { setCart(lines); write(`${store}:cart`, lines.length ? lines : null); }, [store]);

  const refresh = useCallback(async () => {
    try {
      const r = await fetch(`/api/m/${slug}/state`, { cache: 'no-store' });
      if (r.ok) setGuest(await r.json());
    } catch { /* si riprova al prossimo giro */ }
  }, [slug]);

  const active = !!guest?.orders.some((o) => o.status !== 'delivered' && o.status !== 'cancelled') || !!guest?.open_requests.length;
  useEffect(() => {
    if (!initial?.table) return;
    const tick = () => { if (document.visibilityState === 'visible') refresh(); };
    const id = setInterval(tick, active ? 8000 : 45000);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', tick); };
  }, [active, refresh, initial]);

  const add = (item: SnapItem, p: { choices: string[]; quantity: number; note: string }) => {
    const same = cart.find((l) => l.item_id === item.id && l.note === p.note && [...l.choices].sort().join() === [...p.choices].sort().join());
    saveCart(same ? cart.map((l) => (l === same ? { ...l, quantity: Math.min(50, l.quantity + p.quantity) } : l)) : [...cart, { key: uid(), item_id: item.id, ...p }]);
  };
  const setQuantity = (key: string, q: number) => saveCart(q <= 0 ? cart.filter((l) => l.key !== key) : cart.map((l) => (l.key === key ? { ...l, quantity: Math.min(50, q) } : l)));

  const finish = (o: Order) => { write(`${store}:pending`, null); saveCart([]); setNote(''); setReceived(o); setPhase('idle'); refresh(); };

  /**
   * Ogni tentativo porta una chiave salvata PRIMA di partire. Se la rete cade dopo che la cucina ha già
   * ricevuto l'ordine, il nuovo invio trova la stessa chiave e il server risponde con l'ordine esistente.
   */
  const send = async () => {
    if (lock.current || !cart.length) return;
    lock.current = true;
    setPhase('sending'); setError('');
    try {
      const body = JSON.stringify({ note: note.trim(), lines: cart.map(({ item_id, choices, quantity, note: n }) => ({ item_id, choices, quantity, note: n })) });
      let pending = read<Pending | null>(`${store}:pending`, null);
      if (pending && pending.body !== body) {
        // Il carrello è cambiato dopo un invio dall'esito incerto: prima si chiede al server com'è finita.
        const r = await fetch(`/api/m/${slug}/orders?key=${pending.key}`, { cache: 'no-store' });
        if (r.ok) { finish((await r.json()).order); return; }
        if (r.status !== 404) throw new TypeError('stato incerto');
        pending = null;
      }
      pending ??= { key: uid(), body };
      write(`${store}:pending`, pending);
      const r = await fetch(`/api/m/${slug}/orders`, { method: 'POST', headers: { 'content-type': 'application/json', 'idempotency-key': pending.key }, body });
      const data = await r.json().catch(() => ({}));
      if (r.ok) { finish(data.order); return; }
      if (r.status >= 500) throw new TypeError('server');
      write(`${store}:pending`, null);
      setError(data.error ?? ''); setPhase('error'); refresh();
    } catch {
      setPhase('offline');
    } finally {
      lock.current = false;
    }
  };

  const request = async (kind: 'waiter' | 'bill') => {
    try {
      const r = await fetch(`/api/m/${slug}/service`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind }) });
      const data = await r.json().catch(() => ({}));
      await refresh();
      return r.ok ? null : (data.error as string) ?? 'errore';
    } catch { return 'offline'; }
  };

  return { guest, cart, note, setNote, phase, setPhase, error, received, setReceived, add, setQuantity, send, request };
}
