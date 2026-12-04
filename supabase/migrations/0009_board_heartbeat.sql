alter table public.restaurants
  add column if not exists board_seen_at timestamptz,
  add column if not exists watch_board boolean not null default true;

-- Existing venues are demos/tests: do not block ordering for them.
update public.restaurants set watch_board = false;
