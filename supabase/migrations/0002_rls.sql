-- Helper functions (security definer avoids RLS recursion on profiles)
create function public.current_user_role() returns public.user_role
language sql stable security definer set search_path = '' as $$
  select p.role from public.profiles p where p.id = (select auth.uid()) and p.is_active
$$;

create function public.current_restaurant_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select p.restaurant_id from public.profiles p where p.id = (select auth.uid()) and p.is_active
$$;

create function public.is_super_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.current_user_role() = 'super_admin', false)
$$;

create function public.is_owner_of(r uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.current_user_role() = 'owner' and public.current_restaurant_id() = r, false)
$$;

create function public.is_member_of(r uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    public.current_user_role() in ('owner', 'staff') and public.current_restaurant_id() = r,
    false)
$$;

revoke execute on function
  public.current_user_role(), public.current_restaurant_id(), public.is_super_admin(),
  public.is_owner_of(uuid), public.is_member_of(uuid)
  from public, anon;
grant execute on function
  public.current_user_role(), public.current_restaurant_id(), public.is_super_admin(),
  public.is_owner_of(uuid), public.is_member_of(uuid)
  to authenticated;

-- Trigger functions are not callable as RPC
revoke execute on function
  public.set_updated_at(), public.check_choice_price(), public.assign_order_number(),
  public.resolve_request()
  from public, anon, authenticated;

-- Table privileges: anon gets nothing; authenticated is limited and further filtered by RLS
revoke all on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;

grant select on public.restaurants, public.profiles, public.tables, public.categories,
  public.items, public.option_groups, public.option_choices, public.item_option_groups,
  public.orders, public.order_items, public.table_requests to authenticated;
grant insert on public.tables, public.categories, public.items, public.option_groups,
  public.option_choices, public.item_option_groups to authenticated;
grant update on public.restaurants, public.profiles, public.tables, public.categories,
  public.items, public.option_groups, public.option_choices, public.orders,
  public.table_requests to authenticated;
grant delete on public.item_option_groups to authenticated;

-- Enable RLS everywhere (order_counters has no policies: backend only)
alter table public.restaurants enable row level security;
alter table public.profiles enable row level security;
alter table public.order_counters enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.table_requests enable row level security;

-- restaurants
create policy restaurants_select on public.restaurants for select to authenticated
  using (id = (select public.current_restaurant_id()) or (select public.is_super_admin()));
create policy restaurants_update on public.restaurants for update to authenticated
  using (public.is_member_of(id)) with check (public.is_member_of(id));

-- profiles
create policy profiles_select on public.profiles for select to authenticated
  using (
    id = (select auth.uid())
    or public.is_owner_of(restaurant_id)
    or (select public.is_super_admin())
  );
create policy profiles_update on public.profiles for update to authenticated
  using (public.is_owner_of(restaurant_id) and role = 'staff')
  with check (public.is_owner_of(restaurant_id) and role = 'staff');

-- menu tables, tables: members read, owner writes (staff may update items/choices; limited by trigger)
do $$
declare t text;
begin
  foreach t in array array['categories','items','option_groups','option_choices','item_option_groups','tables'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy %I on public.%I for select to authenticated
         using (restaurant_id = (select public.current_restaurant_id()) or (select public.is_super_admin()))',
      t || '_select', t);
    execute format(
      'create policy %I on public.%I for insert to authenticated
         with check (public.is_owner_of(restaurant_id))',
      t || '_insert', t);
    if t in ('items', 'option_choices') then
      execute format(
        'create policy %I on public.%I for update to authenticated
           using (public.is_member_of(restaurant_id)) with check (public.is_member_of(restaurant_id))',
        t || '_update', t);
    elsif t <> 'item_option_groups' then
      execute format(
        'create policy %I on public.%I for update to authenticated
           using (public.is_owner_of(restaurant_id)) with check (public.is_owner_of(restaurant_id))',
        t || '_update', t);
    end if;
  end loop;
end $$;
create policy item_option_groups_delete on public.item_option_groups for delete to authenticated
  using (public.is_owner_of(restaurant_id));

-- orders, order_items, table_requests: members read; members update status only (trigger-enforced)
create policy orders_select on public.orders for select to authenticated
  using (restaurant_id = (select public.current_restaurant_id()) or (select public.is_super_admin()));
create policy orders_update on public.orders for update to authenticated
  using (public.is_member_of(restaurant_id)) with check (public.is_member_of(restaurant_id));
create policy order_items_select on public.order_items for select to authenticated
  using (restaurant_id = (select public.current_restaurant_id()) or (select public.is_super_admin()));
create policy table_requests_select on public.table_requests for select to authenticated
  using (restaurant_id = (select public.current_restaurant_id()) or (select public.is_super_admin()));
create policy table_requests_update on public.table_requests for update to authenticated
  using (public.is_member_of(restaurant_id)) with check (public.is_member_of(restaurant_id));

-- Column-level guards for signed-in users (backend/service role has no auth.uid() and is exempt)
create function public.guard_restaurant_update() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r public.user_role; allowed text[];
begin
  if (select auth.uid()) is null then return new; end if;
  r := public.current_user_role();
  if r = 'super_admin' then return new; end if;
  if r = 'owner' then
    allowed := array['name','logo_url','cover_url','brand_color','font_key','template_key','ordering_paused','updated_at'];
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
create trigger restaurants_guard before update on public.restaurants
  for each row execute function public.guard_restaurant_update();

create function public.guard_availability_update() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r public.user_role; allowed text[] := array['is_available','updated_at'];
begin
  if (select auth.uid()) is null then return new; end if;
  r := public.current_user_role();
  if r in ('owner', 'super_admin') then return new; end if;
  if r = 'staff' and (to_jsonb(new) - allowed) is not distinct from (to_jsonb(old) - allowed) then
    return new;
  end if;
  raise exception 'Staff can only change availability';
end $$;
create trigger items_guard before update on public.items
  for each row execute function public.guard_availability_update();
create trigger option_choices_guard before update on public.option_choices
  for each row execute function public.guard_availability_update();

create function public.guard_status_update() returns trigger
language plpgsql security definer set search_path = '' as $$
declare allowed text[];
begin
  if (select auth.uid()) is null then return new; end if;
  if tg_table_name = 'orders' then
    allowed := array['status','updated_at'];
  else
    allowed := array['status','resolved_at'];
  end if;
  if (to_jsonb(new) - allowed) is distinct from (to_jsonb(old) - allowed) then
    raise exception 'Only the status can be changed';
  end if;
  return new;
end $$;
create trigger orders_guard before update on public.orders
  for each row execute function public.guard_status_update();
create trigger table_requests_guard before update on public.table_requests
  for each row execute function public.guard_status_update();

revoke execute on function
  public.guard_restaurant_update(), public.guard_availability_update(), public.guard_status_update()
  from public, anon, authenticated;

-- Realtime for the staff board
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.orders, public.table_requests;
  end if;
end $$;
