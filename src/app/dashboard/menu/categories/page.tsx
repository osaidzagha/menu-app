import { Suspense } from "react";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ConfirmButton } from "@/components/confirm-button";
import { strings } from "@/lib/strings";
import { AddCategoryForm } from "./add-form";
import {
  renameCategory,
  setCategoryActive,
  moveCategory,
  deleteCategory,
} from "./actions";

const t = strings.menu.categories;

const smallButton =
  "rounded-md border border-zinc-300 px-3 py-1.5 text-sm disabled:opacity-40 dark:border-zinc-700";

export default function CategoriesPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 p-4 py-6">
      <div>
        <h1 className="text-xl font-semibold">{t.title}</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">{t.hint}</p>
      </div>
      <AddCategoryForm />
      <Suspense fallback={<p>{strings.loading}</p>}>
        <CategoryList />
      </Suspense>
    </main>
  );
}

async function CategoryList() {
  const session = await requireSession(["owner"]);
  const restaurantId = session.restaurant!.id;
  const supabase = await createClient();

  const [{ data: categories }, { data: items }] = await Promise.all([
    supabase
      .from("categories")
      .select("id, name, is_active")
      .eq("restaurant_id", restaurantId)
      .is("deleted_at", null)
      .order("sort_order")
      .order("created_at"),
    supabase
      .from("items")
      .select("category_id")
      .eq("restaurant_id", restaurantId)
      .is("deleted_at", null),
  ]);

  if (!categories?.length) {
    return <p className="text-zinc-600 dark:text-zinc-400">{t.empty}</p>;
  }

  const counts = new Map<string, number>();
  items?.forEach((i) => {
    if (i.category_id) counts.set(i.category_id, (counts.get(i.category_id) ?? 0) + 1);
  });

  return (
    <ul className="flex flex-col divide-y divide-zinc-200 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
      {categories.map((c, index) => (
        <li key={c.id} className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-1">
            <form action={moveCategory}>
              <input type="hidden" name="id" value={c.id} />
              <input type="hidden" name="direction" value="up" />
              <button
                type="submit"
                disabled={index === 0}
                aria-label={t.moveUp}
                className={smallButton}
              >
                ▲
              </button>
            </form>
            <form action={moveCategory}>
              <input type="hidden" name="id" value={c.id} />
              <input type="hidden" name="direction" value="down" />
              <button
                type="submit"
                disabled={index === categories.length - 1}
                aria-label={t.moveDown}
                className={smallButton}
              >
                ▼
              </button>
            </form>
          </div>

          <form action={renameCategory} className="flex min-w-0 flex-1 items-center gap-2">
            <input type="hidden" name="id" value={c.id} />
            <input
              name="name"
              required
              maxLength={80}
              defaultValue={c.name}
              aria-label={c.name}
              className="h-10 min-w-0 flex-1 rounded-lg border border-zinc-300 bg-transparent px-3 text-base outline-none focus:border-zinc-900 dark:border-zinc-700 dark:focus:border-zinc-100"
            />
            <button type="submit" className={smallButton}>
              {t.save}
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-zinc-600 dark:text-zinc-400">
              {t.items(counts.get(c.id) ?? 0)}
            </span>
            {!c.is_active && (
              <span className="rounded-full bg-zinc-200 px-2 py-0.5 text-xs text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                {t.hidden}
              </span>
            )}
            <form action={setCategoryActive}>
              <input type="hidden" name="id" value={c.id} />
              <input type="hidden" name="active" value={String(!c.is_active)} />
              <button type="submit" className={smallButton}>
                {c.is_active ? t.hide : t.show}
              </button>
            </form>
            <form action={deleteCategory}>
              <input type="hidden" name="id" value={c.id} />
              <ConfirmButton message={t.confirmDelete(c.name)} className={smallButton}>
                {t.delete}
              </ConfirmButton>
            </form>
          </div>
        </li>
      ))}
    </ul>
  );
}
