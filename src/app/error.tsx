"use client";

import { strings } from "@/lib/strings";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="text-xl font-semibold">{strings.somethingWrong}</h1>
      <p className="text-zinc-600 dark:text-zinc-400">{strings.somethingWrongBody}</p>
      <button
        type="button"
        onClick={reset}
        className="min-h-11 rounded-lg bg-emerald-700 hover:bg-emerald-800 px-5 text-white dark:bg-emerald-500 dark:text-emerald-950 dark:hover:bg-emerald-400"
      >
        {strings.tryAgain}
      </button>
    </main>
  );
}
