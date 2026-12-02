import { Suspense } from "react";
import { requireSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { strings } from "@/lib/strings";
import { AddStaffForm, MyPasswordForm, StaffRow } from "./team-forms";

export default function TeamPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 p-4 py-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Team</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Staff can see orders and mark dishes sold out. They cannot change the menu, tables or branding.
        </p>
      </div>
      <Suspense fallback={<p>{strings.loading}</p>}>
        <Content />
      </Suspense>
    </main>
  );
}

async function Content() {
  const session = await requireSession(["owner"]);
  const supabase = await createClient();
  const { data: staff } = await supabase
    .from("profiles")
    .select("id, name, is_active")
    .eq("restaurant_id", session.restaurant!.id)
    .eq("role", "staff")
    .order("name");

  // Emails live in auth.users.
  const admin = createAdminClient();
  const emails = new Map<string, string>();
  await Promise.all(
    (staff ?? []).map(async (s) => {
      const { data } = await admin.auth.admin.getUserById(s.id);
      if (data.user?.email) emails.set(s.id, data.user.email);
    }),
  );

  return (
    <>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Add a staff member</h2>
        <AddStaffForm />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Your staff</h2>
        {(staff ?? []).length === 0 ? (
          <p className="text-zinc-600 dark:text-zinc-400">No staff yet. Add waiters or kitchen staff so they can sign in on a tablet or phone.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {(staff ?? []).map((s) => (
              <StaffRow key={s.id} id={s.id} name={s.name} email={emails.get(s.id) ?? ""} active={s.is_active} />
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Your password</h2>
        <MyPasswordForm />
      </section>
    </>
  );
}
