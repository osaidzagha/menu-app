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

  return (
    <form action={action} className="flex flex-col gap-4">
      {group?.id && <input type="hidden" name="id" value={group.id} />}

      <label className="flex flex-col gap-1 text-sm font-medium">
        {t.name}
        <input name="name" required maxLength={80} placeholder={t.namePlaceholder} defaultValue={group?.name ?? ""} className={input} />
      </label>

      <label className="flex flex-col gap-1 text-sm font-medium">
        {t.type}
        <select
          name="type"
          value={type}
          onChange={(e) => {
            const next = e.target.value as GroupType;
            setType(next);
            setRequired(next === "choose");
          }}
          className={input}
        >
          {(["choose", "extras", "removals"] as const).map((k) => (
            <option key={k} value={k}>
              {t.types[k]}
            </option>
          ))}
        </select>
        <span className="text-xs font-normal text-zinc-600 dark:text-zinc-400">{t.typeHelp[type]}</span>
      </label>

      <label className="flex items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          name="required"
          checked={required}
          onChange={(e) => setRequired(e.target.checked)}
          className="h-4 w-4"
        />
        {t.required}
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm font-medium">
          {t.min}
          <input
            name="min_select"
            type="number"
            min={required ? 1 : 0}
            max={50}
            defaultValue={group?.min_select ?? (type === "choose" ? 1 : 0)}
            disabled={!required}
            className={input + " disabled:opacity-50"}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          {t.max}
          <input name="max_select" type="number" min={1} max={50} defaultValue={group?.max_select ?? 1} className={input} />
        </label>
      </div>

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
