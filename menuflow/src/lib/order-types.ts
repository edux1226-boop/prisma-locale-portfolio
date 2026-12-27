export type OrderStatus = 'new' | 'preparing' | 'ready' | 'delivered' | 'cancelled';
export const NEXT_STATUS: Partial<Record<OrderStatus, OrderStatus>> = { new: 'preparing', preparing: 'ready', ready: 'delivered' };
export const STATUS_LABEL: Record<OrderStatus, string> = { new: 'Nuovo', preparing: 'In preparazione', ready: 'Pronto', delivered: 'Consegnato', cancelled: 'Annullato' };

export type OrderItem = { name: string; quantity: number; unit_cents: number; choices: { group: string; name: string; delta_cents: number }[]; note: string };
export type Order = {
  id: string; number: number; table_id: string | null; table_number: number; status: OrderStatus; note: string; total_cents: number;
  created_at: string; preparing_at: string | null; ready_at: string | null; delivered_at: string | null; items: OrderItem[];
};

/** Cosa può fare chi ha inquadrato il QR in questo momento. */
export type GuestState = {
  table: number | null;
  can_order: boolean;
  reason: 'scan' | 'paused' | 'closed' | null;
  waiter: boolean; bill: boolean;
  open_requests: ('waiter' | 'bill')[];
  sold_out: string[];
  orders: Order[];
};
