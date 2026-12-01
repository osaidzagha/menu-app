"use client";

import { useActionState, useRef } from "react";
import { addChoice, type ChoiceFormState } from "./actions";
import { strings } from "@/lib/strings";

const t = strings.menu.options;
const input =
  "h-11 min-w-0 rounded-lg border border-zinc-300 bg-transparent px-3 text-base outline-none focus:border-emerald-600 dark:border-zinc-700 dark:focus:border-emerald-500";

export function AddChoiceForm({ groupId, free }: { groupId: string; free: boolean }) {
  const ref = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState<ChoiceFormState, FormData>(async (prev, fd) => {
    const result = await addChoice(prev, fd);
    if (!result?.error) ref.current?.reset();
    return result;
  }, undefined);

  return (
    <form ref={ref} action={action} className="flex flex-col gap-2">
      <input type="hidden" name="group_id" value={groupId} />
      <div className="flex flex-col gap-2 sm:flex-row">
        <input name="name" required maxLength={80} placeholder={t.choiceName} aria-label={t.choiceName} className={input + " flex-1"} />
        {!free && (
          <input name="price" inputMode="decimal" placeholder={t.choicePrice} aria-label={t.choicePrice} className={input + " sm:w-40"} />
        )}
        <button
          type="submit"
          disabled={pending}
          className="h-11 rounded-lg bg-emerald-700 hover:bg-emerald-800 px-5 font-medium text-white disabled:opacity-60 dark:bg-emerald-500 dark:text-emerald-950 dark:hover:bg-emerald-400"
        >
          {t.addChoice}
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
