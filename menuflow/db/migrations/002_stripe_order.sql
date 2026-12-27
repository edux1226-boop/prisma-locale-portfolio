-- Stripe consegna le notifiche in ordine sparso: si ricorda la data dell'ultima applicata,
-- così una notizia vecchia arrivata in ritardo non sovrascrive quella nuova.
alter table subscriptions add column stripe_event_at timestamptz;
