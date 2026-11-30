import { Suspense } from "react";
import { requireSession } from "@/lib/auth";
import { strings } from "@/lib/strings";

export default function AdminRestaurantsPage() {
  return (
    <main className="flex-1 p-4">
      <h1 className="mb-2 text-xl font-semibold">{strings.admin.title}</h1>
      <Suspense fallback={<p>{strings.loading}</p>}>
        <Content />
      </Suspense>
    </main>
  );
}

async function Content() {
  await requireSession(["super_admin"]);
  return (
    <p className="text-zinc-600 dark:text-zinc-400">{strings.admin.comingSoon}</p>
  );
}
