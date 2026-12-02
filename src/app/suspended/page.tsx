import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession, homeFor } from "@/lib/auth";
import { signOut } from "@/app/login/actions";

async function Body() {
  const session = await getSession();
  if (!session) redirect("/login");
  // Active restaurants have no business here.
  if (!session.restaurant || session.restaurant.is_active) redirect(homeFor(session.role));
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">Your account is paused</h1>
      <p className="text-zinc-600 dark:text-zinc-400">
        Customers cannot order right now. Contact support to turn it back on.
      </p>
      <form action={signOut}>
        <button type="submit" className="h-12 rounded-xl border border-zinc-300 px-5 text-sm font-medium dark:border-zinc-700">
          Sign out
        </button>
      </form>
    </main>
  );
}

export default function Suspended() {
  return (
    <Suspense>
      <Body />
    </Suspense>
  );
}
