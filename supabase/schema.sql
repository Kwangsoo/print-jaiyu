-- Jaiyu Printing Shop schema.
-- Run in the Supabase SQL editor, or with the Supabase CLI against this project.
-- API keys: use the publishable key (sb_publishable_...) and a secret key
-- (sb_secret_...). The legacy anon and service_role API keys are deprecated.
-- Grants below still name the Postgres roles anon and service_role. A
-- publishable key acts as anon. A secret key acts as service_role and
-- bypasses row level security.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------

create type public.product_category as enum (
  'business_cards',
  'flyers',
  'banners',
  'apparel',
  'booklets'
);

create type public.order_status as enum (
  'received',
  'file_check',
  'in_production',
  'quality_check',
  'ready_or_shipped',
  'completed',
  'cancelled'
);

-- ---------------------------------------------------------------------------
-- products
-- options_json shape:
-- {
--   "sku": "BC-STD",
--   "paper_stocks": [{ "id": "14pt-silk", "label": "14pt silk", "price_delta": 0 }],
--   "sizes":        [{ "id": "us-standard", "label": "3.5 × 2 in", "price_delta": 0 }],
--   "finishes":     [{ "id": "matte", "label": "Matte", "price_delta": 0 }],
--   "quantities":   [{ "quantity": 100, "price": 45.00 }],
--   "print":        { "colors": [], "sizes": [], "papers": [], "finishing": [], "quantityTiers": [], "turnarounds": [] }
-- }
-- `print` is the offset specification from /admin/products. The four lists are the
-- storefront projection of that specification. No extra columns are required.
-- ---------------------------------------------------------------------------

create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null,
  category public.product_category not null,
  description text not null default '',
  base_price numeric(10, 2) not null,
  turnaround_days integer not null,
  options_json jsonb not null default '{}'::jsonb,
  image_url text,
  is_active boolean not null default true,
  constraint products_slug_unique unique (slug),
  constraint products_slug_format check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  constraint products_base_price_nonnegative check (base_price >= 0),
  constraint products_turnaround_nonnegative check (turnaround_days >= 0),
  constraint products_options_json_object check (jsonb_typeof(options_json) = 'object')
);

create index products_category_active_idx
  on public.products (category)
  where is_active;

-- ---------------------------------------------------------------------------
-- orders
-- order_code is assigned on insert when omitted: JY-2026-0001.
-- The numeric sequence does not reset each year, so codes stay unique.
-- artwork_url stores object paths inside the private "artwork" bucket,
-- not a public URL. One path, or a JSON array of paths.
-- Example: ["orders/<order_id>/01-card-front.pdf"]
-- ---------------------------------------------------------------------------

create sequence public.order_code_seq;

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_code text not null,
  customer_name text not null,
  customer_email text not null,
  customer_user_id uuid,
  customer_phone text,
  product_id uuid not null references public.products (id) on delete restrict,
  selected_options_json jsonb not null default '{}'::jsonb,
  quantity integer not null,
  total_price numeric(10, 2) not null,
  artwork_url text,
  notes text,
  status public.order_status not null default 'received',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint orders_order_code_unique unique (order_code),
  constraint orders_order_code_format check (order_code ~ '^JY-[0-9]{4}-[0-9]{4,}$'),
  constraint orders_email_format check (customer_email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  constraint orders_quantity_positive check (quantity > 0),
  constraint orders_total_price_nonnegative check (total_price >= 0),
  constraint orders_selected_options_json_object check (jsonb_typeof(selected_options_json) = 'object')
);

create index orders_status_created_idx on public.orders (status, created_at desc);
create index orders_customer_email_idx on public.orders (customer_email);
create index orders_customer_user_id_idx on public.orders (customer_user_id);
create index orders_product_id_idx on public.orders (product_id);

create table public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  status public.order_status not null,
  note text,
  changed_at timestamptz not null default now()
);

create index order_status_history_order_id_idx
  on public.order_status_history (order_id, changed_at);

-- ---------------------------------------------------------------------------
-- Order code, timestamps, and status history
-- To attach a note to the history row written by a status change, set this
-- in the same transaction before the update:
--   select set_config('app.order_status_note', 'Bleed was missing', true);
-- ---------------------------------------------------------------------------

create function public.assign_order_code()
returns trigger
language plpgsql
as $$
begin
  if new.order_code is null or btrim(new.order_code) = '' then
    new.order_code :=
      'JY-' || to_char(now() at time zone 'utc', 'YYYY') || '-' ||
      lpad(nextval('public.order_code_seq')::text, 4, '0');
  end if;

  return new;
end;
$$;

create trigger orders_assign_order_code
  before insert on public.orders
  for each row
  execute function public.assign_order_code();

create function public.touch_order_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger orders_touch_updated_at
  before update on public.orders
  for each row
  execute function public.touch_order_updated_at();

create function public.record_order_status_history()
returns trigger
language plpgsql
as $$
declare
  status_note text := nullif(btrim(current_setting('app.order_status_note', true)), '');
begin
  if tg_op = 'INSERT' then
    insert into public.order_status_history (order_id, status, note)
    values (new.id, new.status, coalesce(status_note, 'Order received'));
  elsif new.status is distinct from old.status then
    insert into public.order_status_history (order_id, status, note)
    values (new.id, new.status, status_note);
  end if;

  return new;
end;
$$;

create trigger orders_record_status_history
  after insert or update of status on public.orders
  for each row
  execute function public.record_order_status_history();

-- ---------------------------------------------------------------------------
-- Access
-- The publishable key can read active products only.
-- Orders hold customer details and file paths, so that key cannot read or
-- write them. Place orders and change status from the server with a secret key.
-- ---------------------------------------------------------------------------

alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_status_history enable row level security;

create policy products_public_read_active
  on public.products
  for select
  to anon, authenticated
  using (is_active);

grant select on public.products to anon, authenticated;
grant select, insert, update, delete on public.products to service_role;
grant select, insert, update, delete on public.orders to service_role;
grant select, insert, update, delete on public.order_status_history to service_role;
grant usage, select on sequence public.order_code_seq to service_role;

-- Shop settings are one JSON document. The server reads and writes it with
-- the secret key. Run supabase/settings.sql on a database created before
-- this table existed.
create table if not exists public.shop_settings (
  id text primary key,
  config jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by text not null default '',
  constraint shop_settings_id_default check (id = 'default'),
  constraint shop_settings_config_object check (jsonb_typeof(config) = 'object')
);

alter table public.shop_settings enable row level security;

grant select, insert, update, delete on public.shop_settings to service_role;

-- ---------------------------------------------------------------------------
-- Storage: private bucket for customer print artwork
-- Allowed: PDF, PNG, JPG, AI, EPS.
-- See supabase/storage.md for the dashboard steps and the upload flow.
-- Signed upload URLs created with a secret key do not need an insert
-- policy. Do not add a public read policy.
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'artwork',
  'artwork',
  false,
  52428800,
  array[
    'application/pdf',
    'image/png',
    'image/jpeg',
    'application/postscript',
    'application/illustrator',
    'application/vnd.adobe.illustrator',
    'image/x-eps',
    'application/eps'
  ]
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
