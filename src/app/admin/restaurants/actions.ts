"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { strings } from "@/lib/strings";

export type CreateRestaurantState =
  | {
      error?: string;
      success?: string;
      values?: Record<string, string>;
    }
  | undefined;

const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function field(formData: FormData, name: string): string {
  return String(formData.get(name) ?? "").trim();
}

/**
 * Creates a restaurant, its owner's login, and the owner profile.
 * Server Actions are public endpoints, so authorization is re-checked here
 * (not just on the page). If any step fails, earlier steps are undone.
 */
export async function createRestaurant(
  _prev: CreateRestaurantState,
  formData: FormData,
): Promise<CreateRestaurantState> {
  await requireSession(["super_admin"]);

  const name = field(formData, "name");
  const slug = field(formData, "slug") || slugify(name);
  const ownerName = field(formData, "ownerName");
  const ownerEmail = field(formData, "ownerEmail").toLowerCase();
  const password = String(formData.get("password") ?? "");
  const values = { name, slug, ownerName, ownerEmail };

  const fail = (error: string): CreateRestaurantState => ({ error, values });

  if (name.length < 1 || name.length > 120) return fail(strings.admin.errors.name);
  if (!SLUG_RE.test(slug) || slug.length > 60) return fail(strings.admin.errors.slug);
  if (ownerName.length < 1) return fail(strings.admin.errors.ownerName);
  if (!EMAIL_RE.test(ownerEmail)) return fail(strings.admin.errors.email);
  if (password.length < 10) return fail(strings.admin.errors.password);

  let admin;
  try {
    admin = createAdminClient();
  } catch {
    return fail(strings.admin.errors.missingKey);
  }

  const { data: taken } = await admin
    .from("restaurants")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();
  if (taken) return fail(strings.admin.errors.slugTaken);

  const { data: restaurant, error: restaurantError } = await admin
    .from("restaurants")
    .insert({ name, slug })
    .select("id")
    .single();
  if (restaurantError || !restaurant) return fail(strings.admin.errors.generic);

  const { data: created, error: userError } = await admin.auth.admin.createUser({
    email: ownerEmail,
    password,
    email_confirm: true,
  });
  if (userError || !created.user) {
    await admin.from("restaurants").delete().eq("id", restaurant.id);
    const exists = userError?.message?.toLowerCase().includes("already");
    return fail(exists ? strings.admin.errors.emailTaken : strings.admin.errors.generic);
  }

  const { error: profileError } = await admin.from("profiles").insert({
    id: created.user.id,
    restaurant_id: restaurant.id,
    role: "owner",
    name: ownerName,
  });
  if (profileError) {
    await admin.auth.admin.deleteUser(created.user.id);
    await admin.from("restaurants").delete().eq("id", restaurant.id);
    return fail(strings.admin.errors.generic);
  }

  revalidatePath("/admin/restaurants");
  return { success: strings.admin.created(name, ownerEmail) };
}

/** Manual subscription control: deactivated restaurants stop taking orders. */
export async function setRestaurantActive(formData: FormData) {
  await requireSession(["super_admin"]);

  const id = field(formData, "restaurantId");
  const active = field(formData, "active") === "true";
  if (!id) return;

  const admin = createAdminClient();
  await admin.from("restaurants").update({ is_active: active }).eq("id", id);
  revalidatePath("/admin/restaurants");
}

export type OwnerPasswordState = { error?: string; success?: string } | undefined;

/** Owner forgot their password: set a new one and give it to them. */
export async function setOwnerPassword(_prev: OwnerPasswordState, formData: FormData): Promise<OwnerPasswordState> {
  await requireSession(["super_admin"]);
  const id = field(formData, "ownerId");
  const password = String(formData.get("password") ?? "");
  if (password.length < 10) return { error: strings.admin.errors.password };
  const admin = createAdminClient();
  const { data: owner } = await admin.from("profiles").select("id").eq("id", id).eq("role", "owner").maybeSingle();
  if (!owner) return { error: strings.admin.errors.generic };
  const { error } = await admin.auth.admin.updateUserById(id, { password });
  if (error) return { error: strings.admin.errors.generic };
  return { success: "Password changed. Give it to the owner." };
}

export async function setWatchBoard(id: string, watch: boolean): Promise<void> {
  await requireSession(["super_admin"]);
  if (!/^[0-9a-f-]{36}$/i.test(id)) return;
  await createAdminClient().from("restaurants").update({ watch_board: !!watch }).eq("id", id);
  revalidatePath("/admin/restaurants");
}
