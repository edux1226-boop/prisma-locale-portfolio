import { z } from 'zod';
import { monthWindow, yearWindow } from './dates';

export const FEATURES = {
  multilingual: 'Menù multilingua',
  allergens: 'Gestione degli allergeni',
  table_qr: 'QR personalizzati per ogni tavolo',
  scan_stats: 'Statistiche sulle scansioni',
  featured: 'Piatti consigliati',
  availability: 'Piatti temporaneamente non disponibili',
  ordering: 'Ordini dal tavolo, cucina e sala',
  order_stats: 'Statistiche sugli ordini',
  priority_support: 'Assistenza prioritaria',
} as const;
export type Feature = keyof typeof FEATURES;

const featureShape = Object.fromEntries(Object.keys(FEATURES).map((k) => [k, z.boolean().default(false)]));
export const FeaturesSchema = z.object(featureShape as Record<Feature, z.ZodDefault<z.ZodBoolean>>);
export const LimitsSchema = z.object({
  /** null = illimitate, 0 = nessuna dopo la configurazione iniziale */
  menu_changes_per_month: z.number().int().min(0).nullable().default(null),
  tickets: z.number().int().min(0).nullable().default(null),
  tickets_period: z.enum(['month', 'year', 'lifetime']).default('month'),
  languages: z.number().int().min(1).max(7).default(1),
});
export type Features = z.infer<typeof FeaturesSchema>;
export type Limits = z.infer<typeof LimitsSchema>;

export type Plan = {
  id: string; name: string; tagline: string; position: number;
  setup_cents: number; setup_hw_cents: number | null; monthly_cents: number;
  features: Features; limits: Limits;
};

export type SubStatus = 'pending' | 'active' | 'past_due' | 'canceled';
export type Subscription = {
  restaurant_id: string; plan_id: string; status: SubStatus; billing: 'manual' | 'stripe';
  setup_cents: number; monthly_cents: number; hardware_included: boolean;
  activated_at: Date; period_end: Date | null; cancel_at_period_end: boolean;
  stripe_customer_id: string | null; stripe_subscription_id: string | null;
};

export type Access = {
  /** ok e grace: tutto funziona. pending: pannello sì, menù pubblico no. blocked: nulla. */
  state: 'ok' | 'grace' | 'pending' | 'blocked';
  label: string;
  reason: string;
  until: Date | null;
};

const DAY = 86_400_000;

export function accessState(
  restaurant: { status: 'active' | 'suspended' | 'deleted'; suspended_reason?: string | null },
  sub: Pick<Subscription, 'status' | 'period_end' | 'cancel_at_period_end'>,
  graceDays: number,
  now = new Date(),
): Access {
  if (restaurant.status === 'deleted') return { state: 'blocked', label: 'Eliminato', reason: 'Il locale è stato eliminato.', until: null };
  if (restaurant.status === 'suspended')
    return { state: 'blocked', label: 'Sospeso', reason: restaurant.suspended_reason || 'L\'account è sospeso.', until: null };
  const end = sub.period_end;
  const running = !end || end > now;
  if (sub.status === 'pending') return { state: 'pending', label: 'Da attivare', reason: 'In attesa del primo pagamento.', until: null };
  if (sub.status === 'canceled')
    return running && end
      ? { state: 'ok', label: 'Disdetto', reason: 'Attivo fino alla fine del periodo già pagato.', until: end }
      : { state: 'blocked', label: 'Disdetto', reason: 'L\'abbonamento è stato disdetto.', until: null };
  if (running) {
    if (sub.status === 'past_due') return { state: 'grace', label: 'Pagamento fallito', reason: 'L\'ultimo pagamento non è riuscito.', until: end };
    return { state: 'ok', label: 'Attivo', reason: '', until: end };
  }
  if (sub.cancel_at_period_end) return { state: 'blocked', label: 'Disdetto', reason: 'L\'abbonamento è terminato.', until: null };
  const limit = new Date(end!.getTime() + graceDays * DAY);
  if (limit > now) return { state: 'grace', label: 'In scadenza', reason: 'Il rinnovo è scaduto: il servizio resta attivo ancora per poco.', until: limit };
  return { state: 'blocked', label: 'Scaduto', reason: 'L\'abbonamento è scaduto.', until: null };
}

export function changesWindow(sub: Pick<Subscription, 'activated_at'>, now = new Date()) {
  return monthWindow(sub.activated_at, now);
}

export function ticketsWindow(sub: Pick<Subscription, 'activated_at'>, period: Limits['tickets_period'], now = new Date()) {
  if (period === 'lifetime') return { start: new Date(0), end: null };
  return period === 'year' ? yearWindow(sub.activated_at, now) : monthWindow(sub.activated_at, now);
}

export const setupPrice = (plan: Pick<Plan, 'setup_cents' | 'setup_hw_cents'>, hardware: boolean) =>
  hardware && plan.setup_hw_cents != null ? plan.setup_hw_cents : plan.setup_cents;

export const describeChanges = (n: number | null) =>
  n === null ? 'Modifiche illimitate al menù' : n === 0 ? 'Nessuna modifica dopo la configurazione iniziale'
    : `${n} ${n === 1 ? 'modifica' : 'modifiche'} del menù al mese`;
