"use client";

import { useActionState } from "react";
import { createRestaurant, type CreateRestaurantState } from "./actions";
import { strings } from "@/lib/strings";

const input =
  "h-11 rounded-lg border border-zinc-300 bg-transparent px-3 text-base outline-none focus:border-emerald-600 dark:border-zinc-700 dark:focus:border-emerald-500";

export function CreateRestaurantForm() {
  const [state, action, pending] = useActionState<CreateRestaurantState, FormData>(
    createRestaurant,
    undefined,
  );
  const v = state?.values;

  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        {strings.admin.name}
        <input name="name" required maxLength={120} defaultValue={v?.name} className={input} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        {strings.admin.slug}
        <input name="slug" maxLength={60} defaultValue={v?.slug} className={input} />
        <span className="text-xs font-normal text-zinc-500">{strings.admin.slugHint}</span>
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        {strings.admin.ownerName}
        <input name="ownerName" required defaultValue={v?.ownerName} className={input} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        {strings.admin.ownerEmail}
        <input
          name="ownerEmail"
          type="email"
          required
          autoComplete="off"
          defaultValue={v?.ownerEmail}
          className={input}
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium sm:col-span-2">
        {strings.admin.password}
        <input
          name="password"
          type="text"
          required
          minLength={10}
          autoComplete="off"
          className={input}
        />
      </label>
      <div className="flex flex-col gap-3 sm:col-span-2">
        {state?.error && (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {state.error}
          </p>
        )}
        {state?.success && (
          <p role="status" className="text-sm text-green-700 dark:text-green-400">
            {state.success}
          </p>
        )}
        <button
          type="submit"
          disabled={pending}
          className="h-11 self-start rounded-lg bg-emerald-700 hover:bg-emerald-800 px-5 font-medium text-white transition-opacity disabled:opacity-60 dark:bg-emerald-500 dark:text-emerald-950 dark:hover:bg-emerald-400"
        >
          {pending ? strings.admin.creating : strings.admin.create}
        </button>
      </div>
    </form>
  );
}
