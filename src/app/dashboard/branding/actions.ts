"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { enforceContrast, isFontKey, isHexColor } from "@/lib/branding";
import { strings } from "@/lib/strings";

const BUCKET = "menu-images";
const t = strings.branding;

export type BrandingState = { error?: string; saved?: string } | undefined;

function pathFromUrl(url: string | null | undefined, restaurantId: string) {
  if (!url) return null;
  const marker = `/${BUCKET}/`;
  const i = url.indexOf(marker);
  if (i < 0) return null;
  const path = url.slice(i + marker.length);
  return path.startsWith(`${restaurantId}/`) ? path : null;
}

export async function saveBranding(_prev: BrandingState, formData: FormData): Promise<BrandingState> {
  const session = await requireSession(["owner"]);
  if (!session.restaurant) throw new Error("Owner without restaurant");
  const restaurantId = session.restaurant.id;
  const supabase = await createClient();
  const admin = createAdminClient();

  const colorInput = String(formData.get("brand_color") ?? "").trim();
  const font = String(formData.get("font_key") ?? "");
  if (!isHexColor(colorInput)) return { error: t.errors.color };
  if (!isFontKey(font)) return { error: t.errors.font };
  const { color, adjusted } = enforceContrast(colorInput);

  const { data: current } = await supabase
    .from("restaurants")
    .select("logo_url, cover_url")
    .eq("id", restaurantId)
    .single();

  const updates: { brand_color: string; font_key: string; logo_url?: string | null; cover_url?: string | null } = {
    brand_color: color,
    font_key: font,
  };
  const toDelete: string[] = [];

  async function handle(kind: "logo" | "cover", currentUrl: string | null | undefined) {
    const file = formData.get(kind);
    const remove = formData.get(`remove_${kind}`) === "on";
    if (file instanceof File && file.size > 0) {
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return t.errors.photoType;
      if (file.size > 2 * 1024 * 1024) return t.errors.photoSize;
      const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
      const path = `${restaurantId}/${kind}-${crypto.randomUUID()}.${ext}`;
      const { error } = await admin.storage
        .from(BUCKET)
        .upload(path, file, { contentType: file.type, cacheControl: "31536000" });
      if (error) return t.errors.upload;
      updates[`${kind}_url`] = admin.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
      const old = pathFromUrl(currentUrl, restaurantId);
      if (old) toDelete.push(old);
    } else if (remove) {
      updates[`${kind}_url`] = null;
      const old = pathFromUrl(currentUrl, restaurantId);
      if (old) toDelete.push(old);
    }
    return null;
  }

  const logoErr = await handle("logo", current?.logo_url);
  if (logoErr) return { error: logoErr };
  const coverErr = await handle("cover", current?.cover_url);
  if (coverErr) return { error: coverErr };

  const { error } = await supabase.from("restaurants").update(updates).eq("id", restaurantId);
  if (error) return { error: t.errors.generic };
  if (toDelete.length) await admin.storage.from(BUCKET).remove(toDelete);

  revalidatePath("/dashboard/branding");
  revalidatePath("/dashboard/tables");
  return { saved: adjusted ? t.adjusted(color) : t.saved };
}
