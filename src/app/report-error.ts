"use server";

import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";

/** Public: the error screen reports crashes here. Rate limited and truncated. */
export async function reportError(path: string, message: string, digest: string): Promise<void> {
  try {
    if (typeof path !== "string" || typeof message !== "string" || typeof digest !== "string") return;
    const h = await headers();
    const ip = (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "unknown").trim();
    const admin = createAdminClient();
    const { data: ok } = await admin.rpc("hit_rate_limit", { p_key: `error:ip:${ip}`, p_limit: 20, p_window_seconds: 3600 });
    if (!ok) return;
    await admin.from("app_errors").insert({
      path: path.slice(0, 200),
      message: message.slice(0, 500),
      digest: digest.slice(0, 100),
    });
  } catch {
    // Reporting must never throw.
  }
}
