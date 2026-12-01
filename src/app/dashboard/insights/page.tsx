import { Suspense } from "react";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { strings } from "@/lib/strings";

const t = strings.insights;
const DAYS = 7;

export default function InsightsPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 p-4 py-6">
      <div>
        <h1 className="text-xl font-semibold">{t.title}</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">{t.hint}</p>
      </div>
      <Suspense fallback={<p>{strings.loading}</p>}>
        <Insights />
      </Suspense>
    </main>
  );
}

const avgMinutes = (ms: number[]) => (ms.length ? ms.reduce((a, b) => a + b, 0) / ms.length / 60000 : null);

async function Insights() {
  const session = await requireSession(["owner"]);
  const restaurantId = session.restaurant!.id;
  const supabase = await createClient();
  // eslint-disable-next-line react-hooks/purity -- request-time value, rendered once per request
  const since = new Date(Date.now() - DAYS * 86400000).toISOString();

  const [{ data: restaurant }, { data: orders }, { data: requests }] = await Promise.all([
    supabase.from("restaurants").select("timezone").eq("id", restaurantId).single(),
    supabase
      .from("orders")
      .select("id, status, created_at, updated_at")
      .eq("restaurant_id", restaurantId)
      .gte("created_at", since)
      .neq("status", "cancelled")
      .limit(2000),
    supabase
      .from("table_requests")
      .select("created_at, resolved_at, status")
      .eq("restaurant_id", restaurantId)
      .gte("created_at", since)
      .limit(2000),
  ]);

  const list = orders ?? [];
  if (list.length === 0) return <p className="text-zinc-600 dark:text-zinc-400">{t.empty}</p>;

  const ids = list.map((o) => o.id);
  const { data: lines } = await supabase
    .from("order_items")
    .select("item_name, quantity")
    .eq("restaurant_id", restaurantId)
    .in("order_id", ids);

  const served = list.filter((o) => o.status === "served");
  const serve = avgMinutes(served.map((o) => +new Date(o.updated_at) - +new Date(o.created_at)));
  const done = (requests ?? []).filter((r) => r.resolved_at);
  const response = avgMinutes(done.map((r) => +new Date(r.resolved_at!) - +new Date(r.created_at)));

  const tz = restaurant?.timezone ?? "Asia/Amman";
  const fmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: tz });
  const byHour = Array<number>(24).fill(0);
  list.forEach((o) => (byHour[Number(fmt.format(new Date(o.created_at)))] += 1));
  const max = Math.max(...byHour, 1);
  const hours = byHour.map((n, h) => ({ h, n })).filter((x) => x.n > 0);

  const totals = new Map<string, number>();
  (lines ?? []).forEach((l) => totals.set(l.item_name, (totals.get(l.item_name) ?? 0) + l.quantity));
  const top = [...totals.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);

  const stat = (label: string, value: string, hint?: string) => (
    <div className="flex flex-col gap-1 border-t border-zinc-200 pt-3 dark:border-zinc-800">
      <span className="text-sm text-zinc-600 dark:text-zinc-400">{label}</span>
      <span className="text-3xl font-semibold tracking-tight">{value}</span>
      {hint && <span className="text-xs text-zinc-500">{hint}</span>}
    </div>
  );

  return (
    <>
      <div className="grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-4">
        {stat(t.orders, String(list.length))}
        {stat(t.serve, serve === null ? t.none : t.minutes(serve), t.serveHint)}
        {stat(t.requests, String((requests ?? []).length))}
        {stat(t.response, response === null ? t.none : t.minutes(response), t.responseHint)}
      </div>

      <section>
        <h2 className="mb-3 font-semibold">{t.busiest}</h2>
        <ul className="flex flex-col gap-1.5">
          {hours.map(({ h, n }) => (
            <li key={h} className="flex items-center gap-3 text-sm">
              <span className="w-12 shrink-0 text-zinc-600 tabular-nums dark:text-zinc-400">
                {String(h).padStart(2, "0")}:00
              </span>
              <span className="h-3 rounded-sm bg-emerald-700 hover:bg-emerald-800 dark:bg-zinc-100" style={{ width: `${(n / max) * 100}%` }} />
              <span className="tabular-nums">{n}</span>
            </li>
          ))}
        </ul>
      </section>

      {top.length > 0 && (
        <section>
          <h2 className="mb-3 font-semibold">{t.top}</h2>
          <ol className="flex flex-col divide-y divide-zinc-200 border-y border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
            {top.map(([name, n]) => (
              <li key={name} className="flex justify-between py-2.5">
                <span>{name}</span>
                <span className="tabular-nums text-zinc-600 dark:text-zinc-400">{t.times(n)}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </>
  );
}
