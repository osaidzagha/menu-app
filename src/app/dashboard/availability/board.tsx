"use client";

import { useState, useTransition } from "react";
import { setItemAvailability, setChoiceAvailability } from "./actions";
import { strings } from "@/lib/strings";

const t = strings.availability;

export type Row = { id: string; name: string; group: string; available: boolean };

function Switch({
  row,
  save,
  onFail,
}: {
  row: Row;
  save: (id: string, v: boolean) => Promise<boolean>;
  onFail: () => void;
}) {
  const [on, setOn] = useState(row.available);
  const [, startTransition] = useTransition();
  const [prevProp, setPrevProp] = useState(row.available);
  // Follow server data when it changes (e.g. after revalidation).
  if (prevProp !== row.available) {
    setPrevProp(row.available);
    setOn(row.available);
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={row.name}
      onClick={() => {
        const next = !on;
        setOn(next);
        startTransition(async () => {
          const ok = await save(row.id, next);
          if (!ok) {
            setOn(!next);
            onFail();
          }
        });
      }}
      className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${
        on ? "bg-emerald-600" : "bg-zinc-300 dark:bg-zinc-700"
      }`}
    >
      <span
        className={`absolute top-1 left-1 h-6 w-6 rounded-full bg-white transition-transform ${
          on ? "translate-x-6" : ""
        }`}
      />
    </button>
  );
}

function Section({
  title,
  empty,
  rows,
  query,
  save,
  onFail,
}: {
  title: string;
  empty: string;
  rows: Row[];
  query: string;
  save: (id: string, v: boolean) => Promise<boolean>;
  onFail: () => void;
}) {
  const q = query.trim().toLowerCase();
  const filtered = q ? rows.filter((r) => (r.name + " " + r.group).toLowerCase().includes(q)) : rows;
  const groups = new Map<string, Row[]>();
  filtered.forEach((r) => groups.set(r.group, [...(groups.get(r.group) ?? []), r]));

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      {rows.length === 0 ? (
        <p className="text-zinc-600 dark:text-zinc-400">{empty}</p>
      ) : filtered.length === 0 ? (
        <p className="text-zinc-600 dark:text-zinc-400">{t.noMatches}</p>
      ) : (
        [...groups.entries()].map(([group, list]) => (
          <div key={group} className="flex flex-col gap-1">
            <h3 className="text-sm font-medium text-zinc-600 dark:text-zinc-400">{group}</h3>
            <ul className="flex flex-col divide-y divide-zinc-200 rounded-xl border border-zinc-200 bg-white dark:bg-zinc-900 dark:divide-zinc-800 dark:border-zinc-800">
              {list.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 p-4">
                  <span className="min-w-0 truncate">{r.name}</span>
                  <Switch row={r} save={save} onFail={onFail} />
                </li>
              ))}
            </ul>
          </div>
        ))
      )}
    </section>
  );
}

export function AvailabilityBoard({ items, choices }: { items: Row[]; choices: Row[] }) {
  const [query, setQuery] = useState("");
  const [error, setError] = useState(false);
  const onFail = () => setError(true);

  return (
    <div className="flex flex-col gap-6">
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={t.search}
        aria-label={t.search}
        className="h-11 w-full rounded-lg border border-zinc-300 bg-transparent px-3 text-base outline-none focus:border-emerald-600 dark:border-zinc-700 dark:focus:border-emerald-500"
      />
      {error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {t.failed}
        </p>
      )}
      <Section title={t.items} empty={t.noItems} rows={items} query={query} save={setItemAvailability} onFail={onFail} />
      <Section title={t.choices} empty={t.noChoices} rows={choices} query={query} save={setChoiceAvailability} onFail={onFail} />
    </div>
  );
}
