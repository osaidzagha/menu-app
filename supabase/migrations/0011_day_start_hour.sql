alter table public.restaurants
  add column if not exists day_start_hour smallint not null default 0 check (day_start_hour between 0 and 11);
-- guard_restaurant_update now also lets owners change day_start_hour (see applied migration).
