"use client";

import { useActionState, useRef, useState } from "react";
import { addStaff, changeMyPassword, setStaffActive, setStaffPassword, type TeamState } from "./actions";

const field =
  "h-12 w-full rounded-xl border border-zinc-300 bg-transparent px-3 text-base outline-none focus:border-emerald-600 dark:border-zinc-700 dark:focus:border-emerald-500";
const primary =
  "h-12 rounded-xl bg-emerald-700 px-5 font-medium text-white hover:bg-emerald-800 disabled:opacity-60 dark:bg-emerald-500 dark:text-emerald-950 dark:hover:bg-emerald-400";
const secondary = "h-11 rounded-xl border border-zinc-300 px-4 text-sm font-medium dark:border-zinc-700";

// Easy to read out loud: no look-alike characters.
function suggest() {
  const a = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint32Array(12));
  return Array.from(bytes, (b) => a[b % a.length]).join("");
}

function Message({ state }: { state: TeamState }) {
  if (state?.error)
    return (
      <p role="alert" className="text-sm text-red-600 dark:text-red-400">
        {state.error}
      </p>
    );
  if (state?.success)
    return (
      <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">
        {state.success}
      </p>
    );
  return null;
}

function PasswordField({ name, label, formKey }: { name: string; label: string; formKey?: number }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium">
      {label}
      <div className="flex gap-2">
        <input key={formKey} ref={ref} name={name} type="text" required minLength={10} autoComplete="off" className={field} />
        <button type="button" className={`${secondary} shrink-0`} onClick={() => ref.current && (ref.current.value = suggest())}>
          Suggest
        </button>
      </div>
    </label>
  );
}

export function AddStaffForm() {
  const [state, action, pending] = useActionState<TeamState, FormData>(addStaff, undefined);
  return (
    <form action={action} key={state?.success ?? "form"} className="grid gap-4 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:grid-cols-2 dark:border-zinc-800 dark:bg-zinc-900/60">
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Name
        <input name="name" required maxLength={80} className={field} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Email (they sign in with this)
        <input name="email" type="email" required autoComplete="off" className={field} />
      </label>
      <div className="sm:col-span-2">
        <PasswordField name="password" label="Password (at least 10 characters)" />
      </div>
      <div className="flex flex-col gap-3 sm:col-span-2">
        <Message state={state} />
        <button type="submit" disabled={pending} className={`${primary} self-start`}>
          {pending ? "Adding..." : "Add staff member"}
        </button>
      </div>
    </form>
  );
}

export function StaffRow({ id, name, email, active }: { id: string; name: string; email: string; active: boolean }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<TeamState, FormData>(setStaffPassword, undefined);
  return (
    <li className={`rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/60 ${active ? "" : "opacity-70"}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="truncate font-semibold">{name}</span>
            {!active && <span className="rounded-full bg-zinc-200 px-2 py-0.5 text-xs dark:bg-zinc-700">No access</span>}
          </div>
          <div className="truncate text-sm text-zinc-600 dark:text-zinc-400">{email}</div>
        </div>
        <div className="flex gap-2">
          <button type="button" className={secondary} onClick={() => setOpen((o) => !o)}>
            New password
          </button>
          <form
            action={setStaffActive}
            onSubmit={(e) => {
              if (active && !confirm(`Remove ${name}'s access? They will be signed out and cannot sign in again until you restore it.`)) e.preventDefault();
            }}
          >
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="active" value={String(!active)} />
            <button type="submit" className={secondary}>
              {active ? "Remove access" : "Restore access"}
            </button>
          </form>
        </div>
      </div>
      {open && (
        <form action={action} className="mt-4 flex flex-col gap-3 border-t border-zinc-200 pt-4 dark:border-zinc-800">
          <input type="hidden" name="id" value={id} />
          <PasswordField name="password" label="New password" formKey={state?.success ? 1 : 0} />
          <Message state={state} />
          <button type="submit" disabled={pending} className={`${primary} self-start`}>
            {pending ? "Saving..." : "Save password"}
          </button>
        </form>
      )}
    </li>
  );
}

export function MyPasswordForm() {
  const [state, action, pending] = useActionState<TeamState, FormData>(changeMyPassword, undefined);
  return (
    <form action={action} key={state?.success ?? "form"} className="grid gap-4 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:grid-cols-2 dark:border-zinc-800 dark:bg-zinc-900/60">
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        New password
        <input name="password" type="password" required minLength={10} autoComplete="new-password" className={field} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Repeat it
        <input name="again" type="password" required minLength={10} autoComplete="new-password" className={field} />
      </label>
      <div className="flex flex-col gap-3 sm:col-span-2">
        <Message state={state} />
        <button type="submit" disabled={pending} className={`${primary} self-start`}>
          {pending ? "Saving..." : "Change my password"}
        </button>
      </div>
    </form>
  );
}
