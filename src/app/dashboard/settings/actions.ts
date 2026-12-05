"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const BUCKET = "menu-images";

export type SettingsState = { error?: string; saved?: string } | undefined;

function pathFromUrl(url: string | null | undefined, restaurantId: string) {
  if (!url) return null;
  const marker = `/${BUCKET}/`;
  const i = url.indexOf(marker);
  if (i < 0) return null;
  const path = url.slice(i + marker.length);
  return path.startsWith(`${restaurantId}/`) ? path : null;
}

const REVIEW_HOSTS = ["google.com", "g.page", "g.co", "goo.gl"];

/** Returns a clean https Google link, null for empty, or undefined when invalid. */
function cleanReviewUrl(raw: string): string | null | undefined {
  const v = raw.trim();
  if (!v) return null;
  let u: URL;
  try {
    u = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`);
  } catch {
    return undefined;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return undefined;
  u.protocol = "https:";
  const host = u.hostname.toLowerCase();
  if (!REVIEW_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))) return undefined;
  return u.toString().slice(0, 500);
}

export async function saveSettings(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const session = await requireSession(["owner"]);
  if (!session.restaurant) throw new Error("Owner without restaurant");
  const restaurantId = session.restaurant.id;
  const supabase = await createClient();
  const admin = createAdminClient();

  const payFirst = String(formData.get("pay_first") ?? "") === "true";
  const reviewUrl = cleanReviewUrl(String(formData.get("google_review_url") ?? ""));
  if (reviewUrl === undefined) return { error: "That is not a Google link. Copy the review link from your Google Business profile." };
  const dayStart = Number(formData.get("day_start_hour") ?? 0);
  if (!Number.isInteger(dayStart) || dayStart < 0 || dayStart > 11) return { error: "Choose a valid time for the start of your day." };
  const updates: { pay_first: boolean; google_review_url: string | null; day_start_hour: number; logo_url?: string | null } = {
    pay_first: payFirst,
    google_review_url: reviewUrl,
    day_start_hour: dayStart,
  };

  const { data: current } = await supabase.from("restaurants").select("logo_url").eq("id", restaurantId).single();
  const toDelete: string[] = [];

  const file = formData.get("logo");
  if (file instanceof File && file.size > 0) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return { error: "Use a JPG, PNG or WebP image." };
    if (file.size > 2 * 1024 * 1024) return { error: "The logo is too large. Use an image under 2 MB." };
    const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const path = `${restaurantId}/logo-${crypto.randomUUID()}.${ext}`;
    const { error } = await admin.storage.from(BUCKET).upload(path, file, { contentType: file.type, cacheControl: "31536000" });
    if (error) return { error: "Could not upload the logo. Try again." };
    updates.logo_url = admin.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
    const old = pathFromUrl(current?.logo_url, restaurantId);
    if (old) toDelete.push(old);
  } else if (formData.get("remove_logo") === "on") {
    updates.logo_url = null;
    const old = pathFromUrl(current?.logo_url, restaurantId);
    if (old) toDelete.push(old);
  }

  const { error } = await supabase.from("restaurants").update(updates).eq("id", restaurantId);
  if (error) return { error: "Could not save. Try again." };
  if (toDelete.length) await admin.storage.from(BUCKET).remove(toDelete);

  revalidatePath("/dashboard", "layout");
  return { saved: "Saved." };
}
