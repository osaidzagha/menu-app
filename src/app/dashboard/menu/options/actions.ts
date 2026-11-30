"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { strings } from "@/lib/strings";

const PATH = "/dashboard/menu/options";
const t = strings.menu.options;

export type GroupFormState = { error?: string } | undefined;
export type ChoiceFormState = { error?: string } | undefined;

function field(formData: FormData, name: string): string {
  return String(formData.get(name) ?? "").trim();
}

// Server Actions are public endpoints: every one re-checks the role first.
async function ownerContext() {
  const session = await requireSession(["owner"]);
  if (!session.restaurant) throw new Error("Owner without restaurant");
  return { restaurantId: session.restaurant.id, supabase: await createClient() };
}

export async function saveGroup(_prev: GroupFormState, formData: FormData): Promise<GroupFormState> {
  const { restaurantId, supabase } = await ownerContext();
  const id = field(formData, "id");
  const name = field(formData, "name");
  const type = field(formData, "type");
  const required = formData.get("required") === "on";
  let min = Number.parseInt(field(formData, "min_select") || "0", 10);
  const max = Number.parseInt(field(formData, "max_select") || "1", 10);

  if (name.length < 1 || name.length > 80) return { error: t.errors.name };
  if (!["choose", "extras", "removals"].includes(type)) return { error: t.errors.generic };
  if (!Number.isInteger(min) || !Number.isInteger(max) || min < 0 || max < 1 || max > 50) {
    return { error: t.errors.rules };
  }
  if (required && min < 1) min = 1;
  if (!required) min = 0;
  if (max < min) return { error: t.errors.rules };

  const values = { name, type, required, min_select: min, max_select: max };

  if (id) {
    const { error } = await supabase
      .from("option_groups")
      .update(values)
      .eq("id", id)
      .eq("restaurant_id", restaurantId);
    if (error) return { error: t.errors.generic };
    if (type === "removals") {
      // Removals are always free.
      await supabase
        .from("option_choices")
        .update({ price_delta: 0 })
        .eq("group_id", id)
        .eq("restaurant_id", restaurantId);
    }
    revalidatePath(PATH);
    revalidatePath(`${PATH}/${id}`);
    redirect(`${PATH}/${id}`);
  }

  const { data, error } = await supabase
    .from("option_groups")
    .insert({ ...values, restaurant_id: restaurantId })
    .select("id")
    .single();
  if (error || !data) return { error: t.errors.generic };
  revalidatePath(PATH);
  redirect(`${PATH}/${data.id}`);
}

/** Soft delete the group and detach it from every item. */
export async function deleteGroup(formData: FormData) {
  const { restaurantId, supabase } = await ownerContext();
  const id = field(formData, "id");
  if (!id) return;
  await supabase.from("item_option_groups").delete().eq("group_id", id).eq("restaurant_id", restaurantId);
  await supabase
    .from("option_groups")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id)
    .eq("restaurant_id", restaurantId);
  revalidatePath(PATH);
  revalidatePath("/dashboard/menu/items");
  redirect(PATH);
}

function parsePrice(text: string): string | null {
  const v = text.replace(",", ".");
  if (v === "") return "0";
  return /^\d{1,7}(\.\d{1,3})?$/.test(v) ? v : null;
}

export async function addChoice(_prev: ChoiceFormState, formData: FormData): Promise<ChoiceFormState> {
  const { restaurantId, supabase } = await ownerContext();
  const groupId = field(formData, "group_id");
  const name = field(formData, "name");
  if (name.length < 1 || name.length > 80) return { error: t.errors.choiceName };
  const price = parsePrice(field(formData, "price"));
  if (price === null) return { error: t.errors.choicePrice };

  const { data: group } = await supabase
    .from("option_groups")
    .select("type")
    .eq("id", groupId)
    .eq("restaurant_id", restaurantId)
    .is("deleted_at", null)
    .maybeSingle();
  if (!group) return { error: t.notFound };

  const { data: last } = await supabase
    .from("option_choices")
    .select("sort_order")
    .eq("group_id", groupId)
    .eq("restaurant_id", restaurantId)
    .is("deleted_at", null)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { error } = await supabase.from("option_choices").insert({
    restaurant_id: restaurantId,
    group_id: groupId,
    name,
    price_delta: group.type === "removals" ? "0" : price,
    sort_order: (last?.sort_order ?? -1) + 1,
  });
  if (error) return { error: t.errors.generic };
  revalidatePath(`${PATH}/${groupId}`);
}

export async function saveChoice(formData: FormData) {
  const { restaurantId, supabase } = await ownerContext();
  const id = field(formData, "id");
  const groupId = field(formData, "group_id");
  const name = field(formData, "name");
  const price = parsePrice(field(formData, "price"));
  if (!id || name.length < 1 || name.length > 80 || price === null) return;

  const { data: group } = await supabase
    .from("option_groups")
    .select("type")
    .eq("id", groupId)
    .eq("restaurant_id", restaurantId)
    .maybeSingle();
  await supabase
    .from("option_choices")
    .update({ name, price_delta: group?.type === "removals" ? "0" : price })
    .eq("id", id)
    .eq("restaurant_id", restaurantId);
  revalidatePath(`${PATH}/${groupId}`);
}

export async function setChoiceAvailable(formData: FormData) {
  const { restaurantId, supabase } = await ownerContext();
  const id = field(formData, "id");
  const groupId = field(formData, "group_id");
  if (!id) return;
  await supabase
    .from("option_choices")
    .update({ is_available: field(formData, "available") === "true" })
    .eq("id", id)
    .eq("restaurant_id", restaurantId);
  revalidatePath(`${PATH}/${groupId}`);
}

export async function moveChoice(formData: FormData) {
  const { restaurantId, supabase } = await ownerContext();
  const id = field(formData, "id");
  const groupId = field(formData, "group_id");
  const direction = field(formData, "direction");
  if (!id || (direction !== "up" && direction !== "down")) return;

  const { data: rows } = await supabase
    .from("option_choices")
    .select("id")
    .eq("group_id", groupId)
    .eq("restaurant_id", restaurantId)
    .is("deleted_at", null)
    .order("sort_order")
    .order("created_at");
  const ids: string[] = (rows ?? []).map((r) => r.id);
  const from = ids.indexOf(id);
  const to = direction === "up" ? from - 1 : from + 1;
  if (from < 0 || to < 0 || to >= ids.length) return;
  [ids[from], ids[to]] = [ids[to], ids[from]];
  await Promise.all(
    ids.map((cid, index) =>
      supabase.from("option_choices").update({ sort_order: index }).eq("id", cid).eq("restaurant_id", restaurantId),
    ),
  );
  revalidatePath(`${PATH}/${groupId}`);
}

export async function deleteChoice(formData: FormData) {
  const { restaurantId, supabase } = await ownerContext();
  const id = field(formData, "id");
  const groupId = field(formData, "group_id");
  if (!id) return;
  await supabase
    .from("option_choices")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id)
    .eq("restaurant_id", restaurantId);
  revalidatePath(`${PATH}/${groupId}`);
}
