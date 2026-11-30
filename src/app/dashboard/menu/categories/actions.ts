"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { strings } from "@/lib/strings";

const PATH = "/dashboard/menu/categories";
const t = strings.menu.categories;

export type AddCategoryState = { error?: string } | undefined;

function field(formData: FormData, name: string): string {
  return String(formData.get(name) ?? "").trim();
}

// Server Actions are public endpoints: every one re-checks the role first.
// RLS in the database is the second lock (owners only, own restaurant only).
async function ownerContext() {
  const session = await requireSession(["owner"]);
  if (!session.restaurant) throw new Error("Owner without restaurant");
  return { restaurantId: session.restaurant.id, supabase: await createClient() };
}

export async function addCategory(
  _prev: AddCategoryState,
  formData: FormData,
): Promise<AddCategoryState> {
  const { restaurantId, supabase } = await ownerContext();
  const name = field(formData, "name");
  if (name.length < 1 || name.length > 80) return { error: t.errors.name };

  const { data: last } = await supabase
    .from("categories")
    .select("sort_order")
    .eq("restaurant_id", restaurantId)
    .is("deleted_at", null)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { error } = await supabase
    .from("categories")
    .insert({ restaurant_id: restaurantId, name, sort_order: (last?.sort_order ?? -1) + 1 });
  if (error) return { error: t.errors.generic };

  revalidatePath(PATH);
}

export async function renameCategory(formData: FormData) {
  const { restaurantId, supabase } = await ownerContext();
  const id = field(formData, "id");
  const name = field(formData, "name");
  if (!id || name.length < 1 || name.length > 80) return;

  await supabase
    .from("categories")
    .update({ name })
    .eq("id", id)
    .eq("restaurant_id", restaurantId);
  revalidatePath(PATH);
}

export async function setCategoryActive(formData: FormData) {
  const { restaurantId, supabase } = await ownerContext();
  const id = field(formData, "id");
  if (!id) return;

  await supabase
    .from("categories")
    .update({ is_active: field(formData, "active") === "true" })
    .eq("id", id)
    .eq("restaurant_id", restaurantId);
  revalidatePath(PATH);
}

export async function moveCategory(formData: FormData) {
  const { restaurantId, supabase } = await ownerContext();
  const id = field(formData, "id");
  const direction = field(formData, "direction");
  if (!id || (direction !== "up" && direction !== "down")) return;

  const { data: rows } = await supabase
    .from("categories")
    .select("id")
    .eq("restaurant_id", restaurantId)
    .is("deleted_at", null)
    .order("sort_order")
    .order("created_at");

  const ids: string[] = (rows ?? []).map((r) => r.id);
  const from = ids.indexOf(id);
  const to = direction === "up" ? from - 1 : from + 1;
  if (from < 0 || to < 0 || to >= ids.length) return;

  [ids[from], ids[to]] = [ids[to], ids[from]];
  // Rewrite positions as 0..n-1 so ties can never happen.
  await Promise.all(
    ids.map((categoryId, index) =>
      supabase
        .from("categories")
        .update({ sort_order: index })
        .eq("id", categoryId)
        .eq("restaurant_id", restaurantId),
    ),
  );
  revalidatePath(PATH);
}

/** Soft delete. Items in the category stay on the menu, uncategorized. */
export async function deleteCategory(formData: FormData) {
  const { restaurantId, supabase } = await ownerContext();
  const id = field(formData, "id");
  if (!id) return;

  await supabase
    .from("items")
    .update({ category_id: null })
    .eq("category_id", id)
    .eq("restaurant_id", restaurantId);
  await supabase
    .from("categories")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id)
    .eq("restaurant_id", restaurantId);
  revalidatePath(PATH);
}
