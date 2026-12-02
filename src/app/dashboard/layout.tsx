import { Suspense } from "react";
import { requireSession } from "@/lib/auth";
import { signOut } from "@/app/login/actions";
import { strings } from "@/lib/strings";
import { DashboardNav } from "./nav";

// The layout itself is static; the signed-in header streams in.
// Each page still calls requireSession() itself (layouts don't re-run on navigation).
export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <Suspense fallback={<div className="h-16 border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950" />}>
        <Header />
      </Suspense>
      <div className="flex flex-1 flex-col">{children}</div>
    </div>
  );
}

async function Header() {
  const session = await requireSession(["owner", "staff"]);

  return (
    <>
    <header className="flex h-16 items-center justify-between gap-4 border-b border-zinc-200 bg-white px-4 dark:border-zinc-800 dark:bg-zinc-950">
      <div className="flex min-w-0 items-center gap-6">
        <span className="hidden items-center truncate text-lg font-semibold tracking-tight sm:flex">
          {session.restaurant?.name ?? strings.appName}
        </span>
        <DashboardNav
          items={[
            { href: "/dashboard/orders", label: strings.nav.orders },
            // Owners switch dishes on and off in Menu; staff use this page.
            ...(session.role === "owner"
              ? [
                  { href: "/dashboard/menu", label: strings.nav.menu },
                  { href: "/dashboard/tables", label: strings.nav.tables },
                  { href: "/dashboard/branding", label: strings.nav.branding },
                  { href: "/dashboard/team", label: "Team" },
                ]
              : [{ href: "/dashboard/availability", label: strings.nav.availability }]),
          ]}
        />
      </div>
      <div className="flex shrink-0 items-center gap-3 text-sm">
        <span className="hidden text-zinc-600 sm:inline dark:text-zinc-400">
          {session.name || strings.roles[session.role]} · {strings.roles[session.role]}
        </span>
        <form action={signOut}>
          <button type="submit" className="rounded-md border border-zinc-300 px-3 py-1.5 dark:border-zinc-700">
            {strings.nav.signOut}
          </button>
        </form>
      </div>
    </header>
    {session.restaurant && !session.restaurant.is_active && (
      <p role="status" className="bg-amber-100 px-4 py-3 text-center text-sm text-amber-950">
        This restaurant&apos;s subscription is paused, so customers cannot order. Contact support to turn it back on.
      </p>
    )}
    </>
  );
}
