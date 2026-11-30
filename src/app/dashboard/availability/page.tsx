import { Suspense } from "react";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { strings } from "@/lib/strings";
import { AvailabilityBoard, type Row } from "./board";

const t = strings.availability;

export default function AvailabilityPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 p-4 py-6">
      <div>
        <h1 className="text-xl font-semibold">{t.title}</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">{t.hint}</p>
      </div>
      <Suspense fallback={<p>{strings.loading}</p>}>
        <Board />
      </Suspense>
    </main>
  );
}

async function Board() {
  const session = await requireSession(["owner", "staff"]);
  const restaurantId = session.restaurant!.id;
  const supabase = await createClient();

  const [{ data: items }, { data: categories }, { data: groups }, { data: choices }] = await Promise.all([
    supabase
      .from("items")
      .select("id, name, is_available, category_id")
      .eq("restaurant_id", restaurantId)
      .is("deleted_at", null)
      .order("sort_order")
      .order("created_at"),
    supabase
      .from("categories")
      .select("id, name")
      .eq("restaurant_id", restaurantId)
      .is("deleted_at", null)
      .order("sort_order"),
    supabase
      .from("option_groups")
      .select("id, name")
      .eq("restaurant_id", restaurantId)
      .is("deleted_at", null)
      .order("created_at"),
    supabase
      .from("option_choices")
      .select("id, name, is_available, group_id")
      .eq("restaurant_id", restaurantId)
      .is("deleted_at", null)
      .order("sort_order")
      .order("created_at"),
  ]);

  const catName = new Map((categories ?? []).map((c) => [c.id, c.name]));
  const catOrder = new Map((categories ?? []).map((c, i) => [c.name, i]));
  const itemRows: Row[] = (items ?? [])
    .map((i) => ({
      id: i.id,
      name: i.name,
      group: (i.category_id && catName.get(i.category_id)) || t.uncategorized,
      available: i.is_available,
    }))
    .sort((a, b) => (catOrder.get(a.group) ?? 999) - (catOrder.get(b.group) ?? 999));

  const groupName = new Map((groups ?? []).map((g) => [g.id, g.name]));
  const groupOrder = new Map((groups ?? []).map((g, i) => [g.name, i]));
  const choiceRows: Row[] = (choices ?? [])
    .filter((c) => groupName.has(c.group_id))
    .map((c) => ({ id: c.id, name: c.name, group: groupName.get(c.group_id)!, available: c.is_available }))
    .sort((a, b) => (groupOrder.get(a.group) ?? 0) - (groupOrder.get(b.group) ?? 0));

  return <AvailabilityBoard items={itemRows} choices={choiceRows} />;
}
