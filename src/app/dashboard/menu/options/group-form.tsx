"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { saveGroup, type GroupFormState } from "./actions";
import { strings } from "@/lib/strings";

const t = strings.menu.options;
type GroupType = "choose" | "extras" | "removals";

const input =
  "h-11 w-full rounded-lg border border-zinc-300 bg-transparent px-3 text-base outline-none focus:border-emerald-600 dark:border-zinc-700 dark:focus:border-emerald-500";

export type GroupValues = {
  id?: string;
  name?: string;
  type?: GroupType;
  required?: boolean;
  min_select?: number;
  max_select?: number;
};

export function GroupForm({ group }: { group?: GroupValues }) {
  const [state, action, pending] = useActionState<GroupFormState, FormData>(saveGroup, undefined);
  const [type, setType] = useState<GroupType>(group?.type ?? "choose");
  const [required, setRequired] = useState(group?.required ?? true);
  const keep = !!group?.id && type === group.type && required === group.required;

  return (
    <form action={action} className="flex flex-col gap-4">
      {group?.id && <input type="hidden" name="id" value={group.id} />}

      <label className="flex flex-col gap-1 text-sm font-medium">
        {t.name}
        <input name="name" required maxLength={80} placeholder={t.namePlaceholder} defaultValue={group?.name ?? ""} className={input} />
      </label>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">{t.type}</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {(["choose", "extras", "removals"] as const).map((k) => (
            <label
              key={k}
              className={`flex cursor-pointer flex-col gap-1 rounded-xl border p-4 ${
                type === k
                  ? "border-emerald-600 bg-emerald-50 dark:border-emerald-500 dark:bg-emerald-950"
                  : "border-zinc-300 bg-white dark:border-zinc-700 dark:bg-zinc-900"
              }`}
            >
              <input
                type="radio"
                name="type"
                value={k}
                checked={type === k}
                onChange={() => {
                  setType(k);
                  setRequired(k === "choose");
                }}
                className="sr-only"
              />
              <span className="font-semibold">{t.types[k]}</span>
              <span className="text-sm text-zinc-600 dark:text-zinc-400">{t.typeHelp[k]}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {type === "choose" && (
        <label className="flex items-center gap-3 text-sm font-medium">
          <input
            type="checkbox"
            name="required"
            checked={required}
            onChange={(e) => setRequired(e.target.checked)}
            className="h-5 w-5 accent-emerald-600"
          />
          {t.required}
        </label>
      )}

      {/* Rules are set from the kind of choice; existing custom limits are kept. */}
      <input type="hidden" name="min_select" value={keep ? group!.min_select : type === "choose" && required ? 1 : 0} />
      <input type="hidden" name="max_select" value={keep ? group!.max_select : type === "choose" ? 1 : 10} />

      {state?.error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="h-11 rounded-lg bg-emerald-700 hover:bg-emerald-800 px-5 font-medium text-white disabled:opacity-60 dark:bg-emerald-500 dark:text-emerald-950 dark:hover:bg-emerald-400"
        >
          {pending ? t.saving : t.save}
        </button>
        <Link href="/dashboard/menu/options" className="text-sm underline">
          {t.back}
        </Link>
      </div>
    </form>
  );
}
