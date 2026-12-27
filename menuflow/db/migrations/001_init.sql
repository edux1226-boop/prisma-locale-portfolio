-- MenuFlow: schema iniziale.
-- Ogni tabella con dati di un ristorante ha restaurant_id e Row Level Security.
-- L'applicazione si collega con un ruolo SENZA BYPASSRLS e apre ogni transazione
-- dichiarando un ambito: system, admin, tenant, device o public (vedi src/server/db.ts).

create schema if not exists app;

create function app.scope() returns text language sql stable as
$$ select coalesce(nullif(current_setting('app.scope', true), ''), 'none') $$;
create function app.rid() returns uuid language sql stable as
$$ select nullif(current_setting('app.rid', true), '')::uuid $$;
create function app.is_platform() returns boolean language sql stable as
$$ select app.scope() in ('admin', 'system') $$;

create table platform_settings (
  id smallint primary key default 1 check (id = 1),
  brand_name text not null default 'MenuFlow',
  support_email text not null default '',
  support_phone text not null default '',
  legal_name text not null default '',
  legal_address text not null default '',
  vat_number text not null default '',
  privacy_email text not null default '',
  grace_days int not null default 7 check (grace_days between 0 and 60),
  updated_at timestamptz not null default now()
);
insert into platform_settings (id) values (1);

create table plans (
  id text primary key check (id ~ '^[a-z][a-z0-9_-]{1,30}$'),
  name text not null,
  tagline text not null default '',
  position int not null default 0,
  setup_cents int not null check (setup_cents >= 0),
  setup_hw_cents int check (setup_hw_cents >= 0),
  monthly_cents int not null check (monthly_cents >= 0),
  features jsonb not null default '{}',
  limits jsonb not null default '{}',
  updated_at timestamptz not null default now()
);

create table restaurants (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,60}$'),
  name text not null,
  kind text not null default 'ristorante',
  owner_name text not null default '',
  email text not null default '',
  phone text not null default '',
  address text not null default '',
  description text not null default '',
  logo_key text,
  cover_key text,
  default_lang text not null default 'it',
  langs text[] not null default '{it}',
  currency text not null default 'EUR',
  timezone text not null default 'Europe/Rome',
  design jsonb not null default '{}',
  qr_style jsonb not null default '{}',
  settings jsonb not null default '{}',
  status text not null default 'active' check (status in ('active','suspended','deleted')),
  suspended_reason text,
  deleted_at timestamptz,
  is_demo boolean not null default false,
  live_version_id uuid,
  internal_notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table subscriptions (
  restaurant_id uuid primary key references restaurants on delete cascade,
  plan_id text not null references plans,
  status text not null default 'active' check (status in ('pending','active','past_due','canceled')),
  billing text not null default 'manual' check (billing in ('manual','stripe')),
  setup_cents int not null default 0 check (setup_cents >= 0),
  monthly_cents int not null default 0 check (monthly_cents >= 0),
  hardware_included boolean not null default false,
  activated_at timestamptz not null default now(),
  period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  updated_at timestamptz not null default now()
);

create table users (
  id uuid primary key default gen_random_uuid(),
  email text not null check (email = lower(email)),
  name text not null default '',
  password_hash text,
  role text not null check (role in ('admin','owner')),
  restaurant_id uuid references restaurants on delete cascade,
  disabled boolean not null default false,
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  constraint users_email_key unique (email),
  constraint users_role_scope check ((role = 'admin') = (restaurant_id is null))
);
create index on users (restaurant_id);

create table devices (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants on delete cascade,
  name text not null,
  kind text not null check (kind in ('kitchen','floor')),
  pairing_hash text,
  pairing_expires_at timestamptz,
  paired_at timestamptz,
  last_seen_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create index on devices (restaurant_id);
create unique index on devices (pairing_hash) where pairing_hash is not null;

-- id = SHA-256 del token: chi legge il database non può impersonare nessuno.
create table sessions (
  id text primary key,
  user_id uuid references users on delete cascade,
  device_id uuid references devices on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  check (num_nonnulls(user_id, device_id) = 1)
);
create index on sessions (user_id);
create index on sessions (device_id);
create index on sessions (expires_at);

create table auth_tokens (
  hash text primary key,
  user_id uuid not null references users on delete cascade,
  kind text not null check (kind in ('invite','reset')),
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create table categories (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants on delete cascade,
  name text not null,
  description text not null default '',
  position int not null default 0,
  hidden boolean not null default false,
  i18n jsonb not null default '{}',
  updated_at timestamptz not null default now(),
  unique (restaurant_id, id)
);

create table items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants on delete cascade,
  category_id uuid not null,
  name text not null,
  description text not null default '',
  price_cents int check (price_cents >= 0),
  price_note text not null default '',
  ingredients text not null default '',
  allergens text[] not null default '{}',
  tags text[] not null default '{}',
  note text not null default '',
  photo_key text,
  options jsonb not null default '[]',
  available boolean not null default true,
  featured boolean not null default false,
  hidden boolean not null default false,
  needs_review boolean not null default false,
  position int not null default 0,
  i18n jsonb not null default '{}',
  updated_at timestamptz not null default now(),
  unique (restaurant_id, id),
  foreign key (restaurant_id, category_id) references categories (restaurant_id, id) on delete cascade
);
create index on items (restaurant_id, category_id, position);

-- Ogni pubblicazione è una fotografia completa e immutabile del menù.
create table menu_versions (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants on delete cascade,
  number int not null,
  kind text not null check (kind in ('setup','change','technical')),
  snapshot jsonb not null,
  changes jsonb not null default '[]',
  note text not null default '',
  author_id uuid references users on delete set null,
  author_label text not null default '',
  published_at timestamptz not null default now(),
  unique (restaurant_id, number),
  unique (restaurant_id, id)
);
create index on menu_versions (restaurant_id, kind, published_at);
alter table restaurants add constraint restaurants_live_version_fk
  foreign key (id, live_version_id) references menu_versions (restaurant_id, id) deferrable initially deferred;

create table dining_tables (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants on delete cascade,
  number int not null check (number > 0),
  label text not null default '',
  area text not null default '',
  status text not null default 'free' check (status in ('free','occupied','waiting','cleaning')),
  -- Le scansioni precedenti a questo istante non possono più ordinare.
  access_valid_from timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (restaurant_id, number),
  unique (restaurant_id, id)
);

create table qr_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Za-z0-9]{8,16}$'),
  restaurant_id uuid not null references restaurants on delete cascade,
  table_id uuid,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  foreign key (restaurant_id, table_id) references dining_tables (restaurant_id, id) on delete cascade
);
create index on qr_codes (restaurant_id);
create unique index qr_codes_one_general on qr_codes (restaurant_id) where table_id is null;
create unique index qr_codes_one_per_table on qr_codes (table_id) where table_id is not null;

create table table_sessions (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants on delete cascade,
  table_id uuid not null,
  opened_at timestamptz not null default now(),
  closed_at timestamptz,
  unique (restaurant_id, id),
  foreign key (restaurant_id, table_id) references dining_tables (restaurant_id, id) on delete cascade
);
create unique index table_sessions_one_open on table_sessions (table_id) where closed_at is null;
create index on table_sessions (restaurant_id);

create table order_counters (
  restaurant_id uuid not null references restaurants on delete cascade,
  day date not null,
  last int not null,
  primary key (restaurant_id, day)
);

create table orders (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants on delete cascade,
  table_id uuid,
  table_number int not null,
  session_id uuid,
  number int not null,
  day date not null,
  status text not null default 'new' check (status in ('new','preparing','ready','delivered','cancelled')),
  note text not null default '',
  total_cents int not null check (total_cents >= 0),
  idempotency_key uuid not null,
  created_at timestamptz not null default now(),
  preparing_at timestamptz,
  ready_at timestamptz,
  delivered_at timestamptz,
  cancelled_at timestamptz,
  unique (restaurant_id, idempotency_key),
  unique (restaurant_id, day, number),
  unique (restaurant_id, id),
  foreign key (restaurant_id, table_id) references dining_tables (restaurant_id, id) on delete set null (table_id),
  foreign key (restaurant_id, session_id) references table_sessions (restaurant_id, id) on delete set null (session_id)
);
create index on orders (restaurant_id, created_at desc);
create index on orders (session_id);

create table order_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants on delete cascade,
  order_id uuid not null,
  item_id uuid,
  name text not null,
  quantity int not null check (quantity between 1 and 50),
  unit_cents int not null check (unit_cents >= 0),
  choices jsonb not null default '[]',
  note text not null default '',
  position int not null default 0,
  foreign key (restaurant_id, order_id) references orders (restaurant_id, id) on delete cascade
);
create index on order_items (order_id);
create index on order_items (restaurant_id);

create table service_requests (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants on delete cascade,
  table_id uuid not null,
  kind text not null check (kind in ('waiter','bill')),
  created_at timestamptz not null default now(),
  done_at timestamptz,
  foreign key (restaurant_id, table_id) references dining_tables (restaurant_id, id) on delete cascade
);
create unique index service_requests_one_open on service_requests (table_id, kind) where done_at is null;
create index on service_requests (restaurant_id, created_at desc);

-- Statistiche anonime: niente IP, niente identificativi del visitatore.
create table menu_events (
  id bigint generated always as identity primary key,
  restaurant_id uuid not null references restaurants on delete cascade,
  type text not null check (type in ('scan','view_menu','view_category','view_item')),
  table_number int,
  target_id uuid,
  target_label text,
  at timestamptz not null default now()
);
create index on menu_events (restaurant_id, type, at);

create table tickets (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants on delete cascade,
  number int generated always as identity,
  subject text not null,
  category text not null default 'technical' check (category in ('technical','menu','billing','other')),
  priority boolean not null default false,
  status text not null default 'open' check (status in ('open','answered','closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  closed_at timestamptz,
  unique (restaurant_id, id)
);
create table ticket_messages (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants on delete cascade,
  ticket_id uuid not null,
  from_staff boolean not null,
  author_label text not null default '',
  body text not null,
  created_at timestamptz not null default now(),
  foreign key (restaurant_id, ticket_id) references tickets (restaurant_id, id) on delete cascade
);
create index on ticket_messages (ticket_id, created_at);

create table payments (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants on delete cascade,
  kind text not null check (kind in ('setup','subscription','other')),
  amount_cents int not null check (amount_cents >= 0),
  status text not null check (status in ('pending','paid','failed','refunded')),
  method text not null check (method in ('stripe','transfer','cash','card','other')),
  description text not null default '',
  invoice_number text not null default '',
  invoice_url text,
  -- Mesi di abbonamento aggiunti quando il pagamento viene registrato come incassato.
  months int not null default 0 check (months between 0 and 24),
  due_at timestamptz,
  paid_at timestamptz,
  stripe_ref text unique,
  created_at timestamptz not null default now(),
  check ((status = 'paid') <= (paid_at is not null))
);
create index on payments (restaurant_id, created_at desc);
create index on payments (paid_at) where status = 'paid';

create table stripe_events (
  id text primary key,
  type text not null,
  received_at timestamptz not null default now()
);

create table audit_log (
  id bigint generated always as identity primary key,
  restaurant_id uuid references restaurants on delete cascade,
  actor_label text not null default '',
  actor_id uuid,
  action text not null,
  summary text not null default '',
  details jsonb not null default '{}',
  at timestamptz not null default now()
);
create index on audit_log (restaurant_id, at desc);
create index on audit_log (at desc);

create table ai_usage (
  id bigint generated always as identity primary key,
  restaurant_id uuid not null references restaurants on delete cascade,
  kind text not null,
  model text not null,
  input_tokens int not null default 0,
  output_tokens int not null default 0,
  at timestamptz not null default now()
);
create index on ai_usage (restaurant_id, at);

create table rate_limits (
  key text primary key,
  count int not null,
  reset_at timestamptz not null
);

-- ---------------------------------------------------------------- realtime
-- Il segnale parte dal database, quindi arriva qualunque sia il codice che scrive.
-- Porta solo gli identificativi: chi ascolta rilegge i dati con i propri permessi.
create function app.notify_service() returns trigger language plpgsql as $$
begin
  perform pg_notify('service', json_build_object(
    'rid', coalesce(new.restaurant_id, old.restaurant_id),
    't', tg_table_name, 'op', tg_op)::text);
  return null;
end $$;
create trigger notify after insert or update on orders for each row execute function app.notify_service();
create trigger notify after insert or update on service_requests for each row execute function app.notify_service();
create trigger notify after insert or update or delete on dining_tables for each row execute function app.notify_service();

-- ---------------------------------------------------------------- RLS
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' and tablename <> 'schema_migrations' loop
    execute format('alter table %I enable row level security', t);
    execute format('alter table %I force row level security', t);
    execute format('create policy platform on %I using (app.is_platform()) with check (app.is_platform())', t);
  end loop;

  -- Il ristoratore legge e scrive solo le proprie righe.
  foreach t in array array['categories','items','menu_versions','dining_tables','qr_codes','table_sessions',
    'order_counters','orders','order_items','service_requests','menu_events','tickets','ticket_messages','devices','ai_usage'] loop
    execute format('create policy tenant on %I using (app.scope() = ''tenant'' and restaurant_id = app.rid())
      with check (app.scope() = ''tenant'' and restaurant_id = app.rid())', t);
  end loop;

  -- Cucina e sala: solo ciò che serve al servizio.
  foreach t in array array['dining_tables','table_sessions','orders','service_requests'] loop
    execute format('create policy device on %I using (app.scope() = ''device'' and restaurant_id = app.rid())
      with check (app.scope() = ''device'' and restaurant_id = app.rid())', t);
  end loop;
  create policy device on order_items for select using (app.scope() = 'device' and restaurant_id = app.rid());

  -- Cliente al tavolo.
  foreach t in array array['menu_versions','items','order_items','orders','table_sessions','service_requests','dining_tables'] loop
    execute format('create policy guest_read on %I for select using (app.scope() = ''public'' and restaurant_id = app.rid())', t);
  end loop;
  foreach t in array array['orders','order_items','table_sessions','service_requests','menu_events'] loop
    execute format('create policy guest_insert on %I for insert with check (app.scope() = ''public'' and restaurant_id = app.rid())', t);
  end loop;
  create policy guest_update on dining_tables for update using (app.scope() = 'public' and restaurant_id = app.rid())
    with check (app.scope() = 'public' and restaurant_id = app.rid());
  create policy guest_all on order_counters using (app.scope() = 'public' and restaurant_id = app.rid())
    with check (app.scope() = 'public' and restaurant_id = app.rid());
end $$;

-- Dati propri, in sola lettura o con scrittura limitata.
create policy own_read on restaurants for select using (app.scope() in ('tenant','device','public') and id = app.rid());
create policy own_write on restaurants for update using (app.scope() = 'tenant' and id = app.rid())
  with check (app.scope() = 'tenant' and id = app.rid());
create policy own_read on subscriptions for select using (app.scope() = 'tenant' and restaurant_id = app.rid());
create policy own_read on payments for select using (app.scope() = 'tenant' and restaurant_id = app.rid());
create policy own_read on users for select using (app.scope() = 'tenant' and restaurant_id = app.rid());
create policy own_read on audit_log for select using (app.scope() = 'tenant' and restaurant_id = app.rid());
create policy own_insert on audit_log for insert with check (app.scope() in ('tenant','device','public') and restaurant_id = app.rid());
create policy anyone_read on plans for select using (true);
create policy anyone_read on platform_settings for select using (true);
create policy anyone_all on rate_limits using (true) with check (true);

-- Le colonne che decidono accesso e soldi non sono modificabili dal ristoratore,
-- nemmeno se un difetto del codice lasciasse passare la richiesta.
create function app.guard_restaurant() returns trigger language plpgsql as $$
begin
  if not app.is_platform() and (
    new.status is distinct from old.status or new.slug is distinct from old.slug
    or new.is_demo is distinct from old.is_demo or new.internal_notes is distinct from old.internal_notes
    or new.deleted_at is distinct from old.deleted_at or new.suspended_reason is distinct from old.suspended_reason) then
    raise exception 'colonna riservata alla piattaforma' using errcode = '42501';
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger guard before update on restaurants for each row execute function app.guard_restaurant();

create function app.guard_table_guest() returns trigger language plpgsql as $$
begin
  if app.scope() = 'public' and (new.number, new.label, new.area, new.access_valid_from)
     is distinct from (old.number, old.label, old.area, old.access_valid_from) then
    raise exception 'il cliente può cambiare solo lo stato del tavolo' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger guard before update on dining_tables for each row execute function app.guard_table_guest();

-- ---------------------------------------------------------------- piani iniziali
insert into plans (id, name, tagline, position, setup_cents, setup_hw_cents, monthly_cents, features, limits) values
('base', 'Base', 'Il menù digitale, curato da noi.', 1, 5000, null, 1500,
 '{"multilingual":false,"allergens":false,"table_qr":false,"scan_stats":false,"featured":false,"availability":false,"ordering":false,"order_stats":false,"priority_support":false}',
 '{"menu_changes_per_month":0,"tickets":2,"tickets_period":"month","languages":1}'),
('advance', 'Advance', 'Aggiornamenti, lingue e statistiche.', 2, 8000, null, 3000,
 '{"multilingual":true,"allergens":true,"table_qr":true,"scan_stats":true,"featured":true,"availability":true,"ordering":false,"order_stats":false,"priority_support":false}',
 '{"menu_changes_per_month":2,"tickets":null,"tickets_period":"month","languages":7}'),
('premium', 'Premium', 'Ordini dal tavolo alla cucina.', 3, 30000, 50000, 6000,
 '{"multilingual":true,"allergens":true,"table_qr":true,"scan_stats":true,"featured":true,"availability":true,"ordering":true,"order_stats":true,"priority_support":true}',
 '{"menu_changes_per_month":null,"tickets":null,"tickets_period":"month","languages":7}');
