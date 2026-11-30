-- Phase 3: rate limiting and atomic order creation. Backend (service role) only.

create table public.rate_limits (
  key text primary key,
  window_start timestamptz not null default now(),
  count int not null default 0
);
alter table public.rate_limits enable row level security; -- no policies: backend only

-- Fixed-window counter. Returns true while the caller is within the limit.
create function public.hit_rate_limit(p_key text, p_limit int, p_window_seconds int)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare c int;
begin
  insert into public.rate_limits as r (key, window_start, count)
  values (p_key, now(), 1)
  on conflict (key) do update set
    count = case when r.window_start < now() - make_interval(secs => p_window_seconds) then 1 else r.count + 1 end,
    window_start = case when r.window_start < now() - make_interval(secs => p_window_seconds) then now() else r.window_start end
  returning r.count into c;
  return c <= p_limit;
end $$;

-- Inserts an order and its lines in one transaction. Idempotent per (table, key).
create function public.create_order(
  p_restaurant uuid, p_table uuid, p_key text, p_note text, p_total numeric, p_lines jsonb
) returns table (order_id uuid, order_secret text, order_number int)
language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  begin
    insert into public.orders (restaurant_id, table_id, idempotency_key, customer_note, total)
    values (p_restaurant, p_table, p_key, nullif(p_note, ''), p_total)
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

revoke execute on function public.hit_rate_limit(text, int, int) from public, anon, authenticated;
revoke execute on function public.create_order(uuid, uuid, text, text, numeric, jsonb) from public, anon, authenticated;
grant execute on function public.hit_rate_limit(text, int, int) to service_role;
grant execute on function public.create_order(uuid, uuid, text, text, numeric, jsonb) to service_role;
