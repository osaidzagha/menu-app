"use server";

import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCustomerContext } from "@/lib/customer/data";

type RequestType = "waiter" | "bill";
export type RequestResult = { ok: true } | { ok: false; error: "already" | "limit" | "closed" | "generic" };

const isType = (v: unknown): v is RequestType => v === "waiter" || v === "bill";

// Public endpoint: validated by table token, rate limited like orders.
export async function requestService(slug: string, token: string, type: RequestType): Promise<RequestResult> {
  if (!isType(type)) return { ok: false, error: "generic" };
  const ctx = await getCustomerContext(slug, token);
  if (ctx.state !== "ok") return { ok: false, error: "closed" };

  const admin = createAdminClient();
  const h = await headers();
  const ip = (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "unknown").trim();
  const [byTable, byIp] = await Promise.all([
    admin.rpc("hit_rate_limit", { p_key: `request:table:${ctx.table.id}`, p_limit: 5, p_window_seconds: 600 }),
    admin.rpc("hit_rate_limit", { p_key: `request:ip:${ip}`, p_limit: 100, p_window_seconds: 600 }),
  ]);
  if (byTable.error || byIp.error) return { ok: false, error: "generic" };
  if (!byTable.data || !byIp.data) return { ok: false, error: "limit" };

  const { error } = await admin
    .from("table_requests")
    .insert({ restaurant_id: ctx.restaurant.id, table_id: ctx.table.id, type });
  if (error) return error.code === "23505" ? { ok: false, error: "already" } : { ok: false, error: "generic" };
  return { ok: true };
}

export async function getOpenRequests(slug: string, token: string): Promise<RequestType[]> {
  const ctx = await getCustomerContext(slug, token);
  if (ctx.state !== "ok") return [];
  const { data } = await createAdminClient()
    .from("table_requests")
    .select("type")
    .eq("table_id", ctx.table.id)
    .eq("status", "open");
  return (data ?? []).map((r) => r.type as RequestType);
}
