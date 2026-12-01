import { Suspense } from "react";
import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { signOut } from "@/app/login/actions";
import { strings } from "@/lib/strings";

// The layout itself is static; the signed-in header streams in.
// Each page still calls requireSession() itself (layouts don't re-run on navigation).
export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <Suspense fallback={<div className="h-14 border-b border-zinc-200 dark:border-zinc-800" />}>
        <Header />
      </Suspense>
      <div className="flex flex-1 flex-col">{children}</div>
    </div>
  );
}

async function Header() {
  const session = await requireSession(["owner", "staff"]);

  return (
    <header className="flex h-14 items-center justify-between gap-4 border-b border-zinc-200 px-4 dark:border-zinc-800">
      <div className="flex min-w-0 items-center gap-6">
        <span className="truncate font-semibold">
          {session.restaurant?.name ?? strings.appName}
        </span>
        <nav className="flex items-center gap-4 text-sm">
          <Link href="/dashboard/orders" className="font-medium">
            {strings.nav.orders}
          </Link>
          <Link href="/dashboard/availability" className="font-medium">
            {strings.nav.availability}
          </Link>
          {session.role === "owner" && (
            <>
              <Link href="/dashboard/menu/items" className="font-medium">
                {strings.nav.menu}
              </Link>
              <Link href="/dashboard/tables" className="font-medium">
                {strings.nav.tables}
              </Link>
              <Link href="/dashboard/branding" className="font-medium">
                {strings.nav.branding}
              </Link>
              <Link href="/dashboard/insights" className="font-medium">
                {strings.nav.insights}
              </Link>
            </>
          )}
        </nav>
      </div>
      <div className="flex items-center gap-3 text-sm">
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
  );
}
