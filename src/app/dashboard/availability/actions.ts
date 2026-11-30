"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

// Public endpoints: role is re-checked, RLS + guard triggers limit staff to is_available only.
async function context() {
  const session = await requireSession(["owner", "staff"]);
  if (!session.restaurant) throw new Error("User without restaurant");
  return { restaurantId: session.restaurant.id, supabase: await createClient() };
}

export async function setItemAvailability(id: string, available: boolean): Promise<boolean> {
  const { restaurantId, supabase } = await context();
  if (typeof id !== "string" || typeof available !== "boolean") return false;
  const { data, error } = await supabase
    .from("items")
    .update({ is_available: available })
    .eq("id", id)
    .eq("restaurant_id", restaurantId)
    .select("id");
  if (error || !data?.length) return false;
  revalidatePath("/dashboard/menu/items");
  return true;
}

export async function setChoiceAvailability(id: string, available: boolean): Promise<boolean> {
  const { restaurantId, supabase } = await context();
  if (typeof id !== "string" || typeof available !== "boolean") return false;
  const { data, error } = await supabase
    .from("option_choices")
    .update({ is_available: available })
    .eq("id", id)
    .eq("restaurant_id", restaurantId)
    .select("id");
  if (error || !data?.length) return false;
  return true;
}
