-- Enums
create type public.user_role as enum ('super_admin', 'owner', 'staff');
create type public.option_group_type as enum ('choose', 'extras', 'removals');
create type public.order_status as enum ('new', 'preparing', 'ready', 'served', 'cancelled');
create type public.request_type as enum ('waiter', 'bill');
create type public.request_status as enum ('open', 'done');

-- Shared trigger: updated_at
create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- restaurants
create table public.restaurants (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  logo_url text,
  cover_url text,
  brand_color text not null default '#111827' check (brand_color ~ '^#[0-9a-fA-F]{6}$'),
  font_key text not null default 'inter',
  template_key text not null default 'classic',
  currency text not null default 'JOD',
  timezone text not null default 'Asia/Amman',
  is_active boolean not null default true,
  ordering_paused boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger restaurants_updated_at before update on public.restaurants
  for each row execute function public.set_updated_at();

-- profiles (1:1 with auth.users)
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  restaurant_id uuid references public.restaurants (id),
  role public.user_role not null,
  name text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  check ((role = 'super_admin') = (restaurant_id is null))
);
create index profiles_restaurant_idx on public.profiles (restaurant_id);

-- tables (dining tables)
create table public.tables (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id),
  label text not null check (char_length(label) between 1 and 20),
  token text not null unique
    default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  is_active boolean not null default true,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, restaurant_id)
);
create unique index tables_label_unique
  on public.tables (restaurant_id, lower(label)) where deleted_at is null;

-- categories (optional per restaurant)
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id),
  name text not null check (char_length(name) between 1 and 80),
  sort_order int not null default 0,
  is_active boolean not null default true,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, restaurant_id)
);
create index categories_restaurant_idx on public.categories (restaurant_id, sort_order);

-- items (category optional)
create table public.items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id),
  category_id uuid,
  name text not null check (char_length(name) between 1 and 120),
  description text check (char_length(description) <= 1000),
  base_price numeric(10,3) not null check (base_price >= 0),
  image_url text,
  is_available boolean not null default true,
  sort_order int not null default 0,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, restaurant_id),
  foreign key (category_id, restaurant_id) references public.categories (id, restaurant_id)
);
create index items_restaurant_idx on public.items (restaurant_id, category_id, sort_order);
create index items_category_fk_idx on public.items (category_id, restaurant_id);
create trigger items_updated_at before update on public.items
  for each row execute function public.set_updated_at();

-- option groups (reusable across items)
create table public.option_groups (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id),
  name text not null check (char_length(name) between 1 and 80),
  type public.option_group_type not null default 'extras',
  required boolean not null default false,
  min_select int not null default 0 check (min_select >= 0),
  max_select int not null default 1 check (max_select >= 1),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, restaurant_id),
  check (max_select >= min_select),
  check (not required or min_select >= 1)
);
create index option_groups_restaurant_idx on public.option_groups (restaurant_id);

create table public.option_choices (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id),
  group_id uuid not null,
  name text not null check (char_length(name) between 1 and 80),
  price_delta numeric(10,3) not null default 0 check (price_delta >= 0),
  is_available boolean not null default true,
  sort_order int not null default 0,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, restaurant_id),
  foreign key (group_id, restaurant_id) references public.option_groups (id, restaurant_id)
);
create index option_choices_group_idx on public.option_choices (group_id, restaurant_id, sort_order);
create trigger option_choices_updated_at before update on public.option_choices
  for each row execute function public.set_updated_at();

-- removals must be free
create function public.check_choice_price() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.price_delta <> 0 and exists (
    select 1 from public.option_groups g
    where g.id = new.group_id and g.type = 'removals'
  ) then
    raise exception 'Choices in a removals group must have price_delta 0';
  end if;
  return new;
end $$;
create trigger option_choices_check_price before insert or update on public.option_choices
  for each row execute function public.check_choice_price();

create table public.item_option_groups (
  item_id uuid not null,
  group_id uuid not null,
  restaurant_id uuid not null references public.restaurants (id),
  sort_order int not null default 0,
  primary key (item_id, group_id),
  foreign key (item_id, restaurant_id) references public.items (id, restaurant_id),
  foreign key (group_id, restaurant_id) references public.option_groups (id, restaurant_id)
);
create index item_option_groups_group_idx on public.item_option_groups (group_id, restaurant_id);
create index item_option_groups_restaurant_idx on public.item_option_groups (restaurant_id);

-- per-restaurant, per-day order numbering (atomic)
create table public.order_counters (
  restaurant_id uuid not null references public.restaurants (id),
  business_date date not null,
  last_number int not null default 0,
  primary key (restaurant_id, business_date)
);

-- orders
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id),
  table_id uuid not null,
  business_date date not null,
  order_number int not null,
  status public.order_status not null default 'new',
  customer_note text check (char_length(customer_note) <= 140),
  total numeric(10,3) not null check (total >= 0),
  secret text not null
    default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  idempotency_key text not null check (char_length(idempotency_key) between 8 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, restaurant_id),
  unique (table_id, idempotency_key),
  unique (restaurant_id, business_date, order_number),
  foreign key (table_id, restaurant_id) references public.tables (id, restaurant_id)
);
create index orders_board_idx on public.orders (restaurant_id, status, created_at);
create index orders_table_idx on public.orders (table_id, restaurant_id);
create trigger orders_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

create function public.assign_order_number() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  tz text;
  d date;
  n int;
begin
  select r.timezone into tz from public.restaurants r where r.id = new.restaurant_id;
  d := (now() at time zone coalesce(tz, 'Asia/Amman'))::date;
  insert into public.order_counters as c (restaurant_id, business_date, last_number)
  values (new.restaurant_id, d, 1)
  on conflict (restaurant_id, business_date)
  do update set last_number = c.last_number + 1
  returning c.last_number into n;
  new.business_date := d;
  new.order_number := n;
  return new;
end $$;
create trigger orders_assign_number before insert on public.orders
  for each row execute function public.assign_order_number();

-- order items (snapshots)
create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null,
  restaurant_id uuid not null references public.restaurants (id),
  item_id uuid not null,
  item_name text not null,
  unit_price numeric(10,3) not null check (unit_price >= 0),
  quantity int not null check (quantity between 1 and 20),
  selected_options jsonb not null default '[]'::jsonb,
  note text check (char_length(note) <= 140),
  foreign key (order_id, restaurant_id) references public.orders (id, restaurant_id),
  foreign key (item_id, restaurant_id) references public.items (id, restaurant_id)
);
create index order_items_order_idx on public.order_items (order_id, restaurant_id);
create index order_items_item_idx on public.order_items (item_id, restaurant_id);

-- call waiter / request bill
create table public.table_requests (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id),
  table_id uuid not null,
  type public.request_type not null,
  status public.request_status not null default 'open',
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  foreign key (table_id, restaurant_id) references public.tables (id, restaurant_id)
);
create unique index table_requests_one_open
  on public.table_requests (table_id, type) where status = 'open';
create index table_requests_board_idx on public.table_requests (restaurant_id, status, created_at);
create index table_requests_table_idx on public.table_requests (table_id, restaurant_id);

create function public.resolve_request() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status = 'done' and old.status = 'open' then
    new.resolved_at := now();
  end if;
  return new;
end $$;
create trigger table_requests_resolve before update on public.table_requests
  for each row execute function public.resolve_request();
