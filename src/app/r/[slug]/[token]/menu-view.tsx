"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { MenuData, MenuItem } from "@/lib/customer/data";
import { formatFils } from "@/lib/customer/format";
import { readActiveOrder, useCart, type ActiveOrder } from "@/lib/customer/cart-store";
import { strings } from "@/lib/strings";
import { themeStyle, type Theme } from "@/lib/branding";
import { ItemSheet } from "./item-sheet";
import { ServiceButtons } from "./service-buttons";

const t = strings.customer;

export function MenuView({
  slug,
  token,
  restaurant,
  theme,
  table,
  menu,
}: {
  slug: string;
  token: string;
  restaurant: { name: string; logoUrl: string | null; coverUrl: string | null; paused: boolean };
  theme: Theme;
  table: { label: string };
  menu: MenuData;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<MenuItem | null>(null);
  const [active, setActive] = useState<ActiveOrder | null>(null);
  const cart = useCart(token);

  useEffect(() => {
    // Read after mount: localStorage does not exist on the server.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setActive(readActiveOrder(token));
  }, [token]);

  const sections = useMemo(() => {
    const q = query.trim().toLowerCase();
    const match = (i: MenuItem) => !q || `${i.name} ${i.description ?? ""}`.toLowerCase().includes(q);
    const out: { id: string; name: string; items: MenuItem[] }[] = [];
    const loose = menu.items.filter((i) => !i.categoryId && match(i));
    if (loose.length) out.push({ id: "loose", name: menu.categories.length ? t.menuSection : "", items: loose });
    for (const c of menu.categories) {
      const items = menu.items.filter((i) => i.categoryId === c.id && match(i));
      if (items.length) out.push({ id: c.id, name: c.name, items });
    }
    return out;
  }, [menu, query]);

  const count = cart.reduce((n, l) => n + l.qty, 0);
  const total = cart.reduce((n, l) => n + l.unit * l.qty, 0);
  const showTabs = menu.categories.length > 1;

  return (
    <div style={themeStyle(theme)} className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col pb-28">
      <header>
        <div className="relative h-32 overflow-hidden bg-[var(--brand)] sm:rounded-b-2xl">
          {restaurant.coverUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={restaurant.coverUrl} alt="" className="h-full w-full object-cover" />
          )}
        </div>
        <div className="flex items-end gap-3 px-4">
          {restaurant.logoUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={restaurant.logoUrl}
              alt=""
              className="-mt-10 h-20 w-20 shrink-0 rounded-full border-4 border-white bg-white object-cover dark:border-zinc-950 dark:bg-zinc-950"
            />
          )}
          <h1 className={`min-w-0 flex-1 text-2xl font-bold leading-tight ${restaurant.logoUrl ? "pb-1" : "pt-4"}`}>
            {restaurant.name}
          </h1>
          <span className="mb-1 shrink-0 rounded-full bg-[var(--brand)] px-3 py-1 text-sm font-medium text-[var(--on-brand)]">
            {t.table(table.label)}
          </span>
        </div>
      </header>

      <div className="sticky top-0 z-10 flex flex-col gap-3 border-b border-zinc-200 bg-white/95 p-4 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/95">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t.search}
          aria-label={t.search}
          className="h-11 w-full rounded-lg border border-zinc-300 bg-transparent px-3 text-base outline-none focus:border-[var(--brand)] dark:border-zinc-700"
        />
        {showTabs && !query && (
          <nav className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
            {sections.map((s) => (
              <a
                key={s.id}
                href={`#sec-${s.id}`}
                className="shrink-0 rounded-full border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700"
              >
                {s.name || t.menuSection}
              </a>
            ))}
          </nav>
        )}
      </div>

      <ServiceButtons slug={slug} token={token} />

      {restaurant.paused && (
        <p role="status" className="m-4 rounded-lg bg-amber-100 p-3 text-sm text-amber-900">
          {t.pausedBanner}
        </p>
      )}
      {active && (
        <div className="m-4 flex items-center justify-between gap-3 rounded-lg bg-zinc-100 p-3 text-sm dark:bg-zinc-800">
          <span>{t.activeOrder(active.number)}</span>
          <Link href={`/o/${active.id}?s=${active.secret}`} className="font-medium underline">
            {t.viewOrder}
          </Link>
        </div>
      )}

      <main className="flex flex-col gap-6 p-4">
        {menu.items.length === 0 ? (
          <p className="text-center text-zinc-600 dark:text-zinc-400">{t.noItems}</p>
        ) : sections.length === 0 ? (
          <p className="text-center text-zinc-600 dark:text-zinc-400">{t.noMatches}</p>
        ) : (
          sections.map((s) => (
            <section key={s.id} id={`sec-${s.id}`} className="flex scroll-mt-44 flex-col gap-3">
              {s.name && <h2 className="text-lg font-semibold">{s.name}</h2>}
              <ul className="flex flex-col gap-3">
                {s.items.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => setOpen(item)}
                      disabled={!item.orderable}
                      className="flex w-full items-stretch gap-3 rounded-xl border border-zinc-200 p-3 text-left disabled:opacity-60 dark:border-zinc-800"
                    >
                      <div className="flex min-w-0 flex-1 flex-col gap-1">
                        <span className="line-clamp-2 font-medium">{item.name}</span>
                        {item.description && (
                          <span className="line-clamp-2 text-sm text-zinc-600 dark:text-zinc-400">
                            {item.description}
                          </span>
                        )}
                        <span className="mt-auto flex items-center gap-2 pt-1 text-sm">
                          <span className="font-medium">{formatFils(item.price)}</span>
                          {!item.orderable && (
                            <span className="rounded-full bg-zinc-200 px-2 py-0.5 text-xs dark:bg-zinc-700">
                              {t.soldOut}
                            </span>
                          )}
                        </span>
                      </div>
                      {item.imageUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.imageUrl}
                          alt=""
                          loading="lazy"
                          className="h-24 w-24 shrink-0 rounded-lg object-cover"
                        />
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </main>

      {count > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-20 p-4">
          <Link
            href={`/r/${slug}/${token}/cart`}
            className="mx-auto flex max-w-2xl items-center justify-between rounded-xl bg-[var(--brand)] px-5 py-4 font-medium text-[var(--on-brand)] shadow-lg"
          >
            <span>
              {t.viewCart} · {t.cartCount(count)}
            </span>
            <span>{formatFils(total)}</span>
          </Link>
        </div>
      )}

      {open && (
        <ItemSheet item={open} token={token} paused={restaurant.paused} onClose={() => setOpen(null)} />
      )}
    </div>
  );
}
