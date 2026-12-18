-- Apply after supabase/schema.sql on a database that was created before
-- customer accounts. Safe to run once. New installs already include these
-- columns and the cancelled status in schema.sql.

alter type public.order_status add value if not exists 'cancelled';

alter table public.orders
  add column if not exists customer_user_id uuid;

create index if not exists orders_customer_user_id_idx
  on public.orders (customer_user_id);
