"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { makeTheme, type Theme } from "@/lib/branding";

export type OrderStatusData = {
  number: number;
  status: "new" | "preparing" | "ready" | "served" | "cancelled";
  table: string;
  total: string;
  orderMoreUrl: string;
  theme: Theme;
} | null;

// Public: access requires order id + secret.
export async function getOrderStatus(id: string, secret: string): Promise<OrderStatusData> {
  if (!/^[0-9a-f-]{36}$/i.test(id) || !/^[0-9a-f]{64}$/.test(secret)) return null;
  const admin = createAdminClient();
  const { data: order } = await admin
    .from("orders")
    .select("order_number, status, total, secret, restaurant_id, table_id")
    .eq("id", id)
    .maybeSingle();
  if (!order || order.secret !== secret) return null;
  const [{ data: table }, { data: restaurant }] = await Promise.all([
    admin.from("tables").select("label, token").eq("id", order.table_id).maybeSingle(),
    admin.from("restaurants").select("slug, brand_color, font_key").eq("id", order.restaurant_id).maybeSingle(),
  ]);
  return {
    number: order.order_number,
    status: order.status,
    table: table?.label ?? "",
    total: Number(order.total).toFixed(3),
    orderMoreUrl: restaurant && table ? `/r/${restaurant.slug}/${table.token}` : "/",
    theme: makeTheme(restaurant?.brand_color ?? "", restaurant?.font_key ?? ""),
  };
}
