-- Pay-first restaurants: an order waits for payment until staff confirm it.
-- (A new enum value can only be used after this migration has committed.)
alter type public.order_status add value if not exists 'awaiting_payment';
