"use client";

import { useActionState } from "react";
import { addCategory, type AddCategoryState } from "./actions";
import { strings } from "@/lib/strings";

const t = strings.menu.categories;

export function AddCategoryForm() {
  const [state, action, pending] = useActionState<AddCategoryState, FormData>(
    addCategory,
    undefined,
  );

  return (
    <form action={action} className="flex flex-col gap-2">
      <label htmlFor="new-category" className="text-sm font-medium">
        {t.addLabel}
      </label>
      <div className="flex gap-2">
        <input
          id="new-category"
          name="name"
          required
          maxLength={80}
          placeholder={t.addPlaceholder}
          className="h-11 min-w-0 flex-1 rounded-lg border border-zinc-300 bg-transparent px-3 text-base outline-none focus:border-zinc-900 dark:border-zinc-700 dark:focus:border-zinc-100"
        />
        <button
          type="submit"
          disabled={pending}
          className="h-11 rounded-lg bg-zinc-900 px-5 font-medium text-white transition-opacity disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900"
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
