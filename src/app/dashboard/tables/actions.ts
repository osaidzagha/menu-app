"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { strings } from "@/lib/strings";

const PATH = "/dashboard/tables";
const t = strings.tables;

export type TableFormState = { error?: string } | undefined;

// 128 bits of randomness, URL-safe, short enough for a clean QR code.
const newToken = () => randomBytes(16).toString("base64url");

async function ownerContext() {
  const session = await requireSession(["owner"]);
  if (!session.restaurant) throw new Error("Owner without restaurant");
  return { restaurantId: session.restaurant.id, supabase: await createClient() };
}

export async function addTables(_prev: TableFormState, formData: FormData): Promise<TableFormState> {
  const { restaurantId, supabase } = await ownerContext();
  const count = Number.parseInt(String(formData.get("count") ?? ""), 10);
  if (!Number.isInteger(count) || count < 1 || count > 100) return { error: t.errors.count };

  const { data: existing } = await supabase
    .from("tables")
    .select("label")
    .eq("restaurant_id", restaurantId)
    .is("deleted_at", null);
  const taken = new Set((existing ?? []).map((r) => r.label.toLowerCase()));
  const highest = Math.max(0, ...(existing ?? []).map((r) => (/^\d+$/.test(r.label) ? Number(r.label) : 0)));

  const rows: { restaurant_id: string; label: string; token: string }[] = [];
  for (let n = highest + 1; rows.length < count; n++) {
    if (taken.has(String(n))) continue;
    rows.push({ restaurant_id: restaurantId, label: String(n), token: newToken() });
  }
  const { error } = await supabase.from("tables").insert(rows);
  if (error) return { error: t.errors.generic };
  revalidatePath(PATH);
}

export async function renameTable(_prev: TableFormState, formData: FormData): Promise<TableFormState> {
  const { restaurantId, supabase } = await ownerContext();
  const id = String(formData.get("id") ?? "");
  const label = String(formData.get("label") ?? "").trim();
  if (!id || label.length < 1 || label.length > 20) return { error: t.errors.label };
  const { error } = await supabase.from("tables").update({ label }).eq("id", id).eq("restaurant_id", restaurantId);
  if (error) return { error: error.code === "23505" ? t.errors.labelTaken : t.errors.generic };
  revalidatePath(PATH);
}

export async function setTableActive(formData: FormData) {
  const { restaurantId, supabase } = await ownerContext();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await supabase
    .from("tables")
    .update({ is_active: String(formData.get("active")) === "true" })
    .eq("id", id)
    .eq("restaurant_id", restaurantId);
  revalidatePath(PATH);
}

/** The old token stops working immediately: the printed card must be replaced. */
export async function regenerateToken(formData: FormData) {
  const { restaurantId, supabase } = await ownerContext();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await supabase.from("tables").update({ token: newToken() }).eq("id", id).eq("restaurant_id", restaurantId);
  revalidatePath(PATH);
}

export async function deleteTable(formData: FormData) {
  const { restaurantId, supabase } = await ownerContext();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await supabase
    .from("tables")
    .update({ deleted_at: new Date().toISOString(), is_active: false })
    .eq("id", id)
    .eq("restaurant_id", restaurantId);
  revalidatePath(PATH);
}
