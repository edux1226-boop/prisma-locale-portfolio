'use client';
import { CircleCheck, Minus, Plus } from 'lucide-react';
import type { Lang } from '@/lib/langs';
import type { SnapItem } from '@/lib/menu';
import type { Order } from '@/lib/order-types';
import type { Strings } from '@/lib/ui-strings';
import type { useOrder } from './use-order';

type O = ReturnType<typeof useOrder>;
export const whyNot = (r: 'scan' | 'paused' | 'closed' | null | undefined, t: Strings) => (r === 'paused' ? t.orderingOff : r === 'closed' ? t.tableClosed : t.scanAgain);
export const lineCents = (item: SnapItem, choices: string[]) =>
  Math.max(0, (item.price ?? 0) + item.options.flatMap((g) => g.choices).filter((c) => choices.includes(c.id)).reduce((s, c) => s + c.delta_cents, 0));

export function CartView({ o, items, lang, t, price }: { o: O; items: Map<string, SnapItem>; lang: Lang; t: Strings; price: (c: number) => string }) {
  const lines = o.cart.flatMap((l) => { const item = items.get(l.item_id); return item ? [{ ...l, item }] : []; });
  const total = lines.reduce((s, l) => s + lineCents(l.item, l.choices) * l.quantity, 0);
  return (
    <>
      <div className="m-sheet-b">
        <h2>{t.cart}</h2>
        <p className="m-soft">{t.table} {o.guest?.table}</p>
        {lines.length === 0 ? <p style={{ marginTop: '1rem' }}>{t.emptyCart}</p> : (
          <ul style={{ marginTop: '1rem' }}>{lines.map((l) => {
            const off = o.guest?.sold_out.includes(l.item_id);
            const names = l.item.options.flatMap((g) => g.choices).filter((c) => l.choices.includes(c.id)).map((c) => l.item.i18n[lang]?.options[c.id] || c.name);
            return (
              <li key={l.key} className="m-opt" style={{ padding: '.7rem 0' }}>
                <span style={{ minWidth: 0 }}><b>{l.item.i18n[lang]?.name || l.item.name}</b>{names.length > 0 && <span className="m-soft" style={{ display: 'block' }}>{names.join(', ')}</span>}{l.note && <span className="m-soft" style={{ display: 'block' }}>{l.note}</span>}{off && <b style={{ display: 'block' }}>{t.soldOut}</b>}<span className="m-soft" style={{ display: 'block' }}>{price(lineCents(l.item, l.choices) * l.quantity)}</span></span>
                <div className="m-qty"><button aria-label={l.quantity === 1 ? t.remove : '−1'} onClick={() => o.setQuantity(l.key, l.quantity - 1)}><Minus size={18} /></button><b>{l.quantity}</b><button aria-label="+1" onClick={() => o.setQuantity(l.key, l.quantity + 1)}><Plus size={18} /></button></div>
              </li>);
          })}</ul>)}
        {lines.length > 0 && <>
          <label style={{ display: 'block', marginTop: '1.25rem' }}><b>{t.note}</b><textarea className="m-input" rows={2} maxLength={400} value={o.note} placeholder={t.notePlaceholder} onChange={(e) => o.setNote(e.target.value)} /></label>
          <p style={{ display: 'flex', justifyContent: 'space-between', marginTop: '1.25rem', fontSize: '1.35rem', fontWeight: 700 }}><span>{t.total}</span><span>{price(total)}</span></p>
          <p className="m-soft">{t.payLater}</p>
          {o.phase === 'offline' && <p className="m-msg" role="alert">{t.offline}</p>}
          {o.phase === 'error' && <p className="m-msg" role="alert">{o.error}</p>}
          {!o.guest?.can_order && <p className="m-msg" role="alert">{whyNot(o.guest?.reason, t)}</p>}
        </>}
      </div>
      {lines.length > 0 && <div className="m-act"><button className="m-btn" onClick={o.send} disabled={o.phase === 'sending' || !o.guest?.can_order || lines.some((l) => o.guest?.sold_out.includes(l.item_id))}>{o.phase === 'sending' ? t.sending : o.phase === 'offline' ? t.retry : t.send}</button></div>}
    </>
  );
}

export function ReceivedView({ order, t, price, onClose }: { order: Order; t: Strings; price: (c: number) => string; onClose: () => void }) {
  return (
    <>
      <div className="m-sheet-b" role="status">
        <CircleCheck size={44} aria-hidden style={{ color: '#1C8A4E' }} />
        <h2 style={{ marginTop: '.75rem' }}>{t.sent}</h2>
        <p>{t.sentText}</p>
        <p style={{ marginTop: '1.25rem' }} className="m-soft">{t.orderNumber}</p>
        <p className="m-disp" style={{ fontSize: '4.5rem', lineHeight: 1, fontWeight: 'var(--m-display-w)' as never, fontFamily: 'var(--m-display)' }}>{order.number}</p>
        <OrderLines order={order} t={t} price={price} />
      </div>
      <div className="m-act"><button className="m-btn" onClick={onClose}>{t.more}</button></div>
    </>
  );
}

const OrderLines = ({ order, t, price }: { order: Order; t: Strings; price: (c: number) => string }) => (
  <ul style={{ marginTop: '1rem' }}>
    {order.items.map((i, k) => <li key={k} style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', padding: '.35rem 0' }}><span>{i.quantity} × {i.name}{i.choices.length > 0 && <span className="m-soft">, {i.choices.map((c) => c.name).join(', ')}</span>}</span><span>{price(i.unit_cents * i.quantity)}</span></li>)}
    <li style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid var(--m-line)', paddingTop: '.6rem', marginTop: '.4rem', fontWeight: 700 }}><span>{t.total}</span><span>{price(order.total_cents)}</span></li>
  </ul>
);

export function OrdersView({ orders, t, price }: { orders: Order[]; t: Strings; price: (c: number) => string }) {
  return (
    <div className="m-sheet-b">
      <h2>{t.myOrders}</h2>
      {orders.map((o) => (
        <section key={o.id} style={{ marginTop: '1.25rem' }}>
          <h3>{t.orderNumber} {o.number}<span aria-live="polite">{t[`status_${o.status}`]}</span></h3>
          <OrderLines order={o} t={t} price={price} />
        </section>
      ))}
    </div>
  );
}
