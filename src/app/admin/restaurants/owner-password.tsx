"use client";

import { useActionState, useState } from "react";
import { setOwnerPassword, type OwnerPasswordState } from "./actions";

export function OwnerPassword({ ownerId }: { ownerId: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<OwnerPasswordState, FormData>(setOwnerPassword, undefined);
  return (
    <div className="flex flex-col items-end gap-2">
      <button type="button" onClick={() => setOpen((o) => !o)} className="h-11 rounded-xl border border-zinc-300 px-4 text-sm font-medium dark:border-zinc-700">
        New password
      </button>
      {open && (
        <form action={action} className="flex flex-col items-end gap-2">
          <input type="hidden" name="ownerId" value={ownerId} />
          <input name="password" type="text" required minLength={10} autoComplete="off" placeholder="At least 10 characters" className="h-11 w-64 rounded-xl border border-zinc-300 bg-transparent px-3 text-base dark:border-zinc-700" />
          {state?.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
          {state?.success && <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">{state.success}</p>}
          <button type="submit" disabled={pending} className="h-11 rounded-xl bg-emerald-700 px-4 text-sm font-medium text-white disabled:opacity-60 dark:bg-emerald-500 dark:text-emerald-950">
            {pending ? "Saving..." : "Save password"}
          </button>
        </form>
      )}
    </div>
  );
}
