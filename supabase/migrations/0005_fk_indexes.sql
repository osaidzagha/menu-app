create index if not exists item_option_groups_item_idx on public.item_option_groups (item_id, restaurant_id);
create index if not exists option_choices_restaurant_idx on public.option_choices (restaurant_id);
create index if not exists order_items_restaurant_idx on public.order_items (restaurant_id);
