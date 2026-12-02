"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export type TeamState = { error?: string; success?: string } | undefined;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_STAFF = 25;
const field = (f: FormData, n: string) => String(f.get(n) ?? "").trim();

// Server Actions are public endpoints: every one re-checks the role and the restaurant.
async function ownerCtx() {
  const session = await requireSession(["owner"]);
  if (!session.restaurant) throw new Error("Owner without restaurant");
  return { restaurantId: session.restaurant.id, admin: createAdminClient() };
}

/** Only staff of the owner's own restaurant may be changed. */
async function ownStaff(admin: ReturnType<typeof createAdminClient>, restaurantId: string, id: string) {
  const { data } = await admin
    .from("profiles")
    .select("id")
    .eq("id", id)
    .eq("restaurant_id", restaurantId)
    .eq("role", "staff")
    .maybeSingle();
  return !!data;
}

export async function addStaff(_prev: TeamState, formData: FormData): Promise<TeamState> {
  const { restaurantId, admin } = await ownerCtx();
  const name = field(formData, "name");
  const email = field(formData, "email").toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!name || name.length > 80) return { error: "Enter a name up to 80 characters." };
  if (!EMAIL.test(email)) return { error: "Enter a valid email address." };
  if (password.length < 10) return { error: "The password needs at least 10 characters." };

  const { count } = await admin
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .eq("restaurant_id", restaurantId)
    .eq("role", "staff");
  if ((count ?? 0) >= MAX_STAFF) return { error: `You can have up to ${MAX_STAFF} staff accounts.` };

  const { data: created, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error || !created.user) {
    return { error: error?.message?.toLowerCase().includes("already") ? "That email already has an account." : "Could not add this person. Try again." };
  }
  const { error: profileError } = await admin
    .from("profiles")
    .insert({ id: created.user.id, restaurant_id: restaurantId, role: "staff", name });
  if (profileError) {
    await admin.auth.admin.deleteUser(created.user.id);
    return { error: "Could not add this person. Try again." };
  }
  revalidatePath("/dashboard/team");
  return { success: `${name} can now sign in with ${email}. Share the password with them.` };
}

export async function setStaffPassword(_prev: TeamState, formData: FormData): Promise<TeamState> {
  const { restaurantId, admin } = await ownerCtx();
  const id = field(formData, "id");
  const password = String(formData.get("password") ?? "");
  if (password.length < 10) return { error: "The password needs at least 10 characters." };
  if (!(await ownStaff(admin, restaurantId, id))) return { error: "Could not find this person." };
  const { error } = await admin.auth.admin.updateUserById(id, { password });
  if (error) return { error: "Could not change the password. Try again." };
  return { success: "Password changed. Share it with them." };
}

/** Removing access keeps their history; they can no longer sign in. */
export async function setStaffActive(formData: FormData) {
  const { restaurantId, admin } = await ownerCtx();
  const id = field(formData, "id");
  const active = field(formData, "active") === "true";
  if (!(await ownStaff(admin, restaurantId, id))) return;
  await admin.from("profiles").update({ is_active: active }).eq("id", id);
  // Also ends any session they have open.
  await admin.auth.admin.updateUserById(id, { ban_duration: active ? "none" : "876000h" });
  revalidatePath("/dashboard/team");
}

export async function changeMyPassword(_prev: TeamState, formData: FormData): Promise<TeamState> {
  await requireSession(["owner"]);
  const password = String(formData.get("password") ?? "");
  const again = String(formData.get("again") ?? "");
  if (password.length < 10) return { error: "The password needs at least 10 characters." };
  if (password !== again) return { error: "The two passwords do not match." };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: error.message.toLowerCase().includes("same") ? "Choose a password you have not used before." : "Could not change the password. Try again." };
  return { success: "Your password is changed." };
}
