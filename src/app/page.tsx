import Link from "next/link";
import { strings } from "@/lib/strings";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-4 py-12">
      <h1 className="text-3xl font-semibold">{strings.appName}</h1>
      <p className="text-zinc-600 dark:text-zinc-400">{strings.home.tagline}</p>
      <Link
        href="/login"
        className="flex h-11 items-center justify-center rounded-lg bg-emerald-700 hover:bg-emerald-800 font-medium text-white dark:bg-emerald-500 dark:text-emerald-950 dark:hover:bg-emerald-400"
      >
        {strings.home.signIn}
      </Link>
    </main>
  );
}
