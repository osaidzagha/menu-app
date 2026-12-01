"use client";

import { useEffect, useRef, useState } from "react";
import type { MenuGroup, MenuItem } from "@/lib/customer/data";
import { formatFils } from "@/lib/customer/format";
import { addLine } from "@/lib/customer/cart-store";
import { strings } from "@/lib/strings";

const t = strings.customer;

function rule(g: MenuGroup) {
  if (g.required) return g.min === 1 && g.max === 1 ? t.chooseOne : t.chooseRange(g.min, g.max);
  return t.optionalUpTo(g.max);
}

export function ItemSheet({
  item,
  token,
  paused,
  onClose,
}: {
  item: MenuItem;
  token: string;
  paused: boolean;
  onClose: () => void;
}) {
  const [picked, setPicked] = useState<Record<string, string[]>>({});
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState("");
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const opener = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
    return () => {
      opener?.focus?.();
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const selected = item.groups.flatMap((g) =>
    (picked[g.id] ?? []).map((id) => ({ g, c: g.choices.find((c) => c.id === id)! })),
  );
  const unit = item.price + selected.reduce((n, s) => n + (s.g.type === "removals" ? 0 : s.c.delta), 0);
  const valid = item.groups.every((g) => {
    const n = (picked[g.id] ?? []).length;
    return n <= g.max && n >= (g.required ? g.min : 0);
  });

  function toggle(g: MenuGroup, id: string) {
    setPicked((p) => {
      const cur = p[g.id] ?? [];
      if (g.max === 1) return { ...p, [g.id]: cur[0] === id && !g.required ? [] : [id] };
      if (cur.includes(id)) return { ...p, [g.id]: cur.filter((x) => x !== id) };
      if (cur.length >= g.max) return p;
      return { ...p, [g.id]: [...cur, id] };
    });
  }

  function add() {
    addLine(token, {
      itemId: item.id,
      name: item.name,
      unit,
      qty,
      choiceIds: selected.map((s) => s.c.id),
      options: selected.map((s) => ({ type: s.g.type, name: s.c.name, delta: s.g.type === "removals" ? 0 : s.c.delta })),
      note: note.trim(),
    });
    onClose();
  }

  return (
    <div className="fade-in fixed inset-0 z-30 flex items-end justify-center bg-black/50" onClick={onClose}>
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={item.name}
        onClick={(e) => e.stopPropagation()}
        className="sheet-in flex max-h-[92dvh] outline-none w-full max-w-2xl flex-col rounded-t-2xl bg-white dark:bg-zinc-950"
      >
        <div className="flex-1 overflow-y-auto p-4">
          {item.imageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={item.imageUrl} alt="" className="mb-3 h-48 w-full rounded-xl object-cover" />
          )}
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-2xl font-semibold tracking-tight">{item.name}</h2>
            <button type="button" onClick={onClose} className="shrink-0 rounded-md border border-zinc-300 px-3 py-1.5 text-sm dark:border-zinc-700">
              {t.close}
            </button>
          </div>
          {item.description && <p className="mt-1 text-zinc-600 dark:text-zinc-400">{item.description}</p>}
          <p className="mt-1 font-medium">{formatFils(item.price)}</p>

          {item.groups.map((g) => (
            <fieldset key={g.id} className="mt-5 flex flex-col gap-1">
              <legend className="flex w-full items-baseline justify-between gap-2">
                <span className="font-semibold">{g.name}</span>
                <span className="text-xs text-zinc-600 dark:text-zinc-400">
                  {g.required ? `${t.required} · ` : ""}
                  {rule(g)}
                </span>
              </legend>
              {g.choices.map((c) => {
                const on = (picked[g.id] ?? []).includes(c.id);
                const full = !on && g.max > 1 && (picked[g.id] ?? []).length >= g.max;
                return (
                  <label
                    key={c.id}
                    className={`flex items-center justify-between gap-3 rounded-lg border p-3 ${
                      on ? "border-[var(--brand)] ring-1 ring-[var(--brand)]" : "border-zinc-200 dark:border-zinc-800"
                    } ${!c.available || full ? "opacity-50" : ""}`}
                  >
                    <span className="flex items-center gap-3">
                      <input
                        type={g.max === 1 ? "radio" : "checkbox"}
                        name={g.id}
                        checked={on}
                        disabled={!c.available || full}
                        onChange={() => toggle(g, c.id)}
                        onClick={() => g.max === 1 && on && !g.required && toggle(g, c.id)}
                        className="h-5 w-5 accent-[var(--brand)]"
                      />
                      <span>
                        {g.type === "removals" ? `${t.noRemove} ${c.name}` : c.name}
                        {!c.available && <span className="ml-2 text-xs">{t.unavailableChoice}</span>}
                      </span>
                    </span>
                    {g.type !== "removals" && c.delta > 0 && (
                      <span className="text-sm text-zinc-600 dark:text-zinc-400">+{formatFils(c.delta)}</span>
                    )}
                  </label>
                );
              })}
            </fieldset>
          ))}

          <label className="mt-5 flex flex-col gap-1 text-sm font-medium">
            {t.note}
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={140}
              placeholder={t.notePlaceholder}
              className="h-11 rounded-lg border border-zinc-300 bg-transparent px-3 text-base font-normal outline-none focus:border-zinc-900 dark:border-zinc-700 dark:focus:border-zinc-100"
            />
          </label>
        </div>

        <div className="flex items-center gap-3 border-t border-zinc-200 p-4 dark:border-zinc-800">
          <div className="flex items-center gap-2" aria-label={t.quantity}>
            <button type="button" aria-label={t.decrease} disabled={qty <= 1} onClick={() => setQty(qty - 1)} className="h-11 w-11 rounded-lg border border-zinc-300 text-lg disabled:opacity-40 dark:border-zinc-700">−</button>
            <span className="w-6 text-center font-medium">{qty}</span>
            <button type="button" aria-label={t.increase} disabled={qty >= 20} onClick={() => setQty(qty + 1)} className="h-11 w-11 rounded-lg border border-zinc-300 text-lg disabled:opacity-40 dark:border-zinc-700">+</button>
          </div>
          <button
            type="button"
            onClick={add}
            disabled={!valid || paused}
            className="h-11 flex-1 rounded-lg bg-[var(--brand)] px-4 font-medium text-[var(--on-brand)] disabled:opacity-50"
          >
            {t.addFor(formatFils(unit * qty))}
          </button>
        </div>
      </div>
    </div>
  );
}
