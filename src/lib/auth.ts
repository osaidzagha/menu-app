import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";

export type Role = "super_admin" | "owner" | "staff";

export type Session = {
  userId: string;
  role: Role;
  name: string;
  restaurant: { id: string; name: string; slug: string; is_active: boolean } | null;
};

/** Where each role lands after sign-in. */
export function homeFor(role: Role): string {
  return role === "super_admin" ? "/admin/restaurants" : "/dashboard/orders";
}

/**
 * Current signed-in user with their profile, or null.
 * Uses getUser() (verified with Supabase), never the unverified cookie.
 * Deactivated profiles count as signed out. Row-level security is the real
 * gate; this is for routing and UI.
 */
export const getSession = cache(async (): Promise<Session | null> => {
  // Session checks must run per request, never during prerender/prefetch
  // (Supabase reads the clock to validate the token).
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, name, restaurant_id, is_active")
    .eq("id", user.id)
    .maybeSingle();
  if (!profile || !profile.is_active) return null;

  let restaurant: Session["restaurant"] = null;
  if (profile.restaurant_id) {
    const { data } = await supabase
      .from("restaurants")
      .select("id, name, slug, is_active")
      .eq("id", profile.restaurant_id)
      .maybeSingle();
    restaurant = data;
  }

  return {
    userId: user.id,
    role: profile.role as Role,
    name: profile.name,
    restaurant,
  };
});

/**
 * Call this at the top of every protected page/layout part, next to the data it protects.
 * Signed out -> /login. Wrong role -> that role's own home (no redirect loops).
 */
export async function requireSession(roles?: Role[]): Promise<Session> {
  const session = await getSession();
  if (!session) redirect("/login");
  // A paused subscription locks the whole restaurant out, including staff.
  if (session.restaurant && !session.restaurant.is_active) redirect("/suspended");
  if (roles && !roles.includes(session.role)) redirect(homeFor(session.role));
  return session;
}
