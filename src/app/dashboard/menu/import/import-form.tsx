"use client";

import { useActionState, useMemo, useState } from "react";
import Link from "next/link";
import { parseMenu } from "@/lib/menu-import";
import { strings } from "@/lib/strings";
import { importMenu } from "./actions";

const t = strings.menu.import;

export function ImportForm() {
  const [text, setText] = useState("");
  const [state, action, pending] = useActionState(importMenu, undefined);
  const parsed = useMemo(() => parseMenu(text), [text]);
  const count = parsed.categories.reduce((n, c) => n + c.items.length, 0);

  if (state?.done) {
    return (
      <div className="flex flex-col items-start gap-4">
        <p role="status" className="text-lg font-medium">
          {t.done(state.done.items, state.done.categories)}
        </p>
        <Link
          href="/dashboard/menu"
          className="rounded-lg bg-emerald-700 hover:bg-emerald-800 px-4 py-2.5 text-sm font-medium text-white dark:bg-emerald-500 dark:text-emerald-950 dark:hover:bg-emerald-400"
        >
          {t.viewItems}
        </Link>
      </div>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-5">
      <label className="flex flex-col gap-1 text-sm font-medium">
        {t.label}
        <textarea
          name="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={12}
          placeholder={t.placeholder}
          className="rounded-lg border border-zinc-300 bg-transparent p-3 font-mono text-sm font-normal outline-none focus:border-emerald-600 dark:border-zinc-700 dark:focus:border-emerald-500"
        />
      </label>

      {text.trim() && (
        <section aria-live="polite" className="flex flex-col gap-3">
          <h2 className="font-semibold">{t.preview(count)}</h2>
          {parsed.categories.map((c, i) => (
            <div key={i}>
              <h3 className="text-sm font-semibold">{c.name || t.noCategory}</h3>
              <ul className="mt-1 divide-y divide-zinc-200 text-sm dark:divide-zinc-800">
                {c.items.map((it, j) => (
                  <li key={j} className="flex justify-between gap-3 py-1.5">
                    <span className="min-w-0 truncate">{it.name}</span>
                    <span className="tabular-nums">{it.price}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {parsed.skipped.length > 0 && (
            <p className="text-sm text-amber-800 dark:text-amber-300">
              {t.skipped(parsed.skipped.length)}: {parsed.skipped.slice(0, 3).join(" / ")}
            </p>
          )}
        </section>
      )}

      {state?.error && (
        <p role="alert" className="text-sm text-red-600">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending || count === 0}
        className="self-start rounded-lg bg-emerald-700 hover:bg-emerald-800 px-5 py-2.5 text-sm font-medium text-white disabled:opacity-50 dark:bg-emerald-500 dark:text-emerald-950 dark:hover:bg-emerald-400"
      >
        {pending ? t.importing : t.importButton(count)}
      </button>
    </form>
  );
}
