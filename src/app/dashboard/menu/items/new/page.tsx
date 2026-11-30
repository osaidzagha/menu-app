import { Suspense } from "react";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { strings } from "@/lib/strings";
import { ItemForm } from "../item-form";

export default function NewItemPage() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 p-4 py-6">
      <h1 className="text-xl font-semibold">{strings.menu.items.newTitle}</h1>
      <Suspense fallback={<p>{strings.loading}</p>}>
        <Form />
      </Suspense>
    </main>
  );
}

async function Form() {
  const session = await requireSession(["owner"]);
  const supabase = await createClient();
  const { data: categories } = await supabase
    .from("categories")
    .select("id, name")
    .eq("restaurant_id", session.restaurant!.id)
    .is("deleted_at", null)
    .order("sort_order");
  const { data: groups } = await supabase
    .from("option_groups")
    .select("id, name")
    .eq("restaurant_id", session.restaurant!.id)
    .is("deleted_at", null)
    .order("created_at");
  return <ItemForm categories={categories ?? []} groups={groups ?? []} />;
}
