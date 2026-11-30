"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getOrderStatus, type OrderStatusData } from "./actions";
import { markOrderDone } from "@/lib/customer/cart-store";
import { strings } from "@/lib/strings";
import { themeStyle } from "@/lib/branding";

const t = strings.customer.status;
const STEPS = ["new", "preparing", "ready", "served"] as const;

export function StatusView({
  id,
  secret,
  initial,
}: {
  id: string;
  secret: string;
  initial: NonNullable<OrderStatusData>;
}) {
  const [data, setData] = useState(initial);
  const finished = data.status === "served" || data.status === "cancelled";

  useEffect(() => {
    if (finished) {
      markOrderDone(id);
      return;
    }
    // The customer page polls; the staff board uses realtime.
    const timer = setInterval(async () => {
      try {
        const next = await getOrderStatus(id, secret);
        if (next) setData(next);
      } catch {}
    }, 5000);
    return () => clearInterval(timer);
  }, [id, secret, finished]);

  const index = STEPS.indexOf(data.status as (typeof STEPS)[number]);

  return (
    <main style={themeStyle(data.theme)} className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center gap-6 p-6 text-center">
      <div className="mt-6 flex flex-col gap-1">
        <h1 className="text-5xl font-bold">#{data.number}</h1>
        <p className="text-zinc-600 dark:text-zinc-400">{t.table(data.table)}</p>
      </div>

      {data.status === "cancelled" ? (
        <p role="status" className="rounded-lg bg-red-100 p-4 text-red-900">
          {t.cancelled}
        </p>
      ) : (
        <ol className="flex w-full flex-col gap-2 text-left" aria-live="polite">
          {STEPS.map((step, i) => (
            <li
              key={step}
              aria-current={i === index ? "step" : undefined}
              className={`flex items-center gap-3 rounded-xl border p-4 ${
                i === index
                  ? "border-[var(--brand)] bg-zinc-100 font-semibold ring-1 ring-[var(--brand)] dark:bg-zinc-800"
                  : i < index
                    ? "border-zinc-200 text-zinc-500 dark:border-zinc-800"
                    : "border-zinc-200 text-zinc-400 dark:border-zinc-800"
              }`}
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full border text-xs">
                {i < index ? "✓" : i + 1}
              </span>
              {t.steps[step]}
            </li>
          ))}
        </ol>
      )}

      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        {t.total}: {data.total} JOD
      </p>
      <Link
        href={data.orderMoreUrl}
        className="rounded-xl bg-[var(--brand)] px-6 py-3 font-medium text-[var(--on-brand)]"
      >
        {t.orderMore}
      </Link>
    </main>
  );
}
