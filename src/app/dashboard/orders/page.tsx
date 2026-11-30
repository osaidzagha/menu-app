import { Suspense } from "react";
import { requireSession } from "@/lib/auth";
import { strings } from "@/lib/strings";

export default function OrdersPage() {
  return (
    <main className="flex-1 p-4">
      <h1 className="mb-2 text-xl font-semibold">{strings.orders.title}</h1>
      <Suspense fallback={<p>{strings.loading}</p>}>
        <OrdersBoard />
      </Suspense>
    </main>
  );
}

async function OrdersBoard() {
  await requireSession(["owner", "staff"]);
  return (
    <p className="text-zinc-600 dark:text-zinc-400">{strings.orders.comingSoon}</p>
  );
}
