import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { ExtractError, LIMITS, extractMenu, sniff, type Upload } from "@/lib/menu-extract";

export const maxDuration = 120;

const err = (error: string, status: number) => NextResponse.json({ ok: false, error }, { status });

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || session.role !== "owner" || !session.restaurant) return err("Please sign in again.", 401);

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return err("The upload was too large. Try fewer or smaller pages.", 413);
  }
  const entries = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (entries.length === 0) return err("Add at least one photo or PDF of your menu.", 400);
  if (entries.length > LIMITS.files) return err(`Add up to ${LIMITS.files} pages at a time.`, 400);
  if (entries.reduce((n, f) => n + f.size, 0) > LIMITS.totalBytes) {
    return err("These files are too large. Use smaller photos or fewer pages.", 413);
  }

  const files: Upload[] = [];
  for (const f of entries) {
    const data = Buffer.from(await f.arrayBuffer());
    const mediaType = sniff(data);
    if (!mediaType) return err("Use JPG, PNG or WebP photos, or a PDF.", 400);
    files.push({ mediaType, data });
  }
  if (files.filter((f) => f.mediaType === "application/pdf").length > 1 && files.length > 1) {
    return err("Upload one PDF on its own, or use photos.", 400);
  }

  // Cost control: 10 imports per restaurant per day.
  const { data: allowed } = await createAdminClient().rpc("hit_rate_limit", {
    p_key: `menu-import:${session.restaurant.id}`,
    p_limit: 10,
    p_window_seconds: 86_400,
  });
  if (allowed === false) return err("You have reached today's import limit. Try again tomorrow.", 429);

  try {
    const result = await extractMenu(files);
    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    const code = e instanceof ExtractError ? e.message : "failed";
    if (code === "not-configured") return err("Menu import is not switched on yet. Contact support.", 503);
    if (code === "billing") return err("Menu import is paused: the AI account needs credit. Contact support.", 503);
    if (code === "busy") return err("The reader is busy right now. Try again in a minute.", 503);
    if (code === "unreadable") return err("We could not read that file. Try clearer photos or a different PDF.", 422);
    return err("Reading the menu failed. Please try again.", 502);
  }
}
