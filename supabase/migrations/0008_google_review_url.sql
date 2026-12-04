alter table public.restaurants add column if not exists google_review_url text;

create or replace function public.guard_restaurant_update()
returns trigger language plpgsql security definer set search_path to '' as $function$
declare r public.user_role; allowed text[];
begin
  if (select auth.uid()) is null then return new; end if;
  r := public.current_user_role();
  if r = 'super_admin' then return new; end if;
  if r = 'owner' then
    allowed := array['name','logo_url','cover_url','brand_color','font_key','template_key','ordering_paused','pay_first','google_review_url','updated_at'];
  elsif r = 'staff' then
    allowed := array['ordering_paused','updated_at'];
  else
    raise exception 'Not allowed';
  end if;
  if (to_jsonb(new) - allowed) is distinct from (to_jsonb(old) - allowed) then
    raise exception 'You can not change these restaurant fields';
  end if;
  return new;
end $function$;
