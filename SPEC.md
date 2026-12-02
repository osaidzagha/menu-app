# SPEC v1: QR Table Ordering Platform

Working title: `menu-app` (final product name TBD, not blocking).
Read this file at the start of every build session. If code and spec disagree, stop and ask before changing either.

---

## 1. Product

Multi-tenant SaaS for restaurants and cafes in Jordan. Customers scan a QR code at their table, browse the menu, build an order, and submit it. Staff receive it live on a dashboard. Venues pay a monthly subscription. The platform does **not** handle payments.

### In scope (v1)
- Dine-in table ordering via per-table QR codes. English only.
- Menu with optional categories, items, option groups (choose / extras / removals), availability toggles.
- Live staff orders board with sound alerts.
- Customer live order status page.
- "Call waiter" and "Request bill" buttons.
- Owner dashboard: menu, tables and QR cards, branding, team.
- Super-admin panel (platform owner) to create and suspend restaurants.
- One polished template, themed by logo, brand color, cover, font.

### Out of scope (v1)
Payments, pickup/drive-through/delivery, Arabic/RTL, loyalty, analytics, inventory counts, kitchen printers, bulk menu import (AI import from photo/PDF was added later by request), customer order editing after submit, multi-branch, self-serve restaurant signup, automated billing/subscription lapse.

### Roles
- `super_admin`: platform owner (you).
- `owner`: full control of one restaurant.
- `staff`: orders, requests, availability only.
- Customers: no accounts, no personal data collected.

---

## 2. Stack

- Next.js (App Router) + TypeScript (strict)
- Tailwind CSS + shadcn/ui
- Supabase: Postgres, Auth, Realtime, Storage, row-level security
- Drizzle ORM (migrations in repo)
- Hosting: Vercel + Supabase
- QR: `qrcode` package; PDF cards via `@react-pdf/renderer` or server-side HTML-to-PDF
- All UI strings live in one strings file (`/lib/strings.ts`), never hardcoded in components, so adding Arabic later is a small job.

---

## 3. Architecture rules

- Every tenant table has `restaurant_id`. Row-level security on every table.
- Customers never write to the DB directly. All customer writes go through server routes using a service role, after validation.
- Prices and totals are **always recomputed on the server** from current DB data. Never trust client prices.
- Soft-delete items, categories, option groups, choices, tables (`deleted_at`). Hard delete never, except by super_admin.
- Money: `numeric(10,3)` (JOD has 3 decimals). Display 2 decimals unless the third is non-zero.
- Time: store UTC, display in `Asia/Amman`.
- Order numbers: per restaurant, reset daily in Asia/Amman, assigned atomically in the DB (no race conditions).

---

## 4. Data model

```
restaurants
  id, name, slug (unique), logo_url, cover_url,
  brand_color, font_key, template_key,
  currency (default 'JOD'), timezone (default 'Asia/Amman'),
  is_active (platform-controlled, manual),
  ordering_paused (staff-controlled),
  created_at

profiles
  id (= auth.users.id), restaurant_id (nullable for super_admin),
  role ('super_admin'|'owner'|'staff'), name, is_active

tables
  id, restaurant_id, label, token (unique, random >= 16 chars),
  is_active, deleted_at

categories                      -- optional per restaurant
  id, restaurant_id, name, sort_order, is_active, deleted_at

items
  id, restaurant_id, category_id (NULLABLE), name, description,
  base_price, image_url, is_available, sort_order, deleted_at

option_groups                   -- reusable across items
  id, restaurant_id, name,
  type ('choose'|'extras'|'removals'),
  required, min_select, max_select, deleted_at

option_choices
  id, group_id, name, price_delta (0 for removals),
  is_available, sort_order, deleted_at

item_option_groups
  item_id, group_id, sort_order

orders
  id, restaurant_id, table_id, order_number,
  status ('new'|'preparing'|'ready'|'served'|'cancelled'),
  customer_note, total, secret (random, for status page access),
  idempotency_key (unique per table), created_at, updated_at

order_items                     -- snapshots
  id, order_id, item_id, item_name, unit_price, quantity,
  selected_options (jsonb: [{group, type, choice, price_delta}]),
  note

table_requests
  id, restaurant_id, table_id,
  type ('waiter'|'bill'),
  status ('open'|'done'), created_at, resolved_at
```

Constraints and indexes:
- Unique open request per (table_id, type): customers can't spam.
- Index `orders (restaurant_id, status, created_at)`.
- `order_items` snapshot name, price, and options so later menu edits never alter past orders.

---

## 5. Menu behavior

### Categories
- Optional. `category_id` nullable.
- No categories: flat list, tab bar hidden.
- One category: tab bar hidden, category name shown as heading.
- Uncategorized items alongside categories: shown in an auto "Menu" section first.
- 15+ categories: horizontally scrolling tab bar, scroll-spy highlight.
- Inactive or empty categories: hidden from customers, visible to owner.
- Items in a sold-out category show "Sold out"; the category stays visible.

### Option groups
- `choose`: pick N within min/max (typically required, exactly 1). May change price.
- `extras`: optional add-ons, adds `price_delta`.
- `removals`: "No onions", "No ice"; price always 0.
- Groups are reusable across items. Owner manages everything: create, edit, reorder, required/optional, min/max, prices, per-choice availability.
- If all choices of a required group are unavailable, the item shows as unavailable.
- Per-item free-text note, max 140 chars.

### Items
- Price 0 allowed. Image optional; the card layout must look good with all, some, or no images.
- Names and descriptions clamp to 2 lines on cards, full text in the item sheet.
- Prices are tax-included as entered by the owner. No tax or service charge calculation.
- Item price = `base_price` + sum of chosen `price_delta`.

---

## 6. Order flow

### Submit (server route, in this order)
1. Validate table token; table active; restaurant `is_active` and not `ordering_paused`.
2. Validate each item exists, is available, belongs to the restaurant.
3. Validate each option selection against group rules (min/max/required, choice available).
4. Enforce limits: qty per line 1-20, max 50 items per order, note <= 140 chars, cart not empty.
5. Recompute all prices and the total from the DB. If it differs from what the client showed, return the new total and require confirmation.
6. Rate limit: per table token and per IP (default 5 orders per 10 minutes).
7. Check idempotency key; if it exists, return the original order.
8. Insert order and order_items atomically; assign order number.

### Status
`new -> preparing -> ready -> served`, plus `cancelled`. Orders go straight to `new` (no accept step). Status changes use compare-and-set (`UPDATE ... WHERE status = expected`); on conflict the client refetches. One-step undo for 10 seconds after a status change.

### Cancel
Staff may cancel any non-served order, with confirm. Customers cannot cancel or edit in v1.

### Multiple orders per table
Allowed. Each is a separate order. The board groups by table.

### Re-scan
If the browser has an active order for that table, scanning shows "You have an active order" with a link, plus a button to order more.

---

## 7. Table requests (call waiter / request bill)

- Customer menu has two persistent buttons: "Call waiter", "Request bill".
- Creates a `table_requests` row. One open request per (table, type); pressing again shows "Already requested".
- Appears on the staff board as a distinct card (table number, type, time waiting) with its own sound, and a "Done" button.
- Customer sees confirmation ("Waiter is on the way") and the button shows its requested state until resolved.
- Same rate limiting as orders.

---

## 8. Routes

### Customer
- `/r/{slug}/{table_token}`: menu
- `/r/{slug}/{table_token}/cart`: cart and submit
- `/o/{order_id}?s={secret}`: live order status

### Dashboard (auth required)
- `/login`
- `/dashboard/orders`: live board incl. table requests (owner, staff)
- `/dashboard/availability`: item and choice toggles (owner, staff)
- `/dashboard/menu`: categories, items, option groups (owner)
- `/dashboard/tables`: tables, QR cards (owner)
- `/dashboard/branding`: logo, color, font, cover, preview (owner)
- `/dashboard/team`: staff accounts (owner)

### Admin (super_admin only)
- `/admin/restaurants`: create restaurant and owner account, edit, activate/deactivate (manual subscription control)

---

## 9. Screens

### Customer menu
- Sticky header: logo, "Table N".
- Category tabs (when applicable), search.
- Item cards: image, name, price, "Sold out" badge.
- Tap item -> bottom sheet: option groups, quantity, note, "Add to order".
- Persistent "Call waiter" and "Request bill".
- Floating cart bar: item count, total, "Review order".
- States: ordering paused banner, restaurant unavailable page, invalid/expired link page.

### Cart
Line items with edit/remove, order note, total (with "Payment is handled at the venue"), "Place order". Price-changed confirmation.

### Order status
Big order number, table, live steps (Received, Preparing, Ready, Served), cancelled state, "Order more".

### Orders board (tablet and phone)
- Columns on tablet (New, Preparing, Ready); tabbed single list on phone.
- Order card: number, table, items with options (removals in bold, e.g. **NO onions**), notes, time elapsed (amber, then red when late).
- Table request cards.
- Actions: Start preparing, Mark ready, Mark served, Cancel, Done (requests).
- Looping alert sound until acknowledged; mandatory "Tap to start" step to unlock audio; warning banner if sound is off.
- Screen Wake Lock while open.
- "Reconnecting..." banner on realtime drop; full refetch on reconnect.
- "Pause ordering" switch.

### Availability
Searchable list grouped by category, one-tap switches for items and option choices.

### Menu manager
CRUD with drag-to-reorder, duplicate item, image upload (type and size limits, auto-resize and compress, strip metadata), option group editor with reuse.

### Tables and QR cards
- Owner enters a number of tables; system generates tables and tokens.
- Per-table card: logo, brand color, "Scan to order", table number, QR. PDF (A6 per card) and PNG download.
- QR error correction M or higher, large quiet zone.
- Disable a table or regenerate its token (old QR stops working).
- Acceptance test: scan every card design on a real iPhone and Android before use.

### Branding
Logo, cover, brand color, font from an approved list (3-4). Text color auto-computed with enforced minimum contrast. Live preview.

---

## 10. Templates

- Ship exactly **one** template in v1 and polish it until it is excellent.
- Must look good with: all images, no images, long names, 1 category, 15+ categories, no categories.
- Further templates only after the first pilot.
- "Custom design" tier later = new template written by you, same backend.

---

## 11. Security

- RLS on every table scoped by the user's `restaurant_id`; `super_admin` bypass explicit and audited.
- Order status page access requires `order_id` + `secret`.
- Image uploads: whitelist types, size cap, server-side processing.
- No customer personal data stored.
- Rate limits on order and request endpoints.
- Secrets only in environment variables; never in the client bundle.
- Supabase backups enabled; check plan coverage before pilot.

---

## 12. Build phases

1. **Foundation:** repo, Supabase project, schema + migrations, auth, roles, RLS, seed data, `strings.ts`.
2. **Menu manager:** categories (optional), items, images, option groups, availability.
3. **Customer ordering:** menu page, option sheet, cart, validated order route with rate limiting and idempotency.
4. **Orders board + status page:** realtime, sound, wake lock, status transitions, cancel, undo, table requests.
5. **Tables + QR cards + branding:** tokens, PDF cards, theming, template 1.
6. **Admin panel:** create restaurants and owner accounts, activate/deactivate.
7. **Polish:** loading, empty, and error states, slow-network testing, reconnect handling, accessibility, performance on low-end phones.
8. **Pilot:** one real venue, 1-2 months.

Definition of done per phase: works on a real phone, RLS verified with a second test restaurant (tenant A can never read tenant B), edge cases for that phase from this spec tested.

---

## 13. Open items (not blocking)

- Product name and domain
- Subscription price (decide after pilot)
- First pilot venue
- Arabic support (post-pilot, based on feedback)
