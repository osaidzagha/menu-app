"use server";

import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type PasswordState = { error?: string; success?: string } | undefined;

export async function changePassword(_prev: PasswordState, formData: FormData): Promise<PasswordState> {
  await requireSession(["owner", "staff"]);
  const password = String(formData.get("password") ?? "");
  const again = String(formData.get("again") ?? "");
  if (password.length < 10) return { error: "The password needs at least 10 characters." };
  if (password !== again) return { error: "The two passwords do not match." };
  const { error } = await (await createClient()).auth.updateUser({ password });
  if (error) {
    return { error: error.message.toLowerCase().includes("same") ? "Choose a password you have not used before." : "Could not change the password. Try again." };
  }
  return { success: "Your password is changed." };
}
