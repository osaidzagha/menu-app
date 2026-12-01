import { Suspense } from "react";
import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ConfirmButton } from "@/components/confirm-button";
import { strings } from "@/lib/strings";
import { setItemAvailable, deleteItem } from "./actions";

const t = strings.menu.items;
const smallButton =
  "rounded-md border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700";

export default function ItemsPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-4 py-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">{t.title}</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">{t.hint}</p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Link href="/dashboard/menu/import" className="rounded-lg border border-zinc-300 px-4 py-2.5 text-sm font-medium dark:border-zinc-700">
            {strings.menu.import.open}
          </Link>
          <Link
            href="/dashboard/menu/items/new"
            className="rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white dark:bg-zinc-100 dark:text-zinc-900"
          >
            {t.add}
          </Link>
        </div>
      </div>
      <Suspense fallback={<p>{strings.loading}</p>}>
        <ItemList />
      </Suspense>
    </main>
  );
}

async function ItemList() {
  const session = await requireSession(["owner"]);
  const supabase = await createClient();
  const { data: items } = await supabase
    .from("items")
    .select("id, name, base_price, image_url, is_available, categories(name)")
    .eq("restaurant_id", session.restaurant!.id)
    .is("deleted_at", null)
    .order("sort_order")
    .order("created_at");

  if (!items?.length) {
    return <p className="text-zinc-600 dark:text-zinc-400">{t.empty}</p>;
  }

  return (
    <ul className="flex flex-col divide-y divide-zinc-200 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
      {items.map((item) => {
        const cat = Array.isArray(item.categories) ? item.categories[0] : item.categories;
        return (
          <li key={item.id} className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              {item.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.image_url} alt="" className="h-14 w-14 shrink-0 rounded-md object-cover" />
              ) : (
                <div className="h-14 w-14 shrink-0 rounded-md bg-zinc-100 dark:bg-zinc-800" />
              )}
              <div className="min-w-0">
                <div className="truncate font-medium">{item.name}</div>
                <div className="text-sm text-zinc-600 dark:text-zinc-400">
                  {t.price_fmt(item.base_price)} · {cat?.name ?? t.uncategorized}
                </div>
                {!item.is_available && (
                  <span className="mt-1 inline-block rounded-full bg-zinc-200 px-2 py-0.5 text-xs dark:bg-zinc-800">
                    {t.unavailable}
                  </span>
                )}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <form action={setItemAvailable}>
                <input type="hidden" name="id" value={item.id} />
                <input type="hidden" name="available" value={String(!item.is_available)} />
                <button type="submit" className={smallButton}>
                  {item.is_available ? t.markUnavailable : t.markAvailable}
                </button>
              </form>
              <Link href={`/dashboard/menu/items/${item.id}`} className={smallButton}>
                {t.edit}
              </Link>
              <form action={deleteItem}>
                <input type="hidden" name="id" value={item.id} />
                <ConfirmButton message={t.confirmDelete(item.name)} className={smallButton}>
                  {t.delete}
                </ConfirmButton>
              </form>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
