"use client";

import { useActionState } from "react";
import { addTables, type TableFormState } from "./actions";
import { strings } from "@/lib/strings";

const t = strings.tables;

export function AddTablesForm() {
  const [state, action, pending] = useActionState<TableFormState, FormData>(addTables, undefined);
  return (
    <form action={action} className="flex flex-col gap-2">
      <h2 className="font-semibold">{t.addTitle}</h2>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">{t.addHint}</p>
      <div className="flex gap-2">
        <input
          name="count"
          type="number"
          min={1}
          max={100}
          required
          defaultValue={10}
          aria-label={t.count}
          className="h-11 w-28 rounded-lg border border-zinc-300 bg-transparent px-3 text-base outline-none focus:border-emerald-600 dark:border-zinc-700 dark:focus:border-emerald-500"
        />
        <button
          type="submit"
          disabled={pending}
          className="h-11 rounded-lg bg-emerald-700 hover:bg-emerald-800 px-5 font-medium text-white disabled:opacity-60 dark:bg-emerald-500 dark:text-emerald-950 dark:hover:bg-emerald-400"
        >
          {pending ? t.adding : t.add}
        </button>
      </div>
      {state?.error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}
    </form>
  );
}
