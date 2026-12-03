-- Per-restaurant payment mode: false = pay after eating, true = pay at the counter first.
alter table public.restaurants add column if not exists pay_first boolean not null default false;

-- Owners may change the payment mode (and nothing new beyond it).
create or replace function public.guard_restaurant_update() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r public.user_role; allowed text[];
begin
  if (select auth.uid()) is null then return new; end if;
  r := public.current_user_role();
  if r = 'super_admin' then return new; end if;
  if r = 'owner' then
    allowed := array['name','logo_url','cover_url','brand_color','font_key','template_key','ordering_paused','pay_first','updated_at'];
  elsif r = 'staff' then
    allowed := array['ordering_paused','updated_at'];
  else
    raise exception 'Not allowed';
  end if;
  if (to_jsonb(new) - allowed) is distinct from (to_jsonb(old) - allowed) then
    raise exception 'You can not change these restaurant fields';
  end if;
  return new;
end $$;

-- create_order gains the starting status (new, or awaiting_payment for pay-first restaurants).
drop function if exists public.create_order(uuid, uuid, text, text, numeric, jsonb);
create function public.create_order(
  p_restaurant uuid, p_table uuid, p_key text, p_note text, p_total numeric, p_lines jsonb,
  p_status public.order_status default 'new'
) returns table (order_id uuid, order_secret text, order_number int)
language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  begin
    insert into public.orders (restaurant_id, table_id, idempotency_key, customer_note, total, status)
    values (p_restaurant, p_table, p_key, nullif(p_note, ''), p_total, p_status)
    returning * into o;
  exception when unique_violation then
    select * into o from public.orders
    where table_id = p_table and idempotency_key = p_key and restaurant_id = p_restaurant;
    if not found then raise; end if;
    return query select o.id, o.secret, o.order_number;
    return;
  end;

  insert into public.order_items (order_id, restaurant_id, item_id, item_name, unit_price, quantity, selected_options, note)
  select o.id, p_restaurant, (l->>'item_id')::uuid, l->>'item_name', (l->>'unit_price')::numeric,
         (l->>'quantity')::int, coalesce(l->'selected_options', '[]'::jsonb), nullif(l->>'note', '')
  from jsonb_array_elements(p_lines) l;

  return query select o.id, o.secret, o.order_number;
end $$;
revoke execute on function public.create_order(uuid, uuid, text, text, numeric, jsonb, public.order_status) from public, anon, authenticated;
grant execute on function public.create_order(uuid, uuid, text, text, numeric, jsonb, public.order_status) to service_role;

-- Unpaid orders cancel themselves after 15 minutes.
create or replace function public.expire_unpaid_orders() returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  update public.orders set status = 'cancelled'
  where status = 'awaiting_payment' and created_at < now() - interval '15 minutes';
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.expire_unpaid_orders() from public, anon, authenticated;
grant execute on function public.expire_unpaid_orders() to service_role;

-- Run it every minute when pg_cron is available; the app also calls it as a fallback.
do $$
begin
  create extension if not exists pg_cron;
  perform cron.schedule('expire-unpaid-orders', '* * * * *', 'select public.expire_unpaid_orders()');
exception when others then
  raise notice 'pg_cron not available: %', sqlerrm;
end $$;
