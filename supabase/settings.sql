-- Shop settings: one JSON document, written only with the secret key.
-- Run this in the Supabase SQL editor for a database that already exists.
-- Until this table is present, /admin/settings keeps the built-in defaults
-- and cannot save.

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
