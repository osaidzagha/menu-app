"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export type NavItem = { href: string; label: string };

/** Top navigation with the current section marked. Scrolls sideways on small screens. */
export function DashboardNav({ items }: { items: NavItem[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="no-scrollbar -mb-px flex min-w-0 items-center gap-5 overflow-x-auto text-sm">
      {items.map((i) => {
        const on = path === i.href || path.startsWith(`${i.href}/`);
        return (
          <Link
            key={i.href}
            href={i.href}
            aria-current={on ? "page" : undefined}
            className={`shrink-0 border-b-2 py-[1.05rem] ${
              on
                ? "border-zinc-900 font-semibold dark:border-zinc-100"
                : "border-transparent text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            }`}
          >
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}
