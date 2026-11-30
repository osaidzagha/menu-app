import { Suspense } from "react";
import { requireSession } from "@/lib/auth";
import { signOut } from "@/app/login/actions";
import { strings } from "@/lib/strings";

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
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
  const session = await requireSession(["super_admin"]);

  return (
    <header className="flex h-14 items-center justify-between gap-4 border-b border-zinc-200 px-4 dark:border-zinc-800">
      <span className="font-semibold">
        {strings.appName} · {strings.roles.super_admin}
      </span>
      <div className="flex items-center gap-3 text-sm">
        <span className="hidden text-zinc-600 sm:inline dark:text-zinc-400">
          {session.name}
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
