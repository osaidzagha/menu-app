import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession, homeFor } from "@/lib/auth";
import { strings } from "@/lib/strings";
import { LoginForm } from "./login-form";

// Already signed in? Skip the form. Runs at request time inside Suspense so the page shell stays static.
async function RedirectIfSignedIn() {
  const session = await getSession();
  if (session) redirect(homeFor(session.role));
  return null;
}

export default function LoginPage() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-4 py-12">
      <Suspense>
        <RedirectIfSignedIn />
      </Suspense>
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">{strings.login.title}</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {strings.login.subtitle}
        </p>
      </div>
      <LoginForm />
      <p className="text-sm text-zinc-600 dark:text-zinc-400">Forgot your password? Staff ask the owner. Owners contact support.</p>
    </main>
  );
}
