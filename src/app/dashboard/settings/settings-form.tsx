"use client";

import { useActionState, useState } from "react";
import { saveSettings, type SettingsState } from "./actions";
import { compressImage } from "@/lib/image";

const MODES = [
  { value: false, title: "Pay after eating", body: "Orders go straight to the kitchen. Customers pay at the table or at the end." },
  { value: true, title: "Pay at the counter first", body: "Orders wait until staff tap Paid. Unpaid orders cancel after 15 minutes. Best for cafes and fast food." },
] as const;

export function SettingsForm({ logoUrl, payFirst, reviewUrl, dayStartHour }: { logoUrl: string | null; payFirst: boolean; reviewUrl: string; dayStartHour: number }) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(saveSettings, undefined);
  const [preview, setPreview] = useState<string | null>(logoUrl);
  const [removed, setRemoved] = useState(false);
  const [mode, setMode] = useState(payFirst);

  return (
    <form action={action} className="flex flex-col gap-8">
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Logo</h2>
        <div className="flex items-center gap-4">
          <label className="relative flex h-24 w-24 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border-2 border-dashed border-zinc-300 bg-white text-center text-xs text-zinc-500 hover:border-emerald-500 dark:border-zinc-700 dark:bg-zinc-900">
            <input
              name="logo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                try {
                  const small = await compressImage(file, 600);
                  const dt = new DataTransfer();
                  dt.items.add(small);
                  e.target.files = dt.files;
                  setPreview(URL.createObjectURL(small));
                  setRemoved(false);
                } catch {}
              }}
            />
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="" className="h-full w-full object-cover" />
            ) : (
              <span>Upload</span>
            )}
          </label>
          <div className="flex flex-col gap-1 text-sm text-zinc-600 dark:text-zinc-400">
            <span>Shown on your menu and printed on your QR cards.</span>
            {logoUrl && !removed && (
              <button
                type="button"
                className="self-start underline"
                onClick={() => {
                  setRemoved(true);
                  setPreview(null);
                }}
              >
                Remove logo
              </button>
            )}
            {removed && <input type="hidden" name="remove_logo" value="on" />}
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">How do customers pay?</h2>
        <input type="hidden" name="pay_first" value={String(mode)} />
        <div className="grid gap-3 sm:grid-cols-2">
          {MODES.map((m) => (
            <button
              key={String(m.value)}
              type="button"
              aria-pressed={mode === m.value}
              onClick={() => setMode(m.value)}
              className={`flex flex-col gap-1 rounded-2xl border p-4 text-left ${
                mode === m.value
                  ? "border-emerald-600 bg-emerald-50 dark:border-emerald-500 dark:bg-emerald-950"
                  : "border-zinc-300 bg-white dark:border-zinc-700 dark:bg-zinc-900"
              }`}
            >
              <span className="font-semibold">{m.title}</span>
              <span className="text-sm text-zinc-600 dark:text-zinc-400">{m.body}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Google reviews</h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Paste your Google review link. Customers see a &quot;Leave a review&quot; button once their order is served. Leave it empty to hide the button.
        </p>
        <input
          name="google_review_url"
          type="text"
          inputMode="url"
          defaultValue={reviewUrl}
          placeholder="https://g.page/r/..."
          maxLength={500}
          className="h-12 w-full rounded-xl border border-zinc-300 bg-white px-4 text-base outline-none focus:border-emerald-600 dark:border-zinc-700 dark:bg-zinc-900"
        />
        <p className="text-sm text-zinc-500">
          Find it in Google Business Profile: Get more reviews, then Share review form.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">When does your business day start?</h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          History groups orders into days from this time. If you stay open past midnight, choose a time after you close, for example 5:00 am.
        </p>
        <select
          name="day_start_hour"
          defaultValue={dayStartHour}
          className="h-12 w-full max-w-xs rounded-xl border border-zinc-300 bg-white px-4 text-base dark:border-zinc-700 dark:bg-zinc-900"
        >
          {Array.from({ length: 12 }, (_, h) => (
            <option key={h} value={h}>
              {h === 0 ? "Midnight (default)" : `${h}:00 am`}
            </option>
          ))}
        </select>
      </section>

      {state?.error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {state.error}
        </p>
      )}
      {state?.saved && (
        <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">
          {state.saved}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="h-12 self-start rounded-xl bg-emerald-700 px-6 font-medium text-white hover:bg-emerald-800 disabled:opacity-60 dark:bg-emerald-500 dark:text-emerald-950 dark:hover:bg-emerald-400"
      >
        {pending ? "Saving..." : "Save"}
      </button>
    </form>
  );
}
