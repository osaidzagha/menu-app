import Link from "next/link";
import { strings } from "@/lib/strings";

export default function MenuLayout({ children }: LayoutProps<"/dashboard/menu">) {
  return (
    <div className="flex flex-1 flex-col">
      <nav className="flex gap-4 border-b border-zinc-200 px-4 text-sm dark:border-zinc-800">
        <Link href="/dashboard/menu/items" className="py-3 font-medium">
          {strings.menu.tabs.items}
        </Link>
        <Link href="/dashboard/menu/options" className="py-3 font-medium">
          {strings.menu.tabs.options}
        </Link>
        <Link href="/dashboard/menu/categories" className="py-3 font-medium">
          {strings.menu.tabs.categories}
        </Link>
      </nav>
      {children}
    </div>
  );
}
