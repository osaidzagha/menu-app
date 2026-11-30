"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { strings } from "@/lib/strings";

const PATH = "/dashboard/menu/items";
const BUCKET = "menu-images";
const t = strings.menu.items;

export type ItemFormState = { error?: string } | undefined;

function field(formData: FormData, name: string): string {
  return String(formData.get(name) ?? "").trim();
}

// Server Actions are public endpoints: every one re-checks the role first.
async function ownerContext() {
  const session = await requireSession(["owner"]);
  if (!session.restaurant) throw new Error("Owner without restaurant");
  return { restaurantId: session.restaurant.id, supabase: await createClient() };
}

function imagePathFromUrl(url: string | null | undefined, restaurantId: string) {
  if (!url) return null;
  const marker = `/${BUCKET}/`;
  const i = url.indexOf(marker);
  if (i < 0) return null;
  const path = url.slice(i + marker.length);
  return path.startsWith(`${restaurantId}/`) ? path : null;
}

export async function saveItem(_prev: ItemFormState, formData: FormData): Promise<ItemFormState> {
  const { restaurantId, supabase } = await ownerContext();

  const id = field(formData, "id");
  const name = field(formData, "name");
  const description = field(formData, "description");
  const priceText = field(formData, "price").replace(",", ".");
  const categoryId = field(formData, "category_id");
  const isAvailable = formData.get("is_available") === "on";
  const removePhoto = formData.get("remove_photo") === "on";
  const photo = formData.get("photo");

  if (name.length < 1 || name.length > 120) return { error: t.errors.name };
  if (description.length > 1000) return { error: t.errors.description };
  if (!/^\d{1,7}(\.\d{1,3})?$/.test(priceText)) return { error: t.errors.price };

  let existingUrl: string | null = null;
  if (id) {
    const { data: existing } = await supabase
      .from("items")
      .select("image_url")
      .eq("id", id)
      .eq("restaurant_id", restaurantId)
      .is("deleted_at", null)
      .maybeSingle();
    if (!existing) return { error: t.notFound };
    existingUrl = existing.image_url;
  }

  // Photo: validated here again (never trust the client-side resize).
  let imageUrl: string | null | undefined = undefined; // undefined = leave unchanged
  const admin = createAdminClient();
  if (photo instanceof File && photo.size > 0) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(photo.type)) {
      return { error: t.errors.photoType };
    }
    if (photo.size > 2 * 1024 * 1024) return { error: t.errors.photoSize };
    const ext = photo.type === "image/png" ? "png" : photo.type === "image/webp" ? "webp" : "jpg";
    const path = `${restaurantId}/${crypto.randomUUID()}.${ext}`;
    const { error: upErr } = await admin.storage
      .from(BUCKET)
      .upload(path, photo, { contentType: photo.type, cacheControl: "31536000" });
    if (upErr) return { error: t.errors.upload };
    imageUrl = admin.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  } else if (removePhoto) {
    imageUrl = null;
  }

  const values = {
    name,
    description: description || null,
    base_price: priceText,
    category_id: categoryId || null,
    is_available: isAvailable,
    ...(imageUrl !== undefined ? { image_url: imageUrl } : {}),
  };

  let itemId = id;
  if (id) {
    const { error } = await supabase
      .from("items")
      .update(values)
      .eq("id", id)
      .eq("restaurant_id", restaurantId);
    if (error) return { error: t.errors.generic };
  } else {
    const { data: last } = await supabase
      .from("items")
      .select("sort_order")
      .eq("restaurant_id", restaurantId)
      .is("deleted_at", null)
      .order("sort_order", { ascending: false })
      .limit(1)
      .maybeSingle();
    const { data: created, error } = await supabase
      .from("items")
      .insert({ ...values, restaurant_id: restaurantId, sort_order: (last?.sort_order ?? -1) + 1 })
      .select("id")
      .single();
    if (error || !created) return { error: t.errors.generic };
    itemId = created.id;
  }

  // Sync attached option groups (composite FKs reject groups from other restaurants).
  const groupIds = [...new Set(formData.getAll("group_ids").map(String))];
  await supabase.from("item_option_groups").delete().eq("item_id", itemId).eq("restaurant_id", restaurantId);
  if (groupIds.length) {
    const { error: linkErr } = await supabase.from("item_option_groups").insert(
      groupIds.map((group_id, sort_order) => ({
        item_id: itemId,
        group_id,
        restaurant_id: restaurantId,
        sort_order,
      })),
    );
    if (linkErr) return { error: t.errors.generic };
  }

  // Replaced or removed photo: delete the old file (best effort).
  if (imageUrl !== undefined) {
    const old = imagePathFromUrl(existingUrl, restaurantId);
    if (old) await admin.storage.from(BUCKET).remove([old]);
  }

  revalidatePath(PATH);
  redirect(PATH);
}

export async function setItemAvailable(formData: FormData) {
  const { restaurantId, supabase } = await ownerContext();
  const id = field(formData, "id");
  if (!id) return;
  await supabase
    .from("items")
    .update({ is_available: field(formData, "available") === "true" })
    .eq("id", id)
    .eq("restaurant_id", restaurantId);
  revalidatePath(PATH);
}

/** Soft delete (order history keeps referencing the row). */
export async function deleteItem(formData: FormData) {
  const { restaurantId, supabase } = await ownerContext();
  const id = field(formData, "id");
  if (!id) return;
  await supabase
    .from("items")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id)
    .eq("restaurant_id", restaurantId);
  revalidatePath(PATH);
}
