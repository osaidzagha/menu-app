import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { strings } from "@/lib/strings";
import { ItemForm } from "../item-form";

export default function EditItemPage({ params }: PageProps<"/dashboard/menu/items/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 p-4 py-6">
      <h1 className="text-xl font-semibold">{strings.menu.items.editTitle}</h1>
      <Suspense fallback={<p>{strings.loading}</p>}>
        <Form params={params} />
      </Suspense>
    </main>
  );
}

async function Form({ params }: { params: PageProps<"/dashboard/menu/items/[id]">["params"] }) {
  const { id } = await params;
  const session = await requireSession(["owner"]);
  const supabase = await createClient();
  const restaurantId = session.restaurant!.id;

  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const [{ data: item }, { data: categories }, { data: groups }, { data: links }] = await Promise.all([
    supabase
      .from("items")
      .select("id, name, description, base_price, category_id, is_available, image_url")
      .eq("id", id)
      .eq("restaurant_id", restaurantId)
      .is("deleted_at", null)
      .maybeSingle(),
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
    supabase.from("item_option_groups").select("group_id").eq("item_id", id).eq("restaurant_id", restaurantId),
  ]);
  if (!item) notFound();
  return (
    <ItemForm
      item={{ ...item, group_ids: (links ?? []).map((l) => l.group_id) }}
      categories={categories ?? []}
      groups={groups ?? []}
    />
  );
}
