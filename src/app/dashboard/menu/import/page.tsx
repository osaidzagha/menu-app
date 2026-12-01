import { requireSession } from "@/lib/auth";
import { Suspense } from "react";
import { strings } from "@/lib/strings";
import { ImportForm } from "./import-form";

const t = strings.menu.import;

export default function ImportPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-4 py-6">
      <div>
        <h1 className="text-xl font-semibold">{t.title}</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">{t.hint}</p>
        <pre className="mt-3 overflow-x-auto rounded-lg bg-zinc-100 p-3 text-sm dark:bg-zinc-900">{t.example}</pre>
      </div>
      <Suspense fallback={<p>{strings.loading}</p>}>
        <Guard />
      </Suspense>
    </main>
  );
}

async function Guard() {
  await requireSession(["owner"]);
  return <ImportForm />;
}
