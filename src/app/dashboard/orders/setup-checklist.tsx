import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { strings } from "@/lib/strings";

const t = strings.setup;

/** First-run guide for owners. Renders nothing once the venue has a menu, a logo and a table. */
export async function SetupChecklist({ restaurantId, slug }: { restaurantId: string; slug: string }) {
  const supabase = await createClient();
  const [items, tables, restaurant] = await Promise.all([
    supabase.from("items").select("id", { count: "exact", head: true }).eq("restaurant_id", restaurantId).is("deleted_at", null),
    supabase.from("tables").select("token").eq("restaurant_id", restaurantId).is("deleted_at", null).limit(1),
    supabase.from("restaurants").select("logo_url").eq("id", restaurantId).single(),
  ]);

  const hasMenu = (items.count ?? 0) > 0;
  const hasTable = (tables.data?.length ?? 0) > 0;
  const hasBrand = !!restaurant.data?.logo_url;
  if (hasMenu && hasTable && hasBrand) return null;

  const steps = [
    { ...t.menu, done: hasMenu, href: "/dashboard/menu/import" },
    { ...t.branding, done: hasBrand, href: "/dashboard/branding" },
    { ...t.tables, done: hasTable, href: "/dashboard/tables" },
  ];
  const previewToken = tables.data?.[0]?.token;

  return (
    <section className="mx-auto w-full max-w-3xl p-4">
      <h1 className="text-2xl font-semibold tracking-tight">{t.title}</h1>
      <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{t.hint}</p>
      <ol className="mt-5 divide-y divide-zinc-200 border-y border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
        {steps.map((s) => (
          <li key={s.title} className="flex items-center gap-4 py-4">
            <span
              aria-hidden
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-xs ${
                s.done ? "border-emerald-600 bg-emerald-600 text-white" : "border-zinc-300 dark:border-zinc-600"
              }`}
            >
              {s.done ? "✓" : ""}
            </span>
            <div className="min-w-0 flex-1">
              <div className={`font-medium ${s.done ? "text-zinc-500 line-through" : ""}`}>{s.title}</div>
              {!s.done && <div className="text-sm text-zinc-600 dark:text-zinc-400">{s.body}</div>}
            </div>
            {s.done ? (
              <span className="text-sm text-zinc-500">{t.done}</span>
            ) : (
              <Link href={s.href} className="shrink-0 rounded-lg bg-emerald-700 hover:bg-emerald-800 px-4 py-2 text-sm font-medium text-white dark:bg-emerald-500 dark:text-emerald-950 dark:hover:bg-emerald-400">
                {s.cta}
              </Link>
            )}
          </li>
        ))}
      </ol>
      {hasTable && hasMenu && previewToken && (
        <Link href={`/r/${slug}/${previewToken}`} className="mt-4 inline-block text-sm underline">
          {t.preview}
        </Link>
      )}
    </section>
  );
}
