"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { LIMITS } from "@/lib/menu-extract";

const PRICE = /^\d{1,7}(\.\d{1,3})?$/;

export type ImportCategory = { name: string; items: { name: string; description: string; price: string }[] };
export type ImportResult = { ok: true; added: number } | { ok: false; error: string };

/**
 * Saves the dishes the owner approved. Re-validates everything: the browser is not trusted.
 * Dishes go into an existing category with the same name, or a new one.
 */
export async function importMenu(input: ImportCategory[]): Promise<ImportResult> {
  const session = await requireSession(["owner"]);
  if (!session.restaurant) throw new Error("Owner without restaurant");
  const restaurantId = session.restaurant.id;
  const supabase = await createClient();
  const generic = { ok: false as const, error: "Could not save. Check your connection and try again." };

  if (!Array.isArray(input) || input.length === 0 || input.length > LIMITS.categories) {
    return { ok: false, error: "Nothing to add." };
  }
  let count = 0;
  const cleaned: ImportCategory[] = [];
  for (const c of input) {
    const name = String(c?.name ?? "").trim();
    if (!name || name.length > 80) return { ok: false, error: "Every category needs a name up to 80 characters." };
    const items: ImportCategory["items"] = [];
    for (const i of Array.isArray(c.items) ? c.items : []) {
      const itemName = String(i?.name ?? "").trim();
      const description = String(i?.description ?? "").trim();
      const price = String(i?.price ?? "").replace(/\b(JOD|JD)\b/gi, "").replace(/\s/g, "").replace(",", ".");
      if (!itemName || itemName.length > 120) return { ok: false, error: "Every dish needs a name up to 120 characters." };
      if (!PRICE.test(price)) return { ok: false, error: `"${itemName}" needs a price like 9.5.` };
      if (description.length > 1000) return { ok: false, error: `"${itemName}" has too long a description.` };
      items.push({ name: itemName, description, price });
    }
    if (items.length) cleaned.push({ name, items });
    count += items.length;
  }
  if (count === 0) return { ok: false, error: "Nothing to add." };
  if (count > LIMITS.items) return { ok: false, error: `Add up to ${LIMITS.items} dishes at a time.` };

  const [{ data: cats }, { data: last }] = await Promise.all([
    supabase.from("categories").select("id, name, sort_order").eq("restaurant_id", restaurantId).is("deleted_at", null),
    supabase
      .from("items")
      .select("sort_order")
      .eq("restaurant_id", restaurantId)
      .is("deleted_at", null)
      .order("sort_order", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const byName = new Map((cats ?? []).map((c) => [c.name.trim().toLowerCase(), c.id]));
  let catOrder = Math.max(-1, ...(cats ?? []).map((c) => c.sort_order ?? 0)) + 1;
  const rows: {
    restaurant_id: string;
    category_id: string;
    name: string;
    description: string | null;
    base_price: string;
    sort_order: number;
  }[] = [];
  let itemOrder = (last?.sort_order ?? -1) + 1;

  for (const c of cleaned) {
    let id = byName.get(c.name.toLowerCase());
    if (!id) {
      const { data, error } = await supabase
        .from("categories")
        .insert({ restaurant_id: restaurantId, name: c.name, sort_order: catOrder++ })
        .select("id")
        .single();
      if (error || !data) return generic;
      id = data.id;
      byName.set(c.name.toLowerCase(), id);
    }
    for (const i of c.items) {
      rows.push({
        restaurant_id: restaurantId,
        category_id: id!,
        name: i.name,
        description: i.description || null,
        base_price: i.price,
        sort_order: itemOrder++,
      });
    }
  }

  const { error } = await supabase.from("items").insert(rows);
  if (error) return generic;
  revalidatePath("/dashboard/menu", "layout");
  return { ok: true, added: rows.length };
}
