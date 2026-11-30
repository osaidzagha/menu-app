import { Suspense } from "react";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { strings } from "@/lib/strings";
import { BrandingForm } from "./branding-form";

const t = strings.branding;

export default function BrandingPage() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 p-4 py-6">
      <div>
        <h1 className="text-xl font-semibold">{t.title}</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">{t.hint}</p>
      </div>
      <Suspense fallback={<p>{strings.loading}</p>}>
        <Form />
      </Suspense>
    </main>
  );
}

async function Form() {
  const session = await requireSession(["owner"]);
  const supabase = await createClient();
  const { data } = await supabase
    .from("restaurants")
    .select("name, logo_url, cover_url, brand_color, font_key")
    .eq("id", session.restaurant!.id)
    .single();
  return (
    <BrandingForm
      values={{
        name: data!.name,
        logoUrl: data!.logo_url,
        coverUrl: data!.cover_url,
        brandColor: data!.brand_color,
        fontKey: data!.font_key,
      }}
    />
  );
}
