"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { MAX_IMPORT_ITEMS, parseMenu } from "@/lib/menu-import";
import { strings } from "@/lib/strings";

const t = strings.menu.import;

export type ImportState = { error?: string; done?: { items: number; categories: number } } | undefined;

export async function importMenu(_prev: ImportState, formData: FormData): Promise<ImportState> {
  const session = await requireSession(["owner"]);
  if (!session.restaurant) throw new Error("Owner without restaurant");
  const restaurantId = session.restaurant.id;
  const supabase = await createClient();

  // Parse again on the server: the preview is only a convenience.
  const { categories } = parseMenu(String(formData.get("text") ?? ""));
  const total = categories.reduce((n, c) => n + c.items.length, 0);
  if (total === 0) return { error: t.errors.empty };
  if (total > MAX_IMPORT_ITEMS) return { error: t.errors.tooMany(MAX_IMPORT_ITEMS) };

  const { data: existing } = await supabase
    .from("categories")
    .select("id, name, sort_order")
    .eq("restaurant_id", restaurantId)
    .is("deleted_at", null);
  const byName = new Map((existing ?? []).map((c) => [c.name.trim().toLowerCase(), c.id as string]));
  let nextSort = Math.max(-1, ...(existing ?? []).map((c) => c.sort_order)) + 1;

  const { data: lastItem } = await supabase
    .from("items")
    .select("sort_order")
    .eq("restaurant_id", restaurantId)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  let itemSort = (lastItem?.sort_order ?? -1) + 1;

  let createdCategories = 0;
  const rows: Record<string, unknown>[] = [];
  for (const c of categories) {
    let categoryId: string | null = null;
    if (c.name) {
      categoryId = byName.get(c.name.toLowerCase()) ?? null;
      if (!categoryId) {
        const { data, error } = await supabase
          .from("categories")
          .insert({ restaurant_id: restaurantId, name: c.name.slice(0, 80), sort_order: nextSort++ })
          .select("id")
          .single();
        if (error || !data) return { error: t.errors.generic };
        categoryId = data.id;
        byName.set(c.name.toLowerCase(), data.id);
        createdCategories++;
      }
    }
    for (const i of c.items) {
      rows.push({
        restaurant_id: restaurantId,
        category_id: categoryId,
        name: i.name,
        description: i.description || null,
        base_price: i.price,
        sort_order: itemSort++,
      });
    }
  }

  const { error } = await supabase.from("items").insert(rows);
  if (error) return { error: t.errors.generic };

  revalidatePath("/dashboard/menu/items");
  revalidatePath("/dashboard/menu/categories");
  return { done: { items: rows.length, categories: createdCategories } };
}
