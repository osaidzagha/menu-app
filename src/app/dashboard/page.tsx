import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireSession, homeFor } from "@/lib/auth";

// Entry point after sign-in: send each role to its own home.
export default function DashboardIndex() {
  return (
    <Suspense>
      <RedirectToHome />
    </Suspense>
  );
}

async function RedirectToHome() {
  const session = await requireSession();
  redirect(homeFor(session.role));
  return null;
}
