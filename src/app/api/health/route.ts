import { connection } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

// Uptime monitors call this. 200 = the app and the database both answer.
export async function GET() {
  await connection();
  const headers = { "Cache-Control": "no-store" };
  try {
    const { error } = await createAdminClient().from("restaurants").select("id").limit(1);
    if (error) throw error;
    return Response.json({ ok: true }, { headers });
  } catch {
    return Response.json({ ok: false }, { status: 503, headers });
  }
}
