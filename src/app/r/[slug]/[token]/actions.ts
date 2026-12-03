"use server";

import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCustomerContext } from "@/lib/customer/data";
import { priceLines, type OrderLineInput } from "@/lib/customer/order";

export type PlaceOrderInput = {
  slug: string;
  token: string;
  key: string;
  note: string;
  expectedTotal: number; // fils the customer saw
  lines: OrderLineInput[];
};

export type PlaceOrderResult =
  | { ok: true; orderId: string; secret: string; number: number }
  | { ok: false; error: "paused" | "closed" | "invalid" | "tooMany" | "limits" | "generic" }
  | { ok: false; error: "unavailable"; names: string[]; invalidIndexes: number[] }
  | { ok: false; error: "priceChanged"; total: number; unitPrices: number[] };

// Public endpoint: nothing from the client is trusted except the table token and the choices.
export async function placeOrder(input: PlaceOrderInput): Promise<PlaceOrderResult> {
  if (
    !input ||
    typeof input.slug !== "string" ||
    typeof input.token !== "string" ||
    typeof input.key !== "string" ||
    input.key.length < 8 ||
    input.key.length > 100 ||
    typeof input.note !== "string" ||
    input.note.length > 140 ||
    !Number.isInteger(input.expectedTotal)
  ) {
    return { ok: false, error: "invalid" };
  }

  // 1. Table token, table active, restaurant active, ordering not paused.
  const ctx = await getCustomerContext(input.slug, input.token);
  if (ctx.state !== "ok") return { ok: false, error: "closed" };
  if (ctx.restaurant.paused) return { ok: false, error: "paused" };

  // 2-5. Items, options, limits; recompute prices from the database.
  const priced = await priceLines(ctx.restaurant.id, input.lines);
  if (!priced.ok) {
    if (priced.reason === "unavailable") {
      return { ok: false, error: "unavailable", names: priced.names, invalidIndexes: priced.invalidIndexes };
    }
    return { ok: false, error: priced.reason };
  }
  if (priced.total !== input.expectedTotal) {
    return { ok: false, error: "priceChanged", total: priced.total, unitPrices: priced.lines.map((l) => l.unit) };
  }

  const admin = createAdminClient();

  // Retries of the same submission return the original order and do not use up the rate limit.
  const { data: existing } = await admin
    .from("orders")
    .select("id, secret, order_number")
    .eq("table_id", ctx.table.id)
    .eq("idempotency_key", input.key)
    .maybeSingle();
  if (existing) return { ok: true, orderId: existing.id, secret: existing.secret, number: existing.order_number };

  // 6. Rate limit: 5 orders per table per 10 minutes. The IP limit is loose because a whole
  // restaurant shares one wifi address.
  const h = await headers();
  const ip = (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "unknown").trim();
  const [byTable, byIp] = await Promise.all([
    admin.rpc("hit_rate_limit", { p_key: `order:table:${ctx.table.id}`, p_limit: 5, p_window_seconds: 600 }),
    admin.rpc("hit_rate_limit", { p_key: `order:ip:${ip}`, p_limit: 100, p_window_seconds: 600 }),
  ]);
  if (byTable.error || byIp.error) return { ok: false, error: "generic" };
  if (!byTable.data || !byIp.data) return { ok: false, error: "tooMany" };

  // 7-8. Atomic insert, idempotent per (table, key).
  const { data, error } = await admin.rpc("create_order", {
    p_restaurant: ctx.restaurant.id,
    p_table: ctx.table.id,
    p_key: input.key,
    p_note: input.note.trim(),
    p_status: ctx.restaurant.payFirst ? "awaiting_payment" : "new",
    p_total: (priced.total / 1000).toFixed(3),
    p_lines: priced.lines.map((l) => ({
      item_id: l.itemId,
      item_name: l.itemName,
      unit_price: (l.unit / 1000).toFixed(3),
      quantity: l.qty,
      // Stored in JOD like every other money column.
      selected_options: l.options.map((o) => ({ ...o, price_delta: o.price_delta / 1000 })),
      note: l.note,
    })),
  });
  const row = Array.isArray(data) ? data[0] : data;
  if (error || !row) return { ok: false, error: "generic" };
  return { ok: true, orderId: row.order_id, secret: row.order_secret, number: row.order_number };
}
